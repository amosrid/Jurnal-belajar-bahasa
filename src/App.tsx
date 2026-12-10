import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookMarked, BookOpen } from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { CustomLanguageModal } from './components/CustomLanguageModal';
import { HeaderStreak } from './components/HeaderStreak';
import { JournalComposer } from './components/JournalComposer';
import { JournalFeed } from './components/JournalFeed';
import { LanguageSelector } from './components/LanguageSelector';
import { SettingsModal } from './components/SettingsModal';
import { VocabBankView } from './components/VocabBankView';
import { VocabDetailModal } from './components/VocabDetailModal';
import { useJournal } from './hooks/useJournal';
import { useLanguages } from './hooks/useLanguages';
import { useStreak } from './hooks/useStreak';
import { buildTrailingWeekStrip, getLocalToday } from './lib/date';
import { normalizeVocabWord } from './lib/levels';
import { DEMO_USER_ID, resetLocalState } from './lib/localStore';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import type { PhoneticMode, VocabBankItem, VocabItem } from './types/journal';

export function App() {
  const [supabaseUserId, setSupabaseUserId] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(!isSupabaseConfigured);
  const [useDemoMode, setUseDemoMode] = useState<boolean>(!isSupabaseConfigured);

  const localToday = getLocalToday();
  const [activeTab, setActiveTab] = useState<'journal' | 'bank'>('journal');
  const [selectedDate, setSelectedDate] = useState<string>(localToday);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [inspectedBankId, setInspectedBankId] = useState<string | null>(null);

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
            Memuat jurnal belajarmu...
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
            Mode Lokal aktif (belum terhubung ke Supabase). Tambahkan{' '}
            <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> di{' '}
            <code>.env</code> untuk sinkronisasi cloud.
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
        onOpenSettings={() => setSettingsModalOpen(true)}
        onSignOut={handleSignOut}
      />

      <LanguageSelector
        languages={languages}
        activeLanguageId={activeLanguageId}
        onSelect={setActiveLanguageId}
        onOpenAddCustom={() => setCustomModalOpen(true)}
        onDeleteCustom={(id) => void deleteCustomLanguage(id)}
      />

      <nav className="view-tabs" aria-label="Menu utama">
        <button
          type="button"
          className={`view-tab ${activeTab === 'journal' ? 'active' : ''}`}
          onClick={() => setActiveTab('journal')}
        >
          <BookOpen size={15} />
          Jurnal Harian
        </button>
        <button
          type="button"
          className={`view-tab ${activeTab === 'bank' ? 'active' : ''}`}
          onClick={() => setActiveTab('bank')}
        >
          <BookMarked size={15} />
          Bank Vocab ({vocabBank.length})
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
            onAddVocab={addVocabItem}
            onDeleteVocab={deleteVocabItem}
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
      ) : (
        <VocabBankView
          vocabBank={vocabBank}
          entries={entries}
          languages={languages}
          activeLanguage={activeLanguage}
          localToday={localToday}
          onSelectBankItem={(item) => setInspectedBankId(item.id)}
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
        onUpdateBankItem={updateBankItem}
      />
    </main>
  );
}

export default App;
