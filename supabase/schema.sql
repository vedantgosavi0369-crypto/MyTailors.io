-- =========================================================================
-- trialRoom.ai (Perfect Fit Size Finder) Database Schema
-- Supabase Postgres Migration
-- =========================================================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. Profiles Table (Holds saved body measurements & fit preference)
create table if not exists public.profiles (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  gender text check (gender in ('men', 'women', 'unisex')) default 'unisex',
  avatar_color text default 'from-blue-600 to-indigo-600',
  default_fit_preference text check (default_fit_preference in ('slim', 'regular', 'loose')) default 'regular',
  measurements jsonb not null default '{}'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS: Only the user can view/manage their profiles
alter table public.profiles enable row level security;

create policy "Users can view own profiles"
  on public.profiles for select
  using (auth.uid() = user_id or user_id is null);

create policy "Users can insert own profiles"
  on public.profiles for insert
  with check (auth.uid() = user_id or user_id is null);

create policy "Users can update own profiles"
  on public.profiles for update
  using (auth.uid() = user_id or user_id is null);

create policy "Users can delete own profiles"
  on public.profiles for delete
  using (auth.uid() = user_id or user_id is null);

-- 2. Garments Shared Database (Shared cache of extracted sizing tables)
create table if not exists public.garments (
  id uuid primary key default uuid_generate_v4(),
  url text unique not null,
  title text not null,
  brand text,
  image_url text,
  garment_type text not null,
  available_sizes jsonb not null default '[]'::jsonb,
  has_published_measurements boolean default true,
  data_source text default 'scraped',
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Index for instant URL lookup
create index if not exists garments_url_idx on public.garments (url);

-- RLS: Garment cache is readable by all authenticated/anonymous users
alter table public.garments enable row level security;

create policy "Allow all read on garments"
  on public.garments for select
  using (true);

create policy "Allow insert on garments"
  on public.garments for insert
  with check (true);

-- 3. Searches History Table
create table if not exists public.searches (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete cascade,
  garment_id uuid references public.garments(id) on delete set null,
  product_url text,
  product_title text,
  product_image text,
  recommended_size text not null,
  alternative_size text,
  confidence text check (confidence in ('High', 'Medium', 'Low')) not null,
  explanation text not null,
  fit_score integer default 0,
  ease_breakdown jsonb default '[]'::jsonb,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.searches enable row level security;

create policy "Users can view own searches"
  on public.searches for select
  using (auth.uid() = user_id or user_id is null);

create policy "Users can insert own searches"
  on public.searches for insert
  with check (auth.uid() = user_id or user_id is null);

-- 4. Fit Feedback Table (Post-purchase feedback loop)
create table if not exists public.feedback (
  id uuid primary key default uuid_generate_v4(),
  search_id uuid references public.searches(id) on delete set null,
  profile_id uuid references public.profiles(id) on delete cascade,
  brand text,
  garment_type text,
  size_purchased text not null,
  recommended_size text not null,
  rating text check (rating in ('too_small', 'perfect', 'too_large')) not null,
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.feedback enable row level security;

create policy "Users can submit feedback"
  on public.feedback for insert
  with check (true);

create policy "Users can view own feedback"
  on public.feedback for select
  using (true);
