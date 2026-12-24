create table if not exists public.agent_assessments (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null,
  requested_by uuid not null,
  status text not null check (status in ('running', 'completed', 'completed_with_errors', 'failed')),
  results jsonb not null default '{}'::jsonb,
  error_summary text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists agent_assessments_application_created_idx
  on public.agent_assessments(application_id, created_at desc);

create unique index if not exists agent_assessments_one_running_per_application_idx
  on public.agent_assessments(application_id)
  where status = 'running';

alter table public.agent_assessments enable row level security;
