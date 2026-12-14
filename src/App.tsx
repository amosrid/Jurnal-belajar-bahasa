import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookMarked, BookOpen, GraduationCap, X } from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { CozyShelfPet } from './components/CozyShelfPet';
import { CustomLanguageModal } from './components/CustomLanguageModal';
import { HeaderStreak } from './components/HeaderStreak';
import { JournalComposer } from './components/JournalComposer';
import { JournalFeed } from './components/JournalFeed';
import { LanguageSelector } from './components/LanguageSelector';
import { ModalDialog } from './components/ModalDialog';
import { PracticeView } from './components/PracticeView';
import { SettingsModal } from './components/SettingsModal';
import { VocabBankView } from './components/VocabBankView';
import { VocabDetailModal } from './components/VocabDetailModal';
import { useJournal, type AddVocabPayload } from './hooks/useJournal';
import { useLanguages } from './hooks/useLanguages';
import { useStreak } from './hooks/useStreak';
import {
  getLanguageCheer,
  loadCompanionPrefs,
  saveCompanionPrefs,
  type CompanionPrefs,
  type CompanionReaction,
} from './lib/companion';
import { buildTrailingWeekStrip, getLocalToday } from './lib/date';
import { normalizeVocabWord } from './lib/levels';
import { DEMO_USER_ID, resetLocalState } from './lib/localStore';
import { formatLanguageName } from './lib/phonetics';
import {
  countDueWords,
  getWordPracticeMeta,
  loadPracticeSrsMap,
  resetWordPracticeXp,
  savePracticeSrsMap,
  type PracticeSrsMap,
  type WordPracticeMeta,
} from './lib/practiceEngine';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import type { PhoneticMode, VocabBankItem, VocabItem } from './types/journal';

