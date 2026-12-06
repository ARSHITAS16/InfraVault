-- Add persisted creation timestamps to datacenters, folders, and devices.
-- Existing historical records retain NULL rather than fabricating creation dates.

ALTER TABLE datacenters ADD COLUMN IF NOT EXISTS created_at TIMESTAMP(6) WITH TIME ZONE;
ALTER TABLE folders ADD COLUMN IF NOT EXISTS created_at TIMESTAMP(6) WITH TIME ZONE;
ALTER TABLE devices ADD COLUMN IF NOT EXISTS created_at TIMESTAMP(6) WITH TIME ZONE;
