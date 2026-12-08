import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { encryptSecret } from "@/lib/crypto/secrets";

const DC_MAIL_BASE: Record<string, string> = {
  us: "https://mail.zoho.com",
  eu: "https://mail.zoho.eu",
  in: "https://mail.zoho.in",
  au: "https://mail.zoho.com.au",
  jp: "https://mail.zoho.jp",
  ca: "https://mail.zohocloud.ca",
  sa: "https://mail.zoho.sa",
  ae: "https://mail.zoho.ae",
  uk: "https://mail.zoho.uk",
  sg: "https://mail.zoho.sg",
};

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const location = request.nextUrl.searchParams.get("location") ?? "us";
  const accountsServer =
    request.nextUrl.searchParams.get("accounts-server") ??
    "https://accounts.zoho.com";
  const storedState = request.cookies.get("zoho_oauth_state")?.value;
  const storedOrgId = request.cookies.get("zoho_oauth_org")?.value;
  const redirectUri = `${request.nextUrl.origin}/api/zoho/callback`;

  function redirectWithParam(key: string, value: string) {
    const url = new URL("/dashboard/integrations", request.url);
    url.searchParams.set(key, value);
    const res = NextResponse.redirect(url);
    res.cookies.delete("zoho_oauth_state");
    res.cookies.delete("zoho_oauth_org");
    return res;
  }

  if (!code || !state || !storedState || state !== storedState) {
    return redirectWithParam("zoho_error", "invalid_state");
  }

  if (!storedOrgId) {
    return redirectWithParam("zoho_error", "missing_org");
  }

  const tokenRes = await fetch(`${accountsServer}/oauth/v2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.ZOHO_CLIENT_ID!,
      client_secret: process.env.ZOHO_CLIENT_SECRET!,
      code,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    return redirectWithParam("zoho_error", "token_exchange_failed");
  }

  const tokens = await tokenRes.json();
  const { access_token, refresh_token, expires_in } = tokens;

  if (!access_token) {
    return redirectWithParam("zoho_error", "token_exchange_failed");
  }

  const mailBase = DC_MAIL_BASE[location] ?? "https://mail.zoho.com";

  // Fetch accounts to get accountId + primary email
  const accountsRes = await fetch(`${mailBase}/api/accounts`, {
    headers: {
      Authorization: `Zoho-oauthtoken ${access_token}`,
      Accept: "application/json",
    },
  });

  let accountId: string | null = null;
  let connectedEmail: string | null = null;

  if (accountsRes.ok) {
    const accountsData = await accountsRes.json();
    const list = accountsData?.data ?? accountsData;
    const first = Array.isArray(list) ? list[0] : list;
    if (first) {
      accountId = String(first.accountId ?? first.account_id ?? "") || null;
      connectedEmail =
        first.mailboxAddress ??
        first.emailAddress ??
        first.email ??
        null;
    }
  }

  if (!accountId || !connectedEmail) {
    return redirectWithParam("zoho_error", "account_lookup_failed");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const { data: membership } = await supabase
    .from("org_members")
    .select("organization_id, role")
    .eq("user_id", user.id)
    .eq("organization_id", storedOrgId)
    .maybeSingle();

  if (!membership || !["ceo", "admin"].includes(membership.role)) {
    return redirectWithParam("zoho_error", "not_allowed");
  }

  const expiresAt = new Date(
    Date.now() + (expires_in || 3600) * 1000,
  ).toISOString();

  const metaScopes = [
    "ZohoMail.messages.CREATE",
    `accountId=${accountId}`,
    `mailBase=${mailBase}`,
    `accountsServer=${accountsServer}`,
  ].join("|");

  const admin = createAdminClient();

  const { error } = await admin.from("connections").upsert(
    {
      organization_id: storedOrgId,
      provider: "zoho",
      connected_email: connectedEmail,
      access_token: encryptSecret(access_token),
      refresh_token: encryptSecret(refresh_token ?? null),
      expires_at: expiresAt,
      scopes: metaScopes,
      needs_reauth: false,
      last_auth_error: null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "organization_id,provider" },
  );

  if (error) {
    return redirectWithParam("zoho_error", "save_failed");
  }

  return redirectWithParam("zoho_connected", "1");
}
