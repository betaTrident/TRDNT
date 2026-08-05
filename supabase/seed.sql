-- Phase 0 seed: roles, permissions, staff default grants

-- Roles
insert into roles (name, description) values
  ('superadmin', 'Full system access'),
  ('admin', 'Store management access'),
  ('staff', 'Cashier and sales access');

-- Permissions (all 30)
insert into permissions (module, action) values
  ('products','read'), ('products','write'), ('products','delete'),
  ('products','pricing'), ('products','cost'),
  ('tax_rates','read'), ('tax_rates','write'),
  ('inventory','read'), ('inventory','adjust'),
  ('pos','sell'), ('pos','void'),
  ('returns','create'), ('returns','approve'),
  ('receipts','read'), ('receipts','issue'),
  ('customers','read'), ('customers','write'),
  ('reports','read'), ('reports','export'),
  ('settings','read'), ('settings','write'),
  ('users','read'), ('users','create'), ('users','update'),
  ('users','deactivate'), ('users','reset_password'),
  ('roles','read'), ('roles','update_permissions'),
  ('system','manage_admins'), ('system','audit');

-- Staff default permissions
insert into role_permissions (role_id, permission_key)
select r.id, p.module || ':' || p.action
from roles r, permissions p
where r.name = 'staff'
  and (p.module || ':' || p.action) in (
    'products:read','products:write','inventory:read',
    'pos:sell','returns:create','receipts:read','receipts:issue',
    'customers:read','customers:write','reports:read','settings:read','settings:write'
  );
