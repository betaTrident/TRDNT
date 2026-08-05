-- Phase 1: audit_logs, pin_rate_limits, RLS, grants, auth bootstrap + JWT hook

-- ---------------------------------------------------------------------------
-- 1. audit_logs
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id             uuid primary key default gen_random_uuid(),
  table_name     text not null,
  record_pk      text,
  action         text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  old_values     jsonb,
  new_values     jsonb,
  changed_by_id  uuid references public.profiles(id) on delete set null,
  ip_address     text,
  user_agent     text,
  created_at     timestamptz not null default now()
);

create index audit_logs_table_record_idx on public.audit_logs (table_name, record_pk);
create index audit_logs_created_at_idx on public.audit_logs (created_at);

-- ---------------------------------------------------------------------------
-- 2. pin_rate_limits (service-role only; no authenticated policies)
-- ---------------------------------------------------------------------------
create table public.pin_rate_limits (
  key               text primary key,
  attempt_count     int not null default 0,
  window_started_at timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create trigger set_pin_rate_limits_updated_at
  before update on public.pin_rate_limits
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.audit_logs enable row level security;
alter table public.pin_rate_limits enable row level security;

-- profiles: select own OR admin/superadmin
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using (
    auth.uid() = id
    and deleted_at is null
  );

create policy "profiles_select_admin"
  on public.profiles
  for select
  to authenticated
  using (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    and deleted_at is null
  );

-- profiles: update own OR superadmin (USING + WITH CHECK)
create policy "profiles_update"
  on public.profiles
  for update
  to authenticated
  using (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) = 'superadmin'
    or auth.uid() = id
  )
  with check (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) = 'superadmin'
    or auth.uid() = id
  );

-- roles: select for authenticated; update superadmin only
create policy "roles_select"
  on public.roles
  for select
  to authenticated
  using (auth.uid() is not null);

create policy "roles_update_superadmin"
  on public.roles
  for update
  to authenticated
  using (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) = 'superadmin'
  )
  with check (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) = 'superadmin'
  );

-- permissions: select for authenticated
create policy "permissions_select"
  on public.permissions
  for select
  to authenticated
  using (auth.uid() is not null);

-- role_permissions: select for authenticated; superadmin all; admin insert staff only
create policy "role_permissions_select"
  on public.role_permissions
  for select
  to authenticated
  using (auth.uid() is not null);

create policy "role_permissions_all_superadmin"
  on public.role_permissions
  for all
  to authenticated
  using (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) = 'superadmin'
  )
  with check (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) = 'superadmin'
  );

create policy "role_permissions_insert_admin"
  on public.role_permissions
  for insert
  to authenticated
  with check (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) = 'admin'
    and role_id = (select id from public.roles where name = 'staff')
  );

-- audit_logs: select admin/superadmin or system:audit permission; no write policies
create policy "audit_logs_select"
  on public.audit_logs
  for select
  to authenticated
  using (
    coalesce(
      auth.jwt()->>'user_role',
      auth.jwt()->'app_metadata'->>'user_role',
      ''
    ) in ('admin', 'superadmin')
    or 'system:audit' = any (
      array(
        select jsonb_array_elements_text(
          coalesce(auth.jwt()->'app_metadata'->'permissions', '[]'::jsonb)
        )
      )
    )
  );

-- pin_rate_limits: RLS enabled, no authenticated policies (service_role bypasses)

-- ---------------------------------------------------------------------------
-- 4. GRANTS (Data API)
-- ---------------------------------------------------------------------------
grant select, insert, update, delete on table public.profiles to authenticated;
grant select, update on table public.roles to authenticated;
grant select on table public.permissions to authenticated;
grant select, insert, update, delete on table public.role_permissions to authenticated;
grant select on table public.audit_logs to authenticated;

grant all on table public.audit_logs to service_role;
grant all on table public.pin_rate_limits to service_role;

-- ---------------------------------------------------------------------------
-- 5. Profile bootstrap on auth.users AFTER INSERT
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  _staff_role_id uuid;
begin
  select id into _staff_role_id
  from public.roles
  where name = 'staff'
  limit 1;

  insert into public.profiles (id, email, role, role_id, first_name, last_name)
  values (
    new.id,
    coalesce(new.email, ''),
    'staff',
    _staff_role_id,
    coalesce(new.raw_user_meta_data->>'first_name', ''),
    coalesce(new.raw_user_meta_data->>'last_name', '')
  );

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;
grant execute on function public.handle_new_user() to supabase_auth_admin;
grant execute on function public.handle_new_user() to postgres;
grant execute on function public.handle_new_user() to service_role;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 6. Custom access token hook (user_role claim + app_metadata for client)
-- ---------------------------------------------------------------------------
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  _role  text;
  _perms text[];
begin
  select p.role,
    case p.role
      when 'superadmin' then array(select module || ':' || action from public.permissions)
      when 'admin' then array[
        'products:read','products:write','products:delete','products:pricing','products:cost',
        'tax_rates:read','tax_rates:write','inventory:read','inventory:adjust',
        'pos:sell','pos:void','returns:create','returns:approve','receipts:read','receipts:issue',
        'customers:read','customers:write','reports:read','reports:export',
        'settings:read','settings:write','users:read','users:create','users:update',
        'users:deactivate','users:reset_password','roles:read','roles:update_permissions'
      ]
      else array(
        select rp.permission_key from public.role_permissions rp where rp.role_id = p.role_id
      )
    end
  into _role, _perms
  from public.profiles p
  where p.id = (event->>'user_id')::uuid;

  _role := coalesce(_role, 'staff');
  _perms := coalesce(_perms, array[]::text[]);

  event := jsonb_set(event, '{claims,user_role}', to_jsonb(_role));
  event := jsonb_set(
    event,
    '{claims,app_metadata}',
    coalesce(event->'claims'->'app_metadata', '{}'::jsonb)
      || jsonb_build_object('user_role', _role, 'permissions', to_jsonb(_perms))
  );

  return event;
end;
$$;

revoke all on function public.custom_access_token_hook(jsonb) from public;
revoke all on function public.custom_access_token_hook(jsonb) from anon;
revoke all on function public.custom_access_token_hook(jsonb) from authenticated;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;

-- ---------------------------------------------------------------------------
-- 7. Sync auth.users raw_app_meta_data when profile.role changes
-- ---------------------------------------------------------------------------
create or replace function public.handle_profile_role_sync()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    update auth.users
    set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
      || jsonb_build_object('user_role', new.role)
    where id = new.id;
  end if;

  return new;
end;
$$;

revoke all on function public.handle_profile_role_sync() from public;

drop trigger if exists on_profile_role_updated on public.profiles;

create trigger on_profile_role_updated
  after update of role on public.profiles
  for each row execute function public.handle_profile_role_sync();
