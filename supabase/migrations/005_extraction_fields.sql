ALTER TABLE units ADD COLUMN IF NOT EXISTS utilities_advance decimal;
ALTER TABLE units ADD COLUMN IF NOT EXISTS deposit decimal;

ALTER TABLE documents ADD COLUMN IF NOT EXISTS source text DEFAULT 'manual';
ALTER TABLE documents ADD COLUMN IF NOT EXISTS extraction_metadata jsonb;
