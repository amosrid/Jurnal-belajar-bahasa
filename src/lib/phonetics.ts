import { romanize } from 'es-hangul';
import { pinyin } from 'pinyin-pro';
import { toHiragana, toKatakana, toRomaji } from 'wanakana';
import pinyinHanziRaw from '../data/pinyin-hanzi.json';
import romanKoreanRaw from '../data/roman-korean.json';
import romajiJapaneseRaw from '../data/romaji-japanese.json';
import type { Language, PhoneticMode } from '../types/journal';

const HANZI_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf]/;
const HANGUL_REGEX = /[\uac00-\ud7a3\u1100-\u11ff\u3130-\u318f]/;
const HIRAGANA_REGEX = /[\u3040-\u309f]/;
const KATAKANA_REGEX = /[\u30a0-\u30ff]/;

const PINYIN_HANZI_MAP = pinyinHanziRaw as Record<string, string[]>;
const PINYIN_HANZI_KEYS = Object.keys(PINYIN_HANZI_MAP);

const ROMAJI_JAPANESE_MAP = romajiJapaneseRaw as Record<string, string[]>;
const ROMAJI_JAPANESE_KEYS = Object.keys(ROMAJI_JAPANESE_MAP);

const ROMAN_KOREAN_MAP = romanKoreanRaw as Record<string, string[]>;
const ROMAN_KOREAN_KEYS = Object.keys(ROMAN_KOREAN_MAP);

export type JapaneseScriptType = 'hiragana' | 'katakana' | 'kanji' | 'other';

export interface ScriptCandidate {
  text: string;
  reading: string;
  tag?: string;
}

/**
 * Checks whether a string contains at least one CJK / Hanzi character.
 */
export function containsHanzi(input: string): boolean {
  return HANZI_REGEX.test(input);
}

/**
 * Checks whether a string contains at least one Korean Hangul character.
 */
export function containsHangul(input: string): boolean {
  return HANGUL_REGEX.test(input);
}

/**
 * Checks whether a string contains at least one Japanese Hiragana character.
 */
export function containsHiragana(input: string): boolean {
  return HIRAGANA_REGEX.test(input);
}

/**
 * Checks whether a string contains at least one Japanese Katakana character.
 */
export function containsKatakana(input: string): boolean {
  return KATAKANA_REGEX.test(input);
}

/**
 * Checks whether a string contains Hiragana or Katakana characters.
 */
export function containsKana(input: string): boolean {
  return containsHiragana(input) || containsKatakana(input);
}

/**
 * Checks whether a language represents Korean (including legacy custom Korean entries).
 */
export function isKoreanLanguage(
  language: Pick<Language, 'slug' | 'name' | 'phonetic_mode'> | null | undefined
): boolean {
  if (!language) return false;
  if (language.phonetic_mode === 'korean') return true;
  const slug = language.slug.toLowerCase();
  const name = language.name.trim().toLowerCase();
  return (
    slug.startsWith('korea') ||
    name === 'korea' ||
    name === 'korean' ||
    name === 'bahasa korea' ||
    name === '한국어'
  );
}

/**
 * Checks whether a language represents Japanese.
 */
export function isJapaneseLanguage(
  language: Pick<Language, 'slug' | 'name' | 'phonetic_mode'> | null | undefined
): boolean {
  if (!language) return false;
  const slug = language.slug.toLowerCase();
  const name = language.name.trim().toLowerCase();
  return slug === 'jepang' || slug === 'japanese' || name === 'jepang' || name === 'japanese' || name === '日本語';
}

/**
 * Classifies a Japanese word into Kanji, Katakana, Hiragana, or other.
 */
export function classifyJapaneseScript(word: string): JapaneseScriptType {
  if (containsHanzi(word)) return 'kanji';
  if (containsKatakana(word)) return 'katakana';
  if (containsHiragana(word)) return 'hiragana';
  return 'other';
}

/**
 * Returns a human-readable script label for Japanese words, or null if not Japanese script.
 */
export function getJapaneseScriptLabel(
  word: string
): 'Hiragana' | 'Katakana' | 'Kanji' | null {
  const kind = classifyJapaneseScript(word);
  if (kind === 'kanji') return 'Kanji';
  if (kind === 'katakana') return 'Katakana';
  if (kind === 'hiragana') return 'Hiragana';
  return null;
}

