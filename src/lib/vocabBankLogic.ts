import { normalizeVocabWord } from './levels';
import type { LocalDbState } from './localStore';
import type { JournalEntry, VocabBankItem, VocabItem, VocabStudyOccurrence } from '../types/journal';

export interface LogVocabInput {
  userId: string;
  languageId: string;
  entryDate: string;
  word: string;
  reading: string;
  meaning: string;
  level: string | null;
  initialMastery: number;
  dailyTarget: number;
}

export type LogVocabResult =
  | {
      ok: true;
      isRepeat: boolean;
      bankItem: VocabBankItem;
      vocabItem: VocabItem;
      nextState: LocalDbState;
    }
  | {
      ok: false;
      reason: 'EMPTY' | 'DUPLICATE_SAME_DAY';
      message: string;
    };

export function applyVocabLogToLocalState(
  state: LocalDbState,
  input: LogVocabInput
): LogVocabResult {
  const trimmedWord = input.word.trim();
  const norm = normalizeVocabWord(trimmedWord);
  if (!norm) {
    return { ok: false, reason: 'EMPTY', message: 'Kata vocab tidak boleh kosong.' };
  }

  const now = new Date().toISOString();
  let nextEntries = [...state.entries];
  let entry = nextEntries.find(
    (e) => e.language_id === input.languageId && e.entry_date === input.entryDate
  );

  if (!entry) {
    entry = {
      id: `j-${crypto.randomUUID()}`,
      user_id: input.userId,
      language_id: input.languageId,
      entry_date: input.entryDate,
      notes: '',
      target_snapshot: input.dailyTarget,
      vocab_count: 0,
      created_at: now,
      updated_at: now,
      vocab_items: [],
    };
    nextEntries = [entry, ...nextEntries];
  }

  let nextBank = [...state.vocabBank];
  const existingBankIndex = nextBank.findIndex(
    (b) => b.language_id === input.languageId && b.normalized_word === norm
  );

  let bankItem: VocabBankItem;
  let isRepeat = false;

  if (existingBankIndex >= 0) {
    const existingBank = nextBank[existingBankIndex];
    const alreadyLoggedToday = (entry.vocab_items ?? []).some(
      (item) =>
        item.bank_id === existingBank.id ||
        normalizeVocabWord(item.word) === norm
    );

    if (alreadyLoggedToday) {
      return {
        ok: false,
        reason: 'DUPLICATE_SAME_DAY',
        message: `Vocab "${trimmedWord}" sudah dicatat pada tanggal ${input.entryDate}. Kamu baru bisa mencatat & menambah progresnya lagi di hari lain.`,
      };
    }

    isRepeat = true;
    bankItem = {
      ...existingBank,
      mastery_score: Math.min(5, existingBank.mastery_score + 1),
      reading: input.reading.trim() || existingBank.reading,
      meaning: input.meaning.trim() || existingBank.meaning,
      level: input.level ?? existingBank.level,
      updated_at: now,
    };
    nextBank[existingBankIndex] = bankItem;
  } else {
    bankItem = {
      id: `bank-${crypto.randomUUID()}`,
      user_id: input.userId,
      language_id: input.languageId,
      word: trimmedWord,
      normalized_word: norm,
      reading: input.reading.trim(),
      meaning: input.meaning.trim(),
      level: input.level,
      mastery_score: Math.max(1, Math.min(5, Math.round(input.initialMastery || 1))),
      created_at: now,
      updated_at: now,
    };
    nextBank = [bankItem, ...nextBank];
  }

  const vocabItem: VocabItem = {
    id: `v-${crypto.randomUUID()}`,
    journal_id: entry.id,
    user_id: input.userId,
    bank_id: bankItem.id,
    word: bankItem.word,
    reading: bankItem.reading,
    meaning: bankItem.meaning,
    level: bankItem.level,
    created_at: now,
  };

  nextEntries = nextEntries.map((e) => {
    if (e.id !== entry.id) return e;
    const nextItems = [...(e.vocab_items ?? []), vocabItem];
    return {
      ...e,
      vocab_items: nextItems,
      vocab_count: nextItems.length,
      updated_at: now,
    };
  });

  return {
    ok: true,
    isRepeat,
    bankItem,
    vocabItem,
    nextState: {
      ...state,
      entries: nextEntries,
      vocabBank: nextBank,
    },
  };
}

export function getStudyHistoryForBankItem(
  entries: JournalEntry[],
  bankItem: Pick<VocabBankItem, 'id' | 'language_id' | 'normalized_word'>
): VocabStudyOccurrence[] {
  const occurrences: VocabStudyOccurrence[] = [];

  for (const entry of entries) {
    if (entry.language_id !== bankItem.language_id) continue;
    for (const item of entry.vocab_items ?? []) {
      const matches =
        item.bank_id === bankItem.id ||
        normalizeVocabWord(item.word) === bankItem.normalized_word;
      if (matches) {
        occurrences.push({
          vocabItemId: item.id,
          journalId: entry.id,
          entryDate: entry.entry_date,
          notes: entry.notes,
        });
      }
    }
  }

  return occurrences.sort((a, b) => b.entryDate.localeCompare(a.entryDate));
}
