import { describe, expect, it } from 'vitest';
import type { Language, VocabBankItem } from '../types/journal';
import {
  applyFlashcardReview,
  applyMatchRoundResult,
  buildFlashcardQueue,
  buildMatchRound,
  getDefaultMatchMode,
  getWordPracticeMeta,
  isWordDue,
  resetWordPracticeXp,
  type PracticeSrsMap,
} from './practiceEngine';

const ZH_LANG: Language = {
  id: 'lang-zh',
  user_id: 'u1',
  slug: 'mandarin',
  name: 'Mandarin',
  badge_label: '中文',
  phonetic_mode: 'pinyin',
  is_default: true,
  created_at: '2026-12-01T00:00:00Z',
};

const EN_LANG: Language = {
  id: 'lang-en',
  user_id: 'u1',
  slug: 'english',
  name: 'English',
  badge_label: 'EN',
  phonetic_mode: 'none',
  is_default: true,
  created_at: '2026-12-01T00:00:00Z',
};

function makeItem(overrides: Partial<VocabBankItem> & { id: string; word: string }): VocabBankItem {
  return {
    user_id: 'u1',
    language_id: ZH_LANG.id,
    normalized_word: overrides.word.toLowerCase(),
    reading: '',
    meaning: '',
    level: null,
    mastery_score: 1,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

describe('practiceEngine — XP mastery, daily cap, SRS queue & Match Pairs', () => {
  const today = '2026-12-13';
  const nowIso = '2026-12-13T10:00:00.000Z';

  it('awards +50 XP for Good (2 Good = +1 level) and enforces the +100 XP/day cap per word', () => {
    const emptyMeta = getWordPracticeMeta({}, 'w1', today);

    const r1 = applyFlashcardReview({
      item: { mastery_score: 1 },
      meta: emptyMeta,
      rating: 'good',
      localToday: today,
      nowIso,
    });
    expect(r1.nextMastery).toBe(1);
    expect(r1.nextMeta.xp).toBe(50);
    expect(r1.leveledUp).toBe(false);
    expect(r1.cappedToday).toBe(false);

    const r2 = applyFlashcardReview({
      item: { mastery_score: r1.nextMastery },
      meta: r1.nextMeta,
      rating: 'good',
      localToday: today,
      nowIso,
    });
    expect(r2.nextMastery).toBe(2);
    expect(r2.nextMeta.xp).toBe(0);
    expect(r2.leveledUp).toBe(true);
    expect(r2.nextMeta.dailyNetXpGained).toBe(100);

    // A 3rd review on the same day is capped at +0 XP so users cannot farm 1 -> 5 in one sitting
    const r3 = applyFlashcardReview({
      item: { mastery_score: r2.nextMastery },
      meta: r2.nextMeta,
      rating: 'easy',
      localToday: today,
      nowIso,
    });
    expect(r3.nextMastery).toBe(2);
    expect(r3.xpApplied).toBe(0);
    expect(r3.cappedToday).toBe(true);

    // Next calendar day unlocks daily XP budget again
    const nextDay = applyFlashcardReview({
      item: { mastery_score: r3.nextMastery },
      meta: r3.nextMeta,
      rating: 'easy',
      localToday: '2026-12-14',
      nowIso: '2026-12-14T10:00:00.000Z',
    });
    expect(nextDay.nextMastery).toBe(3);
    expect(nextDay.leveledUp).toBe(true);
  });

  it('downgrades Easy to Hard (+25 XP) when peekedReading is true and allows Again to drop mastery (min 1)', () => {
    const meta = getWordPracticeMeta({}, 'w2', today);
    const peeked = applyFlashcardReview({
      item: { mastery_score: 2 },
      meta,
      rating: 'easy',
      peekedReading: true,
      localToday: today,
      nowIso,
    });
    expect(peeked.xpApplied).toBe(25);
    expect(peeked.nextMastery).toBe(2);

    const forgot = applyFlashcardReview({
      item: { mastery_score: 2 },
      meta,
      rating: 'again',
      localToday: today,
      nowIso,
    });
    expect(forgot.nextMastery).toBe(1);
    expect(forgot.leveledDown).toBe(true);
    expect(forgot.nextMeta.xp).toBe(50);

    // Cannot drop below 1
    const floorCheck = applyFlashcardReview({
      item: { mastery_score: 1 },
      meta,
      rating: 'again',
      localToday: today,
      nowIso,
    });
    expect(floorCheck.nextMastery).toBe(1);
    expect(floorCheck.nextMeta.xp).toBe(0);
  });

  it('computes Match Pairs XP (+35 clean, +10 after 1 mistake, -25 after 2+ mistakes) and keeps partial-XP words Due', () => {
    let meta = getWordPracticeMeta({}, 'w3', today);
    let mastery = 1;
    const nowMs = Date.parse(nowIso);

    // Round 1 (+35 XP): not leveled up yet, so word stays Due today!
    const r1 = applyMatchRoundResult({
      item: { mastery_score: mastery },
      meta,
      mistakesOnWord: 0,
      localToday: today,
      nowIso,
    });
    expect(r1.nextMastery).toBe(1);
    expect(r1.nextMeta.xp).toBe(35);
    expect(isWordDue({ id: 'w3', mastery_score: r1.nextMastery }, { w3: r1.nextMeta }, nowMs)).toBe(true);

    // Round 2 (+35 XP -> 70 XP): still Due today
    const r2 = applyMatchRoundResult({
      item: { mastery_score: r1.nextMastery },
      meta: r1.nextMeta,
      mistakesOnWord: 0,
      localToday: today,
      nowIso,
    });
    expect(r2.nextMeta.xp).toBe(70);
    expect(isWordDue({ id: 'w3', mastery_score: r2.nextMastery }, { w3: r2.nextMeta }, nowMs)).toBe(true);

    // Round 3 (+30 XP capped at 100/day -> Level Up to 2/5): now deferred until tomorrow!
    const r3 = applyMatchRoundResult({
      item: { mastery_score: r2.nextMastery },
      meta: r2.nextMeta,
      mistakesOnWord: 0,
      localToday: today,
      nowIso,
    });
    mastery = r3.nextMastery;
    meta = r3.nextMeta;
    expect(mastery).toBe(2);
    expect(isWordDue({ id: 'w3', mastery_score: mastery }, { w3: meta }, nowMs)).toBe(false);

    // Manual mastery change resets leftover sub-level XP cleanly to 0
    const resetMeta = resetWordPracticeXp({ w3: r2.nextMeta }, 'w3', today);
    expect(resetMeta.xp).toBe(0);
    expect(resetMeta.dailyNetXpGained).toBe(70);

    const oneMistake = applyMatchRoundResult({
      item: { mastery_score: 2 },
      meta: getWordPracticeMeta({}, 'w4', today),
      mistakesOnWord: 1,
      localToday: today,
      nowIso,
    });
    expect(oneMistake.xpApplied).toBe(10);

    const twoMistakes = applyMatchRoundResult({
      item: { mastery_score: 2 },
      meta: getWordPracticeMeta({}, 'w4', today),
      mistakesOnWord: 2,
      localToday: today,
      nowIso,
    });
    expect(twoMistakes.xpApplied).toBe(-25);
    expect(twoMistakes.nextMastery).toBe(1);
  });

  it('prioritizes due and lower-mastery words in buildFlashcardQueue', () => {
    const items = [
      makeItem({ id: 'mastered', word: '你好', mastery_score: 5 }),
      makeItem({ id: 'future-due', word: '谢谢', mastery_score: 1 }),
      makeItem({ id: 'due-low', word: '明', mastery_score: 1 }),
      makeItem({ id: 'due-mid', word: '小', mastery_score: 3 }),
    ];
    const srsMap: PracticeSrsMap = {
      'future-due': {
        xp: 50,
        nextDueAt: '2026-12-20T00:00:00.000Z',
        intervalDays: 5,
        dailyDate: today,
        dailyNetXpGained: 50,
        lastReviewedAt: nowIso,
      },
    };

    const nowMs = Date.parse(nowIso);
    expect(isWordDue(items[1], srsMap, nowMs)).toBe(false);
    expect(isWordDue(items[2], srsMap, nowMs)).toBe(true);

    const queue = buildFlashcardQueue(items, srsMap, { nowMs });
    expect(queue.map((i) => i.id)).toEqual(['due-low', 'due-mid', 'future-due', 'mastered']);
  });

  it('builds Reading <-> Script Match Pairs with Mandarin fallback Pinyin and homophone protection', () => {
    const langMap = new Map<string, Language>([
      [ZH_LANG.id, ZH_LANG],
      [EN_LANG.id, EN_LANG],
    ]);

    expect(getDefaultMatchMode(ZH_LANG)).toBe('reading-to-script');
    expect(getDefaultMatchMode(EN_LANG)).toBe('word-to-meaning');

    const bank: VocabBankItem[] = [
      makeItem({ id: '1', word: '明', reading: 'míng', meaning: 'bright', mastery_score: 1 }),
      // Homophone with identical reading "míng" — must NOT appear alongside 明 in the same round
      makeItem({ id: '2', word: '名', reading: 'míng', meaning: 'name', mastery_score: 1 }),
      makeItem({ id: '3', word: '小', reading: 'xiǎo', meaning: 'small', mastery_score: 1 }),
      // Missing saved reading — auto-resolves Pinyin fallback for Mandarin Hanzi
      makeItem({ id: '4', word: '好吃', reading: '', meaning: 'delicious', mastery_score: 2 }),
    ];

    const round = buildMatchRound({
      vocabBank: bank,
      languageMap: langMap,
      srsMap: {},
      mode: 'reading-to-script',
      roundSize: 5,
      rng: () => 0.42,
    });

    expect(round.pairs.length).toBe(3);
    const prompts = round.pairs.map((p) => p.prompt);
    expect(new Set(prompts).size).toBe(prompts.length);
    expect(prompts).toContain('míng');
    expect(prompts).toContain('xiǎo');
    expect(prompts.some((p) => p.includes('hǎo'))).toBe(true);
    expect(round.leftTiles.length).toBe(3);
    expect(round.rightTiles.length).toBe(3);
  });
});