/**
 * Normalizes legacy Indonesian default names for clean English UI display.
 */
export function formatLanguageName(
  language: Pick<Language, 'slug' | 'name'> | null | undefined
): string {
  if (!language) return '';
  const trimmed = language.name.trim();
  const lower = trimmed.toLowerCase();
  if (lower === 'inggris') return 'English';
  if (lower === 'jepang') return 'Japanese';
  if (lower === 'korea' || lower === 'bahasa korea') return 'Korean';
  return trimmed;
}

/**
 * Converts Hanzi characters to Pinyin with tone marks.
 * Returns empty string if input does not contain any Hanzi characters.
 */
export function generatePinyinIfHanzi(input: string): string {
  const trimmed = input.trim();
  if (!trimmed || !containsHanzi(trimmed)) {
    return '';
  }

  return pinyin(trimmed, {
    toneType: 'symbol',
    nonZh: 'consecutive',
  }).trim();
}

/**
 * Converts Korean Hangul characters to Revised Romanization.
 * Returns empty string if input does not contain any Hangul characters.
 */
export function generateKoreanRomanizationIfHangul(input: string): string {
  const trimmed = input.trim();
  if (!trimmed || !containsHangul(trimmed)) {
    return '';
  }

  return romanize(trimmed).trim();
}

/**
 * Converts Kana-only Japanese text (Hiragana/Katakana without Kanji) to Romaji.
 */
export function generateRomajiIfKana(input: string): string {
  const trimmed = input.trim();
  if (!trimmed || !containsKana(trimmed) || containsHanzi(trimmed)) {
    return '';
  }

  return toRomaji(trimmed).trim();
}

/**
 * Generates an automatic reading for Mandarin Hanzi, Korean Hangul, or Japanese Kana.
 */
export function generateAutoReading(
  input: string,
  mode: PhoneticMode,
  isKorean = false
): string {
  if (containsHanzi(input) && (mode === 'pinyin' || mode === 'none')) {
    return generatePinyinIfHanzi(input);
  }
  if (containsHangul(input) && (mode === 'korean' || isKorean || mode !== 'pinyin')) {
    return generateKoreanRomanizationIfHangul(input);
  }
  if (containsKana(input) && !containsHanzi(input)) {
    return generateRomajiIfKana(input);
  }
  return '';
}

/**
 * Normalizes a Pinyin query string (strips diacritics, spaces, tones, apostrophes).
 */
export function normalizePinyinQuery(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-zü]/g, '')
    .replace(/ü/g, 'u');
}

export interface HanziCandidate {
  hanzi: string;
  pinyin: string;
}

/**
 * Suggests Hanzi candidates for a given Pinyin string (e.g. "ni hao" -> "你好").
 */
export function suggestHanziFromPinyin(
  pinyinInput: string,
  limit = 8
): HanziCandidate[] {
  const norm = normalizePinyinQuery(pinyinInput);
  if (!norm) return [];

  const seen = new Set<string>();
  const collected: string[] = [];

  const pushAll = (list: string[] | undefined) => {
    if (!list) return;
    for (const item of list) {
      if (seen.has(item)) continue;
      seen.add(item);
      collected.push(item);
      if (collected.length >= limit) break;
    }
  };

  pushAll(PINYIN_HANZI_MAP[norm]);

  if (collected.length < limit && norm.length >= 2) {
    for (const key of PINYIN_HANZI_KEYS) {
      if (key !== norm && key.startsWith(norm)) {
        pushAll(PINYIN_HANZI_MAP[key]);
        if (collected.length >= limit) break;
      }
    }
  }

  return collected.map((hanzi) => ({
    hanzi,
    pinyin: generatePinyinIfHanzi(hanzi),
  }));
}

/**
 * Suggests Japanese Kanji, Hiragana, and Katakana candidates from a Romaji string.
 */
