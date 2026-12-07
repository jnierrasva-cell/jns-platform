"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

async function requirePlatformAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "super_admin") {
    throw new Error("Not authorized");
  }
  return { user };
}

export async function exportTrafficCsv(filters: {
  from?: string | null;
  to?: string | null;
  source?: string | null;
}): Promise<{ ok: true; csv: string } | { ok: false; error: string }> {
  try {
    await requirePlatformAdmin();
    const admin = createAdminClient();

    let query = admin
      .from("organizations")
      .select(
        "id, name, slug, created_at, plan, billing_status, billing_provider, attribution_source, attribution_medium, attribution_campaign, attribution_content, attribution_ref, attribution_referrer, attribution_landing, attribution_at",
      )
      .order("created_at", { ascending: false });

    if (filters.from) query = query.gte("created_at", filters.from);
    if (filters.to) query = query.lte("created_at", filters.to);
    if (filters.source && filters.source !== "all") {
      query = query.or(
        `attribution_source.eq.${filters.source},attribution_ref.eq.${filters.source}`,
      );
    }

    const { data, error } = await query;
    if (error) return { ok: false, error: error.message };

    const rows = data ?? [];
    const header = [
      "created_at",
      "name",
      "slug",
      "owner_email",
      "source",
      "medium",
      "campaign",
      "content",
      "ref",
      "landing",
      "referrer",
      "plan",
      "billing_status",
    ];

    const orgIds = rows.map((r) => r.id);
    const emailByOrg = new Map<string, string | null>();
    if (orgIds.length > 0) {
      const { data: members } = await admin
        .from("org_members")
        .select("organization_id, user_id, role")
        .in("organization_id", orgIds)
        .in("role", ["ceo", "admin"]);
      const userIds = [...new Set((members ?? []).map((m) => m.user_id))];
      const emailByUser = new Map<string, string | null>();
      if (userIds.length > 0) {
        const { data: profiles } = await admin
          .from("profiles")
          .select("id, email")
          .in("id", userIds);
        for (const p of profiles ?? []) emailByUser.set(p.id, p.email);
      }
      for (const m of members ?? []) {
        const orgId = m.organization_id as string;
        if (!emailByOrg.has(orgId) || m.role === "ceo") {
          emailByOrg.set(orgId, emailByUser.get(m.user_id as string) ?? null);
        }
      }
    }

    const lines = [header.join(",")];
    for (const r of rows) {
      const source =
        r.attribution_ref ||
        r.attribution_source ||
        "direct / unknown";
      const cells = [
        r.created_at ?? "",
        r.name ?? "",
        r.slug ?? "",
        emailByOrg.get(r.id) ?? "",
        source,
        r.attribution_medium ?? "",
        r.attribution_campaign ?? "",
        r.attribution_content ?? "",
        r.attribution_ref ?? "",
        r.attribution_landing ?? "",
        r.attribution_referrer ?? "",
        r.plan ?? "",
        r.billing_status ?? "",
      ].map(escapeCsv);
      lines.push(cells.join(","));
    }

    return { ok: true, csv: lines.join("\n") };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Export failed",
    };
  }
}

function escapeCsv(v: string) {
  if (v.includes(",") || v.includes('"') || v.includes("\n")) {
    return `"${v.replace(/"/g, '""')}"`;
  }
  return v;
}
