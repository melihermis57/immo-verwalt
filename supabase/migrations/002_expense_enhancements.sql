-- Create expense_category enum (not in 001_initial_schema.sql)
DO $$ BEGIN
  CREATE TYPE expense_category AS ENUM (
    'repair', 'insurance', 'tax', 'management', 'maintenance',
    'utilities', 'energy', 'financing', 'other'
  );
EXCEPTION WHEN duplicate_object THEN
  -- Enum already exists, add new values
  ALTER TYPE expense_category ADD VALUE IF NOT EXISTS 'energy';
  ALTER TYPE expense_category ADD VALUE IF NOT EXISTS 'financing';
END $$;

-- Create expenses table if not exists
CREATE TABLE IF NOT EXISTS expenses (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  property_id uuid REFERENCES properties(id) ON DELETE SET NULL,
  category expense_category NOT NULL,
  title text NOT NULL,
  amount decimal NOT NULL,
  expense_date date NOT NULL,
  notes text,
  is_recoverable boolean DEFAULT false NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

-- Add is_recoverable if table already exists without it
ALTER TABLE expenses ADD COLUMN IF NOT EXISTS is_recoverable boolean DEFAULT false NOT NULL;

-- RLS
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  CREATE POLICY "Users can CRUD own expenses" ON expenses FOR ALL USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Set sensible defaults for existing rows
UPDATE expenses SET is_recoverable = true WHERE category IN ('utilities', 'energy', 'tax', 'insurance', 'maintenance');
UPDATE expenses SET is_recoverable = false WHERE category IN ('repair', 'management', 'financing', 'other');
