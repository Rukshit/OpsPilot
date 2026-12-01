-- Grant table/schema privileges while keeping Row Level Security strictly enforced.
-- Note: service_role bypasses RLS by design for trusted server-side Route Handlers;
-- authenticated browser clients remain bound by RLS AND receive read-only grants on operational tables.

grant usage on schema public to anon, authenticated, service_role;

grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
grant execute on all functions in schema public to authenticated, service_role;

-- Authenticated role: read-only on operational tables (RLS still restricts row visibility)
grant select on public.profiles to authenticated;
grant update (role, full_name) on public.profiles to authenticated;
grant select on public.transactions to authenticated;
grant select on public.workflows to authenticated;
grant select on public.workflow_steps to authenticated;
grant select on public.approvals to authenticated;
grant select on public.audit_logs to authenticated;

-- Explicitly revoke any accidental anon/authenticated write grants on protected tables
revoke all on public.idempotency_keys from anon, authenticated;
revoke insert, update, delete on public.audit_logs from anon, authenticated;
revoke insert, update, delete on public.transactions from anon, authenticated;
revoke insert, update, delete on public.workflows from anon, authenticated;
revoke insert, update, delete on public.workflow_steps from anon, authenticated;
revoke insert, update, delete on public.approvals from anon, authenticated;
