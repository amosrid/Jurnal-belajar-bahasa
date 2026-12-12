import type { Language } from '../types/journal';
import { isJapaneseLanguage, isKoreanLanguage } from './phonetics';

const CUSTOM_SPEECH_LOCALES: Record<string, string> = {
  spanish: 'es-ES',
  espanol: 'es-ES',
  spanyol: 'es-ES',
  french: 'fr-FR',
  francais: 'fr-FR',
  prancis: 'fr-FR',
  german: 'de-DE',
  deutsch: 'de-DE',
  jerman: 'de-DE',
  arabic: 'ar-SA',
  arab: 'ar-SA',
  indonesian: 'id-ID',
  indonesia: 'id-ID',
  russian: 'ru-RU',
  rusia: 'ru-RU',
  italian: 'it-IT',
  italia: 'it-IT',
  portuguese: 'pt-BR',
  portugis: 'pt-BR',
  thai: 'th-TH',
  vietnamese: 'vi-VN',
};

/**
 * Checks whether the browser supports the Web Speech API synthesis engine.
 */
export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

/**
 * Maps a Language record to a BCP-47 speech locale tag.
 */
export function resolveSpeechLocale(
  language: Pick<Language, 'slug' | 'name' | 'phonetic_mode'> | null | undefined
): string {
  if (!language) return 'en-US';
  if (language.phonetic_mode === 'pinyin' || language.slug.toLowerCase() === 'mandarin' || language.name.trim().toLowerCase() === 'mandarin') {
    return 'zh-CN';
  }
  if (isJapaneseLanguage(language)) {
    return 'ja-JP';
  }
  if (isKoreanLanguage(language)) {
    return 'ko-KR';
  }

  const slug = language.slug.toLowerCase();
  const name = language.name.trim().toLowerCase();
  if (slug === 'english' || slug === 'inggris' || name === 'english' || name === 'inggris') {
    return 'en-US';
  }

  return CUSTOM_SPEECH_LOCALES[slug] ?? CUSTOM_SPEECH_LOCALES[name] ?? 'en-US';
}

/**
 * Speaks a vocabulary word aloud using the browser's Web Speech API.
 */
export function speakWord(
  text: string,
  language: Pick<Language, 'slug' | 'name' | 'phonetic_mode'> | null | undefined
): boolean {
  const trimmed = text.trim();
  if (!trimmed || !isSpeechSupported()) return false;

  const synth = window.speechSynthesis;
  const locale = resolveSpeechLocale(language);
  const langPrefix = locale.split('-')[0].toLowerCase();

  synth.cancel();

  const utterance = new SpeechSynthesisUtterance(trimmed);
  utterance.lang = locale;
  utterance.rate = 0.92;

  const voices = synth.getVoices();
  const exactVoice = voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase());
  const prefixVoice = voices.find((v) => v.lang.toLowerCase().startsWith(`${langPrefix}-`) || v.lang.toLowerCase() === langPrefix);
  if (exactVoice || prefixVoice) {
    utterance.voice = exactVoice ?? prefixVoice ?? null;
  }

  synth.speak(utterance);
  return true;
}
