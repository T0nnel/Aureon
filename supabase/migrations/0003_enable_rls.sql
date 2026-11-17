-- Migration: Enable Row Level Security on all application tables
-- 
-- Strategy: Application layer uses the service_role key (bypasses RLS as intended).
-- RLS protects against direct PostgREST API calls using the anon/authenticated role,
-- accidental Supabase Dashboard queries, and any future authenticated-role usage.

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE recurring_invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_promises ENABLE ROW LEVEL SECURITY;
ALTER TABLE recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE integrations ENABLE ROW LEVEL SECURITY;

-- Service role has full access (app server uses service_role key).
-- All other roles (anon, authenticated) are denied by default via RLS.

CREATE POLICY "service_role_all_organizations" ON organizations FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_all_users" ON users FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_all_organization_members" ON organization_members FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_all_invites" ON invites FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_all_clients" ON clients FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_all_invoices" ON invoices FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_all_recurring_invoices" ON recurring_invoices FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_all_ai_agents" ON ai_agents FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_all_ai_tasks" ON ai_tasks FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_all_approval_requests" ON approval_requests FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_all_activities" ON activities FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_all_payment_promises" ON payment_promises FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_all_recommendations" ON recommendations FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "service_role_all_integrations" ON integrations FOR ALL TO service_role USING (true) WITH CHECK (true);
