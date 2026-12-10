# Jurnal Belajar Bahasa (`xue-languanges`)

Aplikasi web jurnal belajar bahasa harian dengan daftar kosakata (*vocab*), konversi otomatis **Hanzi → Pinyin** untuk bahasa Mandarin, target vocab harian dengan penanda merah jika belum terpenuhi, dan sistem api (**streak**) ala Duolingo.

## Fitur Utama
- **3 Bahasa Bawaan + Custom**: `Inggris`, `Mandarin` (Auto-Pinyin), `Jepang` (Romaji), serta modal `+ Custom` untuk menambah bahasa lain.
- **Auto-Pinyin Real-Time**: Mengetik karakter Hanzi (`你好`, `好吃`, `很好`) otomatis mengisi kolom Pinyin bernada menggunakan `pinyin-pro` dan tetap bisa diedit manual.
- **Jurnal Harian & List Vocab**: Catatan refleksi belajar (*auto-save*), form vocab terstruktur (`kata`, `pelafalan/pinyin`, `jenis kata`, `arti`), dan mode **Input Cepat Banyak** (`kata - arti` per baris).
- **Target Harian & Indikator Merah**: Atur target kosakata harian; entri jurnal yang jumlah vocab-nya di bawah target tampil dengan aksen dan lencana merah di Daftar Jurnal.
- **Sistem Api (Streak)**: Menghitung hari berturut-turut saat target tercapai berdasarkan tanggal lokal, menampilkan status api menyala / *at-risk* / padam, rekor terbaik, dan strip 7 hari terakhir.
- **Supabase + Mode Lokal**: Siap terhubung ke Supabase (PostgreSQL + Auth + RLS + RPC), dan otomatis menyediakan **Mode Lokal** (`localStorage`) jika `.env` belum dikonfigurasi.

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

## Menghubungkan ke Supabase

1. Buat proyek baru di [Supabase](https://supabase.com/).
2. Jalankan isi file migrasi SQL secara berurutan di **SQL Editor** Supabase:
   - `supabase/migrations/001_init_journal_schema.sql`
   - `supabase/migrations/002_streak_rpc.sql`
   - `supabase/migrations/003_vocab_bank_and_levels.sql`
3. Salin `.env.example` menjadi `.env` lalu isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`:

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

4. Restart `npm run dev` dan daftar/masuk melalui form autentikasi.

## Skrip Pengujian & Build

```bash
npm test
npm run lint
npm run build
```
