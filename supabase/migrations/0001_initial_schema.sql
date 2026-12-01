-- OpsPilot Initial PostgreSQL Schema & Row Level Security
-- Target: Supabase PostgreSQL

create extension if not exists pgcrypto;

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role text not null default 'operator' check (role in ('admin', 'analyst', 'operator')),
  created_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles (role);

-- Auto-create profile when an auth user is created (supports metadata role or defaults to operator)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
  resolved_name text;
begin
  requested_role := coalesce(new.raw_user_meta_data->>'role', 'operator');
  if requested_role not in ('admin', 'analyst', 'operator') then
    requested_role := 'operator';
  end if;

  resolved_name := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    split_part(coalesce(new.email, 'user@opspilot.demo'), '@', 1)
  );

  insert into public.profiles (id, full_name, email, role)
  values (new.id, resolved_name, coalesce(new.email, ''), requested_role)
  on conflict (id) do update
    set full_name = excluded.full_name,
        email = excluded.email;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helper function for RLS role checks
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

-- 2. TRANSACTIONS
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  transaction_reference text not null unique,
  customer_reference text not null,
  amount numeric(14, 2) not null check (amount > 0),
  currency text not null default 'INR',
  status text not null check (status in ('success', 'failed', 'pending')),
  payment_method text not null check (payment_method in ('upi', 'card', 'netbanking', 'wallet')),
  failure_reason text null,
  retry_count integer not null default 0 check (retry_count >= 0),
  last_retry_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_transactions_created_at on public.transactions (created_at desc);
create index if not exists idx_transactions_status_created on public.transactions (status, created_at desc);
create index if not exists idx_transactions_failure_reason on public.transactions (failure_reason) where status = 'failed';
create index if not exists idx_transactions_amount on public.transactions (amount desc);
create index if not exists idx_transactions_method on public.transactions (payment_method);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_transactions_updated_at on public.transactions;
create trigger trg_transactions_updated_at
  before update on public.transactions
  for each row execute function public.touch_updated_at();

-- 3. WORKFLOWS
create table if not exists public.workflows (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  original_instruction text not null,
  intent text not null,
  status text not null check (
    status in ('pending', 'running', 'completed', 'failed', 'waiting_for_approval', 'cancelled')
  ),
  ai_source text not null default 'gemini' check (ai_source in ('gemini', 'deterministic_fallback')),
  execution_plan jsonb not null,
  result_summary jsonb null,
  created_at timestamptz not null default now(),
  completed_at timestamptz null
);

create index if not exists idx_workflows_user_created on public.workflows (user_id, created_at desc);
create index if not exists idx_workflows_status_created on public.workflows (status, created_at desc);

-- 4. WORKFLOW_STEPS
create table if not exists public.workflow_steps (
  id uuid primary key default gen_random_uuid(),
  workflow_id uuid not null references public.workflows(id) on delete cascade,
  step_order integer not null,
  node_type text not null check (
    node_type in (
      'start',
      'fetch_data',
      'filter_data',
      'analyze_data',
      'generate_report',
      'approval',
      'execute',
      'verify',
      'end'
    )
  ),
  step_name text not null,
  action_name text not null,
  parameters jsonb not null default '{}'::jsonb,
  status text not null check (
    status in ('pending', 'running', 'completed', 'failed', 'waiting_for_approval', 'cancelled')
  ),
  output jsonb null,
  error_message text null,
  started_at timestamptz null,
  completed_at timestamptz null
);

create index if not exists idx_workflow_steps_wf_order on public.workflow_steps (workflow_id, step_order asc);

-- 5. APPROVALS
create table if not exists public.approvals (
  id uuid primary key default gen_random_uuid(),
  workflow_id uuid not null unique references public.workflows(id) on delete cascade,
  requested_by uuid not null references public.profiles(id) on delete restrict,
  approved_by uuid null references public.profiles(id) on delete restrict,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  decision_reason text null,
  preview_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  decided_at timestamptz null,
  constraint chk_separate_approver check (approved_by is null or approved_by <> requested_by)
);

