import { useRef, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, ListPlus, Plus, Sparkles } from 'lucide-react';
import { formatIndonesianDate } from '../lib/date';
import {
  detectVocabLevel,
  getLevelSystemForLanguage,
  getMasteryMeta,
  MASTERY_SCALE,
  normalizeVocabWord,
} from '../lib/levels';
import { containsHanzi, generatePinyinIfHanzi, parseQuickVocabLine } from '../lib/phonetics';
import type { JournalEntry, Language, VocabBankItem, VocabItem } from '../types/journal';
import type { AddVocabPayload, AddVocabResponse } from '../hooks/useJournal';
import { VocabInputRow } from './VocabInputRow';

interface JournalComposerProps {
  language: Language | null;
  entryDate: string;
  localToday: string;
  entry: JournalEntry | undefined;
  vocabBank: VocabBankItem[];
  dailyTarget: number;
  savingNotes: boolean;
  onChangeDate: (nextDate: string) => void;
  onSaveNotes: (languageId: string, entryDate: string, notes: string, dailyTarget: number) => Promise<void>;
  onAddVocab: (payload: AddVocabPayload) => Promise<AddVocabResponse>;
  onDeleteVocab: (journalId: string, vocabId: string) => Promise<void>;
  onInspectVocab: (item: VocabItem) => void;
}

