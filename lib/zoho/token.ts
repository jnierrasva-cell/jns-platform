import { createAdminClient } from "@/lib/supabase/admin";
import { decryptSecret, encryptSecret } from "@/lib/crypto/secrets";
import { fetchWithRetry } from "@/lib/http/retry";

type ZohoConnection = {
  organization_id: string;
  access_token: string;
  refresh_token: string | null;
  expires_at: string | null;
  connected_email: string | null;
  scopes: string | null;
  needs_reauth?: boolean | null;
};

function parseMeta(scopes: string | null): {
  accountId: string | null;
  mailBase: string;
  accountsServer: string;
} {
  const parts = (scopes ?? "").split("|");
  let accountId: string | null = null;
  let mailBase = "https://mail.zoho.com";
  let accountsServer = "https://accounts.zoho.com";
  for (const p of parts) {
    if (p.startsWith("accountId=")) accountId = p.slice(10) || null;
    if (p.startsWith("mailBase=")) mailBase = p.slice(9) || mailBase;
    if (p.startsWith("accountsServer=")) accountsServer = p.slice(15) || accountsServer;
  }
  return { accountId, mailBase, accountsServer };
}

async function markNeedsReauth(organizationId: string, message: string) {
  const supabase = createAdminClient();
  await supabase
    .from("connections")
    .update({
      needs_reauth: true,
      last_auth_error: message.slice(0, 500),
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", organizationId)
    .eq("provider", "zoho");
}

/**
 * Returns a valid access token + account metadata for the org's Zoho connection.
 */
export async function getValidZohoAccessToken(
  organizationId: string,
): Promise<{
  accessToken: string;
  connectedEmail: string | null;
  accountId: string | null;
  mailBase: string;
  accountsServer: string;
}> {
  const supabase = createAdminClient();

  const { data: connection, error } = await supabase
    .from("connections")
    .select(
      "organization_id, access_token, refresh_token, expires_at, connected_email, scopes, needs_reauth",
    )
    .eq("organization_id", organizationId)
    .eq("provider", "zoho")
    .maybeSingle();

  if (error || !connection) {
    throw new Error("Zoho Mail is not connected for this organization");
  }

  const conn = connection as ZohoConnection;

  if (conn.needs_reauth) {
    throw new Error(
      "Zoho needs to be reconnected for this workspace. Open Integrations and connect Zoho again.",
    );
  }

  let accessTokenPlain: string;
  let refreshTokenPlain: string | null;
  try {
    accessTokenPlain = decryptSecret(conn.access_token) ?? "";
    refreshTokenPlain = decryptSecret(conn.refresh_token);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to decrypt Zoho tokens";
    throw new Error(msg);
  }

  const meta = parseMeta(conn.scopes);
  const expiresAt = conn.expires_at ? new Date(conn.expires_at).getTime() : 0;
  const isExpiredOrClose = Date.now() >= expiresAt - 60_000;

  if (!isExpiredOrClose && accessTokenPlain) {
    return {
      accessToken: accessTokenPlain,
      connectedEmail: conn.connected_email,
      ...meta,
    };
  }

  if (!refreshTokenPlain) {
    await markNeedsReauth(
      organizationId,
      "Zoho access token expired and no refresh token is stored",
    );
    throw new Error(
      "Zoho access token expired and no refresh token is stored. Reconnect Zoho.",
    );
  }

  const tokenRes = await fetchWithRetry(
    `${meta.accountsServer}/oauth/v2/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.ZOHO_CLIENT_ID!,
        client_secret: process.env.ZOHO_CLIENT_SECRET!,
        refresh_token: refreshTokenPlain,
        grant_type: "refresh_token",
      }),
    },
    { label: "zoho-token-refresh", maxAttempts: 3 },
  );

  if (!tokenRes.ok) {
    const body = await tokenRes.text();
    const lower = body.toLowerCase();
    const permanent =
      lower.includes("invalid_grant") ||
      lower.includes("revoked") ||
      lower.includes("invalid_token");

    if (permanent) {
      await markNeedsReauth(
        organizationId,
        `Failed to refresh Zoho token: ${body.slice(0, 300)}`,
      );
    }

    throw new Error(`Failed to refresh Zoho token: ${body.slice(0, 300)}`);
  }

  const tokens = await tokenRes.json();
  const newAccessToken = tokens.access_token as string;
  const expiresIn = (tokens.expires_in as number) ?? 3600;
  const newExpiresAt = new Date(Date.now() + expiresIn * 1000).toISOString();

  const { error: updateError } = await supabase
    .from("connections")
    .update({
      access_token: encryptSecret(newAccessToken),
      expires_at: newExpiresAt,
      needs_reauth: false,
      last_auth_error: null,
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", organizationId)
    .eq("provider", "zoho");

  if (updateError) {
    throw new Error(`Failed to save refreshed Zoho token: ${updateError.message}`);
  }

  return {
    accessToken: newAccessToken,
    connectedEmail: conn.connected_email,
    ...meta,
  };
}
