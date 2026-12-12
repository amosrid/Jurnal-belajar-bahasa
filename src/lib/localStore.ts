import { getLocalToday, shiftIsoDate } from './date';
import type { JournalEntry, Language, Profile, VocabBankItem, VocabItem } from '../types/journal';

const STORAGE_KEY = 'xue_languages_local_v4';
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
  const threeDaysAgo = shiftIsoDate(today, -3);
  const now = new Date().toISOString();

  const languages: Language[] = [
    {
      id: 'lang-english',
      user_id: DEMO_USER_ID,
      slug: 'english',
      name: 'English',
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
      id: 'lang-japanese',
      user_id: DEMO_USER_ID,
      slug: 'japanese',
      name: 'Japanese',
      badge_label: '日本語',
      phonetic_mode: 'romaji',
      is_default: true,
      created_at: now,
    },
    {
      id: 'lang-korean',
      user_id: DEMO_USER_ID,
      slug: 'korean',
      name: 'Korean',
      badge_label: '한국어',
      phonetic_mode: 'korean',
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
      meaning: 'hello',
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
      meaning: 'delicious',
      level: 'HSK 2',
      mastery_score: 2,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'bank-3',
      user_id: DEMO_USER_ID,
      language_id: 'lang-english',
      word: 'consistently',
      normalized_word: 'consistently',
      reading: '',
      meaning: 'steadily over time',
      level: 'B2',
      mastery_score: 3,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'bank-4',
      user_id: DEMO_USER_ID,
      language_id: 'lang-english',
      word: 'immerse',
      normalized_word: 'immerse',
      reading: '',
      meaning: 'involve deeply in something',
      level: 'C1',
      mastery_score: 2,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'bank-5',
      user_id: DEMO_USER_ID,
      language_id: 'lang-english',
      word: 'fluency',
      normalized_word: 'fluency',
      reading: '',
      meaning: 'speaking smoothly and accurately',
      level: 'B2',
      mastery_score: 4,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'bank-6',
      user_id: DEMO_USER_ID,
      language_id: 'lang-english',
      word: 'articulate',
      normalized_word: 'articulate',
      reading: '',
      meaning: 'able to express ideas clearly',
      level: 'C1',
      mastery_score: 1,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'bank-7',
      user_id: DEMO_USER_ID,
      language_id: 'lang-english',
      word: 'break the ice',
      normalized_word: 'break the ice',
      reading: '',
      meaning: 'ease tension in a conversation',
      level: 'B2',
      mastery_score: 2,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'bank-8',
      user_id: DEMO_USER_ID,
      language_id: 'lang-japanese',
      word: 'ありがとう',
      normalized_word: 'ありがとう',
      reading: 'arigatou',
      meaning: 'thank you',
      level: null,
      mastery_score: 4,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'bank-9',
      user_id: DEMO_USER_ID,
      language_id: 'lang-japanese',
      word: 'コーヒー',
      normalized_word: 'コーヒー',
      reading: 'koohii',
      meaning: 'coffee',
      level: null,
      mastery_score: 3,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'bank-10',
      user_id: DEMO_USER_ID,
      language_id: 'lang-japanese',
      word: '食べる',
      normalized_word: '食べる',
      reading: 'taberu',
      meaning: 'to eat',
      level: null,
      mastery_score: 2,
      created_at: now,
      updated_at: now,
    },
    {
      id: 'bank-11',
      user_id: DEMO_USER_ID,
      language_id: 'lang-korean',
      word: '안녕하세요',
      normalized_word: '안녕하세요',
      reading: 'annyeonghaseyo',
      meaning: 'hello (polite)',
      level: null,
      mastery_score: 3,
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
      meaning: 'hello',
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
      meaning: 'delicious',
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
      meaning: 'steadily over time',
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
      meaning: 'involve deeply in something',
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
      meaning: 'speaking smoothly and accurately',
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
      meaning: 'able to express ideas clearly',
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
      meaning: 'ease tension in a conversation',
      level: 'B2',
      created_at: now,
    },
  ];

  const threeDaysJaVocab: VocabItem[] = [
    {
      id: 'v-seed-8',
      journal_id: 'j-seed-3days-ja',
      user_id: DEMO_USER_ID,
      bank_id: 'bank-8',
      word: 'ありがとう',
      reading: 'arigatou',
      meaning: 'thank you',
      level: null,
      created_at: now,
    },
    {
      id: 'v-seed-9',
      journal_id: 'j-seed-3days-ja',
      user_id: DEMO_USER_ID,
      bank_id: 'bank-9',
      word: 'コーヒー',
      reading: 'koohii',
      meaning: 'coffee',
      level: null,
      created_at: now,
    },
    {
      id: 'v-seed-10',
      journal_id: 'j-seed-3days-ja',
      user_id: DEMO_USER_ID,
      bank_id: 'bank-10',
      word: '食べる',
      reading: 'taberu',
      meaning: 'to eat',
      level: null,
      created_at: now,
    },
  ];

  const threeDaysKoVocab: VocabItem[] = [
    {
      id: 'v-seed-11',
      journal_id: 'j-seed-3days-ko',
      user_id: DEMO_USER_ID,
      bank_id: 'bank-11',
      word: '안녕하세요',
      reading: 'annyeonghaseyo',
      meaning: 'hello (polite)',
      level: null,
      created_at: now,
    },
  ];

  const entries: JournalEntry[] = [
    {
      id: 'j-seed-yesterday',
      user_id: DEMO_USER_ID,
      language_id: 'lang-mandarin',
      entry_date: yesterday,
      notes: 'Practiced basic greetings and food adjectives, got sleepy so I only logged 2 vocab words.',
      target_snapshot: 5,
      vocab_count: yesterdayVocab.length,
      created_at: now,
      updated_at: now,
      vocab_items: yesterdayVocab,
    },
    {
      id: 'j-seed-2days',
      user_id: DEMO_USER_ID,
      language_id: 'lang-english',
      entry_date: twoDaysAgo,
      notes: 'Read an article on language learning habits and logged 5 new words.',
      target_snapshot: 5,
      vocab_count: twoDaysVocab.length,
      created_at: now,
      updated_at: now,
      vocab_items: twoDaysVocab,
    },
    {
      id: 'j-seed-3days-ja',
      user_id: DEMO_USER_ID,
      language_id: 'lang-japanese',
      entry_date: threeDaysAgo,
      notes: 'Reviewed Hiragana, Katakana loanwords, and basic Kanji verbs.',
      target_snapshot: 5,
      vocab_count: threeDaysJaVocab.length,
      created_at: now,
      updated_at: now,
      vocab_items: threeDaysJaVocab,
    },
    {
      id: 'j-seed-3days-ko',
      user_id: DEMO_USER_ID,
      language_id: 'lang-korean',
      entry_date: threeDaysAgo,
      notes: 'Practiced polite Korean greetings.',
      target_snapshot: 5,
      vocab_count: threeDaysKoVocab.length,
      created_at: now,
      updated_at: now,
      vocab_items: threeDaysKoVocab,
    },
  ];

  return {
    profile: {
      id: DEMO_USER_ID,
      display_name: 'Local Learner',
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
