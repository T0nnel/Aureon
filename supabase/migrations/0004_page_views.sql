-- Visitor analytics (first-party, cookieless). Run this once in the Supabase SQL editor
-- (or via your usual migration process) BEFORE deploying the visitor tracking code.

CREATE TABLE IF NOT EXISTS "page_views" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "path" varchar(128) NOT NULL,
  "visitor_hash" varchar(64) NOT NULL,
  "referrer_host" varchar(255),
  "utm_source" varchar(100),
  "country" varchar(2),
  "device" varchar(10) NOT NULL,
  "is_entry" boolean DEFAULT false NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "page_views_created_at_idx" ON "page_views" ("created_at");
CREATE INDEX IF NOT EXISTS "page_views_path_created_idx" ON "page_views" ("path", "created_at");

-- Same posture as every other table: only the service role (the app server) can touch it.
ALTER TABLE page_views ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_all_page_views" ON page_views FOR ALL TO service_role USING (true) WITH CHECK (true);
