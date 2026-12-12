# Language Learning Journal (`xue-languanges`)

A daily language learning journal web app with a personal **Vocab Bank**, automatic **Hanzi ↔ Pinyin** conversion (with reverse Pinyin-to-Hanzi suggestions) for Mandarin, automatic **Hangul → Romanization** for Korean, auto-detected **CEFR (A1–C2)** & **HSK (1–6)** levels, daily goals with red missed-goal highlights, and a Duolingo-style learning streak.

## Key Features
- **4 Default Languages + Custom**: `English`, `Mandarin`, `Japanese`, and `Korean`, plus `+ Custom` to add more languages with configurable reading aid (`none`, `romaji`, `pinyin`, `korean`).
- **Mandarin Auto-Pinyin & Pinyin → Hanzi Picker**: Typing Hanzi (`你好`, `好吃`) auto-fills tone-marked Pinyin; typing Pinyin (`nihao`, `haochi`) in the Pinyin box suggests matching Hanzi candidates sorted by HSK frequency.
- **Korean Auto-Romanization**: Typing Hangul (`안녕하세요`, `한국어`) automatically generates Revised Romanization (`annyeonghaseyo`, `hangugeo`).
- **Automatic Level Detection**: Built-in offline dictionaries automatically tag English (`A1`–`C2`) and Mandarin (`HSK 1`–`HSK 6`) words.
- **Vocab Bank & Daily Deduplication**: Tracks mastery (`1`–`5`) and study dates for every unique word. Logging the same word twice on the same day is blocked; logging it on a new day boosts mastery (`+1`).
- **Daily Goal & Streak Flame**: Highlights missed-goal entries in red and tracks your daily streak and 7-day activity strip.
- **Supabase + Local Mode**: Connects to Supabase (PostgreSQL + Auth + RLS + RPC) or runs in Local Mode (`localStorage`) when `.env` is not configured.

## Running Locally

```bash
npm install
npm run dev
```

## Connecting Supabase

1. Create a project on [Supabase](https://supabase.com/).
2. Run the SQL migration files in order inside the Supabase **SQL Editor**:
   - `supabase/migrations/001_init_journal_schema.sql`
   - `supabase/migrations/002_streak_rpc.sql`
   - `supabase/migrations/003_vocab_bank_and_levels.sql`
   - `supabase/migrations/004_korean_reading_and_defaults.sql`
3. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

4. Restart `npm run dev` and sign in or create an account.

## Test & Build Scripts

```bash
npm test
npm run lint
npm run build
```
