import { generatePinyinIfHanzi, isJapaneseLanguage, isKoreanLanguage } from './phonetics';
import type { Language, VocabBankItem } from '../types/journal';

export type FlashcardRating = 'again' | 'hard' | 'good' | 'easy';
export type FlashcardPromptMode = 'script-only' | 'meaning-to-word' | 'word-with-reading';
export type MatchPairMode = 'reading-to-script' | 'word-to-meaning' | 'reading-to-meaning';

export interface WordPracticeMeta {
  xp: number; // 0..99 sub-level progress toward next mastery level
  nextDueAt: string | null; // ISO timestamp
  intervalDays: number;
  dailyDate: string; // YYYY-MM-DD local date
  dailyNetXpGained: number; // capped at DAILY_MAX_XP_GAIN (+100) per word per day
  lastReviewedAt: string | null;
}

export type PracticeSrsMap = Record<string, WordPracticeMeta>;

export interface PracticeOutcome {
  previousMastery: number;
  nextMastery: number;
  masteryDelta: number;
  xpApplied: number;
  leveledUp: boolean;
  leveledDown: boolean;
  cappedToday: boolean;
  nextMeta: WordPracticeMeta;
}

export interface MatchCardPair {
  bankItem: VocabBankItem;
  prompt: string;
  target: string;
  reading: string;
}

export interface MatchTile {
  id: string;
  bankId: string;
  side: 'left' | 'right';
  text: string;
  normText: string;
  subLabel?: string;
}

export interface MatchRound {
  mode: MatchPairMode;
  pairs: MatchCardPair[];
  leftTiles: MatchTile[];
  rightTiles: MatchTile[];
}

export const XP_PER_MASTERY_LEVEL = 100;
export const DAILY_MAX_XP_GAIN = 100;
export const PRACTICE_SRS_STORAGE_KEY = 'xue_practice_srs_v1';

const DEFAULT_WORD_META = (localToday: string): WordPracticeMeta => ({
  xp: 0,
  nextDueAt: null,
  intervalDays: 0,
  dailyDate: localToday,
  dailyNetXpGained: 0,
  lastReviewedAt: null,
});

export function loadPracticeSrsMap(): PracticeSrsMap {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(PRACTICE_SRS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as PracticeSrsMap;
  } catch {
    return {};
  }
}

export function savePracticeSrsMap(map: PracticeSrsMap): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(PRACTICE_SRS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors in restricted browsers
  }
}

export function getWordPracticeMeta(
  srsMap: PracticeSrsMap,
  bankId: string,
  localToday: string
): WordPracticeMeta {
  const existing = srsMap[bankId];
  if (!existing) return DEFAULT_WORD_META(localToday);
  const sameDay = existing.dailyDate === localToday;
  return {
    xp: Math.max(0, Math.min(XP_PER_MASTERY_LEVEL - 1, Math.round(existing.xp || 0))),
    nextDueAt: existing.nextDueAt ?? null,
    intervalDays: Math.max(0, Number(existing.intervalDays) || 0),
    dailyDate: localToday,
    dailyNetXpGained: sameDay ? Math.max(0, Math.round(existing.dailyNetXpGained || 0)) : 0,
    lastReviewedAt: existing.lastReviewedAt ?? null,
  };
}

export function isWordDue(
  item: Pick<VocabBankItem, 'id' | 'mastery_score'>,
  srsMap: PracticeSrsMap,
  nowMs: number = Date.now()
): boolean {
  const meta = srsMap[item.id];
  if (!meta || !meta.nextDueAt) {
    // Never reviewed in practice: due unless already mastered (5/5)
    return item.mastery_score < 5;
  }
  const dueMs = Date.parse(meta.nextDueAt);
  if (Number.isNaN(dueMs)) return true;
  return dueMs <= nowMs;
}

