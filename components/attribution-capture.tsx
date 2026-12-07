"use client";

import { useEffect } from "react";

const ATTR_COOKIE = "jns_attr";
const ATTR_MAX_AGE = 60 * 60 * 24 * 30;
const LS_KEY = "jns_attr";

type Attr = {
  source: string | null;
  medium: string | null;
  campaign: string | null;
  content: string | null;
  ref: string | null;
  referrer: string | null;
  landing: string | null;
  ts: string;
};

function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function setCookie(name: string, value: string, maxAge: number) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

export function AttributionCapture() {
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const utmSource = params.get("utm_source");
      const utmMedium = params.get("utm_medium");
      const utmCampaign = params.get("utm_campaign");
      const utmContent = params.get("utm_content");
      const ref = params.get("ref");
      const referrer = document.referrer || null;
      const landing = window.location.pathname + window.location.search;

      const hasSignal = utmSource || utmMedium || utmCampaign || utmContent || ref || referrer;

      // First-touch only
      const existingCookie = getCookie(ATTR_COOKIE);
      const existingLs = localStorage.getItem(LS_KEY);
      if (existingCookie || existingLs) return;

      if (!hasSignal) return;

      const attr: Attr = {
        source: utmSource,
        medium: utmMedium,
        campaign: utmCampaign,
        content: utmContent,
        ref,
        referrer,
        landing,
        ts: new Date().toISOString(),
      };

      const json = JSON.stringify(attr);
      setCookie(ATTR_COOKIE, json, ATTR_MAX_AGE);
      localStorage.setItem(LS_KEY, json);

      // Lightweight anonymous visit log (no PII)
      fetch("/api/track-visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: attr.source,
          medium: attr.medium,
          campaign: attr.campaign,
          content: attr.content,
          ref: attr.ref,
          referrer: attr.referrer,
          landing: attr.landing,
        }),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // ignore storage / network failures
    }
  }, []);

  return null;
}
