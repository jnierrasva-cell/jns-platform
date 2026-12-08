import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { createClient } from "@/lib/supabase/server";
import { getActiveOrg } from "@/lib/org/active";

const ZOHO_SCOPES = [
  "ZohoMail.messages.CREATE",
  "ZohoMail.messages.READ",
  "ZohoMail.accounts.READ",
].join(",");

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const active = await getActiveOrg();
  if (!active) {
    return NextResponse.redirect(
      new URL("/onboarding/setup-business", request.url),
    );
  }

  if (!["ceo", "admin"].includes(active.role)) {
    return NextResponse.redirect(
      new URL("/dashboard/integrations?zoho_error=not_allowed", request.url),
    );
  }

  const state = randomBytes(16).toString("hex");
  const redirectUri = `${request.nextUrl.origin}/api/zoho/callback`;

  // Start on US; callback receives location + accounts-server for the user's DC
  const authUrl = new URL("https://accounts.zoho.com/oauth/v2/auth");
  authUrl.searchParams.set("client_id", process.env.ZOHO_CLIENT_ID!);
  authUrl.searchParams.set("redirect_uri", redirectUri);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", ZOHO_SCOPES);
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "consent");
  authUrl.searchParams.set("state", state);

  const response = NextResponse.redirect(authUrl);
  response.cookies.set("zoho_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });
  response.cookies.set("zoho_oauth_org", active.organizationId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });

  return response;
}