export function countDueWords(
  items: Pick<VocabBankItem, 'id' | 'mastery_score'>[],
  srsMap: PracticeSrsMap,
  nowMs: number = Date.now()
): number {
  let count = 0;
  for (const item of items) {
    if (isWordDue(item, srsMap, nowMs)) count += 1;
  }
  return count;
}

function addDaysIso(nowIso: string, days: number): string {
  const baseMs = Date.parse(nowIso);
  const safeBase = Number.isNaN(baseMs) ? Date.now() : baseMs;
  return new Date(safeBase + days * 24 * 60 * 60 * 1000).toISOString();
}

function applyXpDelta(params: {
  currentMastery: number;
  meta: WordPracticeMeta;
  rawDeltaXp: number;
  nextIntervalDays: number;
  localToday: string;
  nowIso: string;
}): PracticeOutcome {
  const { currentMastery, meta, rawDeltaXp, nextIntervalDays, localToday, nowIso } = params;
  const clampedMastery = Math.max(1, Math.min(5, Math.round(currentMastery)));
  const sameDay = meta.dailyDate === localToday;
  const currentDailyGain = sameDay ? meta.dailyNetXpGained : 0;

  let xpApplied = rawDeltaXp;
  let cappedToday = false;

  if (rawDeltaXp > 0) {
    const remainingBudget = Math.max(0, DAILY_MAX_XP_GAIN - currentDailyGain);
    if (remainingBudget === 0) {
      xpApplied = 0;
      cappedToday = true;
    } else if (rawDeltaXp > remainingBudget) {
      xpApplied = remainingBudget;
      cappedToday = true;
    }
  }

  let nextMastery = clampedMastery;
  let nextXp = meta.xp + xpApplied;

  while (nextXp >= XP_PER_MASTERY_LEVEL && nextMastery < 5) {
    nextXp -= XP_PER_MASTERY_LEVEL;
    nextMastery += 1;
  }

  if (nextMastery >= 5) {
    nextMastery = 5;
    nextXp = 0;
  }

  while (nextXp < 0) {
    if (nextMastery > 1) {
      nextMastery -= 1;
      nextXp += XP_PER_MASTERY_LEVEL;
    } else {
      nextXp = 0;
      break;
    }
  }

  const nextDailyGain =
    xpApplied > 0 ? Math.min(DAILY_MAX_XP_GAIN, currentDailyGain + xpApplied) : currentDailyGain;

  return {
    previousMastery: clampedMastery,
    nextMastery,
    masteryDelta: nextMastery - clampedMastery,
    xpApplied,
    leveledUp: nextMastery > clampedMastery,
    leveledDown: nextMastery < clampedMastery,
    cappedToday,
    nextMeta: {
      xp: nextXp,
      nextDueAt: addDaysIso(nowIso, nextIntervalDays),
      intervalDays: nextIntervalDays,
      dailyDate: localToday,
      dailyNetXpGained: nextDailyGain,
      lastReviewedAt: nowIso,
    },
  };
}

/**
 * Applies an Anki-style flashcard rating to a word's mastery & SRS schedule.
 * If the learner peeked at the reading on a script-only card, 'easy' is downgraded to 'hard'.
 */
export function applyFlashcardReview(params: {
  item: Pick<VocabBankItem, 'mastery_score'>;
  meta: WordPracticeMeta;
  rating: FlashcardRating;
  peekedReading?: boolean;
  localToday: string;
  nowIso?: string;
}): PracticeOutcome {
  const { item, meta, peekedReading = false, localToday } = params;
  const nowIso = params.nowIso ?? new Date().toISOString();
  const effectiveRating: FlashcardRating =
    peekedReading && params.rating === 'easy' ? 'hard' : params.rating;

  const baseInterval = Math.max(0.5, meta.intervalDays || 0.5);
  let rawDeltaXp = 0;
  let nextIntervalDays = 1;

  if (effectiveRating === 'again') {
    rawDeltaXp = -50;
    nextIntervalDays = 0;
  } else if (effectiveRating === 'hard') {
    rawDeltaXp = 25;
    nextIntervalDays = 0.5;
  } else if (effectiveRating === 'good') {
    rawDeltaXp = 50;
    nextIntervalDays = Math.min(7, Math.max(1, Math.round(baseInterval * 2)));
  } else {
    rawDeltaXp = 100;
    nextIntervalDays = Math.min(14, Math.max(4, Math.round(baseInterval * 3.5)));
  }

  return applyXpDelta({
    currentMastery: item.mastery_score,
    meta,
    rawDeltaXp,
    nextIntervalDays,
    localToday,
    nowIso,
  });
}

