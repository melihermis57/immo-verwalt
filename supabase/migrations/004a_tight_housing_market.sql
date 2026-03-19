-- 004a_tight_housing_market.sql
-- Add tight_housing_market boolean to properties table
ALTER TABLE properties ADD COLUMN tight_housing_market boolean DEFAULT false NOT NULL;