create index if not exists idx_approvals_status_created on public.approvals (status, created_at desc);

-- 6. AUDIT_LOGS
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  workflow_id uuid null references public.workflows(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id text not null,
  outcome text not null check (outcome in ('success', 'failure', 'denied', 'pending')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created on public.audit_logs (created_at desc);
create index if not exists idx_audit_logs_user_created on public.audit_logs (user_id, created_at desc);
create index if not exists idx_audit_logs_action on public.audit_logs (action);
create index if not exists idx_audit_logs_outcome on public.audit_logs (outcome);

-- 7. IDEMPOTENCY_KEYS
create table if not exists public.idempotency_keys (
  key text primary key,
  workflow_id uuid not null references public.workflows(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  response_payload jsonb null,
  created_at timestamptz not null default now()
);

-- ==========================================
-- ROW LEVEL SECURITY (RLS)
-- ==========================================

alter table public.profiles enable row level security;
alter table public.transactions enable row level security;
alter table public.workflows enable row level security;
alter table public.workflow_steps enable row level security;
alter table public.approvals enable row level security;
alter table public.audit_logs enable row level security;
alter table public.idempotency_keys enable row level security;

-- PROFILES: Authenticated users can view profiles; only admins can update roles via server/RLS
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin"
  on public.profiles for update
  to authenticated
  using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

-- TRANSACTIONS: Authenticated operational roles can read; mutations are server-only (service role)
drop policy if exists "transactions_select_authenticated" on public.transactions;
create policy "transactions_select_authenticated"
  on public.transactions for select
  to authenticated
  using (public.current_user_role() in ('admin', 'analyst', 'operator'));

-- WORKFLOWS: Users read own workflows; admins read all
drop policy if exists "workflows_select_own_or_admin" on public.workflows;
create policy "workflows_select_own_or_admin"
  on public.workflows for select
  to authenticated
  using (user_id = auth.uid() or public.current_user_role() = 'admin');

-- WORKFLOW_STEPS: Inherits visibility from parent workflow
drop policy if exists "workflow_steps_select_own_or_admin" on public.workflow_steps;
create policy "workflow_steps_select_own_or_admin"
  on public.workflow_steps for select
  to authenticated
  using (
    exists (
      select 1 from public.workflows w
      where w.id = workflow_steps.workflow_id
        and (w.user_id = auth.uid() or public.current_user_role() = 'admin')
    )
  );

-- APPROVALS: Requesters read own approvals; admins read all
drop policy if exists "approvals_select_requester_or_admin" on public.approvals;
create policy "approvals_select_requester_or_admin"
  on public.approvals for select
  to authenticated
  using (requested_by = auth.uid() or public.current_user_role() = 'admin');

-- AUDIT_LOGS: Admins read all; others read logs tied to their own user_id. No browser write policies.
drop policy if exists "audit_logs_select_own_or_admin" on public.audit_logs;
create policy "audit_logs_select_own_or_admin"
  on public.audit_logs for select
  to authenticated
  using (user_id = auth.uid() or public.current_user_role() = 'admin');

-- ==========================================
-- PRIVILEGE GRANTS (Least Privilege + RLS)
-- ==========================================
grant usage on schema public to anon, authenticated, service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to authenticated, service_role;

grant select on public.profiles to authenticated;
grant update (role, full_name) on public.profiles to authenticated;
grant select on public.transactions to authenticated;
grant select on public.workflows to authenticated;
grant select on public.workflow_steps to authenticated;
grant select on public.approvals to authenticated;
grant select on public.audit_logs to authenticated;

revoke all on public.idempotency_keys from anon, authenticated;
revoke insert, update, delete on public.audit_logs from anon, authenticated;
revoke insert, update, delete on public.transactions from anon, authenticated;
revoke insert, update, delete on public.workflows from anon, authenticated;
revoke insert, update, delete on public.workflow_steps from anon, authenticated;
revoke insert, update, delete on public.approvals from anon, authenticated;
