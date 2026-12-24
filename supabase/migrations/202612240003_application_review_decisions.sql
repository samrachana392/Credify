alter table public.loan_applications
  add column if not exists decision_reason text,
  add column if not exists reviewed_by uuid,
  add column if not exists reviewed_at timestamptz;
