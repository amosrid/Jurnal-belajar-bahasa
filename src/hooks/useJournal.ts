import { useCallback, useEffect, useState } from 'react';
import { normalizeVocabWord } from '../lib/levels';
import { loadLocalState, saveLocalState } from '../lib/localStore';
import { supabase } from '../lib/supabase';
import { applyVocabLogToLocalState } from '../lib/vocabBankLogic';
import type { JournalEntry, VocabBankItem, VocabItem } from '../types/journal';

export interface AddVocabPayload {
  languageId: string;
  entryDate: string;
  word: string;
  reading: string;
  meaning: string;
  level: string | null;
  initialMastery?: number;
  dailyTarget: number;
}

export interface AddVocabResponse {
  ok: boolean;
  isRepeat?: boolean;
  bankItem?: VocabBankItem;
  vocabItem?: VocabItem;
  message?: string;
}

export function useJournal(userId: string | null, isDemoMode: boolean) {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [vocabBank, setVocabBank] = useState<VocabBankItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [savingNotes, setSavingNotes] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    if (!userId) {
      await Promise.resolve();
      setEntries([]);
      setVocabBank([]);
      setLoading(false);
      return;
    }

    if (isDemoMode || !supabase) {
      await Promise.resolve();
      const state = loadLocalState();
      setError(null);
      setEntries([...state.entries].sort((a, b) => b.entry_date.localeCompare(a.entry_date)));
      setVocabBank([...state.vocabBank].sort((a, b) => b.updated_at.localeCompare(a.updated_at)));
      setLoading(false);
      return;
    }

    const [entriesRes, bankRes] = await Promise.all([
      supabase
        .from('journal_entries')
        .select('*, vocab_items(*)')
        .eq('user_id', userId)
        .order('entry_date', { ascending: false })
        .order('created_at', { ascending: true, referencedTable: 'vocab_items' }),
      supabase
        .from('vocab_bank')
        .select('*')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false }),
    ]);

    if (entriesRes.error) {
      setError(entriesRes.error.message);
      setLoading(false);
      return;
    }

    if (bankRes.error) {
      setError(bankRes.error.message);
      setLoading(false);
      return;
    }

    setError(null);
    setEntries((entriesRes.data ?? []) as JournalEntry[]);
    setVocabBank((bankRes.data ?? []) as VocabBankItem[]);
    setLoading(false);
  }, [userId, isDemoMode]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void fetchAll();
    });
    return () => {
      active = false;
    };
  }, [fetchAll]);

  const ensureEntry = useCallback(
    async (languageId: string, entryDate: string, dailyTarget: number): Promise<JournalEntry | null> => {
      if (!userId || !languageId) return null;

      const existing = entries.find(
        (e) => e.language_id === languageId && e.entry_date === entryDate
      );
      if (existing) return existing;

      if (isDemoMode || !supabase) {
        const now = new Date().toISOString();
        const created: JournalEntry = {
          id: `j-${crypto.randomUUID()}`,
          user_id: userId,
          language_id: languageId,
          entry_date: entryDate,
          notes: '',
          target_snapshot: dailyTarget,
          vocab_count: 0,
          created_at: now,
          updated_at: now,
          vocab_items: [],
        };
        const state = loadLocalState();
        state.entries = [created, ...state.entries];
        saveLocalState(state);
        setEntries((prev) =>
          [created, ...prev].sort((a, b) => b.entry_date.localeCompare(a.entry_date))
        );
        return created;
      }

      const { data, error: upsertErr } = await supabase
        .from('journal_entries')
        .upsert(
          {
            user_id: userId,
            language_id: languageId,
            entry_date: entryDate,
            notes: '',
            target_snapshot: dailyTarget,
          },
          { onConflict: 'user_id,language_id,entry_date' }
        )
        .select('*, vocab_items(*)')
        .single();

      if (upsertErr || !data) {
        setError(upsertErr?.message ?? 'Gagal membuat entri jurnal.');
        return null;
      }

      const created = data as JournalEntry;
      setEntries((prev) => {
        const filtered = prev.filter((e) => e.id !== created.id);
        return [created, ...filtered].sort((a, b) => b.entry_date.localeCompare(a.entry_date));
      });
      return created;
    },
    [userId, entries, isDemoMode]
  );

  const saveNotes = useCallback(
    async (languageId: string, entryDate: string, notes: string, dailyTarget: number) => {
      if (!userId || !languageId) return;
      setSavingNotes(true);
      setError(null);

      if (isDemoMode || !supabase) {
        const state = loadLocalState();
        const idx = state.entries.findIndex(
          (e) => e.language_id === languageId && e.entry_date === entryDate
        );
        const now = new Date().toISOString();
        if (idx >= 0) {
          state.entries[idx] = { ...state.entries[idx], notes, updated_at: now };
        } else {
          state.entries.unshift({
            id: `j-${crypto.randomUUID()}`,
            user_id: userId,
            language_id: languageId,
            entry_date: entryDate,
            notes,
            target_snapshot: dailyTarget,
            vocab_count: 0,
            created_at: now,
            updated_at: now,
            vocab_items: [],
          });
        }
        saveLocalState(state);
        setEntries([...state.entries].sort((a, b) => b.entry_date.localeCompare(a.entry_date)));
        setSavingNotes(false);
        return;
      }

      const entry = await ensureEntry(languageId, entryDate, dailyTarget);
      if (!entry) {
        setSavingNotes(false);
        return;
      }

      const { error: updateErr } = await supabase
        .from('journal_entries')
        .update({ notes })
        .eq('id', entry.id)
        .eq('user_id', userId);

      if (updateErr) {
        setError(updateErr.message);
      } else {
        setEntries((prev) => prev.map((e) => (e.id === entry.id ? { ...e, notes } : e)));
      }
      setSavingNotes(false);
    },
    [userId, isDemoMode, ensureEntry]
  );

  const addVocabItem = useCallback(
    async (payload: AddVocabPayload): Promise<AddVocabResponse> => {
      if (!userId || !payload.word.trim()) {
        return { ok: false, message: 'Kata vocab tidak boleh kosong.' };
      }
      setError(null);

      if (isDemoMode || !supabase) {
        const state = loadLocalState();
        const result = applyVocabLogToLocalState(state, {
          userId,
          languageId: payload.languageId,
          entryDate: payload.entryDate,
          word: payload.word,
          reading: payload.reading,
          meaning: payload.meaning,
          level: payload.level,
          initialMastery: payload.initialMastery ?? 1,
          dailyTarget: payload.dailyTarget,
        });

        if (!result.ok) {
          return { ok: false, message: result.message };
        }

        saveLocalState(result.nextState);
        setEntries(
          [...result.nextState.entries].sort((a, b) => b.entry_date.localeCompare(a.entry_date))
        );
        setVocabBank(
          [...result.nextState.vocabBank].sort((a, b) => b.updated_at.localeCompare(a.updated_at))
        );
        return {
          ok: true,
          isRepeat: result.isRepeat,
          bankItem: result.bankItem,
          vocabItem: result.vocabItem,
        };
      }

      const entry = await ensureEntry(payload.languageId, payload.entryDate, payload.dailyTarget);
      if (!entry) {
        return { ok: false, message: 'Gagal menyiapkan entri jurnal.' };
      }

      const { data, error: rpcErr } = await supabase.rpc('log_vocab_to_journal', {
        p_journal_id: entry.id,
        p_language_id: payload.languageId,
        p_word: payload.word.trim(),
        p_reading: payload.reading.trim(),
        p_meaning: payload.meaning.trim(),
        p_level: payload.level,
        p_initial_mastery: payload.initialMastery ?? 1,
      });

      if (rpcErr || !data) {
        const rawMsg = rpcErr?.message ?? 'Gagal menambah vocab.';
        const friendlyMsg = rawMsg.includes('DUPLICATE_SAME_DAY:')
          ? rawMsg.replace(/^.*DUPLICATE_SAME_DAY:\s*/, '')
          : rawMsg;
        return { ok: false, message: friendlyMsg };
      }

      const res = data as {
        vocab_item: VocabItem;
        vocab_bank: VocabBankItem;
        is_repeat: boolean;
      };

      setEntries((prev) =>
        prev.map((e) => {
          if (e.id !== entry.id) return e;
          const nextItems = [...(e.vocab_items ?? []), res.vocab_item];
          return { ...e, vocab_items: nextItems, vocab_count: nextItems.length };
        })
      );

      setVocabBank((prev) => {
        const filtered = prev.filter((b) => b.id !== res.vocab_bank.id);
        return [res.vocab_bank, ...filtered];
      });

      return {
        ok: true,
        isRepeat: res.is_repeat,
        bankItem: res.vocab_bank,
        vocabItem: res.vocab_item,
      };
    },
    [userId, isDemoMode, ensureEntry]
  );

  const updateBankItem = useCallback(
    async (
      bankId: string,
      patch: Partial<Pick<VocabBankItem, 'mastery_score' | 'level' | 'meaning' | 'reading'>>
    ) => {
      if (!userId) return;
      setError(null);

      if (isDemoMode || !supabase) {
        const state = loadLocalState();
        const now = new Date().toISOString();
        state.vocabBank = state.vocabBank.map((b) =>
          b.id === bankId ? { ...b, ...patch, updated_at: now } : b
        );
        state.entries = state.entries.map((entry) => ({
          ...entry,
          vocab_items: (entry.vocab_items ?? []).map((item) =>
            item.bank_id === bankId
              ? {
                  ...item,
                  level: patch.level !== undefined ? patch.level : item.level,
                  meaning: patch.meaning !== undefined ? patch.meaning : item.meaning,
                  reading: patch.reading !== undefined ? patch.reading : item.reading,
                }
              : item
          ),
        }));
        saveLocalState(state);
        setVocabBank([...state.vocabBank].sort((a, b) => b.updated_at.localeCompare(a.updated_at)));
        setEntries([...state.entries].sort((a, b) => b.entry_date.localeCompare(a.entry_date)));
        return;
      }

      const { data, error: updErr } = await supabase
        .from('vocab_bank')
        .update(patch)
        .eq('id', bankId)
        .eq('user_id', userId)
        .select()
        .single();

      if (updErr || !data) {
        setError(updErr?.message ?? 'Gagal memperbarui bank vocab.');
        return;
      }

      const updated = data as VocabBankItem;
      setVocabBank((prev) => prev.map((b) => (b.id === bankId ? updated : b)));

      // Sync level/meaning/reading to vocab_items display for consistency
      if (patch.level !== undefined || patch.meaning !== undefined || patch.reading !== undefined) {
        await supabase
          .from('vocab_items')
          .update({
            ...(patch.level !== undefined ? { level: patch.level } : {}),
            ...(patch.meaning !== undefined ? { meaning: patch.meaning } : {}),
            ...(patch.reading !== undefined ? { reading: patch.reading } : {}),
          })
          .eq('bank_id', bankId)
          .eq('user_id', userId);

        setEntries((prev) =>
          prev.map((entry) => ({
            ...entry,
            vocab_items: (entry.vocab_items ?? []).map((item) =>
              item.bank_id === bankId
                ? {
                    ...item,
                    level: updated.level,
                    meaning: updated.meaning,
                    reading: updated.reading,
                  }
                : item
            ),
          }))
        );
      }
    },
    [userId, isDemoMode]
  );

  const deleteVocabItem = useCallback(
    async (journalId: string, vocabId: string) => {
      if (!userId) return;
      setError(null);

      if (isDemoMode || !supabase) {
        const state = loadLocalState();
        const targetEntry = state.entries.find((e) => e.id === journalId);
        const targetItem = targetEntry?.vocab_items?.find((v) => v.id === vocabId);

        state.entries = state.entries.map((e) => {
          if (e.id !== journalId) return e;
          const nextItems = (e.vocab_items ?? []).filter((v) => v.id !== vocabId);
          return {
            ...e,
            vocab_items: nextItems,
            vocab_count: nextItems.length,
            updated_at: new Date().toISOString(),
          };
        });

        if (targetItem) {
          const stillReferenced = state.entries.some((e) =>
            (e.vocab_items ?? []).some(
              (v) =>
                (targetItem.bank_id && v.bank_id === targetItem.bank_id) ||
                (e.language_id === targetEntry?.language_id &&
                  normalizeVocabWord(v.word) === normalizeVocabWord(targetItem.word))
            )
          );
          if (!stillReferenced) {
            state.vocabBank = state.vocabBank.filter((b) => b.id !== targetItem.bank_id);
          }
        }

        saveLocalState(state);
        setEntries([...state.entries].sort((a, b) => b.entry_date.localeCompare(a.entry_date)));
        setVocabBank([...state.vocabBank].sort((a, b) => b.updated_at.localeCompare(a.updated_at)));
        return;
      }

      const { error: delErr } = await supabase
        .from('vocab_items')
        .delete()
        .eq('id', vocabId)
        .eq('user_id', userId);

      if (delErr) {
        setError(delErr.message);
        return;
      }

      // Reload cleanly so trigger-cleaned vocab_bank and vocab_count are reflected
      await fetchAll();
    },
    [userId, isDemoMode, fetchAll]
  );

  return {
    entries,
    vocabBank,
    loading,
    savingNotes,
    error,
    fetchEntries: fetchAll,
    saveNotes,
    addVocabItem,
    updateBankItem,
    deleteVocabItem,
  };
}
