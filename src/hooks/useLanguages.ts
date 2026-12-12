import { useCallback, useEffect, useState } from 'react';
import { loadLocalState, saveLocalState } from '../lib/localStore';
import { supabase } from '../lib/supabase';
import type { Language, PhoneticMode } from '../types/journal';

function slugifyLanguageName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `custom-${Date.now()}`;
}

export interface AddCustomLanguageInput {
  name: string;
  badgeLabel: string;
  phoneticMode: PhoneticMode;
}

export function useLanguages(userId: string | null, isDemoMode: boolean) {
  const [languages, setLanguages] = useState<Language[]>([]);
  const [activeLanguageId, setActiveLanguageId] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLanguages = useCallback(async () => {
    if (!userId) {
      setLanguages([]);
      setLoading(false);
      return;
    }

    if (isDemoMode || !supabase) {
      await Promise.resolve();
      const state = loadLocalState();
      setLanguages(state.languages);
      setActiveLanguageId((prev) =>
        state.languages.some((l) => l.id === prev)
          ? prev
          : state.languages.find((l) => l.slug === 'mandarin')?.id ?? state.languages[0]?.id ?? ''
      );
      setError(null);
      setLoading(false);
      return;
    }

    const { data, error: fetchErr } = await supabase
      .from('languages')
      .select('*')
      .eq('user_id', userId)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: true });

    if (fetchErr) {
      setError(fetchErr.message);
      setLoading(false);
      return;
    }

    let list = (data ?? []) as Language[];

    // Safeguard: seed defaults if user has 0 languages
    if (list.length === 0) {
      const defaults = [
        { user_id: userId, slug: 'english', name: 'English', badge_label: 'EN', phonetic_mode: 'none', is_default: true },
        { user_id: userId, slug: 'mandarin', name: 'Mandarin', badge_label: '中文', phonetic_mode: 'pinyin', is_default: true },
        { user_id: userId, slug: 'japanese', name: 'Japanese', badge_label: '日本語', phonetic_mode: 'romaji', is_default: true },
        { user_id: userId, slug: 'korean', name: 'Korean', badge_label: '한국어', phonetic_mode: 'korean', is_default: true },
      ];
      const { data: inserted, error: insertErr } = await supabase
        .from('languages')
        .upsert(defaults, { onConflict: 'user_id,slug' })
        .select();

      if (!insertErr && inserted) {
        list = inserted as Language[];
      }
    }

    setError(null);
    setLanguages(list);
    setActiveLanguageId((prev) =>
      list.some((l) => l.id === prev)
        ? prev
        : list.find((l) => l.slug === 'mandarin')?.id ?? list[0]?.id ?? ''
    );
    setLoading(false);
  }, [userId, isDemoMode]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchLanguages();
    });
    return () => {
      active = false;
    };
  }, [fetchLanguages]);

  const addCustomLanguage = useCallback(
    async ({ name, badgeLabel, phoneticMode }: AddCustomLanguageInput): Promise<Language | null> => {
      if (!userId) return null;
      const trimmedName = name.trim();
      if (!trimmedName) return null;

      const baseSlug = slugifyLanguageName(trimmedName);
      const uniqueSlug = languages.some((l) => l.slug === baseSlug)
        ? `${baseSlug}-${Date.now().toString().slice(-4)}`
        : baseSlug;
      const badge = badgeLabel.trim() || trimmedName.slice(0, 2).toUpperCase();

      if (isDemoMode || !supabase) {
        const created: Language = {
          id: `lang-${crypto.randomUUID()}`,
          user_id: userId,
          slug: uniqueSlug,
          name: trimmedName,
          badge_label: badge,
          phonetic_mode: phoneticMode,
          is_default: false,
          created_at: new Date().toISOString(),
        };
        const state = loadLocalState();
        state.languages = [...state.languages, created];
        saveLocalState(state);
        setLanguages(state.languages);
        setActiveLanguageId(created.id);
        return created;
      }

      const { data, error: insertErr } = await supabase
        .from('languages')
        .insert({
          user_id: userId,
          slug: uniqueSlug,
          name: trimmedName,
          badge_label: badge,
          phonetic_mode: phoneticMode,
          is_default: false,
        })
        .select()
        .single();

      if (insertErr || !data) {
        setError(insertErr?.message ?? 'Failed to add custom language.');
        return null;
      }

      const created = data as Language;
      setLanguages((prev) => [...prev, created]);
      setActiveLanguageId(created.id);
      return created;
    },
    [userId, isDemoMode, languages]
  );

  const deleteCustomLanguage = useCallback(
    async (languageId: string) => {
      const target = languages.find((l) => l.id === languageId);
      if (!target || target.is_default || !userId) return;

      if (isDemoMode || !supabase) {
        const state = loadLocalState();
        state.languages = state.languages.filter((l) => l.id !== languageId);
        state.entries = state.entries.filter((e) => e.language_id !== languageId);
        saveLocalState(state);
        setLanguages(state.languages);
        if (activeLanguageId === languageId) {
          setActiveLanguageId(state.languages[0]?.id ?? '');
        }
        return;
      }

      const { error: delErr } = await supabase
        .from('languages')
        .delete()
        .eq('id', languageId)
        .eq('user_id', userId);

      if (delErr) {
        setError(delErr.message);
        return;
      }

      const remaining = languages.filter((l) => l.id !== languageId);
      setLanguages(remaining);
      if (activeLanguageId === languageId) {
        setActiveLanguageId(remaining[0]?.id ?? '');
      }
    },
    [languages, userId, isDemoMode, activeLanguageId]
  );

  const activeLanguage = languages.find((l) => l.id === activeLanguageId) ?? null;

  return {
    languages,
    activeLanguage,
    activeLanguageId,
    setActiveLanguageId,
    addCustomLanguage,
    deleteCustomLanguage,
    loading,
    error,
  };
}
