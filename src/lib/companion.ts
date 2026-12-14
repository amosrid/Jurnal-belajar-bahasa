import type { Language, StreakSummary, VocabBankItem } from '../types/journal';
import { isJapaneseLanguage, isKoreanLanguage } from './phonetics';

export type CompanionSpecies = 'red-panda' | 'cozy-cat' | 'fox';
export type CompanionMode = 'active' | 'rest' | 'hidden';
export type CompanionPlacement = 'floating' | 'shelf';
export type CompanionPose =
  | 'walk-1'
  | 'walk-2'
  | 'walk-3'
  | 'walk-4'
  | 'idle'
  | 'idle-wag'
  | 'idle-blink'
  | 'sit'
  | 'sit-wag'
  | 'sleep'
  | 'study'
  | 'celebrate';

export interface CompanionPrefs {
  species: CompanionSpecies;
  mode: CompanionMode;
  placement: CompanionPlacement;
}

export interface CompanionReaction {
  id: number;
  text: string;
  pose: 'study' | 'celebrate' | 'sit' | null;
  durationMs: number;
}

export const COMPANION_SPECIES_OPTIONS: ReadonlyArray<{
  value: CompanionSpecies;
  label: string;
}> = [
  { value: 'red-panda', label: 'Red Panda' },
  { value: 'cozy-cat', label: 'Cozy Cat' },
  { value: 'fox', label: 'Little Fox' },
];

export const COMPANION_MODE_OPTIONS: ReadonlyArray<{
  value: CompanionMode;
  label: string;
}> = [
  { value: 'active', label: 'Active' },
  { value: 'rest', label: 'Rest Mode (Ledge Nap)' },
  { value: 'hidden', label: 'Off (Hidden)' },
];

export const COMPANION_PLACEMENT_OPTIONS: ReadonlyArray<{
  value: CompanionPlacement;
  label: string;
}> = [
  { value: 'floating', label: 'Bottom-Right (Floating)' },
  { value: 'shelf', label: 'Top Streak Shelf (Walking)' },
];

const COMPANION_STORAGE_KEY = 'xue_companion_prefs_v1';

const DEFAULT_PREFS: CompanionPrefs = {
  species: 'red-panda',
  mode: 'active',
  placement: 'floating',
};

const VALID_SPECIES = new Set<CompanionSpecies>(['red-panda', 'cozy-cat', 'fox']);
const VALID_MODES = new Set<CompanionMode>(['active', 'rest', 'hidden']);
const VALID_PLACEMENTS = new Set<CompanionPlacement>(['floating', 'shelf']);

/**
 * Loads companion preferences from localStorage with safe defaults.
 */
export function loadCompanionPrefs(): CompanionPrefs {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_PREFS;
    const raw = localStorage.getItem(COMPANION_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<CompanionPrefs>;
    const species = parsed.species && VALID_SPECIES.has(parsed.species)
      ? parsed.species
      : DEFAULT_PREFS.species;
    const mode = parsed.mode && VALID_MODES.has(parsed.mode)
      ? parsed.mode
      : DEFAULT_PREFS.mode;
    const placement = parsed.placement && VALID_PLACEMENTS.has(parsed.placement)
      ? parsed.placement
      : DEFAULT_PREFS.placement;
    return { species, mode, placement };
  } catch {
    return DEFAULT_PREFS;
  }
}

/**
 * Saves companion preferences to localStorage.
 */
export function saveCompanionPrefs(prefs: CompanionPrefs): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(COMPANION_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors in restricted browsers
  }
}

/**
 * Returns a short, localized encouragement cheer when switching language tabs.
 */
export function getLanguageCheer(
  language: Pick<Language, 'slug' | 'name' | 'phonetic_mode'> | null | undefined
): string {
  if (!language) return 'Happy studying!';
  if (
    language.phonetic_mode === 'pinyin' ||
    language.slug.toLowerCase() === 'mandarin' ||
    language.name.trim().toLowerCase() === 'mandarin'
  ) {
    return '加油! Jiāyóu!';
  }
  if (isJapaneseLanguage(language)) {
    return 'がんばって! Ganbatte!';
  }
  if (isKoreanLanguage(language)) {
    return '화이팅! Hwaiting!';
  }

  const slug = language.slug.toLowerCase();
  const name = language.name.trim().toLowerCase();

  if (slug === 'english' || slug === 'inggris' || name === 'english' || name === 'inggris') {
    return "Let's do this!";
  }
  if (slug.startsWith('span') || name === 'spanish' || name === 'español' || name === 'spanyol') {
    return '¡Vamos!';
  }
  if (slug.startsWith('fren') || slug.startsWith('pran') || name === 'french' || name === 'français' || name === 'prancis') {
    return 'Allez!';
  }
  if (slug.startsWith('germ') || slug.startsWith('jerm') || name === 'german' || name === 'deutsch' || name === 'jerman') {
    return "Los geht's!";
  }
  if (slug.startsWith('ital') || name === 'italian' || name === 'italiano' || name === 'italia') {
    return 'Forza!';
  }

  return 'Happy studying!';
}

/**
 * Picks 1 random vocabulary word with a non-empty meaning for a quick recall check.
 * Prefers the active language and weights lower-mastery words (mastery_score <= 3).
 */
