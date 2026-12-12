-- 004_korean_reading_and_defaults.sql
-- Adds Korean auto-romanization support ('korean' phonetic_mode),
-- safely upgrades existing users who already added Korean as a custom language,
-- adds Korean as a 4th default language for users without Korean,
-- and translates default language labels & RPC messages to English.

-- 1. Expand phonetic_mode check constraint to include 'korean'
alter table public.languages
  drop constraint if exists languages_phonetic_mode_check;

alter table public.languages
  add constraint languages_phonetic_mode_check
  check (phonetic_mode in ('none', 'pinyin', 'romaji', 'korean'));

-- 2. Upgrade existing users who already added Korean as a custom language
--    (preserves their language id, journal_entries, vocab_bank, and vocab_items)
update public.languages
set
  phonetic_mode = 'korean',
  badge_label = case when trim(coalesce(badge_label, '')) = '' then '한국어' else badge_label end,
  name = case when lower(trim(name)) in ('korea', 'bahasa korea') then 'Korean' else name end
where lower(slug) like 'korea%'
   or lower(trim(name)) in ('korea', 'korean', 'bahasa korea', '한국어');

-- 3. Add Korean for existing users who do NOT already have a Korean language row
insert into public.languages (user_id, slug, name, badge_label, phonetic_mode, is_default)
select p.id, 'korean', 'Korean', '한국어', 'korean', true
from public.profiles p
where not exists (
  select 1 from public.languages l
  where l.user_id = p.id
    and (
      lower(l.slug) like 'korea%'
      or lower(trim(l.name)) in ('korea', 'korean', 'bahasa korea', '한국어')
    )
)
on conflict (user_id, slug) do nothing;

-- 4. Update Indonesian default language display names to English (keep id and slug intact)
update public.languages
set name = 'English'
where slug = 'inggris' and name = 'Inggris';

update public.languages
set name = 'Japanese'
where slug = 'jepang' and name = 'Jepang';

-- 5. Update new-user trigger to seed 4 default languages in English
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
    (new.id, 'english', 'English', 'EN', 'none', true),
    (new.id, 'mandarin', 'Mandarin', '中文', 'pinyin', true),
    (new.id, 'japanese', 'Japanese', '日本語', 'romaji', true),
    (new.id, 'korean', 'Korean', '한국어', 'korean', true)
  on conflict (user_id, slug) do nothing;

  return new;
end;
$$;

-- 6. Update log_vocab_to_journal RPC error messages to English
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
    raise exception 'Word cannot be empty';
  end if;

  if not exists (
    select 1 from public.journal_entries
    where id = p_journal_id and user_id = v_user_id and language_id = p_language_id
  ) then
    raise exception 'Journal entry not found';
  end if;

  select * into v_bank
  from public.vocab_bank
  where user_id = v_user_id
    and language_id = p_language_id
    and normalized_word = v_norm;

  if found then
    if exists (
      select 1 from public.vocab_items
      where journal_id = p_journal_id and bank_id = v_bank.id
    ) then
      raise exception 'DUPLICATE_SAME_DAY: "%" is already logged today. You can review it again tomorrow to boost mastery.', v_trimmed_word;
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
