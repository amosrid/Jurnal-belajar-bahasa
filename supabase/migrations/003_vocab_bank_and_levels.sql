-- 003_vocab_bank_and_levels.sql
-- Menambahkan Bank Vocab, Mastery Score, Level (A1-C2 / HSK 1-5),
-- deduplikasi 1x per hari per bahasa, dan menghapus jenis kata (part_of_speech).

-- 1. Tabel Bank Vocab (1 baris unik per user + bahasa + kata ternormalisasi)
create table if not exists public.vocab_bank (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  language_id uuid not null references public.languages(id) on delete cascade,
  word text not null,
  normalized_word text not null,
  reading text not null default '',
  meaning text not null default '',
  level text, -- mis. 'A1'..'C2' untuk Inggris, 'HSK 1'..'HSK 5' untuk Mandarin
  mastery_score integer not null default 1 check (mastery_score >= 1 and mastery_score <= 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, language_id, normalized_word)
);

create index if not exists idx_vocab_bank_user_lang on public.vocab_bank(user_id, language_id);

alter table public.vocab_bank enable row level security;

create policy "Users can view own vocab bank"
  on public.vocab_bank for select
  using ((select auth.uid()) = user_id);

create policy "Users can insert own vocab bank"
  on public.vocab_bank for insert
  with check ((select auth.uid()) = user_id);

create policy "Users can update own vocab bank"
  on public.vocab_bank for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own vocab bank"
  on public.vocab_bank for delete
  using ((select auth.uid()) = user_id);

drop trigger if exists trg_vocab_bank_updated_at on public.vocab_bank;
create trigger trg_vocab_bank_updated_at
  before update on public.vocab_bank
  for each row execute function public.set_updated_at();

-- 2. Tambahkan kolom bank_id & level pada vocab_items, serta relasi unik (journal_id, bank_id)
--    agar 1 vocab tidak bisa diinput dua kali di hari & bahasa yang sama.
alter table public.vocab_items
  add column if not exists bank_id uuid references public.vocab_bank(id) on delete cascade,
  add column if not exists level text;

-- Hapus constraint part_of_speech jika ada, dan jadikan opsional/dihapus
alter table public.vocab_items
  drop constraint if exists vocab_items_part_of_speech_check;

alter table public.vocab_items
  drop column if exists part_of_speech;

-- Migrasi data lama vocab_items (jika sudah ada baris sebelumnya) ke vocab_bank
do $$
declare
  rec record;
  v_bank_id uuid;
begin
  for rec in
    select vi.id, vi.user_id, je.language_id, vi.word, vi.reading, vi.meaning, vi.level
    from public.vocab_items vi
    join public.journal_entries je on je.id = vi.journal_id
    where vi.bank_id is null
  loop
    insert into public.vocab_bank (user_id, language_id, word, normalized_word, reading, meaning, level, mastery_score)
    values (
      rec.user_id,
      rec.language_id,
      trim(rec.word),
      lower(trim(rec.word)),
      coalesce(rec.reading, ''),
      coalesce(rec.meaning, ''),
      rec.level,
      1
    )
    on conflict (user_id, language_id, normalized_word) do update
      set updated_at = now()
    returning id into v_bank_id;

    update public.vocab_items
    set bank_id = v_bank_id
    where id = rec.id;
  end loop;
end;
$$;

-- Hapus duplikat jika ada sebelum memasang unique index (journal_id, bank_id)
delete from public.vocab_items a
using public.vocab_items b
where a.id > b.id
  and a.journal_id = b.journal_id
  and a.bank_id is not null
  and a.bank_id = b.bank_id;

create unique index if not exists idx_vocab_items_unique_per_journal_bank
  on public.vocab_items(journal_id, bank_id)
  where bank_id is not null;

