-- Run as the local database owner after creating the synthetic Auth users.
-- Existing profiles are preserved so rerunning this file cannot restore revoked access.
INSERT INTO public.admin_profiles (id, display_name, role, is_active)
SELECT users.id, fixture.display_name, fixture.role, fixture.is_active
FROM auth.users AS users
JOIN (VALUES
  ('super.one@example.test', 'Local Super Admin One', 'super_admin', true),
  ('super.two@example.test', 'Local Super Admin Two', 'super_admin', true),
  ('editor@example.test', 'Local Editor', 'editor', true),
  ('viewer@example.test', 'Local Viewer', 'viewer', true),
  ('inactive@example.test', 'Local Inactive Admin', 'editor', false)
) AS fixture(email, display_name, role, is_active) ON users.email = fixture.email
ON CONFLICT (id) DO NOTHING;
