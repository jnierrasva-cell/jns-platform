-- =============================================================================
-- JNS System — Financials AR + income categories (upgrade)
-- Run in Supabase SQL Editor. Safe to re-run.
-- =============================================================================

-- Income categories, partial collections, reference, due date, invoice link
ALTER TABLE public.financial_income_logs
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'other',
  ADD COLUMN IF NOT EXISTS amount_collected numeric(14, 2),
  ADD COLUMN IF NOT EXISTS reference text,
  ADD COLUMN IF NOT EXISTS due_date date,
  ADD COLUMN IF NOT EXISTS invoice_id uuid;

DO $$
BEGIN
  ALTER TABLE public.financial_income_logs
    DROP CONSTRAINT IF EXISTS financial_income_logs_category_check;
  ALTER TABLE public.financial_income_logs
    ADD CONSTRAINT financial_income_logs_category_check
    CHECK (category IN ('membership', 'session', 'retainer', 'retail', 'other'));
EXCEPTION WHEN others THEN
  NULL;
END $$;

UPDATE public.financial_income_logs
SET amount_collected = amount
WHERE amount_collected IS NULL AND status = 'paid';

UPDATE public.financial_income_logs
SET amount_collected = 0
WHERE amount_collected IS NULL;

-- Receivables (money owed to the workspace)
CREATE TABLE IF NOT EXISTS public.financial_receivables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations (id) ON DELETE CASCADE,
  contact_id uuid REFERENCES public.contacts (id) ON DELETE SET NULL,
  booking_id uuid REFERENCES public.bookings (id) ON DELETE SET NULL,
  invoice_number text NOT NULL,
  description text NOT NULL,
  category text NOT NULL DEFAULT 'other'
    CHECK (category IN ('membership', 'session', 'retainer', 'retail', 'other')),
  amount numeric(14, 2) NOT NULL DEFAULT 0,
  amount_collected numeric(14, 2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('draft', 'open', 'partial', 'paid', 'void')),
  issued_date date NOT NULL DEFAULT CURRENT_DATE,
  due_date date NOT NULL DEFAULT CURRENT_DATE,
  period_month text NOT NULL,
  payment_method text,
  reference text,
  notes text,
  income_log_id uuid REFERENCES public.financial_income_logs (id) ON DELETE SET NULL,
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, invoice_number)
);

CREATE INDEX IF NOT EXISTS financial_receivables_org_period_idx
  ON public.financial_receivables (organization_id, period_month);

CREATE INDEX IF NOT EXISTS financial_receivables_org_status_idx
  ON public.financial_receivables (organization_id, status);

DROP TRIGGER IF EXISTS financial_receivables_updated_at ON public.financial_receivables;
CREATE TRIGGER financial_receivables_updated_at
  BEFORE UPDATE ON public.financial_receivables
  FOR EACH ROW
  EXECUTE FUNCTION public.set_financial_updated_at();

ALTER TABLE public.financial_receivables ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS financial_receivables_select ON public.financial_receivables;
CREATE POLICY financial_receivables_select ON public.financial_receivables
  FOR SELECT
  USING (public.has_financial_access(organization_id, 'view'));

DROP POLICY IF EXISTS financial_receivables_write ON public.financial_receivables;
CREATE POLICY financial_receivables_write ON public.financial_receivables
  FOR ALL
  USING (public.has_financial_access(organization_id, 'edit'))
  WITH CHECK (public.has_financial_access(organization_id, 'edit'));

-- Optional payable method / notes (ignored if already present)
ALTER TABLE public.financial_monthly_entries
  ADD COLUMN IF NOT EXISTS payment_method text,
  ADD COLUMN IF NOT EXISTS notes text;
