import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getSpriteMatrix,
  SPRITE_HEIGHT,
  SPRITE_PALETTE,
  SPRITE_WIDTH,
} from './shelfPetMatrices';
import type { VocabBankItem } from '../types/journal';
import {
  getAmbientLines,
  getCompanionPetReaction,
  getCompanionTreat,
  getLanguageCheer,
  loadCompanionPrefs,
  pickMiniQuizWord,
  saveCompanionPrefs,
  type CompanionPose,
  type CompanionSpecies,
} from './companion';

const makeBankItem = (
  id: string,
  languageId: string,
  word: string,
  meaning: string,
  masteryScore: number
): VocabBankItem => ({
  id,
  user_id: 'u1',
  language_id: languageId,
  word,
  normalized_word: word.toLowerCase(),
  reading: '',
  meaning,
  level: null,
  mastery_score: masteryScore,
  created_at: '2026-12-12T00:00:00Z',
  updated_at: '2026-12-12T00:00:00Z',
});

describe('companion helpers (cheers, mini-quiz, prefs)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns localized cheers per language with fallback', () => {
    expect(getLanguageCheer({ slug: 'mandarin', name: 'Mandarin', phonetic_mode: 'pinyin' })).toBe('加油! Jiāyóu!');
    expect(getLanguageCheer({ slug: 'japanese', name: 'Japanese', phonetic_mode: 'romaji' })).toBe('がんばって! Ganbatte!');
    expect(getLanguageCheer({ slug: 'korean', name: 'Korean', phonetic_mode: 'korean' })).toBe('화이팅! Hwaiting!');
    expect(getLanguageCheer({ slug: 'english', name: 'English', phonetic_mode: 'none' })).toBe("Let's do this!");
    expect(getLanguageCheer({ slug: 'spanish', name: 'Spanish', phonetic_mode: 'romaji' })).toBe('¡Vamos!');
    expect(getLanguageCheer({ slug: 'klingon', name: 'Klingon', phonetic_mode: 'none' })).toBe('Happy studying!');
  });

  it('picks mini-quiz words with meanings, prioritizing active language and lower mastery', () => {
    expect(pickMiniQuizWord([], 'lang-zh')).toBeNull();
    expect(pickMiniQuizWord([makeBankItem('1', 'lang-zh', '你好', '   ', 1)], 'lang-zh')).toBeNull();

    const bank = [
      makeBankItem('b1', 'lang-zh', '你好', 'hello', 5),
      makeBankItem('b2', 'lang-zh', '好吃', 'delicious', 2),
      makeBankItem('b3', 'lang-ja', '食べる', 'to eat', 1),
    ];

    // Prefer active language (lang-zh) & low mastery (b2) when rng < 0.75
    const pickedLow = pickMiniQuizWord(bank, 'lang-zh', null, () => 0.2);
    expect(pickedLow?.id).toBe('b2');

    // Respects excludeId when multiple words exist in pool
    const pickedExcluded = pickMiniQuizWord(bank, 'lang-zh', 'b2', () => 0.9);
    expect(pickedExcluded?.id).toBe('b1');

    // Falls back to another language if active language has no words with meanings
    const pickedFallback = pickMiniQuizWord(bank, 'lang-ko', null, () => 0.1);
    expect(pickedFallback).not.toBeNull();
  });

  it('loads default preferences safely and persists updates', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => {
        store.clear();
      },
    });

    expect(loadCompanionPrefs()).toEqual({
      species: 'red-panda',
      mode: 'active',
      placement: 'floating',
    });

    // Legacy stored prefs without placement seamlessly default to 'floating'
    store.set('xue_companion_prefs_v1', JSON.stringify({ species: 'fox', mode: 'active' }));
    expect(loadCompanionPrefs()).toEqual({
      species: 'fox',
      mode: 'active',
      placement: 'floating',
    });

    saveCompanionPrefs({ species: 'cozy-cat', mode: 'rest', placement: 'shelf' });
    expect(loadCompanionPrefs()).toEqual({
      species: 'cozy-cat',
      mode: 'rest',
      placement: 'shelf',
    });
  });

  it('returns awake vs sleeping ambient bubble lines', () => {
    const streak = { completed_today: false, daily_target: 5, today_vocab_total: 3, current_streak: 2 };
    const mandarin = { slug: 'mandarin', name: 'Mandarin', phonetic_mode: 'pinyin' as const };

    const awake = getAmbientLines({ language: mandarin, streak, sleeping: false });
    expect(awake[0]).toBe('加油! Jiāyóu!');
    expect(awake).toContain('2 more vocab to keep the flame lit!');

    const asleep = getAmbientLines({ language: mandarin, streak, sleeping: true });
    expect(asleep.every((line) => line.startsWith('Zzz'))).toBe(true);

    const doneAsleep = getAmbientLines({
      language: mandarin,
      streak: { ...streak, completed_today: true },
      sleeping: true,
    });
    expect(doneAsleep).toContain('Zzz... flame is safe, nap time~');
  });

  it('returns species-appropriate treat labels and pet reactions', () => {
    expect(getCompanionTreat('red-panda')).toEqual({
      label: 'Feed Bamboo',
      reactionText: 'Munch munch~ crisp bamboo!',
    });
    expect(getCompanionTreat('cozy-cat').label).toBe('Fish Biscuit');
    expect(getCompanionTreat('fox').label).toBe('Sweet Berry');

    expect(getCompanionPetReaction('red-panda')).toContain('squeak');
    expect(getCompanionPetReaction('cozy-cat')).toContain('Purrrr');
    expect(getCompanionPetReaction('fox')).toContain('tail wag');
  });

  it('validates 32x26 sprite matrices, palette keys, and ledge paw overhang across all species and poses', () => {
    const speciesList: CompanionSpecies[] = ['red-panda', 'cozy-cat', 'fox'];
    const poses: CompanionPose[] = [
      'walk-1',
      'walk-2',
      'walk-3',
      'walk-4',
      'idle',
      'idle-wag',
      'idle-blink',
      'sit',
      'sit-wag',
      'sleep',
      'study',
      'celebrate',
    ];
    const standingPoses = poses.filter((p) => p !== 'sleep');

    for (const species of speciesList) {
      for (const pose of poses) {
        const matrix = getSpriteMatrix(species, pose);
        expect(matrix.length, `${species}:${pose} row count`).toBe(SPRITE_HEIGHT);

        for (let y = 0; y < matrix.length; y++) {
          const row = matrix[y];
          expect(row.length, `${species}:${pose} row ${y} width`).toBe(SPRITE_WIDTH);
          for (let x = 0; x < row.length; x++) {
            const ch = row[x];
            if (ch !== '.') {
              expect(
                SPRITE_PALETTE[ch],
                `Missing palette color for "${ch}" at ${species}:${pose} (${x},${y})`
              ).toBeDefined();
            }
          }
        }
      }

      // Standing poses keep overhang rows 23..25 completely transparent
      for (const pose of standingPoses) {
        const matrix = getSpriteMatrix(species, pose);
        for (let y = 23; y < SPRITE_HEIGHT; y++) {
          expect(
            matrix[y],
            `${species}:${pose} row ${y} should be empty above the ledge`
          ).toBe('.'.repeat(SPRITE_WIDTH));
        }
      }
    }

    // Sleeping Red Panda drapes its dark clawed paw into overhang rows 23..25
    const pandaSleep = getSpriteMatrix('red-panda', 'sleep');
    const overhangPixels = pandaSleep.slice(23).join('').replaceAll('.', '');
    expect(overhangPixels.length).toBeGreaterThan(0);
    expect(overhangPixels).toContain('C');
  });
});
