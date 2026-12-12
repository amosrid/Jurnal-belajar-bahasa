import { describe, expect, it } from 'vitest';
import { resolveSpeechLocale } from './speech';

describe('speech locale resolution', () => {
  it('resolves built-in and custom languages to proper BCP-47 speech locales', () => {
    expect(resolveSpeechLocale({ slug: 'mandarin', name: 'Mandarin', phonetic_mode: 'pinyin' })).toBe('zh-CN');
    expect(resolveSpeechLocale({ slug: 'japanese', name: 'Japanese', phonetic_mode: 'romaji' })).toBe('ja-JP');
    expect(resolveSpeechLocale({ slug: 'korean', name: 'Korean', phonetic_mode: 'korean' })).toBe('ko-KR');
    expect(resolveSpeechLocale({ slug: 'english', name: 'English', phonetic_mode: 'none' })).toBe('en-US');
    expect(resolveSpeechLocale({ slug: 'spanish', name: 'Spanish', phonetic_mode: 'romaji' })).toBe('es-ES');
    expect(resolveSpeechLocale({ slug: 'french', name: 'French', phonetic_mode: 'none' })).toBe('fr-FR');
    expect(resolveSpeechLocale({ slug: 'klingon', name: 'Klingon', phonetic_mode: 'none' })).toBe('en-US');
  });
});
