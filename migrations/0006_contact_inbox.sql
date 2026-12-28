-- Rebuild to retire the legacy NOT NULL constraints. Keep the original
-- fields for historical rows and for the old Worker during rollout.
CREATE TABLE contact_inbox_next (
  id TEXT PRIMARY KEY,
  path TEXT DEFAULT '/contact/',
  payload TEXT,
  created_at TEXT NOT NULL,
  name TEXT, email TEXT, message TEXT, ip TEXT
);

-- SQLite resolves the first occurrence of each subquery column. Appended
-- nulls supply fields absent from either the flat or canonical source.
INSERT INTO contact_inbox_next (id, path, payload, created_at, name, email, message, ip)
SELECT id, coalesce(path, '/contact/'),
       coalesce(payload, json_object('name', coalesce(name, ''), 'email', email, 'message', message)),
       CASE WHEN typeof(created_at) = 'integer'
            THEN coalesce(strftime('%Y-%m-%dT%H:%M:%fZ', created_at / 1000.0, 'unixepoch'), created_at)
            ELSE created_at END,
       name, email, message, ip
FROM (SELECT *, NULL AS path, NULL AS payload, NULL AS name,
                NULL AS email, NULL AS message, NULL AS ip
      FROM shipsite_contact_messages);

DROP TABLE shipsite_contact_messages;
ALTER TABLE contact_inbox_next RENAME TO shipsite_contact_messages;
