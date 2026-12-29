CREATE INDEX IF NOT EXISTS "Words_normalized_value_prefix_idx"
ON "Words" ("normalized_value" varchar_pattern_ops);