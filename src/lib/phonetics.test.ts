import { describe, expect, it } from 'vitest';
import {
  classifyJapaneseScript,
  containsHangul,
  containsHanzi,
  containsKana,
  formatLanguageName,
  generateKoreanRomanizationIfHangul,
  generatePinyinIfHanzi,
  generateRomajiIfKana,
  isJapaneseLanguage,
  isKoreanLanguage,
  parseQuickVocabLine,
  suggestHanziFromPinyin,
  suggestJapaneseFromRomaji,
  suggestKoreanFromRomanization,
} from './phonetics';

describe('phonetics (Mandarin, Japanese, Korean two-way)', () => {
  it('detects Hanzi, Hangul, and Kana characters accurately', () => {
    expect(containsHanzi('你好')).toBe(true);
    expect(containsHanzi('learn 好吃')).toBe(true);
    expect(containsHanzi('hello world')).toBe(false);
    expect(containsHanzi('안녕하세요')).toBe(false);

    expect(containsHangul('안녕하세요')).toBe(true);
    expect(containsHangul('한국어')).toBe(true);
    expect(containsHangul('你好')).toBe(false);

    expect(containsKana('たべる')).toBe(true);
    expect(containsKana('コーヒー')).toBe(true);
    expect(containsKana('hello')).toBe(false);
  });

  it('converts common Mandarin phrases into tone-marked Pinyin', () => {
    expect(generatePinyinIfHanzi('你好')).toBe('nǐ hǎo');
    expect(generatePinyinIfHanzi('好吃')).toBe('hǎo chī');
    expect(generatePinyinIfHanzi('很好')).toBe('hěn hǎo');
    expect(generatePinyinIfHanzi('articulate')).toBe('');
    expect(generatePinyinIfHanzi('   ')).toBe('');
  });

  it('converts Korean Hangul into Revised Romanization', () => {
    expect(generateKoreanRomanizationIfHangul('안녕하세요')).toBe('annyeonghaseyo');
    expect(generateKoreanRomanizationIfHangul('한국어')).toBe('hangugeo');
    expect(generateKoreanRomanizationIfHangul('사랑해')).toBe('saranghae');
    expect(generateKoreanRomanizationIfHangul('hello')).toBe('');
  });

  it('converts Kana-only Japanese into Romaji and skips Kanji words', () => {
    expect(generateRomajiIfKana('たべる')).toBe('taberu');
    expect(generateRomajiIfKana('コーヒー')).toBe('koohii');
    expect(generateRomajiIfKana('食べる')).toBe('');
  });

  it('suggests matching Hanzi candidates when typing Pinyin', () => {
    const nihao = suggestHanziFromPinyin('nihao');
    expect(nihao.some((c) => c.hanzi === '你好' && c.pinyin === 'nǐ hǎo')).toBe(true);

    expect(suggestHanziFromPinyin('ni hao').some((c) => c.hanzi === '你好')).toBe(true);
    expect(suggestHanziFromPinyin('nǐ hǎo').some((c) => c.hanzi === '你好')).toBe(true);
    expect(suggestHanziFromPinyin('haochi').some((c) => c.hanzi === '好吃')).toBe(true);
    expect(suggestHanziFromPinyin('henhao').some((c) => c.hanzi === '很好')).toBe(true);
    expect(suggestHanziFromPinyin('')).toEqual([]);
  });

  it('suggests Kanji, Hiragana, and Katakana candidates from Romaji', () => {
    const taberu = suggestJapaneseFromRomaji('taberu');
    expect(taberu.some((c) => c.text === '食べる' && c.tag === 'Kanji')).toBe(true);
    expect(taberu.some((c) => c.text === 'たべる' && c.tag === 'Hiragana')).toBe(true);
    expect(taberu.some((c) => c.text === 'タベル' && c.tag === 'Katakana')).toBe(true);

    const coffee = suggestJapaneseFromRomaji('koohii');
    expect(coffee.some((c) => c.text === 'コーヒー' && c.tag === 'Katakana')).toBe(true);
    expect(suggestJapaneseFromRomaji('')).toEqual([]);
  });

  it('suggests Hangul candidates from Korean Romanization (exact & prefix)', () => {
    expect(
      suggestKoreanFromRomanization('annyeonghaseyo').some((c) => c.text === '안녕하세요')
    ).toBe(true);
    expect(
      suggestKoreanFromRomanization('saranghae').some((c) => c.text === '사랑해')
    ).toBe(true);
    expect(
      suggestKoreanFromRomanization('gamsahamnida').some((c) => c.text === '감사합니다')
    ).toBe(true);
    expect(
      suggestKoreanFromRomanization('annyeong').some((c) => c.text === '안녕하세요')
    ).toBe(true);
    expect(suggestKoreanFromRomanization('')).toEqual([]);
  });

  it('classifies Japanese scripts into hiragana, katakana, kanji, or other', () => {
    expect(classifyJapaneseScript('ありがとう')).toBe('hiragana');
    expect(classifyJapaneseScript('コーヒー')).toBe('katakana');
    expect(classifyJapaneseScript('食べる')).toBe('kanji');
    expect(classifyJapaneseScript('nihongo')).toBe('other');
  });

  it('detects legacy Korean/Japanese languages without misclassifying manual custom languages', () => {
    expect(isKoreanLanguage({ slug: 'korea', name: 'Korea', phonetic_mode: 'none' })).toBe(true);
    expect(isKoreanLanguage({ slug: 'korean', name: 'Korean', phonetic_mode: 'korean' })).toBe(true);
    expect(isJapaneseLanguage({ slug: 'jepang', name: 'Jepang', phonetic_mode: 'romaji' })).toBe(true);
    expect(isJapaneseLanguage({ slug: 'spanish', name: 'Spanish', phonetic_mode: 'romaji' })).toBe(false);
    expect(isKoreanLanguage({ slug: 'mandarin', name: 'Mandarin', phonetic_mode: 'pinyin' })).toBe(false);

    expect(formatLanguageName({ slug: 'inggris', name: 'Inggris' })).toBe('English');
    expect(formatLanguageName({ slug: 'jepang', name: 'Jepang' })).toBe('Japanese');
    expect(formatLanguageName({ slug: 'korea', name: 'Korea' })).toBe('Korean');
  });

  it('parses quick batch vocab lines for Mandarin, Korean, and Japanese', () => {
    expect(parseQuickVocabLine('你好 - hello', { autoPinyin: true })).toEqual({
      word: '你好',
      reading: 'nǐ hǎo',
      meaning: 'hello',
    });

    expect(parseQuickVocabLine('안녕하세요 - hello', { autoKorean: true })).toEqual({
      word: '안녕하세요',
      reading: 'annyeonghaseyo',
      meaning: 'hello',
    });

    expect(parseQuickVocabLine('ありがとう - thank you', { autoJapanese: true })).toEqual({
      word: 'ありがとう',
      reading: 'arigatou',
      meaning: 'thank you',
    });

    expect(parseQuickVocabLine('articulate = express clearly', false)).toEqual({
      word: 'articulate',
      reading: '',
      meaning: 'express clearly',
    });
  });
});
