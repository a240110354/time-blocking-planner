-- 0003_product_map — Waffo product id per sellable tier. The store command and the
-- product setup write these; checkout refuses to open (503 payment_not_connected)
-- until a tier is mapped, so an unmapped catalog can never take a visitor to a
-- stranger's product.

ALTER TABLE plans_catalog ADD COLUMN provider_product_id TEXT;
