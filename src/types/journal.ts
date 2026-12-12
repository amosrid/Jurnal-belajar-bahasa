export type PhoneticMode = 'none' | 'pinyin' | 'romaji' | 'korean';

export interface Profile {
  id: string;
  display_name: string | null;
  daily_vocab_target: number;
  timezone: string;
  current_streak: number;
  longest_streak: number;
  last_completed_date: string | null;
}

export interface Language {
  id: string;
  user_id: string;
  slug: string;
  name: string;
  badge_label: string;
  phonetic_mode: PhoneticMode;
  is_default: boolean;
  created_at: string;
}

export interface VocabBankItem {
  id: string;
  user_id: string;
  language_id: string;
  word: string;
  normalized_word: string;
  reading: string;
  meaning: string;
  level: string | null;
  mastery_score: number; // 1 to 5
  created_at: string;
  updated_at: string;
}

export interface VocabItem {
  id: string;
  journal_id: string;
  user_id: string;
  bank_id: string | null;
  word: string;
  reading: string;
  meaning: string;
  level: string | null;
  created_at: string;
}

export interface JournalEntry {
  id: string;
  user_id: string;
  language_id: string;
  entry_date: string; // YYYY-MM-DD
  notes: string;
  target_snapshot: number;
  vocab_count: number;
  created_at: string;
  updated_at: string;
  vocab_items?: VocabItem[];
  language?: Language;
}

export interface StreakSummary {
  current_streak: number;
  longest_streak: number;
  last_completed_date: string | null;
  completed_today: boolean;
  today_vocab_total: number;
  daily_target: number;
}

export interface WeekDayStatus {
  date: string;
  shortLabel: string;
  isToday: boolean;
  status: 'done' | 'missed' | 'pending' | 'empty';
}

export interface VocabStudyOccurrence {
  vocabItemId: string;
  journalId: string;
  entryDate: string;
  notes: string;
}
