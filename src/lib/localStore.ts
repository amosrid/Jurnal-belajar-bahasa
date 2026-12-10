import { getLocalToday, shiftIsoDate } from './date';
import type { JournalEntry, Language, Profile, VocabBankItem, VocabItem } from '../types/journal';

const STORAGE_KEY = 'xue_languages_local_v2';
export const DEMO_USER_ID = 'demo-local-user';

export interface LocalDbState {
  profile: Profile;
  languages: Language[];
  entries: JournalEntry[];
  vocabBank: VocabBankItem[];
}

function createSeedState(): LocalDbState {
  const today = getLocalToday();
  const yesterday = shiftIsoDate(today, -1);
  const twoDaysAgo = shiftIsoDate(today, -2);
  const now = new Date().toISOString();

  const languages: Language[] = [
    {
      id: 'lang-inggris',
      user_id: DEMO_USER_ID,
      slug: 'inggris',
      name: 'Inggris',
      badge_label: 'EN',
      phonetic_mode: 'none',
      is_default: true,
      created_at: now,
    },
    {
      id: 'lang-mandarin',
      user_id: DEMO_USER_ID,
      slug: 'mandarin',
      name: 'Mandarin',
      badge_label: '中文',
      phonetic_mode: 'pinyin',
      is_default: true,
      created_at: now,
    },
    {
      id: 'lang-jepang',
      user_id: DEMO_USER_ID,
      slug: 'jepang',
      name: 'Jepang',
      badge_label: '日本語',
      phonetic_mode: 'romaji',
      is_default: true,
      created_at: now,
    },
  ];

  const vocabBank: VocabBankItem[] = [
    {
      id: 'bank-1',
      user_id: DEMO_USER_ID,
      language_id: 'lang-mandarin',
      word: '你好',
      normalized_word: '你好',
      reading: 'nǐ hǎo',
      meaning: 'halo',
      level: 'HSK 1',
      mastery_score: 3,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'bank-2',
      user_id: DEMO_USER_ID,
      language_id: 'lang-mandarin',
      word: '好吃',
      normalized_word: '好吃',
      reading: 'hǎo chī',
      meaning: 'enak',
      level: 'HSK 2',
      mastery_score: 2,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'bank-3',
      user_id: DEMO_USER_ID,
      language_id: 'lang-inggris',
      word: 'consistently',
      normalized_word: 'consistently',
      reading: '',
      meaning: 'secara konsisten',
      level: 'B2',
      mastery_score: 3,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'bank-4',
      user_id: DEMO_USER_ID,
      language_id: 'lang-inggris',
      word: 'immerse',
      normalized_word: 'immerse',
      reading: '',
      meaning: 'mendalami / membenamkan diri',
      level: 'C1',
      mastery_score: 2,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'bank-5',
      user_id: DEMO_USER_ID,
      language_id: 'lang-inggris',
      word: 'fluency',
      normalized_word: 'fluency',
      reading: '',
      meaning: 'kefasihan',
      level: 'B2',
      mastery_score: 4,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'bank-6',
      user_id: DEMO_USER_ID,
      language_id: 'lang-inggris',
      word: 'articulate',
      normalized_word: 'articulate',
      reading: '',
      meaning: 'jelas dalam berbicara',
      level: 'C1',
      mastery_score: 1,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'bank-7',
      user_id: DEMO_USER_ID,
      language_id: 'lang-inggris',
      word: 'break the ice',
      normalized_word: 'break the ice',
      reading: '',
      meaning: 'mencairkan suasana',
      level: 'B2',
      mastery_score: 2,
      created_at: now,
      updated_at: now,
    },
  ];

  const yesterdayVocab: VocabItem[] = [
    {
      id: 'v-seed-1',
      journal_id: 'j-seed-yesterday',
      user_id: DEMO_USER_ID,
      bank_id: 'bank-1',
      word: '你好',
      reading: 'nǐ hǎo',
      meaning: 'halo',
      level: 'HSK 1',
      created_at: now,
    },
    {
      id: 'v-seed-2',
      journal_id: 'j-seed-yesterday',
      user_id: DEMO_USER_ID,
      bank_id: 'bank-2',
      word: '好吃',
      reading: 'hǎo chī',
      meaning: 'enak',
      level: 'HSK 2',
      created_at: now,
    },
  ];

  const twoDaysVocab: VocabItem[] = [
    {
      id: 'v-seed-3',
      journal_id: 'j-seed-2days',
      user_id: DEMO_USER_ID,
      bank_id: 'bank-3',
      word: 'consistently',
      reading: '',
      meaning: 'secara konsisten',
      level: 'B2',
      created_at: now,
    },
    {
      id: 'v-seed-4',
      journal_id: 'j-seed-2days',
      user_id: DEMO_USER_ID,
      bank_id: 'bank-4',
      word: 'immerse',
      reading: '',
      meaning: 'mendalami / membenamkan diri',
      level: 'C1',
      created_at: now,
    },
    {
      id: 'v-seed-5',
      journal_id: 'j-seed-2days',
      user_id: DEMO_USER_ID,
      bank_id: 'bank-5',
      word: 'fluency',
      reading: '',
      meaning: 'kefasihan',
      level: 'B2',
      created_at: now,
    },
    {
      id: 'v-seed-6',
      journal_id: 'j-seed-2days',
      user_id: DEMO_USER_ID,
      bank_id: 'bank-6',
      word: 'articulate',
      reading: '',
      meaning: 'jelas dalam berbicara',
      level: 'C1',
      created_at: now,
    },
    {
      id: 'v-seed-7',
      journal_id: 'j-seed-2days',
      user_id: DEMO_USER_ID,
      bank_id: 'bank-7',
      word: 'break the ice',
      reading: '',
      meaning: 'mencairkan suasana',
      level: 'B2',
      created_at: now,
    },
  ];

  const entries: JournalEntry[] = [
    {
      id: 'j-seed-yesterday',
      user_id: DEMO_USER_ID,
      language_id: 'lang-mandarin',
      entry_date: yesterday,
      notes: 'Hari ini latihan sapaan dasar dan kata sifat makanan, tapi keburu ngantuk jadi baru sempat catat 2 vocab.',
      target_snapshot: 5,
      vocab_count: yesterdayVocab.length,
      created_at: now,
      updated_at: now,
      vocab_items: yesterdayVocab,
    },
    {
      id: 'j-seed-2days',
      user_id: DEMO_USER_ID,
      language_id: 'lang-inggris',
      entry_date: twoDaysAgo,
      notes: 'Membaca artikel tentang kebiasaan belajar bahasa dan mencatat 5 kosakata baru.',
      target_snapshot: 5,
      vocab_count: twoDaysVocab.length,
      created_at: now,
      updated_at: now,
      vocab_items: twoDaysVocab,
    },
  ];

  return {
    profile: {
      id: DEMO_USER_ID,
      display_name: 'Pembelajar Lokal',
      daily_vocab_target: 5,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta',
      current_streak: 0,
      longest_streak: 1,
      last_completed_date: twoDaysAgo,
    },
    languages,
    entries,
    vocabBank,
  };
}

export function loadLocalState(): LocalDbState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createSeedState();
      saveLocalState(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<LocalDbState>;
    if (!parsed.vocabBank) {
      const seeded = createSeedState();
      saveLocalState(seeded);
      return seeded;
    }
    return parsed as LocalDbState;
  } catch {
    return createSeedState();
  }
}

export function saveLocalState(state: LocalDbState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors in restricted browsers
  }
}

export function resetLocalState(): LocalDbState {
  const seeded = createSeedState();
  saveLocalState(seeded);
  return seeded;
}
