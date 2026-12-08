import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getActiveOrg } from "@/lib/org/active";
import { GoogleDisconnectButton } from "@/components/google-disconnect-button";
import { ZohoDisconnectButton } from "@/components/zoho-disconnect-button";
import { TwilioConnectCard } from "@/components/twilio-connect-card";
import { ArketaConnectCard } from "@/components/arketa-connect-card";

function mapToText(raw: unknown): string {
  if (!raw || typeof raw !== "object") return "";
  return Object.entries(raw as Record<string, string>)
    .filter(([, v]) => typeof v === "string" && v.includes("@"))
    .map(([k, v]) => `${k} = ${v}`)
    .join("\n");
}

function googleErrorMessage(
  code: string | undefined,
  jnsEmail: string | null,
): string | null {
  if (!code) return null;
  switch (code) {
    case "email_mismatch":
      return jnsEmail
        ? `The Google account you chose does not match your JNS login (${jnsEmail}). Pick that same Google address.`
        : "The Google account you chose does not match your JNS login email.";
    case "not_allowed":
      return "Only the workspace owner or an admin can connect Google.";
    case "invalid_state":
    case "missing_org":
      return "That Google connection link expired. Click Connect Google and try again.";
    case "token_exchange_failed":
      return "Google did not complete the connection. Try again in a moment.";
    case "save_failed":
      return "Google authorized, but we could not save the connection. Try again.";
    default:
      return "Could not connect Google. Try again.";
  }
}

function zohoErrorMessage(code: string | undefined): string | null {
  if (!code) return null;
  switch (code) {
    case "not_allowed":
      return "Only the workspace owner or an admin can connect Zoho.";
    case "invalid_state":
    case "missing_org":
      return "That Zoho connection link expired. Click Connect Zoho and try again.";
    case "token_exchange_failed":
      return "Zoho did not complete the connection. Try again in a moment.";
    case "account_lookup_failed":
      return "Zoho authorized, but we could not look up the mail account. Try again.";
    case "save_failed":
      return "Zoho authorized, but we could not save the connection. Try again.";
    default:
      return "Could not connect Zoho. Try again.";
  }
}

