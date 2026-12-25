-- The kit (lib/shipsite-events.ts) POSTs {name, path, props, sid} here.
-- Aggregate rows (no sid) carry no identifiers: no sid, no attempt_id,
-- no checkout reference.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  props TEXT NOT NULL DEFAULT '{}',
  sid TEXT,
  created_at INTEGER NOT NULL
);