export function App() {
  const [supabaseUserId, setSupabaseUserId] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(!isSupabaseConfigured);
  const [useDemoMode, setUseDemoMode] = useState<boolean>(!isSupabaseConfigured);

  const localToday = getLocalToday();
  const [activeTab, setActiveTab] = useState<'journal' | 'bank' | 'practice'>('journal');
  const [selectedDate, setSelectedDate] = useState<string>(localToday);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [inspectedBankId, setInspectedBankId] = useState<string | null>(null);
  const [pendingDeleteLangId, setPendingDeleteLangId] = useState<string | null>(null);
  const [practiceSubsetIds, setPracticeSubsetIds] = useState<string[] | null>(null);
  const [practiceSrsMap, setPracticeSrsMap] = useState<PracticeSrsMap>(() =>
    loadPracticeSrsMap()
  );
  const [companionPrefs, setCompanionPrefs] = useState<CompanionPrefs>(() =>
    loadCompanionPrefs()
  );
  const [companionReaction, setCompanionReaction] = useState<CompanionReaction | null>(null);
  const welcomedUserRef = useRef<string | null>(null);
  const [undoToast, setUndoToast] = useState<{
    word: string;
    restorePayload: AddVocabPayload;
  } | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setSupabaseUserId(data.session?.user?.id ?? null);
      setAuthReady(true);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      setSupabaseUserId(session?.user?.id ?? null);
      if (session?.user?.id) {
        setUseDemoMode(false);
      }
      setAuthReady(true);
    });

    return () => {
      subscription.subscription.unsubscribe();
    };
  }, []);

  const effectiveUserId = useDemoMode ? DEMO_USER_ID : supabaseUserId;

  useEffect(() => {
    if (!effectiveUserId) {
      welcomedUserRef.current = null;
      return;
    }
    if (companionPrefs.mode === 'hidden' || welcomedUserRef.current === effectiveUserId) {
      return;
    }
    welcomedUserRef.current = effectiveUserId;
    const timer = window.setTimeout(() => {
      setCompanionReaction({
        id: Date.now(),
        text: 'Welcome! 加油! Jiāyóu!',
        pose: 'celebrate',
        durationMs: 4200,
      });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [effectiveUserId, companionPrefs.mode]);

  const {
    languages,
    activeLanguage,
    activeLanguageId,
    setActiveLanguageId,
    addCustomLanguage,
    deleteCustomLanguage,
    error: langError,
  } = useLanguages(effectiveUserId, useDemoMode);

  const {
    entries,
    vocabBank,
    savingNotes,
    error: journalError,
    fetchEntries,
    saveNotes,
    addVocabItem,
    updateBankItem,
    deleteVocabItem,
  } = useJournal(effectiveUserId, useDemoMode);

  const { dailyTarget, streak, syncStreak, updateDailyTarget } = useStreak(
    effectiveUserId,
    useDemoMode,
    localToday,
    entries
  );

  const weekStrip = useMemo(
    () => buildTrailingWeekStrip(entries, localToday),
    [entries, localToday]
  );

  const activeEntry = useMemo(
    () =>
      entries.find(
        (e) => e.language_id === activeLanguageId && e.entry_date === selectedDate
      ),
    [entries, activeLanguageId, selectedDate]
  );

  const inspectedBankItem: VocabBankItem | null = useMemo(
    () => vocabBank.find((b) => b.id === inspectedBankId) ?? null,
    [vocabBank, inspectedBankId]
  );

  const inspectedLanguage = useMemo(
    () =>
      inspectedBankItem
        ? languages.find((l) => l.id === inspectedBankItem.language_id) ?? null
        : null,
    [inspectedBankItem, languages]
  );

  const handleInspectVocabItem = useCallback(
    (item: VocabItem) => {
      if (item.bank_id) {
        setInspectedBankId(item.bank_id);
        return;
      }
      const norm = normalizeVocabWord(item.word);
      const entry = entries.find((e) => e.id === item.journal_id);
      const matched = vocabBank.find(
        (b) =>
          b.normalized_word === norm &&
          (!entry || b.language_id === entry.language_id)
      );
      if (matched) {
        setInspectedBankId(matched.id);
      }
    },
    [entries, vocabBank]
  );

  const handleCreateCustomLanguage = useCallback(
    async (input: { name: string; badgeLabel: string; phoneticMode: PhoneticMode }) => {
      await addCustomLanguage(input);
    },
    [addCustomLanguage]
  );

  const handleSaveTarget = useCallback(
    async (nextTarget: number) => {
      await updateDailyTarget(nextTarget);
      await fetchEntries();
      await syncStreak();
    },
    [updateDailyTarget, fetchEntries, syncStreak]
  );

  const handleDeleteVocab = useCallback(
    async (journalId: string, vocabId: string) => {
      const entry = entries.find((e) => e.id === journalId);
      const item = entry?.vocab_items?.find((v) => v.id === vocabId);
      const bankItem = item?.bank_id ? vocabBank.find((b) => b.id === item.bank_id) : undefined;

      await deleteVocabItem(journalId, vocabId);

      if (entry && item) {
        if (undoTimerRef.current) {
          window.clearTimeout(undoTimerRef.current);
        }
        setUndoToast({
          word: item.word,
          restorePayload: {
            languageId: entry.language_id,
            entryDate: entry.entry_date,
            word: item.word,
            reading: item.reading,
            meaning: item.meaning,
            level: bankItem?.level ?? item.level,
            initialMastery: bankItem?.mastery_score ?? 1,
            dailyTarget: entry.target_snapshot,
          },
        });
        undoTimerRef.current = window.setTimeout(() => {
          setUndoToast(null);
          undoTimerRef.current = null;
        }, 5000);
      }
    },
    [entries, vocabBank, deleteVocabItem]
  );

  const handleUndoDelete = useCallback(async () => {
    if (!undoToast) return;
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    const payload = undoToast.restorePayload;
    setUndoToast(null);
    await addVocabItem(payload);
  }, [undoToast, addVocabItem]);

  const pendingDeleteLang = useMemo(
    () => languages.find((l) => l.id === pendingDeleteLangId) ?? null,
    [languages, pendingDeleteLangId]
  );

  const handleChangeCompanionPrefs = useCallback((next: CompanionPrefs) => {
    setCompanionPrefs(next);
    saveCompanionPrefs(next);
  }, []);

  const handleClearCompanionReaction = useCallback(() => {
    setCompanionReaction(null);
  }, []);

  const handleUpdateSrsEntry = useCallback((bankId: string, nextMeta: WordPracticeMeta) => {
    setPracticeSrsMap((prev) => {
      const next = { ...prev, [bankId]: nextMeta };
      savePracticeSrsMap(next);
      return next;
    });
  }, []);

  const handleUpdateBankMastery = useCallback(
    async (bankId: string, nextMastery: number) => {
      await updateBankItem(bankId, { mastery_score: nextMastery });
    },
    [updateBankItem]
  );

  const handleUpdateBankItemFromModal = useCallback(
    async (
      bankId: string,
      patch: Partial<Pick<VocabBankItem, 'mastery_score' | 'level' | 'meaning' | 'reading'>>
    ) => {
      await updateBankItem(bankId, patch);
      if (patch.mastery_score !== undefined) {
        setPracticeSrsMap((prev) => {
          const next = {
            ...prev,
            [bankId]: resetWordPracticeXp(prev, bankId, localToday),
          };
          savePracticeSrsMap(next);
          return next;
        });
      }
    },
    [updateBankItem, localToday]
  );

  const handleStartPracticeFromBank = useCallback((filteredIds: string[]) => {
    setPracticeSubsetIds(filteredIds.length > 0 ? filteredIds : null);
    setActiveTab('practice');
  }, []);

  const activeLangDueCount = useMemo(() => {
    const scoped = activeLanguageId
      ? vocabBank.filter((item) => item.language_id === activeLanguageId)
      : vocabBank;
    return countDueWords(scoped, practiceSrsMap);
  }, [vocabBank, activeLanguageId, practiceSrsMap]);

  const handleSelectLanguage = useCallback(
    (id: string) => {
      setActiveLanguageId(id);
      setPracticeSubsetIds(null);
      const selected = languages.find((l) => l.id === id);
      if (selected && companionPrefs.mode !== 'hidden') {
        setCompanionReaction({
          id: Date.now(),
          text: getLanguageCheer(selected),
          pose: null,
          durationMs: 2600,
        });
      }
    },
    [setActiveLanguageId, languages, companionPrefs.mode]
  );

  const handleAddVocabWithCompanion = useCallback(
    async (payload: AddVocabPayload) => {
      const res = await addVocabItem(payload);
      if (res.ok && companionPrefs.mode !== 'hidden') {
        const justReachedGoal =
          !streak.completed_today &&
          payload.entryDate === localToday &&
          streak.today_vocab_total + 1 >= dailyTarget;

        if (justReachedGoal) {
          setCompanionReaction({
            id: Date.now(),
            text: 'Daily goal reached!',
            pose: 'celebrate',
            durationMs: 4500,
          });
        } else {
          setCompanionReaction({
            id: Date.now(),
            text: res.isRepeat ? 'Mastery +1!' : 'Noted! +1 vocab',
            pose: 'study',
            durationMs: 3000,
          });
        }
      }
      return res;
    },
    [addVocabItem, companionPrefs.mode, streak.completed_today, streak.today_vocab_total, localToday, dailyTarget]
  );

  const handleSignOut = async () => {
    if (useDemoMode) {
      if (isSupabaseConfigured) {
        setUseDemoMode(false);
      } else {
        resetLocalState();
        window.location.reload();
      }
      return;
    }
    if (supabase) {
      await supabase.auth.signOut();
    }
  };

  if (!authReady) {
    return (
      <main className="app-shell">
        <div className="card">
          <p className="muted-text" style={{ margin: 0 }}>
            Loading your language journal...
          </p>
        </div>
      </main>
    );
  }

  if (!effectiveUserId) {
    return <AuthGate onUseDemoMode={() => setUseDemoMode(true)} />;
  }

  return (
    <main className="app-shell">
      {!isSupabaseConfigured && (
        <div className="notice-banner" role="status">
          <span>
            Local Mode active (not connected to Supabase). Add{' '}
            <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to{' '}
            <code>.env</code> for cloud sync.
          </span>
        </div>
      )}

      {(langError || journalError) && (
        <div className="notice-banner" style={{ background: 'var(--danger-bg)', borderColor: 'var(--danger-line)' }}>
          <span className="error-text">{langError || journalError}</span>
        </div>
      )}

      <HeaderStreak
        streak={streak}
        weekStrip={weekStrip}
        isDemoMode={useDemoMode}
        shelfPet={
          companionPrefs.mode !== 'hidden' && companionPrefs.placement === 'shelf' ? (
            <CozyShelfPet
              prefs={companionPrefs}
              streak={streak}
              activeLanguage={activeLanguage}
              languages={languages}
              vocabBank={vocabBank}
              reaction={companionReaction}
              onClearReaction={handleClearCompanionReaction}
              onTriggerReaction={setCompanionReaction}
            />
          ) : undefined
        }
        onOpenSettings={() => setSettingsModalOpen(true)}
        onSignOut={handleSignOut}
      />

      <LanguageSelector
        languages={languages}
        activeLanguageId={activeLanguageId}
        onSelect={handleSelectLanguage}
        onOpenAddCustom={() => setCustomModalOpen(true)}
        onDeleteCustom={(id) => setPendingDeleteLangId(id)}
      />

      <nav className="view-tabs" aria-label="Main navigation">
        <button
          type="button"
          className={`view-tab ${activeTab === 'journal' ? 'active' : ''}`}
          onClick={() => setActiveTab('journal')}
        >
          <BookOpen size={15} />
          Daily Journal
        </button>
        <button
          type="button"
          className={`view-tab ${activeTab === 'bank' ? 'active' : ''}`}
          onClick={() => setActiveTab('bank')}
        >
          <BookMarked size={15} />
          Vocab Bank ({vocabBank.length})
        </button>
        <button
          type="button"
          className={`view-tab ${activeTab === 'practice' ? 'active' : ''}`}
          onClick={() => setActiveTab('practice')}
        >
          <GraduationCap size={15} />
          Practice
          {activeLangDueCount > 0 && (
            <span className="view-tab-badge" aria-label={`${activeLangDueCount} due`}>
              {activeLangDueCount}
            </span>
          )}
        </button>
      </nav>

      {activeTab === 'journal' ? (
        <>
          <JournalComposer
            key={`${activeLanguageId}:${selectedDate}`}
            language={activeLanguage}
            entryDate={selectedDate}
            localToday={localToday}
            entry={activeEntry}
            vocabBank={vocabBank}
            dailyTarget={dailyTarget}
            savingNotes={savingNotes}
            onChangeDate={setSelectedDate}
            onSaveNotes={saveNotes}
            onAddVocab={handleAddVocabWithCompanion}
            onDeleteVocab={handleDeleteVocab}
            onInspectVocab={handleInspectVocabItem}
          />

          <JournalFeed
            entries={entries}
            languages={languages}
            vocabBank={vocabBank}
            activeLanguageId={activeLanguageId}
            localToday={localToday}
            onSelectForEdit={(languageId, entryDate) => {
              setActiveLanguageId(languageId);
              setSelectedDate(entryDate);
            }}
            onInspectVocab={handleInspectVocabItem}
          />
        </>
      ) : activeTab === 'bank' ? (
        <VocabBankView
          key={activeLanguage?.id ?? 'none'}
          vocabBank={vocabBank}
          entries={entries}
          languages={languages}
          activeLanguage={activeLanguage}
          localToday={localToday}
          srsMap={practiceSrsMap}
          onSelectBankItem={(item) => setInspectedBankId(item.id)}
          onStartPractice={handleStartPracticeFromBank}
        />
      ) : (
        <PracticeView
          key={`${activeLanguage?.id ?? 'none'}:${practiceSubsetIds ? practiceSubsetIds.join(',') : 'all'}`}
          vocabBank={vocabBank}
          languages={languages}
          activeLanguage={activeLanguage}
          localToday={localToday}
          srsMap={practiceSrsMap}
          onUpdateSrsEntry={handleUpdateSrsEntry}
          onUpdateBankMastery={handleUpdateBankMastery}
          subsetIds={practiceSubsetIds}
          onClearSubset={() => setPracticeSubsetIds(null)}
          companionSpecies={companionPrefs.species}
          onTriggerCompanionReaction={setCompanionReaction}
        />
      )}

      <CustomLanguageModal
        open={customModalOpen}
        onClose={() => setCustomModalOpen(false)}
        onCreate={handleCreateCustomLanguage}
      />

      <SettingsModal
        key={`${dailyTarget}:${String(settingsModalOpen)}`}
        open={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        dailyTarget={dailyTarget}
        isDemoMode={useDemoMode}
        companionPrefs={companionPrefs}
        onChangeCompanionPrefs={handleChangeCompanionPrefs}
        onSaveTarget={handleSaveTarget}
        onResetDemoData={
          useDemoMode
            ? () => {
                resetLocalState();
                window.location.reload();
              }
            : undefined
        }
      />

      <VocabDetailModal
        key={inspectedBankItem?.id ?? 'none'}
        open={Boolean(inspectedBankItem)}
        onClose={() => setInspectedBankId(null)}
        bankItem={inspectedBankItem}
        language={inspectedLanguage}
        entries={entries}
        localToday={localToday}
        practiceMeta={
          inspectedBankItem
            ? getWordPracticeMeta(practiceSrsMap, inspectedBankItem.id, localToday)
            : null
        }
        onUpdateBankItem={handleUpdateBankItemFromModal}
      />

      <ModalDialog
        open={Boolean(pendingDeleteLang)}
        onClose={() => setPendingDeleteLangId(null)}
        title={
          pendingDeleteLang
            ? `Delete ${formatLanguageName(pendingDeleteLang)}?`
            : 'Delete Custom Language?'
        }
        titleId="delete-lang-dialog-title"
      >
        <div className="composer-stack">
          <p className="muted-text" style={{ margin: 0 }}>
            Deleting this custom language will permanently remove all of its journal entries and Vocab Bank words. This action cannot be undone.
          </p>
          <div className="dialog-actions">
            <button
              type="button"
              className="btn-ghost"
              autoFocus
              onClick={() => setPendingDeleteLangId(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn-danger"
              onClick={() => {
                if (pendingDeleteLang) {
                  void deleteCustomLanguage(pendingDeleteLang.id);
                }
                setPendingDeleteLangId(null);
              }}
            >
              Delete Language
            </button>
          </div>
        </div>
      </ModalDialog>

      {undoToast && (
        <div className="undo-toast" role="status" aria-live="polite">
          <span>
            Removed &ldquo;{undoToast.word}&rdquo;
          </span>
          <div className="undo-toast-actions">
            <button
              type="button"
              className="undo-toast-btn"
              onClick={() => void handleUndoDelete()}
            >
              Undo
            </button>
            <button
              type="button"
              className="undo-toast-close"
              aria-label="Dismiss notification"
              onClick={() => {
                if (undoTimerRef.current) {
                  window.clearTimeout(undoTimerRef.current);
                  undoTimerRef.current = null;
                }
                setUndoToast(null);
              }}
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {companionPrefs.mode !== 'hidden' && companionPrefs.placement === 'floating' && (
        <CozyShelfPet
          prefs={companionPrefs}
          streak={streak}
          activeLanguage={activeLanguage}
          languages={languages}
          vocabBank={vocabBank}
          reaction={companionReaction}
          onClearReaction={handleClearCompanionReaction}
          onTriggerReaction={setCompanionReaction}
        />
      )}
    </main>
  );
}

export default App;
