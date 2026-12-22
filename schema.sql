create table public.experiments (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 250000)
);
alter table public.experiments enable row level security;
revoke all on public.experiments from anon, authenticated;
grant select, insert, delete on public.experiments to authenticated;
create policy own_reads on public.experiments for select to authenticated using (auth.uid() = owner_id);
create policy own_writes on public.experiments for insert to authenticated with check (auth.uid() = owner_id);
create policy own_deletes on public.experiments for delete to authenticated using (auth.uid() = owner_id);
create index experiments_history on public.experiments(owner_id,created_at desc);