-- 3. Fungsi RPC untuk mencatat vocab ke jurnal + Bank Vocab secara atomik:
--    - Jika kata belum ada di Bank: buat baru dengan mastery awal (default 1)
--    - Jika kata sudah ada di hari yang sama (journal_id): tolak dengan error yang jelas
--    - Jika kata sudah ada dari hari sebelumnya: tambahkan log hari ini & naikkan mastery_score (+1, maks 5)
create or replace function public.log_vocab_to_journal(
  p_journal_id uuid,
  p_language_id uuid,
  p_word text,
  p_reading text default '',
  p_meaning text default '',
  p_level text default null,
  p_initial_mastery integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_trimmed_word text := trim(p_word);
  v_norm text := lower(trim(p_word));
  v_bank public.vocab_bank%rowtype;
  v_item public.vocab_items%rowtype;
  v_is_repeat boolean := false;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if v_trimmed_word = '' then
    raise exception 'Kata vocab tidak boleh kosong';
  end if;

  -- Pastikan journal dimiliki oleh user
  if not exists (
    select 1 from public.journal_entries
    where id = p_journal_id and user_id = v_user_id and language_id = p_language_id
  ) then
    raise exception 'Entri jurnal tidak ditemukan';
  end if;

  -- Cek apakah kata sudah ada di vocab_bank untuk bahasa ini
  select * into v_bank
  from public.vocab_bank
  where user_id = v_user_id
    and language_id = p_language_id
    and normalized_word = v_norm;

  if found then
    -- Cek apakah sudah dicatat di hari yang sama (journal_id yang sama)
    if exists (
      select 1 from public.vocab_items
      where journal_id = p_journal_id and bank_id = v_bank.id
    ) then
      raise exception 'DUPLICATE_SAME_DAY: Vocab "%" sudah dicatat hari ini. Kamu bisa mempelajarinya lagi besok untuk menambah progres.', v_trimmed_word;
    end if;

    v_is_repeat := true;

    update public.vocab_bank
    set
      mastery_score = least(5, mastery_score + 1),
      reading = case when trim(coalesce(p_reading, '')) <> '' then trim(p_reading) else reading end,
      meaning = case when trim(coalesce(p_meaning, '')) <> '' then trim(p_meaning) else meaning end,
      level = coalesce(nullif(trim(coalesce(p_level, '')), ''), level),
      updated_at = now()
    where id = v_bank.id
    returning * into v_bank;
  else
    insert into public.vocab_bank (
      user_id,
      language_id,
      word,
      normalized_word,
      reading,
      meaning,
      level,
      mastery_score
    )
    values (
      v_user_id,
      p_language_id,
      v_trimmed_word,
      v_norm,
      trim(coalesce(p_reading, '')),
      trim(coalesce(p_meaning, '')),
      nullif(trim(coalesce(p_level, '')), ''),
      greatest(1, least(5, coalesce(p_initial_mastery, 1)))
    )
    returning * into v_bank;
  end if;

  insert into public.vocab_items (
    journal_id,
    user_id,
    bank_id,
    word,
    reading,
    meaning,
    level
  )
  values (
    p_journal_id,
    v_user_id,
    v_bank.id,
    v_bank.word,
    v_bank.reading,
    v_bank.meaning,
    v_bank.level
  )
  returning * into v_item;

  return jsonb_build_object(
    'vocab_item', to_jsonb(v_item),
    'vocab_bank', to_jsonb(v_bank),
    'is_repeat', v_is_repeat
  );
end;
$$;

grant execute on function public.log_vocab_to_journal(uuid, uuid, text, text, text, text, integer) to authenticated;

-- 4. Jika vocab_item dihapus dan tidak ada lagi log tersisa untuk bank_id tsb, hapus juga dari vocab_bank
create or replace function public.cleanup_orphan_vocab_bank()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.bank_id is not null then
    if not exists (
      select 1 from public.vocab_items where bank_id = old.bank_id
    ) then
      delete from public.vocab_bank where id = old.bank_id;
    end if;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_vocab_items_cleanup_bank on public.vocab_items;
create trigger trg_vocab_items_cleanup_bank
  after delete on public.vocab_items
  for each row execute function public.cleanup_orphan_vocab_bank();