/**
 * Resets a word's sub-level XP to 0 when the user manually changes its mastery level.
 */
export function resetWordPracticeXp(
  srsMap: PracticeSrsMap,
  bankId: string,
  localToday: string
): WordPracticeMeta {
  const existing = getWordPracticeMeta(srsMap, bankId, localToday);
  return {
    ...existing,
    xp: 0,
  };
}

/**
 * Applies a Match Pairs round outcome for one word based on mistakes made involving that word.
 * - 0 mistakes: +35 XP (3 clean rounds = +1 level)
 * - 1 mistake: +10 XP
 * - 2+ mistakes: -25 XP
 *
 * Unlike Flashcard Good/Easy, a single partial-XP match keeps the word Due today until it
 * levels up, hits the daily cap, or is already Mastered (5/5).
 */
export function applyMatchRoundResult(params: {
  item: Pick<VocabBankItem, 'mastery_score'>;
  meta: WordPracticeMeta;
  mistakesOnWord: number;
  localToday: string;
  nowIso?: string;
}): PracticeOutcome {
  const { item, meta, mistakesOnWord, localToday } = params;
  const nowIso = params.nowIso ?? new Date().toISOString();

  let rawDeltaXp = 35;
  if (mistakesOnWord === 1) {
    rawDeltaXp = 10;
  } else if (mistakesOnWord >= 2) {
    rawDeltaXp = -25;
  }

  const outcome = applyXpDelta({
    currentMastery: item.mastery_score,
    meta,
    rawDeltaXp,
    nextIntervalDays: 0,
    localToday,
    nowIso,
  });

  const shouldDeferToTomorrow =
    mistakesOnWord < 2 &&
    (outcome.leveledUp ||
      outcome.nextMastery >= 5 ||
      outcome.nextMeta.dailyNetXpGained >= DAILY_MAX_XP_GAIN);

  if (!shouldDeferToTomorrow) {
    return outcome;
  }

  const deferredIntervalDays = Math.max(1, meta.intervalDays || 1);
  return {
    ...outcome,
    nextMeta: {
      ...outcome.nextMeta,
      intervalDays: deferredIntervalDays,
      nextDueAt: addDaysIso(nowIso, deferredIntervalDays),
    },
  };
}

/**
 * Orders words for a Flashcard session: Due & lowest mastery first, then mid mastery, then mastered review.
 */
export function buildFlashcardQueue(
  vocabBank: VocabBankItem[],
  srsMap: PracticeSrsMap,
  options?: {
    maxCards?: number;
    nowMs?: number;
  }
): VocabBankItem[] {
  const nowMs = options?.nowMs ?? Date.now();
  const maxCards = options?.maxCards ?? 25;

  const sorted = [...vocabBank].sort((a, b) => {
    const aDue = isWordDue(a, srsMap, nowMs) ? 0 : 1;
    const bDue = isWordDue(b, srsMap, nowMs) ? 0 : 1;
    if (aDue !== bDue) return aDue - bDue;

    if (a.mastery_score !== b.mastery_score) {
      return a.mastery_score - b.mastery_score;
    }

    const aReviewed = srsMap[a.id]?.lastReviewedAt ?? '';
    const bReviewed = srsMap[b.id]?.lastReviewedAt ?? '';
    if (aReviewed !== bReviewed) {
      return aReviewed.localeCompare(bReviewed);
    }

    return a.updated_at.localeCompare(b.updated_at);
  });

  return sorted.slice(0, maxCards);
}

