-- Phase 0: auth + RBAC foundation
-- Order matters: roles must exist before profiles.role_id FK.

-- 1. Extensions
create extension if not exists "uuid-ossp";
create extension if not exists "pg_trgm";

-- Updated_at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 2. Roles
create table public.roles (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (name in ('superadmin', 'admin', 'staff')),
  description text,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger set_roles_updated_at
  before update on public.roles
  for each row execute function public.set_updated_at();

-- 3. Permissions
create table public.permissions (
  id          uuid primary key default gen_random_uuid(),
  module      text not null,
  action      text not null,
  description text,
  created_at  timestamptz not null default now(),
  constraint uq_permission unique (module, action)
);

-- 4. Role → Permission mapping (staff defaults; admin/superadmin are static in hook)
create table public.role_permissions (
  id             uuid primary key default gen_random_uuid(),
  role_id        uuid not null references public.roles(id) on delete cascade,
  permission_key text not null,
  constraint uq_role_permission unique (role_id, permission_key)
);

-- 5. Profiles: extends auth.users
create table public.profiles (
  id                uuid primary key references auth.users(id) on delete cascade,
  role              text not null default 'staff' check (role in ('superadmin', 'admin', 'staff')),
  role_id           uuid references public.roles(id) on delete set null,
  first_name        text not null default '',
  last_name         text not null default '',
  email             text not null,
  phone             text,
  position          text,
  manager_pin_hash  text,
  max_discount_pct  numeric(5,2) not null default 0 check (max_discount_pct >= 0 and max_discount_pct <= 100),
  deleted_at        timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 6. Custom JWT claim hook: embeds user_role + permissions in token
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
      when 'superadmin' then array(select module || ':' || action from permissions)
      when 'admin' then array[
        'products:read','products:write','products:delete','products:pricing','products:cost',
        'tax_rates:read','tax_rates:write','inventory:read','inventory:adjust',
        'pos:sell','pos:void','returns:create','returns:approve','receipts:read','receipts:issue',
        'customers:read','customers:write','reports:read','reports:export',
        'settings:read','settings:write','users:read','users:create','users:update',
        'users:deactivate','users:reset_password','roles:read','roles:update_permissions'
      ]
      else array(
        select rp.permission_key from role_permissions rp where rp.role_id = p.role_id
      )
    end
  into _role, _perms
  from profiles p
  where p.id = (event->>'user_id')::uuid;

  return jsonb_set(
    jsonb_set(event, '{claims,user_role}', to_jsonb(coalesce(_role, 'staff'))),
    '{claims,permissions}', to_jsonb(coalesce(_perms, array[]::text[]))
  );
end;
$$;

-- 7. Grant execute to Supabase Auth admin role
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
