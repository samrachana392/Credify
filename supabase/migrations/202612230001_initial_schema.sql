create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key,
  email text,
  role text not null default 'applicant' check (role in ('applicant','bank_officer')),
  full_name text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.applicant_details (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  full_name text not null,
  date_of_birth date not null,
  phone text not null,
  address text not null,
  district text not null,
  citizenship_number text not null,
  additional_identity_info text,
  status text not null default 'Not Submitted',
  correction_reason text,
  reviewed_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.identity_documents (
  id uuid primary key,
  user_id uuid not null,
  file_name text not null,
  mime_type text not null,
  file_size bigint not null,
  storage_bucket text not null,
  storage_path text not null,
  document_type text not null default 'identity',
  created_at timestamptz not null default now()
);

create table if not exists public.financial_profiles (
  id uuid primary key,
  user_id uuid not null unique,
  employment_type text not null,
  occupation text not null,
  business_or_employer_name text,
  income_pattern text not null check (income_pattern in ('regular','seasonal','irregular')),
  income_history_months integer not null check (income_history_months >= 0),
  income_stability_description text,
  average_monthly_income numeric(14,2) not null check (average_monthly_income >= 0),
  monthly_household_expenses numeric(14,2) not null check (monthly_household_expenses >= 0),
  existing_monthly_loan_installments numeric(14,2) not null check (existing_monthly_loan_installments >= 0),
  savings_balance numeric(14,2) not null check (savings_balance >= 0),
  number_of_dependents integer not null check (number_of_dependents >= 0),
  status text not null default 'Draft',
  version integer not null default 1,
  correction_reason text,
  reviewed_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.financial_income_sources (
  id uuid primary key,
  user_id uuid not null,
  profile_id uuid not null,
  source_type text not null,
  description text,
  estimated_amount numeric(14,2) not null check (estimated_amount >= 0),
  amount_period text not null,
  frequency text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.financial_profile_documents (
  id uuid primary key,
  user_id uuid not null,
  profile_id uuid,
  file_name text not null,
  mime_type text not null,
  file_size bigint not null,
  storage_bucket text not null,
  storage_path text not null,
  document_type text not null default 'financial',
  created_at timestamptz not null default now()
);

create table if not exists public.loan_applications (
  id uuid primary key,
  user_id uuid not null,
  financial_profile_id uuid not null,
  requested_amount numeric(14,2) not null check (requested_amount > 0),
  financing_purpose text not null,
  requested_tenure_months integer not null check (requested_tenure_months > 0),
  additional_information text,
  financial_snapshot jsonb not null,
  status text not null default 'Submitted',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.loan_documents (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null,
  user_id uuid not null,
  file_name text not null,
  mime_type text not null,
  file_size bigint not null,
  storage_bucket text not null,
  storage_path text not null,
  created_at timestamptz not null default now()
);

create index if not exists applicant_details_status_idx on public.applicant_details(status);
create index if not exists financial_profiles_status_idx on public.financial_profiles(status);
create index if not exists financial_income_sources_profile_idx on public.financial_income_sources(profile_id);
create index if not exists loan_applications_status_idx on public.loan_applications(status);
create index if not exists loan_applications_user_idx on public.loan_applications(user_id);

alter table public.profiles enable row level security;
alter table public.applicant_details enable row level security;
alter table public.identity_documents enable row level security;
alter table public.financial_profiles enable row level security;
alter table public.financial_income_sources enable row level security;
alter table public.financial_profile_documents enable row level security;
alter table public.loan_applications enable row level security;
alter table public.loan_documents enable row level security;

create policy "users own profile" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "users own kyc" on public.applicant_details for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "users own identity documents" on public.identity_documents for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "users own financial profile" on public.financial_profiles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "users own income sources" on public.financial_income_sources for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "users own financial documents" on public.financial_profile_documents for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "users own applications" on public.loan_applications for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "users own loan documents" on public.loan_documents for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Bank officers need a service role backend; RLS remains strict for browser sessions.

insert into storage.buckets (id, name, public)
values ('credify-documents', 'credify-documents', false)
on conflict (id) do update set public = false;
