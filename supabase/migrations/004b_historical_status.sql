-- 004b_historical_status.sql
-- Must be in separate file: ALTER TYPE ADD VALUE cannot run in transaction (K4)
ALTER TYPE rent_increase_status ADD VALUE IF NOT EXISTS 'historical';

-- K1: Prevent concurrent increases at DB level (TOCTOU race condition fix)
-- Only one planned or sent increase per unit at a time
CREATE UNIQUE INDEX idx_rent_increases_one_pending
  ON rent_increases (unit_id)
  WHERE status IN ('planned', 'sent');
