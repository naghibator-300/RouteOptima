begin;
create table if not exists public.experiments (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 250000)
);
alter table public.experiments enable row level security;
revoke all on public.experiments from anon, authenticated;
grant select, insert, delete on public.experiments to authenticated;
drop policy if exists own_reads on public.experiments;
create policy own_reads on public.experiments for select to authenticated using (auth.uid() = owner_id);
drop policy if exists own_writes on public.experiments;
create policy own_writes on public.experiments for insert to authenticated with check (auth.uid() = owner_id);
drop policy if exists own_deletes on public.experiments;
create policy own_deletes on public.experiments for delete to authenticated using (auth.uid() = owner_id);
create index if not exists experiments_history on public.experiments(owner_id,created_at desc);

create table if not exists public.dispatch_plans (
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 plan_id bigint not null,
 payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 4000000),
 primary key(owner_id,plan_id)
);
alter table public.dispatch_plans enable row level security;
revoke all on public.dispatch_plans from anon, authenticated;
grant select, insert, delete on public.dispatch_plans to authenticated;
drop policy if exists own_reads on public.dispatch_plans;
create policy own_reads on public.dispatch_plans for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists own_writes on public.dispatch_plans;
create policy own_writes on public.dispatch_plans for insert to authenticated with check ((select auth.uid()) = owner_id);
drop policy if exists own_deletes on public.dispatch_plans;
create policy own_deletes on public.dispatch_plans for delete to authenticated using ((select auth.uid()) = owner_id);
commit;