export function suggestJapaneseFromRomaji(
  romajiInput: string,
  limit = 8
): ScriptCandidate[] {
  const raw = romajiInput.trim().toLowerCase();
  const norm = raw.replace(/[^a-z]/g, '');
  if (!norm) return [];

  const seen = new Set<string>();
  const results: ScriptCandidate[] = [];

  const pushCandidate = (text: string, reading: string, tag?: string) => {
    if (!text || seen.has(text) || results.length >= limit) return;
    seen.add(text);
    results.push({ text, reading, tag });
  };

  // 1. Exact dictionary matches (e.g. "taberu" -> "食べる", "koohii" -> "コーヒー")
  for (const w of ROMAJI_JAPANESE_MAP[norm] ?? []) {
    pushCandidate(w, raw, getJapaneseScriptLabel(w) ?? 'Word');
  }

  // 2. Deterministic Hiragana conversion
  const hira = toHiragana(raw);
  if (containsHiragana(hira) && !/[a-z]/i.test(hira)) {
    pushCandidate(hira, toRomaji(hira), 'Hiragana');
  }

  // 3. Deterministic Katakana conversion
  const kata = toKatakana(raw);
  if (containsKatakana(kata) && !/[a-z]/i.test(kata)) {
    pushCandidate(kata, toRomaji(kata), 'Katakana');
  }

  // 4. Prefix dictionary matches for longer queries
  if (results.length < limit && norm.length >= 2) {
    for (const key of ROMAJI_JAPANESE_KEYS) {
      if (key !== norm && key.startsWith(norm)) {
        for (const w of ROMAJI_JAPANESE_MAP[key] ?? []) {
          pushCandidate(w, key, getJapaneseScriptLabel(w) ?? 'Word');
          if (results.length >= limit) break;
        }
        if (results.length >= limit) break;
      }
    }
  }

  return results;
}

/**
 * Suggests Korean Hangul words from a Romanization string (e.g. "annyeonghaseyo" -> "안녕하세요").
 */
export function suggestKoreanFromRomanization(
  romanInput: string,
  limit = 8
): ScriptCandidate[] {
  const norm = romanInput.trim().toLowerCase().replace(/[^a-z]/g, '');
  if (!norm) return [];

  const seen = new Set<string>();
  const collected: string[] = [];

  const pushAll = (list: string[] | undefined) => {
    if (!list) return;
    for (const item of list) {
      if (seen.has(item)) continue;
      seen.add(item);
      collected.push(item);
      if (collected.length >= limit) break;
    }
  };

  pushAll(ROMAN_KOREAN_MAP[norm]);

  if (collected.length < limit && norm.length >= 2) {
    for (const key of ROMAN_KOREAN_KEYS) {
      if (key !== norm && key.startsWith(norm)) {
        pushAll(ROMAN_KOREAN_MAP[key]);
        if (collected.length >= limit) break;
      }
    }
  }

  return collected.map((hangul) => ({
    text: hangul,
    reading: generateKoreanRomanizationIfHangul(hangul),
    tag: 'Hangul',
  }));
}

export interface ParsedQuickVocab {
  word: string;
  reading: string;
  meaning: string;
}

export interface ParseQuickVocabOptions {
  autoPinyin?: boolean;
  autoKorean?: boolean;
  autoJapanese?: boolean;
}

/**
 * Parses a quick-add line such as "你好 - hello", "안녕하세요 - hello", or "たべる - eat"
 * and auto-fills Pinyin, Korean romanization, or Japanese Romaji when enabled.
 */
export function parseQuickVocabLine(
  line: string,
  options: ParseQuickVocabOptions | boolean
): ParsedQuickVocab | null {
  const cleaned = line.trim();
  if (!cleaned) return null;

  const opts: ParseQuickVocabOptions =
    typeof options === 'boolean'
      ? { autoPinyin: options, autoKorean: false, autoJapanese: false }
      : options;

  const separatorMatch = cleaned.match(/^(.+?)\s*(?:-|–|=|:)\s*(.+)$/);
  const word = (separatorMatch ? separatorMatch[1] : cleaned).trim();
  const meaning = (separatorMatch ? separatorMatch[2] : '').trim();

  if (!word) return null;

  let reading = '';
  if (opts.autoPinyin && containsHanzi(word)) {
    reading = generatePinyinIfHanzi(word);
  } else if (opts.autoKorean && containsHangul(word)) {
    reading = generateKoreanRomanizationIfHangul(word);
  } else if (opts.autoJapanese && containsKana(word) && !containsHanzi(word)) {
    reading = generateRomajiIfKana(word);
  }

  return { word, reading, meaning };
}
