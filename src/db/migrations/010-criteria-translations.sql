CREATE TABLE criteria_definition_translations (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  criteria_definition_id  UUID NOT NULL REFERENCES criteria_definitions(id) ON DELETE CASCADE,
  locale                  VARCHAR(10) NOT NULL,
  name                    VARCHAR(255) NOT NULL,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (criteria_definition_id, locale)
);
CREATE INDEX idx_crit_translations_definition_id ON criteria_definition_translations(criteria_definition_id);
CREATE INDEX idx_crit_translations_locale        ON criteria_definition_translations(locale);
