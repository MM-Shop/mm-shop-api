-- Storefront contact details shown in the site footer. A fixed set of four
-- rows keyed by `kind` — the admin panel edits the value and the visibility
-- flag, it never inserts or deletes. `value` is the display string (a phone
-- number, an address, a handle) and the storefront derives the href from it.
--
-- Note: the migration runner splits files on semicolons, so keep them out of
-- comments.

CREATE TABLE contacts (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind       VARCHAR(32) NOT NULL UNIQUE,
  value      TEXT NOT NULL DEFAULT '',
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seeded with the values the footer previously hard-coded. Facebook has no
-- value yet, so it starts hidden.
INSERT INTO contacts (kind, value, is_visible, sort_order) VALUES
  ('phone',     '+37477553799',         TRUE,  0),
  ('email',     'sevoyanhov@gmail.com', TRUE,  1),
  ('instagram', 'nukarmenia',           TRUE,  2),
  ('facebook',  '',                     FALSE, 3)
