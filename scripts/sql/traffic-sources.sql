-- Traffic Sources (JNS Admin only)
-- Run in Supabase SQL editor.
-- Attribution is first-touch, never overwritten once set.
-- No IP or extra PII stored.

ALTER TABLE organizations
  ADD COLUMN IF NOT EXISTS attribution_source text,
  ADD COLUMN IF NOT EXISTS attribution_medium text,
  ADD COLUMN IF NOT EXISTS attribution_campaign text,
  ADD COLUMN IF NOT EXISTS attribution_content text,
  ADD COLUMN IF NOT EXISTS attribution_ref text,
  ADD COLUMN IF NOT EXISTS attribution_referrer text,
  ADD COLUMN IF NOT EXISTS attribution_landing text,
  ADD COLUMN IF NOT EXISTS attribution_at timestamptz;

COMMENT ON COLUMN organizations.attribution_source IS 'First-touch traffic source (utm_source / ref / referrer). Admin-only.';
COMMENT ON COLUMN organizations.attribution_ref IS 'Simple ?ref= value from first visit.';

CREATE TABLE IF NOT EXISTS traffic_visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_id text NOT NULL,
  source text,
  medium text,
  campaign text,
  content text,
  ref text,
  referrer text,
  landing text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS traffic_visits_created_at_idx ON traffic_visits (created_at DESC);
CREATE INDEX IF NOT EXISTS traffic_visits_source_idx ON traffic_visits (source);
CREATE INDEX IF NOT EXISTS traffic_visits_visitor_idx ON traffic_visits (visitor_id);

-- Service role only. No public policies.
ALTER TABLE traffic_visits ENABLE ROW LEVEL SECURITY;
