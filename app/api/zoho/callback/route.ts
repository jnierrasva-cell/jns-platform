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
  try {
    const code = request.nextUrl.searchParams.get("code");
    const state = request.nextUrl.searchParams.get("state");
    const location = request.nextUrl.searchParams.get("location") ?? "us";
    let accountsServerRaw =
      request.nextUrl.searchParams.get("accounts-server") ??
      "https://accounts.zoho.com";

    // Zoho can double-encode or append a trailing slash
    try {
      accountsServerRaw = decodeURIComponent(accountsServerRaw);
    } catch {
      // ignore
    }
    const accountsServer = accountsServerRaw.replace(/\/+$/, "");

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

    console.log("[zoho-callback] start", {
      hasCode: Boolean(code),
      hasState: Boolean(state),
      location,
      accountsServer,
      origin: request.nextUrl.origin,
    });

    const zohoErrorParam = request.nextUrl.searchParams.get("error");
    if (zohoErrorParam) {
      console.error("[zoho-callback] Zoho returned error param", {
        error: zohoErrorParam,
        description: request.nextUrl.searchParams.get("error_description"),
      });
      return redirectWithParam("zoho_error", "token_exchange_failed");
    }

    if (!code || !state || !storedState || state !== storedState) {
      console.error("[zoho-callback] invalid_state", {
        hasCode: Boolean(code),
        hasState: Boolean(state),
        hasStored: Boolean(storedState),
        match: state === storedState,
      });
      return redirectWithParam("zoho_error", "invalid_state");
    }

    if (!storedOrgId) {
      return redirectWithParam("zoho_error", "missing_org");
    }

    if (!process.env.ZOHO_CLIENT_ID || !process.env.ZOHO_CLIENT_SECRET) {
      console.error("[zoho-callback] Missing ZOHO_CLIENT_ID or ZOHO_CLIENT_SECRET");
      return redirectWithParam("zoho_error", "config_error");
    }

    const tokenRes = await fetch(`${accountsServer}/oauth/v2/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.ZOHO_CLIENT_ID,
        client_secret: process.env.ZOHO_CLIENT_SECRET,
        code,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    const tokenText = await tokenRes.text();
    let tokens: Record<string, unknown> = {};
    try {
      tokens = tokenText ? JSON.parse(tokenText) : {};
    } catch {
      console.error("[zoho-callback] Token response was not JSON", {
        status: tokenRes.status,
        body: tokenText.slice(0, 500),
      });
      return redirectWithParam("zoho_error", "token_exchange_failed");
    }

    if (!tokenRes.ok || !tokens.access_token) {
      console.error("[zoho-callback] Token exchange failed", {
        status: tokenRes.status,
        body: tokenText.slice(0, 500),
        accountsServer,
        location,
      });
      return redirectWithParam("zoho_error", "token_exchange_failed");
    }

    const access_token = String(tokens.access_token);
    const refresh_token =
      typeof tokens.refresh_token === "string" ? tokens.refresh_token : null;
    const expires_in =
      typeof tokens.expires_in === "number" ? tokens.expires_in : 3600;

    const mailBase = DC_MAIL_BASE[location] ?? "https://mail.zoho.com";

    // Accounts lookup with timeout so a slow Zoho response cannot hang the function
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    let accountId: string | null = null;
    let connectedEmail: string | null = null;

    try {
      const accountsRes = await fetch(`${mailBase}/api/accounts`, {
        headers: {
          Authorization: `Zoho-oauthtoken ${access_token}`,
          Accept: "application/json",
        },
        signal: controller.signal,
      });

      if (accountsRes.ok) {
        const accountsText = await accountsRes.text();
        let accountsData: unknown;
        try {
          accountsData = accountsText ? JSON.parse(accountsText) : null;
        } catch {
          console.error("[zoho-callback] Accounts response was not JSON", {
            status: accountsRes.status,
            body: accountsText.slice(0, 500),
          });
          return redirectWithParam("zoho_error", "account_lookup_failed");
        }

        const data =
          accountsData &&
          typeof accountsData === "object" &&
          "data" in accountsData
            ? (accountsData as { data: unknown }).data
            : accountsData;
        const list = Array.isArray(data) ? data : data ? [data] : [];
        const first = list[0] as Record<string, unknown> | undefined;
        if (first) {
          accountId =
            String(first.accountId ?? first.account_id ?? "") || null;
          connectedEmail =
            (typeof first.mailboxAddress === "string"
              ? first.mailboxAddress
              : null) ??
            (typeof first.emailAddress === "string"
              ? first.emailAddress
              : null) ??
            (typeof first.email === "string" ? first.email : null);
        }
      } else {
        const body = await accountsRes.text().catch(() => "");
        console.error("[zoho-callback] Accounts lookup failed", {
          status: accountsRes.status,
          body: body.slice(0, 500),
          mailBase,
        });
      }
    } catch (err) {
      console.error("[zoho-callback] Accounts fetch error", err);
    } finally {
      clearTimeout(timeout);
    }

    if (!accountId || !connectedEmail) {
      console.error("[zoho-callback] Missing accountId or email after lookup", {
        mailBase,
        location,
      });
      return redirectWithParam("zoho_error", "account_lookup_failed");
    }

    // Auth only — no table reads on the user client
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.redirect(new URL("/login", request.url));
    }

    // Membership check via admin client to avoid profiles RLS that touches auth.users
    const admin = createAdminClient();
    const { data: membership, error: membershipError } = await admin
      .from("org_members")
      .select("organization_id, role")
      .eq("user_id", user.id)
      .eq("organization_id", storedOrgId)
      .maybeSingle();

    if (membershipError) {
      console.error("[zoho-callback] membership lookup failed", membershipError);
      return redirectWithParam("zoho_error", "callback_failed");
    }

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
      console.error("[zoho-callback] Failed to save connection", error);
      return redirectWithParam("zoho_error", "save_failed");
    }

    return redirectWithParam("zoho_connected", "1");
  } catch (err) {
    console.error("[zoho-callback] Top-level unhandled error", err);
    const url = new URL("/dashboard/integrations", request.url);
    url.searchParams.set("zoho_error", "callback_failed");
    const res = NextResponse.redirect(url);
    res.cookies.delete("zoho_oauth_state");
    res.cookies.delete("zoho_oauth_org");
    return res;
  }
}
