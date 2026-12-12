import meaningsRaw from '../data/meanings.json';
import type { Language } from '../types/journal';
import { containsHangul, containsHanzi, containsKana, isJapaneseLanguage, isKoreanLanguage } from './phonetics';

export type MeaningLangKey = 'zh' | 'ja' | 'ko' | 'en';

type MeaningsBank = Record<MeaningLangKey, Record<string, string>>;
const MEANINGS_BANK = meaningsRaw as MeaningsBank;

const ONLINE_CACHE = new Map<string, string | null>();

const MYMEMORY_PAIR: Record<'zh' | 'ja' | 'ko', string> = {
  zh: 'zh-CN|en',
  ja: 'ja|en',
  ko: 'ko|en',
};

function trimMeaning(text: string, maxLen = 90): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean || clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 3);
  const lastSpace = cut.lastIndexOf(' ');
  return `${lastSpace > Math.floor(maxLen * 0.5) ? cut.slice(0, lastSpace) : cut}...`;
}

/**
 * Resolves the meaning dictionary language key for a given Language object.
 */
export function resolveMeaningLangKey(
  language: Pick<Language, 'slug' | 'name' | 'phonetic_mode'> | null | undefined
): MeaningLangKey | null {
  if (!language) return null;
  if (isKoreanLanguage(language)) return 'ko';
  if (isJapaneseLanguage(language)) return 'ja';

  const slug = language.slug.toLowerCase();
  const name = language.name.trim().toLowerCase();

  if (language.phonetic_mode === 'pinyin' || slug === 'mandarin' || name === 'mandarin') {
    return 'zh';
  }
  if (slug === 'inggris' || slug === 'english' || name === 'inggris' || name === 'english') {
    return 'en';
  }
  return null;
}

/**
 * Looks up a word in the built-in offline meanings dictionary.
 */
export function lookupOfflineMeaning(
  word: string,
  language: Pick<Language, 'slug' | 'name' | 'phonetic_mode'> | null | undefined
): string | null {
  const key = resolveMeaningLangKey(language);
  const trimmed = word.trim();
  if (!key || !trimmed) return null;

  const map = MEANINGS_BANK[key];
  const lookupKey = key === 'en' ? trimmed.toLowerCase() : trimmed;
  return map[lookupKey] ?? null;
}

/**
 * Clears the in-memory online meaning cache (used primarily in tests).
 */
export function clearOnlineMeaningCache(): void {
  ONLINE_CACHE.clear();
}

/**
 * Fetches an English meaning suggestion from free CORS-enabled endpoints
 * (dictionaryapi.dev for English, MyMemory for Mandarin/Japanese/Korean).
 */
export async function fetchOnlineMeaning(
  word: string,
  language: Pick<Language, 'slug' | 'name' | 'phonetic_mode'> | null | undefined,
  signal?: AbortSignal
): Promise<string | null> {
  const langKey = resolveMeaningLangKey(language);
  const trimmed = word.trim();
  if (!langKey || !trimmed) return null;

  // Guard non-English online lookups so typing Latin Romaji/Romanization does not query MyMemory
  if (langKey === 'zh' && !containsHanzi(trimmed)) return null;
  if (langKey === 'ja' && !containsKana(trimmed) && !containsHanzi(trimmed)) return null;
  if (langKey === 'ko' && !containsHangul(trimmed)) return null;

  const cacheKey = `${langKey}:${trimmed.toLowerCase()}`;
  if (ONLINE_CACHE.has(cacheKey)) {
    return ONLINE_CACHE.get(cacheKey) ?? null;
  }

  try {
    let resolved: string | null = null;

    if (langKey === 'en') {
      const res = await fetch(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(trimmed.toLowerCase())}`,
        { signal }
      );
      if (res.ok) {
        const data = (await res.json()) as Array<{
          meanings?: Array<{ definitions?: Array<{ definition?: string }> }>;
        }>;
        const def = data?.[0]?.meanings?.[0]?.definitions?.[0]?.definition;
        if (typeof def === 'string' && def.trim()) {
          resolved = trimMeaning(def, 90);
        }
      }
    } else {
      const pair = MYMEMORY_PAIR[langKey];
      const res = await fetch(
        `https://api.mymemory.translated.net/get?q=${encodeURIComponent(trimmed)}&langpair=${encodeURIComponent(pair)}`,
        { signal }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          responseData?: { translatedText?: string };
        };
        const translated = data?.responseData?.translatedText?.trim() ?? '';
        if (
          translated &&
          translated.toLowerCase() !== trimmed.toLowerCase() &&
          !translated.toUpperCase().includes('MYMEMORY WARNING')
        ) {
          resolved = trimMeaning(translated, 90);
        }
      }
    }

    ONLINE_CACHE.set(cacheKey, resolved);
    return resolved;
  } catch {
    // Do not cache aborted or transient network failures
    return null;
  }
}