export function JournalComposer({
  language,
  entryDate,
  localToday,
  entry,
  vocabBank,
  dailyTarget,
  savingNotes,
  onChangeDate,
  onSaveNotes,
  onAddVocab,
  onDeleteVocab,
  onInspectVocab,
}: JournalComposerProps) {
  const [notes, setNotes] = useState(entry?.notes ?? '');
  const [notesEdited, setNotesEdited] = useState(false);
  const [notesSavedNotice, setNotesSavedNotice] = useState(false);

  const [word, setWord] = useState('');
  const [reading, setReading] = useState('');
  const [isManualReading, setIsManualReading] = useState(false);
  const [initialMastery, setInitialMastery] = useState(1);
  const [meaning, setMeaning] = useState('');
  const [addingVocab, setAddingVocab] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'info'; text: string } | null>(null);

  const [batchOpen, setBatchOpen] = useState(false);
  const [batchText, setBatchText] = useState('');

  const debounceRef = useRef<number | null>(null);
  const displayedNotes = notesEdited ? notes : (entry?.notes ?? notes);

  if (!language) {
    return (
      <section className="card">
        <p className="muted-text" style={{ margin: 0 }}>
          Pilih atau tambahkan bahasa untuk mulai menulis jurnal.
        </p>
      </section>
    );
  }

  const isPinyinMode = language.phonetic_mode === 'pinyin';
  const showReadingField = language.phonetic_mode !== 'none' || containsHanzi(word);
  const levelSystem = getLevelSystemForLanguage(language);
  const targetForEntry = entry?.target_snapshot ?? dailyTarget;
  const vocabList = entry?.vocab_items ?? [];
  const vocabCount = vocabList.length;
  const progressPct = Math.min(100, Math.round((vocabCount / Math.max(1, targetForEntry)) * 100));
  const isComplete = vocabCount >= targetForEntry;
  const isPastAndShort = entryDate < localToday && !isComplete;

  const bankByNorm = new Map(
    vocabBank
      .filter((b) => b.language_id === language.id)
      .map((b) => [b.normalized_word, b])
  );

  const normTyped = normalizeVocabWord(word);
  const existingBankMatch = normTyped ? bankByNorm.get(normTyped) : undefined;
  const detectedLevel = word.trim()
    ? existingBankMatch?.level ?? detectVocabLevel(word, language)
    : null;
  const alreadyLoggedToday = existingBankMatch
    ? vocabList.some(
        (v) =>
          v.bank_id === existingBankMatch.id ||
          normalizeVocabWord(v.word) === normTyped
      )
    : false;

  const handleNotesChange = (nextNotes: string) => {
    setNotes(nextNotes);
    setNotesEdited(true);
    setNotesSavedNotice(false);
    if (debounceRef.current) {
      window.clearTimeout(debounceRef.current);
    }
    const targetLangId = language.id;
    const targetDate = entryDate;
    debounceRef.current = window.setTimeout(async () => {
      await onSaveNotes(targetLangId, targetDate, nextNotes, dailyTarget);
      setNotesSavedNotice(true);
    }, 650);
  };

  const handleWordChange = (nextWord: string) => {
    setWord(nextWord);
    setFeedback(null);

    if (!nextWord.trim()) {
      setIsManualReading(false);
      setReading('');
      return;
    }

    if (!isManualReading && (isPinyinMode || containsHanzi(nextWord))) {
      setReading(generatePinyinIfHanzi(nextWord));
    }
  };

  const handleReadingChange = (nextReading: string) => {
    setReading(nextReading);
    setIsManualReading(nextReading.trim().length > 0);
  };

  const handleAddVocab = async (e: FormEvent) => {
    e.preventDefault();
    if (!word.trim()) return;
    setAddingVocab(true);
    setFeedback(null);

    const finalReading =
      reading.trim() || (isPinyinMode || containsHanzi(word) ? generatePinyinIfHanzi(word) : '');

    const res = await onAddVocab({
      languageId: language.id,
      entryDate,
      word: word.trim(),
      reading: finalReading,
      meaning: meaning.trim(),
      level: detectedLevel,
      initialMastery,
      dailyTarget,
    });

    if (!res.ok) {
      setFeedback({ type: 'error', text: res.message ?? 'Gagal menambah vocab.' });
      setAddingVocab(false);
      return;
    }

    if (res.isRepeat && res.bankItem) {
      const m = getMasteryMeta(res.bankItem.mastery_score);
      setFeedback({
        type: 'info',
        text: `Mantap! "${res.bankItem.word}" sudah ada di Bank Vocab, progresnya naik ke ${m.score}/5 (${m.label}).`,
      });
    }

    setWord('');
    setReading('');
    setIsManualReading(false);
    setInitialMastery(1);
    setMeaning('');
    setAddingVocab(false);
  };

  const handleBatchSubmit = async () => {
    const lines = batchText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return;

    setAddingVocab(true);
    setFeedback(null);
    let skippedDupes = 0;
    let boostedCount = 0;

    for (const line of lines) {
      const parsed = parseQuickVocabLine(line, isPinyinMode || containsHanzi(line));
      if (!parsed) continue;
      const autoLevel = detectVocabLevel(parsed.word, language);
      const res = await onAddVocab({
        languageId: language.id,
        entryDate,
        word: parsed.word,
        reading: parsed.reading,
        meaning: parsed.meaning,
        level: autoLevel,
        initialMastery: 1,
        dailyTarget,
      });
      if (!res.ok) skippedDupes += 1;
      else if (res.isRepeat) boostedCount += 1;
    }

    if (skippedDupes > 0 || boostedCount > 0) {
      const parts: string[] = [];
      if (boostedCount > 0) parts.push(`${boostedCount} vocab lama naik progresnya`);
      if (skippedDupes > 0) parts.push(`${skippedDupes} vocab dilewati karena sudah dicatat hari ini`);
      setFeedback({ type: 'info', text: `${parts.join(', ')}.` });
    }

    setBatchText('');
    setBatchOpen(false);
    setAddingVocab(false);
  };

  return (
    <section className="card composer-stack" aria-label="Editor jurnal harian">
      <div className="card-header-row" style={{ flexWrap: 'wrap' }}>
        <div>
          <h2 className="section-title">
            Jurnal {language.name} • {formatIndonesianDate(entryDate, localToday)}
          </h2>
          <span className="soft-text">
            {isPinyinMode
              ? 'Pinyin & level HSK (1–5) terdeteksi otomatis dari Hanzi'
              : levelSystem.kind === 'cefr'
                ? 'Level CEFR (A1–C2) terdeteksi otomatis dari kata Inggris'
                : 'Catat refleksi belajar & kosakata baru hari ini'}
          </span>
        </div>

        <input
          type="date"
          aria-label="Tanggal jurnal"
          className="input"
          style={{ width: 'auto', padding: '6px 10px', fontSize: '0.84rem' }}
          max={localToday}
          value={entryDate}
          onChange={(e) => {
            if (e.target.value) onChangeDate(e.target.value);
          }}
        />
      </div>

      <div
        className={`target-progress-box ${
          isComplete ? 'is-complete' : isPastAndShort ? 'is-short' : ''
        }`}
      >
        <div className="progress-top">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {isComplete && <CheckCircle2 size={16} />}
            {vocabCount} / {targetForEntry} vocab tercapai
          </span>
          <span className="muted-text" style={{ fontSize: '0.8rem' }}>
            {isComplete
              ? 'Target terpenuhi!'
              : `Kurang ${targetForEntry - vocabCount} vocab`}
          </span>
        </div>
        <div className="progress-track" role="progressbar" aria-valuenow={vocabCount} aria-valuemin={0} aria-valuemax={targetForEntry}>
          <div className="progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      <div className="field-group">
        <label className="field-label" htmlFor="journal-notes">
          <span>Catatan Perjalanan Belajar</span>
          <span className="save-indicator">
            {savingNotes ? 'Menyimpan...' : notesSavedNotice ? 'Tersimpan' : ''}
          </span>
        </label>
        <textarea
          id="journal-notes"
          className="textarea"
          placeholder={
            isPinyinMode
              ? 'Mis. Hari ini saya belajar ni hao, hao chi, hen hao, dan melatih nada ke-3...'
              : `Mis. Hari ini saya belajar kosakata ${language.name} tentang percakapan sehari-hari...`
          }
          value={displayedNotes}
          onChange={(e) => handleNotesChange(e.target.value)}
        />
      </div>

      <form onSubmit={handleAddVocab} className="composer-stack" style={{ paddingTop: 4 }}>
        <div className="card-header-row">
          <span className="field-label" style={{ margin: 0 }}>
            Tambah Vocab ke Jurnal & Bank
          </span>
          <button
            type="button"
            className="btn-ghost"
            style={{ padding: '4px 10px', fontSize: '0.78rem' }}
            onClick={() => setBatchOpen((v) => !v)}
          >
            <ListPlus size={14} />
            {batchOpen ? 'Tutup Input Cepat' : 'Input Cepat Banyak'}
          </button>
        </div>

        {batchOpen ? (
          <div
            className="composer-stack"
            style={{
              padding: 12,
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg)',
              border: '1px dashed var(--line)',
            }}
          >
            <span className="soft-text">
              Tulis satu vocab per baris (format: <code>kata - arti</code>).{' '}
              {isPinyinMode
                ? 'Pinyin & level HSK otomatis terdeteksi.'
                : levelSystem.kind === 'cefr'
                  ? 'Level CEFR otomatis terdeteksi.'
                  : ''}
            </span>
            <textarea
              className="textarea"
              placeholder={
                isPinyinMode
                  ? '你好 - halo\n好吃 - enak\n很好 - sangat baik'
                  : 'word - arti\nexample - contoh'
              }
              value={batchText}
              onChange={(e) => setBatchText(e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn-primary"
                disabled={addingVocab || !batchText.trim()}
                onClick={handleBatchSubmit}
              >
                <Sparkles size={15} />
                Tambahkan Semua
              </button>
            </div>
          </div>
        ) : (
          <div className="vocab-form-grid">
            <div className={`field-group ${showReadingField ? '' : 'span-2'}`}>
              <label className="field-label" htmlFor="vocab-word">
                <span>{isPinyinMode ? 'Hanzi / Kata' : 'Kata / Frasa'}</span>
                {detectedLevel && (
                  <span className="level-badge" title="Level terdeteksi otomatis dari kamus sistem">
                    Auto: {detectedLevel}
                  </span>
                )}
              </label>
              <input
                id="vocab-word"
                type="text"
                className="input"
                placeholder={
                  isPinyinMode
                    ? 'Mis. 你好 atau 好吃'
                    : language.slug === 'jepang'
                      ? 'Mis. 食べる / taberu'
                      : 'Mis. articulate'
                }
                value={word}
                onChange={(e) => handleWordChange(e.target.value)}
              />
            </div>

            {showReadingField && (
              <div className="field-group">
                <label className="field-label" htmlFor="vocab-reading">
                  <span>{isPinyinMode ? 'Pinyin' : 'Pelafalan / Romaji'}</span>
                  {(isPinyinMode || containsHanzi(word)) && (
                    <span className="pinyin-chip">Auto-Pinyin</span>
                  )}
                </label>
                <input
                  id="vocab-reading"
                  type="text"
                  className="input"
                  placeholder={isPinyinMode ? 'Otomatis saat ketik Hanzi' : 'Mis. taberu'}
                  value={reading}
                  onChange={(e) => handleReadingChange(e.target.value)}
                />
              </div>
            )}

            <div className="field-group span-2">
              <label className="field-label" htmlFor="vocab-meaning">
                Arti / Catatan Singkat
              </label>
              <input
                id="vocab-meaning"
                type="text"
                className="input"
                placeholder="Mis. halo, enak, sangat baik"
                value={meaning}
                onChange={(e) => setMeaning(e.target.value)}
              />
            </div>

            {existingBankMatch ? (
              <div className="span-2">
                <div
                  className="notice-banner"
                  style={
                    alreadyLoggedToday
                      ? { background: 'var(--danger-bg)', borderColor: 'var(--danger-line)' }
                      : undefined
                  }
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <AlertCircle size={15} />
                    {alreadyLoggedToday
                      ? `"${existingBankMatch.word}" sudah dicatat hari ini (${entryDate}). Baru bisa dicatat lagi besok.`
                      : `Sudah ada di Bank Vocab (Penguasaan: ${existingBankMatch.mastery_score}/5). Input hari ini akan menambah progresnya (+1).`}
                  </span>
                </div>
              </div>
            ) : (
              word.trim() && (
                <div className="span-2 field-group">
                  <span className="field-label">Seberapa Oke Kamu Sekarang? (Awal)</span>
                  <div className="filter-pills">
                    {MASTERY_SCALE.map((m) => (
                      <button
                        key={m.score}
                        type="button"
                        className={`filter-pill ${initialMastery === m.score ? 'active' : ''}`}
                        onClick={() => setInitialMastery(m.score)}
                      >
                        {m.score} • {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              )
            )}

            <div className="span-2">
              <button
                type="submit"
                className="btn-primary"
                style={{ width: '100%' }}
                disabled={addingVocab || !word.trim() || alreadyLoggedToday}
              >
                <Plus size={16} />
                {addingVocab
                  ? 'Menambahkan...'
                  : existingBankMatch && !alreadyLoggedToday
                    ? 'Catat Ulang & Naikkan Progres (+1)'
                    : 'Tambah ke Jurnal & Bank Vocab'}
              </button>
            </div>
          </div>
        )}

        {feedback && (
          <div
            className="notice-banner"
            style={
              feedback.type === 'error'
                ? { background: 'var(--danger-bg)', borderColor: 'var(--danger-line)' }
                : undefined
            }
          >
            <span className={feedback.type === 'error' ? 'error-text' : undefined}>
              {feedback.text}
            </span>
          </div>
        )}
      </form>

      {vocabList.length > 0 && (
        <div className="composer-stack" style={{ gap: 8 }}>
          <span className="field-label">
            <span>List Vocab Dipelajari ({vocabList.length})</span>
            <span className="soft-text" style={{ fontWeight: 500 }}>Klik kata untuk riwayat & progres</span>
          </span>
          <ul className="vocab-list">
            {vocabList.map((item) => (
              <VocabInputRow
                key={item.id}
                item={item}
                bankItem={item.bank_id ? vocabBank.find((b) => b.id === item.bank_id) : undefined}
                onInspect={onInspectVocab}
                onDelete={
                  entry ? (vocabId) => void onDeleteVocab(entry.id, vocabId) : undefined
                }
              />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
