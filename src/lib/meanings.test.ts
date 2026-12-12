import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearOnlineMeaningCache,
  fetchOnlineMeaning,
  lookupOfflineMeaning,
  resolveMeaningLangKey,
} from './meanings';

const mandarin = { slug: 'mandarin', name: 'Mandarin', phonetic_mode: 'pinyin' as const };
const japanese = { slug: 'japanese', name: 'Japanese', phonetic_mode: 'romaji' as const };
const korean = { slug: 'korean', name: 'Korean', phonetic_mode: 'korean' as const };
const english = { slug: 'english', name: 'English', phonetic_mode: 'none' as const };

describe('meanings (offline bank & online fallback)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    clearOnlineMeaningCache();
  });

  it('resolves supported language keys cleanly and skips manual custom languages', () => {
    expect(resolveMeaningLangKey(mandarin)).toBe('zh');
    expect(resolveMeaningLangKey(japanese)).toBe('ja');
    expect(resolveMeaningLangKey(korean)).toBe('ko');
    expect(resolveMeaningLangKey(english)).toBe('en');
    expect(resolveMeaningLangKey({ slug: 'spanish', name: 'Spanish', phonetic_mode: 'none' })).toBeNull();
    expect(resolveMeaningLangKey({ slug: 'spanish', name: 'Spanish', phonetic_mode: 'romaji' })).toBeNull();
  });

  it('looks up offline meanings for Mandarin, Japanese, Korean, and English', () => {
    expect(lookupOfflineMeaning('你好', mandarin)).toBe('hello');
    expect(lookupOfflineMeaning('好吃', mandarin)).toBe('delicious');
    expect(lookupOfflineMeaning('食べる', japanese)).toBe('to eat');
    expect(lookupOfflineMeaning('ありがとう', japanese)).toBe('thank you');
    expect(lookupOfflineMeaning('コーヒー', japanese)).toBe('coffee');
    expect(lookupOfflineMeaning('안녕하세요', korean)).toBe('hello (polite)');
    expect(lookupOfflineMeaning('사랑해', korean)).toBe('I love you (casual)');
    expect(lookupOfflineMeaning('articulate', english)).toBe('able to express ideas clearly');
    expect(lookupOfflineMeaning('nonexistentxyzword', english)).toBeNull();
  });

  it('fetches online meaning for English using dictionaryapi shape', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          meanings: [
            {
              definitions: [{ definition: 'To make something clearer or easier to understand.' }],
            },
          ],
        },
      ],
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchOnlineMeaning('clarify', english);
    expect(result).toBe('To make something clearer or easier to understand.');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('fetches online meaning for Mandarin/Korean via MyMemory shape and handles errors gracefully', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        responseData: { translatedText: 'ice cream' },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const koRes = await fetchOnlineMeaning('아이스크림', korean);
    expect(koRes).toBe('ice cream');

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network down')));
    const errRes = await fetchOnlineMeaning('未知词', mandarin);
    expect(errRes).toBeNull();
  });

  it('skips online MyMemory lookup when typing Latin Romaji in Japanese/Korean/Mandarin', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    expect(await fetchOnlineMeaning('taberu', japanese)).toBeNull();
    expect(await fetchOnlineMeaning('nihao', mandarin)).toBeNull();
    expect(await fetchOnlineMeaning('annyeong', korean)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
