-- 0001_init — Time Blocking Planner D1 schema (backend-contract.md, verbatim).
-- Binding: DB (wrangler.toml [env.preview] / [env.production]).

CREATE TABLE sessions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL);
CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT NOT NULL, google_sub TEXT UNIQUE NOT NULL, tier TEXT NOT NULL DEFAULT 'free', created_at INTEGER NOT NULL);
CREATE TABLE orders (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, plan_id TEXT NOT NULL, status TEXT NOT NULL, provider_ref TEXT, created_at INTEGER NOT NULL);
CREATE TABLE plans_catalog (id TEXT PRIMARY KEY, name TEXT NOT NULL, price_monthly_usd REAL, price_annual_usd REAL, one_time_usd REAL, saved_plans_limit INTEGER NOT NULL);
INSERT INTO plans_catalog VALUES ('free','Free',0,0,0,3),('pro_monthly','Pro Monthly',6,NULL,NULL,100),('pro_annual','Pro',NULL,59,NULL,100),('template_pack','Template Pack',NULL,NULL,9,3);
CREATE TABLE synced_plans (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, data TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE INDEX idx_synced_plans_user ON synced_plans(user_id);
CREATE TABLE shipsite_contact_messages (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, message TEXT NOT NULL, ip TEXT, created_at INTEGER NOT NULL);
CREATE TABLE rate_limits (key TEXT PRIMARY KEY, window_start INTEGER NOT NULL, count INTEGER NOT NULL);
