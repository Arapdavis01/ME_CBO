-- Finance (manual entry). Run the whole file once in the Supabase SQL editor.

create table if not exists "FinanceEntry" (
  "id"           uuid primary key default gen_random_uuid(),
  "kind"         text not null,                      -- INCOME or EXPENSE
  "category"     text not null,
  "amountKes"    integer not null check ("amountKes" > 0),
  "entryDate"    date not null,                      -- the day the money was received / paid
  "method"       text not null default 'CASH',       -- CASH, MPESA, BANK, OTHER
  "reference"    text,                               -- M-Pesa code, receipt no., cheque no.
  "party"        text not null default '',           -- donor / payer, or who was paid
  "memberId"     uuid references "User"("id") on delete set null,
  "periodYear"   integer,                            -- for annual subscriptions
  "note"         text,
  "status"       text not null default 'RECORDED',   -- RECORDED, PENDING, APPROVED, REJECTED, VOIDED
  "createdById"  uuid,
  "createdByName" text not null default '',
  "reviewedById" uuid,
  "reviewedByName" text,
  "reviewedAt"   timestamp(3),
  "reviewNote"   text,
  "voidedAt"     timestamp(3),
  "voidReason"   text,
  "createdAt"    timestamp(3) not null default current_timestamp
);
create index if not exists "FinanceEntry_kind_date_idx" on "FinanceEntry" ("kind", "entryDate" desc);
create index if not exists "FinanceEntry_status_idx" on "FinanceEntry" ("status");
create index if not exists "FinanceEntry_member_idx" on "FinanceEntry" ("memberId");
alter table "FinanceEntry" enable row level security;

create table if not exists "FinanceBudget" (
  "id"        uuid primary key default gen_random_uuid(),
  "year"      integer not null,
  "kind"      text not null,
  "category"  text not null,
  "amountKes" integer not null check ("amountKes" >= 0),
  "updatedAt" timestamp(3) not null default current_timestamp,
  unique ("year", "kind", "category")
);
alter table "FinanceBudget" enable row level security;
