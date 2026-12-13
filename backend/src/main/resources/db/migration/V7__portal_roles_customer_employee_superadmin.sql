-- V7: Add CUSTOMER, EMPLOYEE, and SUPER_ADMIN roles and portal permissions

INSERT IGNORE INTO roles (code, name, description, is_system) VALUES
  ('CUSTOMER', 'Customer', 'Customer self-service portal access (profile, receipts, orders)', TRUE),
  ('EMPLOYEE', 'Employee', 'Crew / employee portal access (assigned trips, attendance, salary)', TRUE),
  ('SUPER_ADMIN', 'Super Admin', 'Platform-wide administration across businesses and subscriptions', TRUE);

INSERT IGNORE INTO permissions (code, description) VALUES
  ('customer.self', 'Access customer self-service profile and receipts'),
  ('employee.self', 'Access employee self-service attendance and salary'),
  ('platform.admin', 'Platform-wide super administration');

-- CUSTOMER gets self-service + subscription/receipt read
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
  'customer.self', 'subscription.read'
) WHERE r.code = 'CUSTOMER';

-- EMPLOYEE gets self-service + read access to assigned vessel trips, crew, payroll, documents
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code IN (
  'employee.self', 'vessel.read', 'trip.read', 'crew.read', 'payroll.read', 'document.read'
) WHERE r.code = 'EMPLOYEE';

-- SUPER_ADMIN gets all permissions except developer.tools
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p ON p.code <> 'developer.tools'
WHERE r.code = 'SUPER_ADMIN';
