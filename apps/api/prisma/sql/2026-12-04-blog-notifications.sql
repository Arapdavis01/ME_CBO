-- Blog, notifications and newsletter. Run the whole file once in the Supabase SQL editor.

-- 1) Public photo storage (a bucket called "blog")
insert into storage.buckets (id, name, public)
values ('blog', 'blog', true)
on conflict (id) do update set public = true;

-- 2) Blog stories
create table if not exists "BlogPost" (
  "id"           uuid primary key default gen_random_uuid(),
  "slug"         text not null unique,
  "title"        text not null,
  "summary"      text not null default '',
  "body"         text not null default '',
  "coverUrl"     text,
  "gallery"      text[] not null default '{}',
  "category"     text not null default 'News',
  "tags"         text[] not null default '{}',
  "stats"        jsonb not null default '[]'::jsonb,
  "status"       text not null default 'DRAFT',
  "featured"     boolean not null default false,
  "language"     text not null default 'en',
  "relatedLabel" text,
  "authorId"     uuid,
  "authorName"   text not null default 'ME_CBO Team',
  "publishedAt"  timestamp(3),
  "announcedAt"  timestamp(3),
  "createdAt"    timestamp(3) not null default current_timestamp,
  "updatedAt"    timestamp(3) not null default current_timestamp
);
create index if not exists "BlogPost_status_publishedAt_idx" on "BlogPost" ("status", "publishedAt");
create index if not exists "BlogPost_category_idx" on "BlogPost" ("category");
alter table "BlogPost" enable row level security;

-- 3) Notifications (the bell)
create table if not exists "Notification" (
  "id"        uuid primary key default gen_random_uuid(),
  "userId"    uuid not null references "User"("id") on delete cascade,
  "kind"      text not null default 'INFO',
  "title"     text not null,
  "body"      text,
  "href"      text,
  "readAt"    timestamp(3),
  "createdAt" timestamp(3) not null default current_timestamp
);
create index if not exists "Notification_user_created_idx" on "Notification" ("userId", "createdAt" desc);
create index if not exists "Notification_user_unread_idx" on "Notification" ("userId", "readAt");
alter table "Notification" enable row level security;

-- 4) Newsletter readers
create table if not exists "NewsletterSubscriber" (
  "id"             uuid primary key default gen_random_uuid(),
  "email"          text not null unique,
  "name"           text,
  "token"          text not null unique,
  "unsubscribedAt" timestamp(3),
  "createdAt"      timestamp(3) not null default current_timestamp
);
alter table "NewsletterSubscriber" enable row level security;

-- 5) Move the existing story in (marked as already announced so nobody is notified again)
insert into "BlogPost" ("slug","title","summary","body","category","tags","status","featured","authorName","publishedAt","announcedAt")
values (
  'welcome-to-the-me-cbo-member-portal',
  'Welcome to the ME_CBO member portal',
  'Our new online home for events, impact tracking and membership is now open.',
  E'ME_CBO now has an online portal where members can apply to join, see upcoming community events and follow the impact of our work in Mosoriot.\n\nOfficials use the same portal to manage members and events, and every sign-in is protected so that community records stay safe.\n\nMore stories from our tree-planting and clean-up activities will be posted here. Check back soon, or apply for membership to take part.',
  'Announcements', array['portal','members'], 'PUBLISHED', true, 'ME_CBO Team',
  timestamp '2026-11-23 08:00', current_timestamp
)
on conflict ("slug") do nothing;
