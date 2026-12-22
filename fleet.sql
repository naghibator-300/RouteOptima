begin;
-- One active dispatch per owner. Drivers only use narrow RPCs.
create table public.live_fleets (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
 started timestamptz not null default now(),
 rev integer not null default 0,
 snapshot jsonb not null check (octet_length(snapshot::text)<4000000),
 vans jsonb not null check (jsonb_typeof(vans)='array' and jsonb_array_length(vans) between 1 and 6 and octet_length(vans::text)<150000),
 members jsonb not null default '{}',
 failed integer
);
alter table public.live_fleets enable row level security;
revoke all on public.live_fleets from public,anon,authenticated;
grant select,insert(snapshot,vans),delete on public.live_fleets to authenticated;
grant update(snapshot,vans,rev) on public.live_fleets to authenticated;
create policy manage_fleet on public.live_fleets for all to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create index live_van_members on public.live_fleets using gin(members);

create function public.driver_tasks() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('trip',f.id,'van',n-1,'tasks',v->'tasks','done',v->'done','broken',f.failed=n-1,'started',f.started,'estimated',f.snapshot#>'{plan,rescue,estimated}') order by f.started desc),'[]'::jsonb)
 from public.live_fleets f cross join lateral jsonb_array_elements(f.vans) with ordinality as a(v,n)
 where f.members ? auth.uid()::text and (f.members->>auth.uid()::text)::int=n-1
$$;
create function public.drive(action text,trip uuid default null,van integer default null,token uuid default null,expected integer default null,lat float8 default null,lng float8 default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare f public.live_fleets; v jsonb; task jsonb; n integer;
begin
 if auth.uid() is null then raise exception 'Sign in first'; end if;
 if action='join' then
  select * into f from public.live_fleets where vans @> jsonb_build_array(jsonb_build_object('code',token)) and started>now()-interval '24 hours' limit 1 for update;
  if f.id is null or token is null then raise exception 'Invalid or expired code'; end if;
  select (ord-1)::int into van from jsonb_array_elements(f.vans) with ordinality a(item,ord) where item->>'code'=token::text limit 1;
 else
  select * into f from public.live_fleets where id=trip for update;
 end if;
 if f.id is null or van is null or van<0 or van>=jsonb_array_length(f.vans) then raise exception 'Assignment ended'; end if;
 v:=f.vans->van;
 if action='join' then
  if v->>'driver' is not null or f.members ? auth.uid()::text then raise exception 'Already assigned'; end if;
  v:=(v-'code')||jsonb_build_object('driver',true);
  f.members:=f.members||jsonb_build_object(auth.uid()::text,van);
 else
  if (f.members->>auth.uid()::text)::int is distinct from van then raise exception 'Assignment unavailable'; end if;
  if f.failed=van then raise exception 'Van disabled'; end if;
  n:=(v->>'done')::int;
  task:=v->'tasks'->n;
  if action='position' then
   if lat is null or lng is null or lat not between 46.9 and 47.15 or lng not between 28.65 and 29.04 then raise exception 'Location outside Chișinău'; end if;
   v:=v||jsonb_build_object('pt',jsonb_build_array(lat,lng),'gps',true);
  elsif action='finish' then
   if task is null or expected is null or (task->>'id')::int is distinct from expected then raise exception 'Route changed. Refresh and try again'; end if;
   v:=v||jsonb_build_object('done',n+1,'pt',task->'pt','gps',false);
  elsif action='break' then
   if f.failed is not null or task is null then raise exception 'No pending deliveries or another incident is already open'; end if;
   f.failed:=van;
  else raise exception 'Invalid action';
  end if;
 end if;
 v:=v||jsonb_build_object('updated',now());
 update public.live_fleets set rev=rev+1,members=f.members,failed=f.failed,vans=jsonb_set(f.vans,array[van::text],v) where id=f.id;
 return true;
end $$;
revoke all on function public.driver_tasks(), public.drive(text,uuid,integer,uuid,integer,float8,float8) from public, anon;
grant execute on function public.driver_tasks(), public.drive(text,uuid,integer,uuid,integer,float8,float8) to authenticated;

create table public.field_trials(
 id uuid primary key default gen_random_uuid(),owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),data jsonb not null check (octet_length(data::text)<10000)
);
alter table public.field_trials enable row level security;
revoke all on public.field_trials from public,anon,authenticated;
grant select,insert,delete on public.field_trials to authenticated;
create policy own_trials on public.field_trials for all to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create index field_trials_owner on public.field_trials(owner_id,created_at desc);
create schema routeoptima_internal;
revoke all on schema routeoptima_internal from public,anon;
grant usage on schema routeoptima_internal to authenticated;
alter function public.drive(text,uuid,integer,uuid,integer,float8,float8) set schema routeoptima_internal;
alter function public.driver_tasks() set schema routeoptima_internal;
create function public.drive(action text,trip uuid default null,van integer default null,token uuid default null,expected integer default null,lat float8 default null,lng float8 default null)
returns boolean language sql security invoker set search_path='' as $$
 select routeoptima_internal.drive($1,$2,$3,$4,$5,$6,$7)
$$;
create function public.driver_tasks() returns jsonb language sql stable security invoker set search_path='' as $$
 select routeoptima_internal.driver_tasks()
$$;
revoke all on function public.driver_tasks(),public.drive(text,uuid,integer,uuid,integer,float8,float8) from public,anon;
grant execute on function public.driver_tasks(),public.drive(text,uuid,integer,uuid,integer,float8,float8) to authenticated;
commit;
