import { pinyin } from 'pinyin-pro';

const HANZI_REGEX = /[\u4e00-\u9fff\u3400-\u4dbf]/;

/**
 * Checks whether a string contains at least one CJK / Hanzi character.
 */
export function containsHanzi(input: string): boolean {
  return HANZI_REGEX.test(input);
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

export interface ParsedQuickVocab {
  word: string;
  reading: string;
  meaning: string;
}

/**
 * Parses a quick-add line such as "你好 - enak / halo" or "好吃 = enak"
 * and auto-fills Pinyin when Hanzi is present.
 */
export function parseQuickVocabLine(
  line: string,
  autoPinyin: boolean
): ParsedQuickVocab | null {
  const cleaned = line.trim();
  if (!cleaned) return null;

  const separatorMatch = cleaned.match(/^(.+?)\s*(?:-|–|=|:)\s*(.+)$/);
  const word = (separatorMatch ? separatorMatch[1] : cleaned).trim();
  const meaning = (separatorMatch ? separatorMatch[2] : '').trim();

  if (!word) return null;

  const reading = autoPinyin ? generatePinyinIfHanzi(word) : '';
  return { word, reading, meaning };
}
