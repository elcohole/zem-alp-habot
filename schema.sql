-- Run this in the Supabase SQL Editor.
-- Keep SUPABASE_SECRET_KEY private. Never put it in frontend code or a public repository.

create table if not exists public.startup_projects (
  id uuid primary key default gen_random_uuid(),
  discord_id text not null,
  founder_tag text not null,
  name text not null,
  description text not null,
  url text,
  created_at timestamptz not null default now()
);

create index if not exists startup_projects_created_at_idx
  on public.startup_projects (created_at desc);

create table if not exists public.member_profiles (
  discord_id text primary key,
  display_name text not null,
  role text not null,
  skills text not null,
  looking_for text not null default '',
  bio text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.community_feedback (
  id uuid primary key default gen_random_uuid(),
  discord_id text not null,
  message text not null,
  created_at timestamptz not null default now()
);

-- Enable RLS. The bot connects server-side using the Supabase secret/service key.
-- Do not expose that key to Discord members, a browser, or client-side code.
alter table public.startup_projects enable row level security;
alter table public.member_profiles enable row level security;
alter table public.community_feedback enable row level security;
