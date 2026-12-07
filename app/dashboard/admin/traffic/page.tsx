import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { TrafficSourcesClient } from "@/components/traffic-sources-client";

async function assertPlatformAdmin(userId: string) {
  try {
    const admin = createAdminClient();
    const { data: profile } = await admin
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .maybeSingle();
    return profile?.role === "super_admin";
  } catch {
    return false;
  }
}

export type TrafficRow = {
  id: string;
  name: string | null;
  slug: string | null;
  created_at: string;
  plan: string | null;
  billing_status: string | null;
  billing_provider: string | null;
  source: string;
  medium: string | null;
  campaign: string | null;
  content: string | null;
  ref: string | null;
  landing: string | null;
  referrer: string | null;
  owner_email: string | null;
  is_paid: boolean;
};

export type VisitSummary = {
  source: string;
  visits: number;
};

function MigrationRequired() {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
      <p className="font-semibold">Database migration needed</p>
      <p className="mt-2">
        Traffic Sources is deployed, but the attribution columns do not exist
        in Supabase yet. Run the SQL in{" "}
        <code className="rounded bg-amber-100 px-1 py-0.5 text-xs">
          scripts/sql/traffic-sources.sql
        </code>{" "}
        in the Supabase SQL editor, then reload this page.
      </p>
      <p className="mt-3 text-xs text-amber-800">
        That script adds the first-touch columns on{" "}
        <code className="rounded bg-amber-100 px-1">organizations</code> and
        creates the <code className="rounded bg-amber-100 px-1">traffic_visits</code>{" "}
        table.
      </p>
      <Link href="/dashboard/admin" className="mt-4 inline-block underline">
        ← Back to JNS Command
      </Link>
    </div>
  );
}

export default async function TrafficSourcesPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; source?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const allowed = await assertPlatformAdmin(user.id);
  if (!allowed) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        <p className="font-medium">403 — Not authorized</p>
        <p className="mt-1">Traffic Sources is visible only to JNS platform admins.</p>
        <Link href="/dashboard" className="mt-3 inline-block underline">
          ← Back to dashboard
        </Link>
      </div>
    );
  }

  const params = await searchParams;
  const from = params.from || null;
  const to = params.to || null;
  const sourceFilter = params.source || "all";

  const admin = createAdminClient();

  let orgQuery = admin
    .from("organizations")
    .select(
      "id, name, slug, created_at, plan, billing_status, billing_provider, attribution_source, attribution_medium, attribution_campaign, attribution_content, attribution_ref, attribution_referrer, attribution_landing, attribution_at",
    )
    .order("created_at", { ascending: false });

  if (from) orgQuery = orgQuery.gte("created_at", from);
  if (to) orgQuery = orgQuery.lte("created_at", to);

  const { data: orgs, error: orgError } = await orgQuery;

  if (orgError) {
    const msg = orgError.message || "";
    if (
      msg.includes("attribution_source") ||
      msg.includes("does not exist") ||
      msg.includes("column")
    ) {
      return <MigrationRequired />;
    }
    return (
      <div className="text-sm text-red-600">
        Could not load workspaces: {orgError.message}
      </div>
    );
  }

  const baseOrgs = orgs ?? [];
  const orgIds = baseOrgs.map((o) => o.id);
  const emailByOrg = new Map<string, string | null>();

  if (orgIds.length > 0) {
    const { data: members } = await admin
      .from("org_members")
      .select("organization_id, user_id, role")
      .in("organization_id", orgIds)
      .in("role", ["ceo", "admin"]);
    const userIds = [...new Set((members ?? []).map((m) => m.user_id as string))];
    const emailByUser = new Map<string, string | null>();
    if (userIds.length > 0) {
      const { data: profiles } = await admin
        .from("profiles")
        .select("id, email")
        .in("id", userIds);
      for (const p of profiles ?? []) emailByUser.set(p.id, p.email ?? null);
    }
    for (const m of members ?? []) {
      const orgId = m.organization_id as string;
      const existing = emailByOrg.get(orgId);
      if (!existing || m.role === "ceo") {
        emailByOrg.set(orgId, emailByUser.get(m.user_id as string) ?? null);
      }
    }
  }

  const rows: TrafficRow[] = baseOrgs.map((o) => {
    const source =
      o.attribution_ref ||
      o.attribution_source ||
      "direct / unknown";
    const plan = (o.plan || "none").toLowerCase();
    const status = (o.billing_status || "").toLowerCase();
    const isPaid =
      ["starter", "pro", "business"].includes(plan) &&
      status === "active";
    return {
      id: o.id,
      name: o.name,
      slug: o.slug,
      created_at: o.created_at,
      plan: o.plan,
      billing_status: o.billing_status,
      billing_provider: o.billing_provider,
      source,
      medium: o.attribution_medium,
      campaign: o.attribution_campaign,
      content: o.attribution_content,
      ref: o.attribution_ref,
      landing: o.attribution_landing,
      referrer: o.attribution_referrer,
      owner_email: emailByOrg.get(o.id) ?? null,
      is_paid: isPaid,
    };
  });

  const filtered =
    sourceFilter === "all"
      ? rows
      : rows.filter((r) => r.source === sourceFilter || r.ref === sourceFilter);

  let visitSummaries: VisitSummary[] = [];
  const { data: visits, error: visitError } = await admin
    .from("traffic_visits")
    .select("source, ref, visitor_id")
    .order("created_at", { ascending: false })
    .limit(5000);

  if (!visitError && visits) {
    const map = new Map<string, Set<string>>();
    for (const v of visits) {
      const key = v.ref || v.source || "direct / unknown";
      if (!map.has(key)) map.set(key, new Set());
      map.get(key)!.add(v.visitor_id as string);
    }
    visitSummaries = Array.from(map.entries())
      .map(([source, set]) => ({ source, visits: set.size }))
      .sort((a, b) => b.visits - a.visits);
  }

  const sources = Array.from(new Set(rows.map((r) => r.source))).sort();

  return (
    <TrafficSourcesClient
      rows={filtered}
      allRows={rows}
      visitSummaries={visitSummaries}
      sources={sources}
      from={from}
      to={to}
      sourceFilter={sourceFilter}
    />
  );
}
