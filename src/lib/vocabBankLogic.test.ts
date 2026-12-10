import { describe, expect, it } from 'vitest';
import { detectVocabLevel, getLevelSystemForLanguage } from './levels';
import type { LocalDbState } from './localStore';
import { applyVocabLogToLocalState, getStudyHistoryForBankItem } from './vocabBankLogic';

function createEmptyState(): LocalDbState {
  return {
    profile: {
      id: 'u1',
      display_name: 'Tester',
      daily_vocab_target: 5,
      timezone: 'Asia/Jakarta',
      current_streak: 0,
      longest_streak: 0,
      last_completed_date: null,
    },
    languages: [],
    entries: [],
    vocabBank: [],
  };
}

describe('vocab bank deduplication, mastery progress, auto-levels & history', () => {
  it('blocks duplicate vocab on the same day for the same language', () => {
    const initial = createEmptyState();
    const first = applyVocabLogToLocalState(initial, {
      userId: 'u1',
      languageId: 'lang-mandarin',
      entryDate: '2026-12-10',
      word: '你好',
      reading: 'nǐ hǎo',
      meaning: 'halo',
      level: 'HSK 1',
      initialMastery: 1,
      dailyTarget: 5,
    });

    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.isRepeat).toBe(false);
    expect(first.bankItem.mastery_score).toBe(1);

    const sameDay = applyVocabLogToLocalState(first.nextState, {
      userId: 'u1',
      languageId: 'lang-mandarin',
      entryDate: '2026-12-10',
      word: ' 你好 ',
      reading: 'nǐ hǎo',
      meaning: 'halo',
      level: 'HSK 1',
      initialMastery: 1,
      dailyTarget: 5,
    });

    expect(sameDay.ok).toBe(false);
    if (sameDay.ok) return;
    expect(sameDay.reason).toBe('DUPLICATE_SAME_DAY');
  });

  it('allows logging the same vocab on a different day and increases mastery score (+1 up to 5)', () => {
    const initial = createEmptyState();
    const day1 = applyVocabLogToLocalState(initial, {
      userId: 'u1',
      languageId: 'lang-mandarin',
      entryDate: '2026-12-09',
      word: '你好',
      reading: 'nǐ hǎo',
      meaning: 'halo',
      level: 'HSK 1',
      initialMastery: 1,
      dailyTarget: 5,
    });
    expect(day1.ok).toBe(true);
    if (!day1.ok) return;

    const day2 = applyVocabLogToLocalState(day1.nextState, {
      userId: 'u1',
      languageId: 'lang-mandarin',
      entryDate: '2026-12-10',
      word: '你好',
      reading: 'nǐ hǎo',
      meaning: 'halo',
      level: 'HSK 1',
      initialMastery: 1,
      dailyTarget: 5,
    });

    expect(day2.ok).toBe(true);
    if (!day2.ok) return;
    expect(day2.isRepeat).toBe(true);
    expect(day2.bankItem.mastery_score).toBe(2);
    expect(day2.nextState.vocabBank).toHaveLength(1);

    const history = getStudyHistoryForBankItem(day2.nextState.entries, day2.bankItem);
    expect(history.map((h) => h.entryDate)).toEqual(['2026-12-10', '2026-12-09']);
  });

  it('automatically detects HSK 1-5 for Mandarin and CEFR A1-C2 for English from built-in bank', () => {
    const mandarin = { slug: 'mandarin', name: 'Mandarin', phonetic_mode: 'pinyin' as const };
    const inggris = { slug: 'inggris', name: 'Inggris', phonetic_mode: 'none' as const };
    const jepang = { slug: 'jepang', name: 'Jepang', phonetic_mode: 'romaji' as const };

    expect(getLevelSystemForLanguage(inggris).options).toEqual(['A1', 'A2', 'B1', 'B2', 'C1', 'C2']);
    expect(getLevelSystemForLanguage(mandarin).options).toEqual([
      'HSK 1',
      'HSK 2',
      'HSK 3',
      'HSK 4',
      'HSK 5',
      'HSK 6',
    ]);
    expect(getLevelSystemForLanguage(jepang).options).toEqual([]);

    // Mandarin HSK 2.0 auto-detection (including compounds via character fallback)
    expect(detectVocabLevel('你好', mandarin)).toBe('HSK 1');
    expect(detectVocabLevel('吃饭', mandarin)).toBe('HSK 1');
    expect(detectVocabLevel('好吃', mandarin)).toBe('HSK 2');
    expect(detectVocabLevel('准备', mandarin)).toBe('HSK 2');
    expect(detectVocabLevel('很好', mandarin)).toBe('HSK 1');
    expect(detectVocabLevel('习惯', mandarin)).toBe('HSK 3');
    expect(detectVocabLevel('坚持', mandarin)).toBe('HSK 4');
    expect(detectVocabLevel('效率', mandarin)).toBe('HSK 5');
    expect(detectVocabLevel('不可思议', mandarin)).toBe('HSK 6');

    // English CEFR auto-detection (including inflections)
    expect(detectVocabLevel('hello', inggris)).toBe('A1');
    expect(detectVocabLevel('books', inggris)).toBe('A1');
    expect(detectVocabLevel('significant', inggris)).toBe('B2');
    expect(detectVocabLevel('negotiate', inggris)).toBe('B2');
    expect(detectVocabLevel('consistently', inggris)).toBe('B2');
    expect(detectVocabLevel('articulate', inggris)).toBe('C1');
    expect(detectVocabLevel('unravel', inggris)).toBe('C2');

    // Japanese returns null
    expect(detectVocabLevel('taberu', jepang)).toBeNull();
  });
});