export default async function ConnectionsPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = (await searchParams) ?? {};
  const googleError =
    typeof params.google_error === "string" ? params.google_error : undefined;
  const googleConnected =
    typeof params.google_connected === "string"
      ? params.google_connected
      : undefined;
  const zohoError =
    typeof params.zoho_error === "string" ? params.zoho_error : undefined;
  const zohoConnected =
    typeof params.zoho_connected === "string" ? params.zoho_connected : undefined;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const active = await getActiveOrg();
  if (!active) redirect("/onboarding/setup-business");

  const orgId = active.organizationId;
  const canManage = active.role === "ceo" || active.role === "admin";
  const jnsEmail = user.email?.trim().toLowerCase() ?? null;

  const admin = createAdminClient();

  const [
    { data: googleConnection },
    { data: zohoConnection },
    { data: twilio },
    { data: arketaRows },
    autoAckRes,
  ] = await Promise.all([
    admin
      .from("connections")
      .select("connected_email, needs_reauth, last_auth_error, watch_expiration")
      .eq("organization_id", orgId)
      .eq("provider", "google")
      .maybeSingle(),
    admin
      .from("connections")
      .select("connected_email, needs_reauth, last_auth_error")
      .eq("organization_id", orgId)
      .eq("provider", "zoho")
      .maybeSingle(),
    admin
      .from("twilio_connections")
      .select("from_number")
      .eq("organization_id", orgId)
      .maybeSingle(),
    admin
      .from("arketa_locations")
      .select(
        "id, label, partner_id, google_calendar_id, last_synced_at, last_sync_status, last_sync_error, consecutive_failures, timezone, instructor_email_map",
      )
      .eq("organization_id", orgId)
      .order("label", { ascending: true }),
    admin
      .from("org_automations")
      .select("is_enabled")
      .eq("organization_id", orgId)
      .eq("service_key", "email-auto-ack")
      .maybeSingle(),
  ]);

  const arketaLocations = (arketaRows ?? []).map((row) => ({
    id: row.id as string,
    label: row.label as string,
    partner_id: row.partner_id as string,
    google_calendar_id: (row.google_calendar_id as string | null) ?? null,
    last_synced_at: (row.last_synced_at as string | null) ?? null,
    last_sync_status: (row.last_sync_status as string | null) ?? null,
    last_sync_error: (row.last_sync_error as string | null) ?? null,
    consecutive_failures: (row.consecutive_failures as number | null) ?? 0,
    timezone: (row.timezone as string | null) ?? "America/Los_Angeles",
    instructor_email_map_text: mapToText(row.instructor_email_map),
    instructor_count: Object.keys(
      (row.instructor_email_map as Record<string, string>) || {},
    ).length,
  }));

  const googleNeedsReauth = Boolean(googleConnection?.needs_reauth);
  const zohoNeedsReauth = Boolean(zohoConnection?.needs_reauth);
  const googleErrorText = googleErrorMessage(googleError, jnsEmail);
  const zohoErrorText = zohoErrorMessage(zohoError);
  const autoAckOn = Boolean(autoAckRes.data?.is_enabled);
  const watchExpiration = googleConnection?.watch_expiration as
    | string
    | null
    | undefined;
  const watchStale =
    Boolean(googleConnection?.connected_email) &&
    !googleNeedsReauth &&
    autoAckOn &&
    (!watchExpiration ||
      Number.isNaN(new Date(watchExpiration).getTime()) ||
      new Date(watchExpiration).getTime() <= Date.now());
  const watchLabel =
    watchExpiration && !Number.isNaN(new Date(watchExpiration).getTime())
      ? new Date(watchExpiration).toLocaleString(undefined, {
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        })
      : null;

  return (
    <div>
      <span className="font-mono text-xs uppercase tracking-[0.15em] text-slate-500">
        Connections
      </span>
      <h1 className="mt-1 text-2xl font-semibold text-slate-900">
        Connected accounts
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        Connect the tools your automations run on. Each business uses their own
        accounts. Google and Zoho can both be used for outbound email; Twilio is
        optional and only needed for SMS.
      </p>

      {googleErrorText && (
        <div
          className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
          role="alert"
        >
          <p className="font-medium">Google connection failed</p>
          <p className="mt-1 text-red-800/90">{googleErrorText}</p>
        </div>
      )}

      {zohoErrorText && (
        <div
          className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
          role="alert"
        >
          <p className="font-medium">Zoho connection failed</p>
          <p className="mt-1 text-red-800/90">{zohoErrorText}</p>
        </div>
      )}

      {googleConnected && !googleErrorText && (
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {googleConnected === "watch_pending"
            ? "Google connected. Inbox watch could not start yet — turn on Inquiry auto-reply under Automations to retry."
            : "Google connected. Turn on Inquiry auto-reply under Automations and add an email rule so new inquiries get a reply."}
        </div>
      )}

      {zohoConnected && !zohoErrorText && (
        <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          Zoho Mail connected. You can now send email from this workspace using
          the connected Zoho account.
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Google (Gmail)
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Used for inbox watch, auto-acknowledgment, and calendar sync.
                Connect the same Google address you use to sign in to JNS.
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs ${
                googleConnection && !googleNeedsReauth
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : googleNeedsReauth
                    ? "border-amber-200 bg-amber-50 text-amber-800"
                    : "border-slate-200/80 bg-slate-50 text-slate-500"
              }`}
            >
              {googleNeedsReauth
                ? "Reconnect required"
                : googleConnection
                  ? "Connected"
                  : "Not connected"}
            </span>
          </div>

          {googleConnection ? (
            <div className="mt-5 space-y-3">
              <p className="text-sm text-slate-700">
                Connected as{" "}
                <span className="font-medium text-slate-900">
                  {googleConnection.connected_email}
                </span>
              </p>
              {googleNeedsReauth && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  <p className="font-medium">Google access needs to be renewed</p>
                  <p className="mt-0.5 text-xs text-amber-800/90">
                    {(googleConnection.last_auth_error as string | null)?.slice(
                      0,
                      200,
                    ) ||
                      "The refresh token was revoked or expired. Reconnect to restore calendar and Gmail automations."}
                  </p>
                  {canManage && (
                    <a
                      href="/api/google/connect"
                      className="mt-2 inline-flex min-h-[44px] items-center rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
                    >
                      Reconnect Google
                    </a>
                  )}
                </div>
              )}
              {!googleNeedsReauth && watchStale && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  <p className="font-medium text-slate-900">
                    Inbox watch may need a refresh
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Inquiry auto-reply is on, but Gmail push watch looks expired.
                    Cron usually renews it; if new mail is not processing, toggle
                    auto-reply off/on under Automations or reconnect Google.
                  </p>
                </div>
              )}
              {!googleNeedsReauth && !watchStale && watchLabel && (
                <p className="text-xs text-slate-500">
                  Inbox watch current through {watchLabel}. Renews automatically.
                </p>
              )}
              {canManage && (
                <GoogleDisconnectButton organizationId={orgId} />
              )}
            </div>
          ) : canManage ? (
            <a
              href="/api/google/connect"
              className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700"
            >
              Connect Google
            </a>
          ) : (
            <p className="mt-5 text-sm text-slate-500">
              Ask the workspace owner to connect Google.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Zoho Mail
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Send outbound email from a connected Zoho mailbox. Works alongside
                or instead of Gmail for templates, workflows, and manual sends.
              </p>
            </div>
            <span
              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs ${
                zohoConnection && !zohoNeedsReauth
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : zohoNeedsReauth
                    ? "border-amber-200 bg-amber-50 text-amber-800"
                    : "border-slate-200/80 bg-slate-50 text-slate-500"
              }`}
            >
              {zohoNeedsReauth
                ? "Reconnect required"
                : zohoConnection
                  ? "Connected"
                  : "Not connected"}
            </span>
          </div>

          {zohoConnection ? (
            <div className="mt-5 space-y-3">
              <p className="text-sm text-slate-700">
                Connected as{" "}
                <span className="font-medium text-slate-900">
                  {zohoConnection.connected_email}
                </span>
              </p>
              {zohoNeedsReauth && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  <p className="font-medium">Zoho access needs to be renewed</p>
                  <p className="mt-0.5 text-xs text-amber-800/90">
                    {(zohoConnection.last_auth_error as string | null)?.slice(0, 200) ||
                      "The refresh token was revoked or expired. Reconnect to restore sending."}
                  </p>
                  {canManage && (
                    <a
                      href="/api/zoho/connect"
                      className="mt-2 inline-flex min-h-[44px] items-center rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
                    >
                      Reconnect Zoho
                    </a>
                  )}
                </div>
              )}
              {canManage && <ZohoDisconnectButton organizationId={orgId} />}
            </div>
          ) : canManage ? (
            <a
              href="/api/zoho/connect"
              className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700"
            >
              Connect Zoho
            </a>
          ) : (
            <p className="mt-5 text-sm text-slate-500">
              Ask the workspace owner to connect Zoho.
            </p>
          )}
        </div>

        <TwilioConnectCard
          organizationId={orgId}
          connected={Boolean(twilio?.from_number)}
          fromNumber={twilio?.from_number ?? null}
          canManage={canManage}
        />

        <ArketaConnectCard
          organizationId={orgId}
          canManage={canManage}
          locations={arketaLocations}
          googleConnectedEmail={
            (googleConnection?.connected_email as string | null) ?? null
          }
        />
      </div>
    </div>
  );
}