export function pickMiniQuizWord(
  vocabBank: VocabBankItem[],
  activeLanguageId: string | null,
  excludeId?: string | null,
  rng: () => number = Math.random
): VocabBankItem | null {
  const withMeaning = vocabBank.filter((b) => b.meaning.trim().length > 0);
  if (withMeaning.length === 0) return null;

  const inLang = activeLanguageId
    ? withMeaning.filter((b) => b.language_id === activeLanguageId)
    : [];
  const pool = inLang.length > 0 ? inLang : withMeaning;

  const candidates =
    pool.length > 1 && excludeId ? pool.filter((b) => b.id !== excludeId) : pool;

  const due = candidates.filter((b) => b.mastery_score <= 3);
  const finalPool = due.length > 0 && rng() < 0.75 ? due : candidates;

  const index = Math.min(finalPool.length - 1, Math.floor(rng() * finalPool.length));
  return finalPool[index] ?? null;
}

/**
 * Returns the treat button label and reaction bubble for a companion species.
 */
export function getCompanionTreat(
  species: CompanionSpecies
): { label: string; reactionText: string } {
  if (species === 'red-panda') {
    return { label: 'Feed Bamboo', reactionText: 'Munch munch~ crisp bamboo!' };
  }
  if (species === 'cozy-cat') {
    return { label: 'Fish Biscuit', reactionText: 'Purr~ tasty biscuit!' };
  }
  return { label: 'Sweet Berry', reactionText: 'Yip! Sweet forest berry!' };
}

/**
 * Returns the always-on speech bubble lines for the companion.
 * Awake lines mix the language cheer with streak progress; sleeping lines are calm nap messages.
 */
export function getAmbientLines(params: {
  language: Pick<Language, 'slug' | 'name' | 'phonetic_mode'> | null | undefined;
  streak: Pick<StreakSummary, 'completed_today' | 'daily_target' | 'today_vocab_total' | 'current_streak'>;
  sleeping: boolean;
}): string[] {
  const { language, streak, sleeping } = params;
  const remaining = Math.max(0, streak.daily_target - streak.today_vocab_total);

  if (sleeping) {
    return [
      'Zzz... dreaming of new words~',
      streak.completed_today
        ? 'Zzz... flame is safe, nap time~'
        : 'Zzz... wake me up when it\'s study time!',
      'Zzz... rest well, study well.',
    ];
  }

  return [
    getLanguageCheer(language),
    streak.completed_today
      ? streak.current_streak > 1
        ? `Goal done! ${streak.current_streak}-day streak!`
        : 'Goal done! Flame is safe today!'
      : `${remaining} more vocab to keep the flame lit!`,
    'Small steps every day add up!',
    'Click me for a quick recall quiz!',
  ];
}

/**
 * Returns a companion reaction tailored to Practice (Flashcards & Match Pairs) events.
 */
export function getPracticeCoachReaction(
  event:
    | { kind: 'card-prompt' }
    | { kind: 'answer-good'; xpApplied: number; cappedToday: boolean }
    | { kind: 'answer-easy'; xpApplied: number; cappedToday: boolean }
    | { kind: 'level-up'; word: string; nextMastery: number }
    | { kind: 'combo'; combo: number }
    | { kind: 'round-clear'; accuracyPct: number }
    | { kind: 'mistake' }
): CompanionReaction {
  const id = Date.now();
  switch (event.kind) {
    case 'card-prompt':
      return {
        id,
        text: 'Focus on the characters—no peeking!',
        pose: 'study',
        durationMs: 2600,
      };
    case 'level-up':
      return {
        id,
        text: `Level Up! ${event.word} → ${event.nextMastery}/5!`,
        pose: 'celebrate',
        durationMs: 4000,
      };
    case 'answer-easy':
      return {
        id,
        text: event.cappedToday
          ? 'Instant recall! Daily mastery cap reached~'
          : `Instant recall! +${event.xpApplied} XP!`,
        pose: 'celebrate',
        durationMs: 2800,
      };
    case 'answer-good':
      return {
        id,
        text: event.cappedToday
          ? 'Solid recall! Keep reinforcing~'
          : `Nice memory! +${event.xpApplied} XP`,
        pose: 'celebrate',
        durationMs: 2600,
      };
    case 'combo':
      return {
        id,
        text: `${event.combo}x Combo! Sharp eyes!`,
        pose: 'celebrate',
        durationMs: 2600,
      };
    case 'round-clear':
      return {
        id,
        text:
          event.accuracyPct >= 90
            ? 'Flawless round! 加油! Jiāyóu!'
            : `Round cleared (${event.accuracyPct}%)! Nice work!`,
        pose: 'celebrate',
        durationMs: 3600,
      };
    case 'mistake':
      return {
        id,
        text: "No worries—mistakes build stronger memory!",
        pose: 'sit',
        durationMs: 2600,
      };
  }
}

/**
 * Returns the patting/petting reaction text for a companion species.
 */
export function getCompanionPetReaction(species: CompanionSpecies): string {
  if (species === 'red-panda') {
    return 'Happy squeak! Ready to study!';
  }
  if (species === 'cozy-cat') {
    return 'Purrrr~ keep going!';
  }
  return 'Happy tail wag! You got this!';
}
