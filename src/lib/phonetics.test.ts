import { describe, expect, it } from 'vitest';
import { containsHanzi, generatePinyinIfHanzi, parseQuickVocabLine } from './phonetics';

describe('phonetics (Hanzi -> Pinyin)', () => {
  it('detects Hanzi characters accurately', () => {
    expect(containsHanzi('你好')).toBe(true);
    expect(containsHanzi('belajar 好吃')).toBe(true);
    expect(containsHanzi('hello world')).toBe(false);
    expect(containsHanzi('たべる')).toBe(false);
  });

  it('converts common Mandarin phrases into tone-marked Pinyin', () => {
    expect(generatePinyinIfHanzi('你好')).toBe('nǐ hǎo');
    expect(generatePinyinIfHanzi('好吃')).toBe('hǎo chī');
    expect(generatePinyinIfHanzi('很好')).toBe('hěn hǎo');
  });

  it('returns empty string for non-Hanzi input', () => {
    expect(generatePinyinIfHanzi('articulate')).toBe('');
    expect(generatePinyinIfHanzi('   ')).toBe('');
  });

  it('parses quick batch vocab lines and auto-fills Pinyin when enabled', () => {
    expect(parseQuickVocabLine('你好 - halo', true)).toEqual({
      word: '你好',
      reading: 'nǐ hǎo',
      meaning: 'halo',
    });

    expect(parseQuickVocabLine('articulate = jelas berbicara', false)).toEqual({
      word: 'articulate',
      reading: '',
      meaning: 'jelas berbicara',
    });
  });
});
