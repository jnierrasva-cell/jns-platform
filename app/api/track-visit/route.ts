import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

const VISITOR_COOKIE = "jns_vid";
const VISITOR_MAX_AGE = 60 * 60 * 24 * 365;

function randomId() {
  return crypto.randomUUID();
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const jar = request.cookies;
    let visitorId = jar.get(VISITOR_COOKIE)?.value;
    const isNew = !visitorId;
    if (!visitorId) visitorId = randomId();

    const admin = createAdminClient();
    await admin.from("traffic_visits").insert({
      visitor_id: visitorId,
      source: clean(body.source),
      medium: clean(body.medium),
      campaign: clean(body.campaign),
      content: clean(body.content),
      ref: clean(body.ref),
      referrer: clean(body.referrer),
      landing: clean(body.landing),
    });

    const res = NextResponse.json({ ok: true });
    if (isNew) {
      res.cookies.set(VISITOR_COOKIE, visitorId, {
        path: "/",
        maxAge: VISITOR_MAX_AGE,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        httpOnly: true,
      });
    }
    return res;
  } catch (err) {
    console.error("[track-visit]", err);
    return NextResponse.json({ ok: false }, { status: 200 }); // never fail the page
  }
}

function clean(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim().slice(0, 500);
  return s || null;
}
