USE online_book_shop;

INSERT IGNORE INTO roles (id, name, description) VALUES
  (1, 'customer', 'Regular bookstore customer'),
  (2, 'developer', 'Normal Developer with admin-assigned permissions'),
  (3, 'admin_developer', 'Top-level Admin Developer with governance control');

INSERT IGNORE INTO permissions (code, description) VALUES
  ('books:manage', 'Create, update, and manage book catalog and inventory'),
  ('previews:upload', 'Upload book cover and preview pages for approval'),
  ('orders:view', 'View customer orders and shipment status'),
  ('orders:update', 'Update order processing and delivery status'),
  ('reviews:moderate', 'Moderate verified customer book reviews'),
  ('reports:view', 'View operational sales and inventory reports');

-- Grant default catalog/system read permissions to normal developer role; finer permissions are per-developer
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT 3, id FROM permissions;
