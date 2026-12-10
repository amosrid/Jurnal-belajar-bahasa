import cefrLevelsRaw from '../data/cefr-levels.json';
import hskLevelsRaw from '../data/hsk-levels.json';
import type { Language } from '../types/journal';

export const ENGLISH_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export const MANDARIN_LEVELS = ['HSK 1', 'HSK 2', 'HSK 3', 'HSK 4', 'HSK 5', 'HSK 6'] as const;

const CEFR_MAP = cefrLevelsRaw as Record<string, (typeof ENGLISH_LEVELS)[number]>;
const HSK_DATA = hskLevelsRaw as {
  words: Record<string, number>;
  chars: Record<string, number>;
};

export interface MasteryMeta {
  score: number;
  label: string;
  percent: number;
  tone: 'low' | 'mid' | 'high';
}

export const MASTERY_SCALE: MasteryMeta[] = [
  { score: 1, label: 'Baru Kenal', percent: 20, tone: 'low' },
  { score: 2, label: 'Masih Samar', percent: 40, tone: 'low' },
  { score: 3, label: 'Lumayan Oke', percent: 60, tone: 'mid' },
  { score: 4, label: 'Sudah Lancar', percent: 80, tone: 'high' },
  { score: 5, label: 'Sangat Hafal', percent: 100, tone: 'high' },
];

export function getMasteryMeta(score: number): MasteryMeta {
  const clamped = Math.max(1, Math.min(5, Math.round(score)));
  return MASTERY_SCALE[clamped - 1];
}

export function normalizeVocabWord(word: string): string {
  return word.trim().toLowerCase();
}

export function getLevelSystemForLanguage(
  language: Pick<Language, 'slug' | 'name' | 'phonetic_mode'> | null | undefined
): { kind: 'cefr' | 'hsk' | 'none'; options: readonly string[] } {
  if (!language) return { kind: 'none', options: [] };
  const slug = language.slug.toLowerCase();
  const name = language.name.toLowerCase();

  if (slug === 'inggris' || name === 'inggris' || name === 'english') {
    return { kind: 'cefr', options: ENGLISH_LEVELS };
  }
  if (slug === 'mandarin' || name === 'mandarin' || language.phonetic_mode === 'pinyin') {
    return { kind: 'hsk', options: MANDARIN_LEVELS };
  }
  return { kind: 'none', options: [] };
}

function lookupEnglishWord(token: string): (typeof ENGLISH_LEVELS)[number] | null {
  if (!token) return null;
  if (CEFR_MAP[token]) return CEFR_MAP[token];

  // Lightweight inflection fallbacks so plural/conjugated English words still resolve automatically
  const candidates: string[] = [];
  if (token.endsWith('ies') && token.length > 4) {
    candidates.push(`${token.slice(0, -3)}y`);
  }
  if (token.endsWith('es') && token.length > 3) {
    candidates.push(token.slice(0, -2), token.slice(0, -1));
  }
  if (token.endsWith('s') && token.length > 2) {
    candidates.push(token.slice(0, -1));
  }
  if (token.endsWith('ied') && token.length > 4) {
    candidates.push(`${token.slice(0, -3)}y`);
  }
  if (token.endsWith('ed') && token.length > 3) {
    const stem = token.slice(0, -2);
    candidates.push(stem, `${stem}e`);
    if (stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.push(stem.slice(0, -1));
    }
  }
  if (token.endsWith('ing') && token.length > 4) {
    const stem = token.slice(0, -3);
    candidates.push(stem, `${stem}e`);
    if (stem.length > 2 && stem[stem.length - 1] === stem[stem.length - 2]) {
      candidates.push(stem.slice(0, -1));
    }
  }
  if (token.endsWith('ly') && token.length > 3) {
    candidates.push(token.slice(0, -2));
  }

  for (const cand of candidates) {
    if (CEFR_MAP[cand]) return CEFR_MAP[cand];
  }
  return null;
}

function detectMandarinHskLevel(rawWord: string): string | null {
  const cleaned = rawWord.trim().replace(/[\s，。！？、,.!?]+/g, '');
  if (!cleaned) return null;

  const exact = HSK_DATA.words[cleaned];
  if (exact) {
    return `HSK ${Math.max(1, Math.min(6, exact))}`;
  }

  // Fallback for compounds/short phrases: take highest HSK level of its Hanzi characters
  const chars = Array.from(cleaned).filter((ch) => /[\u4e00-\u9fff\u3400-\u4dbf]/.test(ch));
  if (chars.length === 0) return null;

  let maxCharLvl = 0;
  for (const ch of chars) {
    const charLvl = HSK_DATA.chars[ch];
    if (charLvl && charLvl > maxCharLvl) {
      maxCharLvl = charLvl;
    }
  }

  if (maxCharLvl > 0) {
    return `HSK ${Math.max(1, Math.min(6, maxCharLvl))}`;
  }
  return null;
}

function detectEnglishCefrLevel(rawWord: string): string | null {
  const norm = normalizeVocabWord(rawWord).replace(/[.,!?;:'"()]+/g, '');
  if (!norm) return null;

  const direct = lookupEnglishWord(norm);
  if (direct) return direct;

  const words = norm.split(/\s+/).filter(Boolean);
  if (words.length <= 1) return null;

  let maxIdx = -1;
  for (const w of words) {
    const lvl = lookupEnglishWord(w);
    if (lvl) {
      const idx = ENGLISH_LEVELS.indexOf(lvl);
      if (idx > maxIdx) maxIdx = idx;
    }
  }

  return maxIdx >= 0 ? ENGLISH_LEVELS[maxIdx] : null;
}

/**
 * Automatically detects HSK 1-5 (Mandarin) or CEFR A1-C2 (English) level from the built-in bank.
 */
export function detectVocabLevel(
  word: string,
  language: Pick<Language, 'slug' | 'name' | 'phonetic_mode'> | null | undefined
): string | null {
  const { kind } = getLevelSystemForLanguage(language);
  if (kind === 'hsk') {
    return detectMandarinHskLevel(word);
  }
  if (kind === 'cefr') {
    return detectEnglishCefrLevel(word);
  }
  return null;
}
