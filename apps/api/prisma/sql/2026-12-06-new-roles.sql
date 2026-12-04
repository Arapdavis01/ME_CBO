-- New officer roles + retire "Field Officer".
-- In the Supabase SQL editor run EACH numbered statement on its own (one at a time), pressing Run after each.

-- 1
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'VICE_CHAIRPERSON';

-- 2
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'ASSISTANT_SECRETARY';

-- 3
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'COMMITTEE_MEMBER';

-- 4 (run after 1-3 are done) anyone who was a Field Officer becomes an ordinary Member
UPDATE "User" SET "role" = 'MEMBER' WHERE "role" = 'TEAM_LEAD';

-- 5 remove any saved permission changes for the retired role
DELETE FROM "RolePermission" WHERE "role" = 'TEAM_LEAD';
