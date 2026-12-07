import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

export const ATTR_COOKIE = "jns_attr";
export const VISITOR_COOKIE = "jns_vid";
export const ATTR_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export type Attribution = {
  source: string | null;
  medium: string | null;
  campaign: string | null;
  content: string | null;
  ref: string | null;
  referrer: string | null;
  landing: string | null;
  ts: string | null;
};

const UNKNOWN = "direct / unknown";

export function parseAttributionCookie(raw: string | undefined | null): Attribution | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(decodeURIComponent(raw));
    if (typeof data !== "object" || data === null) return null;
    return {
      source: clean(data.source),
      medium: clean(data.medium),
      campaign: clean(data.campaign),
      content: clean(data.content),
      ref: clean(data.ref),
      referrer: clean(data.referrer),
      landing: clean(data.landing),
      ts: clean(data.ts),
    };
  } catch {
    return null;
  }
}

function clean(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim().slice(0, 300);
  return s || null;
}

export function displaySource(attr: Partial<Attribution> | null | undefined): string {
  if (!attr) return UNKNOWN;
  if (attr.ref) return attr.ref;
  if (attr.source) return attr.source;
  if (attr.referrer) {
    try {
      const host = new URL(attr.referrer).hostname.replace(/^www\./, "");
      return host || UNKNOWN;
    } catch {
      return attr.referrer.slice(0, 60);
    }
  }
  return UNKNOWN;
}

/**
 * Apply first-touch attribution to a newly created organization.
 * Never overwrites if attribution_source or attribution_ref is already set.
 * Safe to call from any server action that just created a workspace.
 */
export async function applyAttributionIfMissing(organizationId: string): Promise<void> {
  try {
    const jar = await cookies();
    const raw = jar.get(ATTR_COOKIE)?.value;
    const attr = parseAttributionCookie(raw);
    if (!attr) return;

    const admin = createAdminClient();
    const { data: existing } = await admin
      .from("organizations")
      .select("attribution_source, attribution_ref")
      .eq("id", organizationId)
      .maybeSingle();

    if (!existing) return;
    if (existing.attribution_source || existing.attribution_ref) return;

    const source = displaySource(attr);

    await admin
      .from("organizations")
      .update({
        attribution_source: source === UNKNOWN ? null : source,
        attribution_medium: attr.medium,
        attribution_campaign: attr.campaign,
        attribution_content: attr.content,
        attribution_ref: attr.ref,
        attribution_referrer: attr.referrer,
        attribution_landing: attr.landing,
        attribution_at: attr.ts || new Date().toISOString(),
      })
      .eq("id", organizationId);
  } catch (err) {
    console.error("[attribution] apply failed", organizationId, err);
  }
}
