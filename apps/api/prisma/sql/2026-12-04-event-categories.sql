-- New event types. In the Supabase SQL editor, run EACH line on its own (one at a time),
-- pressing Run after each one.

ALTER TYPE "EventCategory" ADD VALUE IF NOT EXISTS 'CAPACITY_BUILDING';

ALTER TYPE "EventCategory" ADD VALUE IF NOT EXISTS 'MENTORSHIP';

ALTER TYPE "EventCategory" ADD VALUE IF NOT EXISTS 'FIELD_DAY';
