CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "Words_normalized_value_trgm_idx"
ON "Words" USING GIN ("normalized_value" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "Translations_normalized_value_trgm_idx"
ON "Translations" USING GIN ("normalized_value" gin_trgm_ops);
