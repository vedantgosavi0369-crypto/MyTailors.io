-- MyTailors foundation schema. Apply with Supabase migrations; do not run
-- client-side. The service role bypasses RLS for server-owned garment writes.

create extension if not exists "uuid-ossp";

create table if not exists public.profiles (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  relation text,
  fit_preference text not null default 'regular' check (fit_preference in ('slim', 'regular', 'loose')),
  measurements jsonb not null default '{}'::jsonb,
  is_default boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.garments (
  id uuid primary key default uuid_generate_v4(),
  product_url text not null unique,
  brand text not null default 'Unknown brand',
  title text not null default 'Untitled garment',
  garment_type text not null,
  sizes jsonb not null default '[]'::jsonb,
  measurement_basis text not null default 'unknown' check (measurement_basis in ('garment_flat', 'garment_circumference', 'body_range', 'unknown')),
  data_source text not null default 'manual' check (data_source in ('json_ld', 'html_table', 'gemini_text', 'gemini_image', 'manual', 'community')),
  completeness numeric not null default 0 check (completeness between 0 and 1),
  fetched_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.searches (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  garment_id uuid references public.garments(id) on delete set null,
  recommended_size text not null,
  alternative_size text,
  confidence text not null check (confidence in ('high', 'medium', 'low')),
  explanation jsonb not null default '{}'::jsonb,
  fit_preference_used text not null check (fit_preference_used in ('slim', 'regular', 'loose')),
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.feedback (
  id uuid primary key default uuid_generate_v4(),
  search_id uuid not null references public.searches(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  result text not null check (result in ('too_small', 'perfect', 'too_large')),
  note text,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.brand_adjustments (
  id uuid primary key default uuid_generate_v4(),
  brand text not null,
  garment_type text not null,
  adjustment_cm numeric not null check (adjustment_cm between -2 and 2),
  sample_count integer not null default 0 check (sample_count >= 0),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (brand, garment_type)
);

create index if not exists profiles_user_id_idx on public.profiles(user_id);
create unique index if not exists profiles_one_default_idx on public.profiles(user_id) where is_default;
create index if not exists garments_product_url_idx on public.garments(product_url);
create index if not exists searches_user_id_idx on public.searches(user_id);
create index if not exists searches_profile_id_idx on public.searches(profile_id);
create index if not exists feedback_user_id_idx on public.feedback(user_id);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create or replace function public.validate_search_profile_owner()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = new.profile_id and p.user_id = new.user_id
  ) then
    raise exception 'profile does not belong to search owner';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at before update on public.profiles
for each row execute function public.touch_updated_at();

drop trigger if exists searches_validate_profile_owner on public.searches;
create trigger searches_validate_profile_owner before insert or update on public.searches
for each row execute function public.validate_search_profile_owner();

alter table public.profiles enable row level security;
alter table public.garments enable row level security;
alter table public.searches enable row level security;
alter table public.feedback enable row level security;
alter table public.brand_adjustments enable row level security;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select using (user_id = auth.uid());
drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles for insert with check (user_id = auth.uid());
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists profiles_delete_own on public.profiles;
create policy profiles_delete_own on public.profiles for delete using (user_id = auth.uid());

drop policy if exists garments_authenticated_read on public.garments;
create policy garments_authenticated_read on public.garments for select using (auth.role() = 'authenticated');

drop policy if exists searches_select_own on public.searches;
create policy searches_select_own on public.searches for select using (user_id = auth.uid());
drop policy if exists searches_insert_own on public.searches;
create policy searches_insert_own on public.searches for insert with check (user_id = auth.uid());
drop policy if exists searches_update_own on public.searches;
create policy searches_update_own on public.searches for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists searches_delete_own on public.searches;
create policy searches_delete_own on public.searches for delete using (user_id = auth.uid());

drop policy if exists feedback_select_own on public.feedback;
create policy feedback_select_own on public.feedback for select using (user_id = auth.uid());
drop policy if exists feedback_insert_own on public.feedback;
create policy feedback_insert_own on public.feedback for insert with check (
  user_id = auth.uid() and exists (
    select 1 from public.searches s where s.id = search_id and s.user_id = auth.uid()
  )
);
drop policy if exists feedback_update_own on public.feedback;
create policy feedback_update_own on public.feedback for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists feedback_delete_own on public.feedback;
create policy feedback_delete_own on public.feedback for delete using (user_id = auth.uid());

drop policy if exists brand_adjustments_authenticated_read on public.brand_adjustments;
create policy brand_adjustments_authenticated_read on public.brand_adjustments for select using (auth.role() = 'authenticated');

create or replace function public.delete_my_data()
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  delete from public.profiles where user_id = auth.uid();
  delete from public.feedback where user_id = auth.uid();
  delete from public.searches where user_id = auth.uid();
end;
$$;

comment on function public.delete_my_data() is 'Deletes all application data owned by the currently authenticated user. Auth account deletion remains a separate server-auth operation.';
