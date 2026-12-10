-- 001_init_journal_schema.sql
-- Skema database awal untuk Aplikasi Web Jurnal Belajar Bahasa (Xue Languages)

create extension if not exists pgcrypto;

-- 1. Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  daily_vocab_target integer not null default 5 check (daily_vocab_target >= 1 and daily_vocab_target <= 200),
  timezone text not null default 'Asia/Jakarta',
  current_streak integer not null default 0 check (current_streak >= 0),
  longest_streak integer not null default 0 check (longest_streak >= 0),
  last_completed_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Languages (3 default + custom per user)
create table if not exists public.languages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slug text not null,
  name text not null,
  badge_label text not null default '',
  phonetic_mode text not null default 'none' check (phonetic_mode in ('none', 'pinyin', 'romaji')),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, slug)
);

-- 3. Journal Entries (1 entri per bahasa per tanggal lokal)
create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  language_id uuid not null references public.languages(id) on delete cascade,
  entry_date date not null,
  notes text not null default '',
  target_snapshot integer not null default 5 check (target_snapshot >= 1),
  vocab_count integer not null default 0 check (vocab_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, language_id, entry_date)
);

-- 4. Vocab Items
create table if not exists public.vocab_items (
  id uuid primary key default gen_random_uuid(),
  journal_id uuid not null references public.journal_entries(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  word text not null,
  reading text not null default '',
  part_of_speech text not null default 'other' check (part_of_speech in ('verb', 'noun', 'adj', 'adv', 'phrase', 'other')),
  meaning text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_languages_user on public.languages(user_id);
create index if not exists idx_journal_entries_user_date on public.journal_entries(user_id, entry_date desc);
create index if not exists idx_vocab_items_journal on public.vocab_items(journal_id, created_at asc);

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.languages enable row level security;
alter table public.journal_entries enable row level security;
alter table public.vocab_items enable row level security;

-- RLS Policies: Profiles
create policy "Users can view own profile"
  on public.profiles for select
  using ((select auth.uid()) = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  with check ((select auth.uid()) = id);

create policy "Users can update own profile"
  on public.profiles for update
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- RLS Policies: Languages
create policy "Users can view own languages"
  on public.languages for select
  using ((select auth.uid()) = user_id);

create policy "Users can insert own languages"
  on public.languages for insert
  with check ((select auth.uid()) = user_id);

create policy "Users can update own languages"
  on public.languages for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own custom languages"
  on public.languages for delete
  using ((select auth.uid()) = user_id and is_default = false);

-- RLS Policies: Journal Entries
create policy "Users can view own journal entries"
  on public.journal_entries for select
  using ((select auth.uid()) = user_id);

create policy "Users can insert own journal entries"
  on public.journal_entries for insert
  with check ((select auth.uid()) = user_id);

create policy "Users can update own journal entries"
  on public.journal_entries for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own journal entries"
  on public.journal_entries for delete
  using ((select auth.uid()) = user_id);

-- RLS Policies: Vocab Items
create policy "Users can view own vocab items"
  on public.vocab_items for select
  using ((select auth.uid()) = user_id);

create policy "Users can insert own vocab items"
  on public.vocab_items for insert
  with check ((select auth.uid()) = user_id);

create policy "Users can update own vocab items"
  on public.vocab_items for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own vocab items"
  on public.vocab_items for delete
  using ((select auth.uid()) = user_id);

-- Helper trigger function: updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_journal_entries_updated_at on public.journal_entries;
create trigger trg_journal_entries_updated_at
  before update on public.journal_entries
  for each row execute function public.set_updated_at();

-- Trigger: Sinkronisasi otomatis vocab_count di journal_entries
create or replace function public.sync_journal_vocab_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_journal_id uuid;
begin
  v_journal_id := coalesce(new.journal_id, old.journal_id);

  update public.journal_entries
  set vocab_count = (
    select count(*)::integer
    from public.vocab_items
    where journal_id = v_journal_id
  ),
  updated_at = now()
  where id = v_journal_id;

  return null;
end;
$$;

drop trigger if exists trg_vocab_items_sync_count on public.vocab_items;
create trigger trg_vocab_items_sync_count
  after insert or update of journal_id or delete on public.vocab_items
  for each row execute function public.sync_journal_vocab_count();

-- Trigger: Inisialisasi profil & 3 bahasa bawaan saat user baru mendaftar
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;

  insert into public.languages (user_id, slug, name, badge_label, phonetic_mode, is_default)
  values
    (new.id, 'inggris', 'Inggris', 'EN', 'none', true),
    (new.id, 'mandarin', 'Mandarin', '中文', 'pinyin', true),
    (new.id, 'jepang', 'Jepang', '日本語', 'romaji', true)
  on conflict (user_id, slug) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
