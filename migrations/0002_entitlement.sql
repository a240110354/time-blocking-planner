-- 0002_entitlement — entitlement rows the auth kit reads (lib/shipsite-auth.mjs
-- serves /api/auth/me from `SELECT tier FROM shipsite_plans WHERE client_ref=? AND
-- status='active'`), plus the order idempotency index the webhook needs.
-- backend/api.mjs copies the user's entitlement onto the new session id on every
-- sign-in (onUser hook), so the kit's session-keyed lookup stays true.

CREATE TABLE IF NOT EXISTS shipsite_plans (
  id TEXT PRIMARY KEY,
  client_ref TEXT NOT NULL,
  tier TEXT NOT NULL,
  status TEXT NOT NULL,
  current_period_end INTEGER,
  order_id TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_plans_ref ON shipsite_plans(client_ref);
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_provider ON orders(provider_ref) WHERE provider_ref IS NOT NULL;
