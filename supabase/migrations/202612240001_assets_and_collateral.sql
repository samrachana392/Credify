create table if not exists public.financial_assets (
  id uuid primary key,
  user_id uuid not null,
  profile_id uuid not null,
  asset_type text not null check (asset_type in ('land','house','vehicle','equipment','other')),
  description text,
  ownership_status text not null check (ownership_status in ('sole','shared','family','leased','other')),
  location text not null,
  property_identifier text,
  estimated_market_value numeric(14,2) not null check (estimated_market_value >= 0),
  already_pledged boolean not null default false,
  pledged_details text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.financial_profile_documents
  add column if not exists asset_id uuid;

alter table public.loan_applications
  add column if not exists selected_collateral_asset_ids uuid[] not null default '{}';

create index if not exists financial_assets_user_profile_idx
  on public.financial_assets(user_id, profile_id);
create index if not exists financial_profile_documents_asset_idx
  on public.financial_profile_documents(asset_id);

alter table public.financial_assets enable row level security;

create policy "users own financial assets"
  on public.financial_assets
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
