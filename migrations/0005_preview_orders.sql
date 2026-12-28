-- Isolated test checkout snapshot. orders.provider_ref remains the checkout
-- session, never the settled provider order ID. Legacy orders lack proof.
CREATE TABLE preview_checkouts (
  reference TEXT PRIMARY KEY REFERENCES orders(id),
  project TEXT NOT NULL,
  store TEXT NOT NULL,
  mode TEXT NOT NULL CHECK(mode='test'),
  product TEXT NOT NULL,
  interval TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK(amount_cents > 0),
  currency TEXT NOT NULL CHECK(currency='USD'),
  settled_order TEXT,
  grant_nonce TEXT,
  UNIQUE(store, mode, settled_order)
);