export function resolvePracticeReading(
  item: Pick<VocabBankItem, 'word' | 'reading'>,
  language: Pick<Language, 'slug' | 'name' | 'phonetic_mode'> | null | undefined
): string {
  const trimmed = item.reading.trim();
  if (trimmed) return trimmed;
  if (language?.phonetic_mode === 'pinyin') {
    return generatePinyinIfHanzi(item.word).trim();
  }
  return '';
}

export function getDefaultMatchMode(
  language: Pick<Language, 'slug' | 'name' | 'phonetic_mode'> | null | undefined
): MatchPairMode {
  if (!language) return 'word-to-meaning';
  if (
    language.phonetic_mode === 'pinyin' ||
    isJapaneseLanguage(language) ||
    isKoreanLanguage(language) ||
    language.phonetic_mode !== 'none'
  ) {
    return 'reading-to-script';
  }
  return 'word-to-meaning';
}

function normalizeMatchText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Builds a Match Pairs round with homophone/duplicate protection so no two tiles on the same side
 * share an identical normalized reading, script, or meaning.
 */
export function buildMatchRound(params: {
  vocabBank: VocabBankItem[];
  languageMap: Map<string, Language>;
  srsMap: PracticeSrsMap;
  mode: MatchPairMode;
  roundSize?: number;
  excludeIds?: ReadonlySet<string>;
  nowMs?: number;
  rng?: () => number;
}): MatchRound {
  const {
    vocabBank,
    languageMap,
    srsMap,
    mode,
    roundSize = 5,
    excludeIds,
    nowMs = Date.now(),
    rng = Math.random,
  } = params;

  const prioritized = buildFlashcardQueue(vocabBank, srsMap, {
    maxCards: vocabBank.length,
    nowMs,
  });

  const orderedPool = excludeIds && excludeIds.size > 0
    ? [
        ...prioritized.filter((item) => !excludeIds.has(item.id)),
        ...prioritized.filter((item) => excludeIds.has(item.id)),
      ]
    : prioritized;

  const pairs: MatchCardPair[] = [];
  const usedPrompts = new Set<string>();
  const usedTargets = new Set<string>();

  for (const item of orderedPool) {
    if (pairs.length >= roundSize) break;
    const lang = languageMap.get(item.language_id);
    const reading = resolvePracticeReading(item, lang);
    const word = item.word.trim();
    const meaning = item.meaning.trim();

    let prompt = '';
    let target = '';

    if (mode === 'reading-to-script') {
      prompt = reading;
      target = word;
    } else if (mode === 'word-to-meaning') {
      prompt = word;
      target = meaning;
    } else {
      prompt = reading;
      target = meaning;
    }

    const normPrompt = normalizeMatchText(prompt);
    const normTarget = normalizeMatchText(target);
    if (!normPrompt || !normTarget || normPrompt === normTarget) continue;
    if (usedPrompts.has(normPrompt) || usedTargets.has(normTarget)) continue;

    usedPrompts.add(normPrompt);
    usedTargets.add(normTarget);
    pairs.push({ bankItem: item, prompt, target, reading });
  }

  const leftTiles: MatchTile[] = shuffleWithRng(
    pairs.map((p) => ({
      id: `L:${p.bankItem.id}`,
      bankId: p.bankItem.id,
      side: 'left' as const,
      text: p.prompt,
      normText: normalizeMatchText(p.prompt),
    })),
    rng
  );

  const rightTiles: MatchTile[] = shuffleWithRng(
    pairs.map((p) => ({
      id: `R:${p.bankItem.id}`,
      bankId: p.bankItem.id,
      side: 'right' as const,
      text: p.target,
      normText: normalizeMatchText(p.target),
      subLabel: mode === 'word-to-meaning' ? undefined : p.bankItem.level ?? undefined,
    })),
    rng
  );

  return { mode, pairs, leftTiles, rightTiles };
}
