import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, ListPlus, Plus, Sparkles, X } from 'lucide-react';
import { formatDisplayDate } from '../lib/date';
import { fetchOnlineMeaning, lookupOfflineMeaning } from '../lib/meanings';
import {
  detectVocabLevel,
  getLevelSystemForLanguage,
  getMasteryMeta,
  MASTERY_SCALE,
  normalizeVocabWord,
} from '../lib/levels';
import {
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
  type ScriptCandidate,
} from '../lib/phonetics';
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
  const [dismissedMeaningKey, setDismissedMeaningKey] = useState('');
  const [onlineMeaningState, setOnlineMeaningState] = useState<{
    key: string;
    text: string | null;
    loading: boolean;
  }>({ key: '', text: null, loading: false });
  const [addingVocab, setAddingVocab] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'info'; text: string } | null>(null);

  const [batchOpen, setBatchOpen] = useState(false);
  const [batchText, setBatchText] = useState('');

  const debounceRef = useRef<number | null>(null);
  const displayedNotes = notesEdited ? notes : (entry?.notes ?? notes);

  const bankByNorm = new Map(
    (language ? vocabBank.filter((b) => b.language_id === language.id) : []).map((b) => [
      b.normalized_word,
      b,
    ])
  );

  const normTyped = normalizeVocabWord(word);
  const existingBankMatch = normTyped ? bankByNorm.get(normTyped) : undefined;
  const trimmedWord = word.trim();
  const hasMeaningText = Boolean(meaning.trim());
  const meaningLookupKey =
    language && trimmedWord ? `${language.id}:${trimmedWord.toLowerCase()}` : '';
  const offlineMeaning =
    language && meaningLookupKey && !hasMeaningText
      ? existingBankMatch?.meaning || lookupOfflineMeaning(trimmedWord, language)
      : null;
  const isMeaningDismissed = Boolean(meaningLookupKey && dismissedMeaningKey === meaningLookupKey);

  useEffect(() => {
    if (!language || !meaningLookupKey || hasMeaningText || offlineMeaning || isMeaningDismissed) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setOnlineMeaningState({ key: meaningLookupKey, text: null, loading: true });
      const fetched = await fetchOnlineMeaning(trimmedWord, language, controller.signal);
      if (!controller.signal.aborted) {
        setOnlineMeaningState({ key: meaningLookupKey, text: fetched, loading: false });
      }
    }, 650);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [meaningLookupKey, hasMeaningText, offlineMeaning, isMeaningDismissed, trimmedWord, language]);

  if (!language) {
    return (
      <section className="card">
        <p className="muted-text" style={{ margin: 0 }}>
          Select or add a language to start journaling.
        </p>
      </section>
    );
  }

  const displayLangName = formatLanguageName(language);
  const isPinyinMode = language.phonetic_mode === 'pinyin';
  const isKoreanMode = isKoreanLanguage(language);
  const isJapaneseMode = isJapaneseLanguage(language);
  const isManualReadingMode =
    language.phonetic_mode === 'romaji' && !isJapaneseMode && !isKoreanMode && !isPinyinMode;
  const showReadingField =
    language.phonetic_mode !== 'none' ||
    isKoreanMode ||
    isJapaneseMode ||
    containsHanzi(word) ||
    containsHangul(word) ||
    containsKana(word);

  const levelSystem = getLevelSystemForLanguage(language);
  const targetForEntry = entry?.target_snapshot ?? dailyTarget;
  const vocabList = entry?.vocab_items ?? [];
  const vocabCount = vocabList.length;
  const progressPct = Math.min(100, Math.round((vocabCount / Math.max(1, targetForEntry)) * 100));
  const isComplete = vocabCount >= targetForEntry;
  const isPastAndShort = entryDate < localToday && !isComplete;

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

  // Unified reverse Reading -> Script suggestions derived during render
  let suggestionLabel = '';
  let scriptCandidates: ScriptCandidate[] = [];

  if (isPinyinMode && reading.trim() && !containsHanzi(word)) {
    scriptCandidates = suggestHanziFromPinyin(reading, 8).map((c) => ({
      text: c.hanzi,
      reading: c.pinyin,
    }));
    suggestionLabel = 'Suggested Hanzi:';
  } else if (isJapaneseMode && !containsKana(word) && !containsHanzi(word)) {
    const jaRomajiQuery = reading.trim() || word.trim();
    if (jaRomajiQuery && /[a-z]/i.test(jaRomajiQuery)) {
      scriptCandidates = suggestJapaneseFromRomaji(jaRomajiQuery, 8);
      suggestionLabel = 'Suggested Japanese (Hiragana / Katakana / Kanji):';
    }
  } else if (isKoreanMode && reading.trim() && !containsHangul(word)) {
    scriptCandidates = suggestKoreanFromRomanization(reading, 8);
    suggestionLabel = 'Suggested Hangul:';
  }

  const showAutoPinyinChip = isPinyinMode || containsHanzi(word);
  const showAutoKoreanChip = !showAutoPinyinChip && (isKoreanMode || containsHangul(word));
  const showAutoRomajiChip =
    !showAutoPinyinChip &&
    !showAutoKoreanChip &&
    !isManualReadingMode &&
    (isJapaneseMode || (containsKana(word) && !containsHanzi(word)));

  const suggestedMeaning =
    !hasMeaningText && !isMeaningDismissed
      ? offlineMeaning ??
        (onlineMeaningState.key === meaningLookupKey ? onlineMeaningState.text : null)
      : null;

  const isLookingUpMeaning =
    !hasMeaningText &&
    !isMeaningDismissed &&
    !offlineMeaning &&
    onlineMeaningState.key === meaningLookupKey &&
    onlineMeaningState.loading;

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

    if (!isManualReading) {
      if (isPinyinMode || containsHanzi(nextWord)) {
        if (!isJapaneseMode || !containsKana(nextWord)) {
          setReading(generatePinyinIfHanzi(nextWord));
        }
      } else if (isKoreanMode || containsHangul(nextWord)) {
        setReading(generateKoreanRomanizationIfHangul(nextWord));
      } else if (isJapaneseMode || containsKana(nextWord)) {
        setReading(generateRomajiIfKana(nextWord));
      }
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

    let finalReading = reading.trim();
    if (!finalReading) {
      if (isPinyinMode || (containsHanzi(word) && !isJapaneseMode)) {
        finalReading = generatePinyinIfHanzi(word);
      } else if (isKoreanMode || containsHangul(word)) {
        finalReading = generateKoreanRomanizationIfHangul(word);
      } else if (isJapaneseMode || containsKana(word)) {
        finalReading = generateRomajiIfKana(word);
      }
    }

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
      setFeedback({ type: 'error', text: res.message ?? 'Failed to add vocab.' });
      setAddingVocab(false);
      return;
    }

    if (res.isRepeat && res.bankItem) {
      const m = getMasteryMeta(res.bankItem.mastery_score);
      setFeedback({
        type: 'info',
        text: `Nice! "${res.bankItem.word}" is already in your Vocab Bank — mastery increased to ${m.score}/5 (${m.label}).`,
      });
    }

    setWord('');
    setReading('');
    setIsManualReading(false);
    setInitialMastery(1);
    setMeaning('');
    setDismissedMeaningKey('');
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
      const parsed = parseQuickVocabLine(line, {
        autoPinyin: isPinyinMode || (!isJapaneseMode && containsHanzi(line)),
        autoKorean: isKoreanMode || containsHangul(line),
        autoJapanese: isJapaneseMode || containsKana(line),
      });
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
      if (boostedCount > 0) parts.push(`${boostedCount} existing vocab boosted`);
      if (skippedDupes > 0) parts.push(`${skippedDupes} skipped because already logged today`);
      setFeedback({ type: 'info', text: `${parts.join(', ')}.` });
    }

    setBatchText('');
    setBatchOpen(false);
    setAddingVocab(false);
  };

  return (
    <section className="card composer-stack" aria-label="Daily journal editor">
      <div className="card-header-row" style={{ flexWrap: 'wrap' }}>
        <div>
          <h2 className="section-title">
            {displayLangName} Journal • {formatDisplayDate(entryDate, localToday)}
          </h2>
          <span className="soft-text">
            {isPinyinMode
              ? 'Type Hanzi for Auto-Pinyin, or type Pinyin to pick Hanzi (HSK auto-detected)'
              : isKoreanMode
                ? 'Type Hangul for Auto-Romanization, or type Romanization to pick Hangul'
                : isJapaneseMode
                  ? 'Type Kana for Auto-Romaji, or type Romaji (e.g. taberu) to pick Hiragana / Katakana / Kanji'
                  : levelSystem.kind === 'cefr'
                    ? 'CEFR level (A1–C2) is detected automatically for English words'
                    : 'Write your study reflections and log new vocabulary today'}
          </span>
        </div>

        <input
          type="date"
          aria-label="Journal date"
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
            {vocabCount} / {targetForEntry} vocab logged
          </span>
          <span className="muted-text" style={{ fontSize: '0.8rem' }}>
            {isComplete
              ? 'Daily goal reached!'
              : `${targetForEntry - vocabCount} left to reach goal`}
          </span>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-valuenow={vocabCount}
          aria-valuemin={0}
          aria-valuemax={targetForEntry}
        >
          <div className="progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      <div className="field-group">
        <label className="field-label" htmlFor="journal-notes">
          <span>Study Notes</span>
          <span className="save-indicator">
            {savingNotes ? 'Saving...' : notesSavedNotice ? 'Saved' : ''}
          </span>
        </label>
        <textarea
          id="journal-notes"
          className="textarea"
          placeholder={
            isPinyinMode
              ? 'e.g. Today I practiced ni hao, hao chi, hen hao, and 3rd tone transitions...'
              : isKoreanMode
                ? 'e.g. Today I practiced polite greetings like annyeonghaseyo and batchim pronunciation...'
                : isJapaneseMode
                  ? 'e.g. Today I practiced Hiragana, Katakana loanwords like coffee, and verbs like taberu...'
                  : `e.g. Today I studied ${displayLangName} conversation phrases...`
          }
          value={displayedNotes}
          onChange={(e) => handleNotesChange(e.target.value)}
        />
      </div>

      <form onSubmit={handleAddVocab} className="composer-stack" style={{ paddingTop: 4 }}>
        <div className="card-header-row">
          <span className="field-label" style={{ margin: 0 }}>
            Add Vocab to Journal & Bank
          </span>
          <button
            type="button"
            className="btn-ghost"
            style={{ padding: '4px 10px', fontSize: '0.78rem' }}
            onClick={() => setBatchOpen((v) => !v)}
          >
            <ListPlus size={14} />
            {batchOpen ? 'Close Quick Add' : 'Quick Batch Add'}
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
              Write one vocab per line (format: <code>word - meaning</code>).{' '}
              {isPinyinMode
                ? 'Pinyin & HSK level will be detected automatically.'
                : isKoreanMode
                  ? 'Korean romanization will be generated automatically.'
                  : isJapaneseMode
                    ? 'Romaji will be generated automatically for Kana words.'
                    : levelSystem.kind === 'cefr'
                      ? 'CEFR level will be detected automatically.'
                      : ''}
            </span>
            <textarea
              className="textarea"
              placeholder={
                isPinyinMode
                  ? '你好 - hello\n好吃 - delicious\n很好 - very good'
                  : isKoreanMode
                    ? '안녕하세요 - hello\n감사합니다 - thank you'
                    : isJapaneseMode
                      ? 'ありがとう - thank you\nコーヒー - coffee'
                      : 'word - meaning\nexample - sample'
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
                Add All
              </button>
            </div>
          </div>
        ) : (
          <div className="vocab-form-grid">
            <div className={`field-group ${showReadingField ? '' : 'span-2'}`}>
              <label className="field-label" htmlFor="vocab-word">
                <span>
                  {isPinyinMode
                    ? 'Hanzi / Word'
                    : isKoreanMode
                      ? 'Hangul / Word'
                      : isJapaneseMode
                        ? 'Kana / Kanji'
                        : 'Word / Phrase'}
                </span>
                {detectedLevel && (
                  <span className="level-badge" title="Automatically detected from built-in dictionary">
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
                    ? 'e.g. 你好 or type Pinyin →'
                    : isKoreanMode
                      ? 'e.g. 안녕하세요'
                      : isJapaneseMode
                        ? 'e.g. 食べる or type taberu'
                        : isManualReadingMode
                          ? 'e.g. hola, merci, спасибо'
                          : 'e.g. articulate'
                }
                value={word}
                onChange={(e) => handleWordChange(e.target.value)}
              />
            </div>

            {showReadingField && (
              <div className="field-group">
                <label className="field-label" htmlFor="vocab-reading">
                  <span>
                    {isPinyinMode
                      ? 'Pinyin'
                      : isKoreanMode
                        ? 'Romanization'
                        : isJapaneseMode
                          ? 'Reading / Romaji'
                          : 'Reading / Pronunciation (optional)'}
                  </span>
                  {showAutoPinyinChip && <span className="pinyin-chip">Auto-Pinyin</span>}
                  {showAutoKoreanChip && <span className="pinyin-chip">Auto-Romanization</span>}
                  {showAutoRomajiChip && <span className="pinyin-chip">Auto-Romaji</span>}
                </label>
                <input
                  id="vocab-reading"
                  type="text"
                  className="input"
                  placeholder={
                    isPinyinMode
                      ? 'e.g. nihao'
                      : isKoreanMode
                        ? 'e.g. annyeonghaseyo'
                        : isJapaneseMode
                          ? 'e.g. taberu, koohii'
                          : 'e.g. pronunciation / IPA'
                  }
                  value={reading}
                  onChange={(e) => handleReadingChange(e.target.value)}
                />
              </div>
            )}

            {scriptCandidates.length > 0 && (
              <div className="hanzi-suggestions span-2" role="region" aria-label={suggestionLabel}>
                <span className="soft-text" style={{ fontWeight: 700 }}>
                  {suggestionLabel}
                </span>
                <div className="hanzi-chip-list">
                  {scriptCandidates.map((cand) => (
                    <button
                      key={`${cand.text}-${cand.tag ?? ''}`}
                      type="button"
                      className="hanzi-chip"
                      onClick={() => {
                        setWord(cand.text);
                        setReading(cand.reading);
                        setIsManualReading(false);
                        setFeedback(null);
                      }}
                    >
                      <span className="hanzi-chip-char">{cand.text}</span>
                      <span className="hanzi-chip-py">{cand.reading}</span>
                      {cand.tag && <span className="hanzi-chip-tag">{cand.tag}</span>}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="field-group span-2">
              <label className="field-label" htmlFor="vocab-meaning">
                Meaning / Quick Note
              </label>
              <input
                id="vocab-meaning"
                type="text"
                className="input"
                placeholder="e.g. hello, delicious, very good"
                value={meaning}
                onChange={(e) => setMeaning(e.target.value)}
              />
              {suggestedMeaning && (
                <div className="meaning-suggestion" role="status">
                  <span className="meaning-suggestion-text">
                    Suggested: <strong>{suggestedMeaning}</strong>
                  </span>
                  <div className="meaning-suggestion-actions">
                    <button
                      type="button"
                      className="meaning-use-btn"
                      onClick={() => setMeaning(suggestedMeaning)}
                    >
                      Use
                    </button>
                    <button
                      type="button"
                      className="btn-icon"
                      aria-label="Dismiss meaning suggestion"
                      title="Ignore suggestion"
                      onClick={() => setDismissedMeaningKey(meaningLookupKey)}
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
              )}
              {isLookingUpMeaning && (
                <span className="soft-text">Looking up meaning suggestion...</span>
              )}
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
                      ? `"${existingBankMatch.word}" is already logged on ${entryDate}. You can review it again tomorrow.`
                      : `Already in Vocab Bank (Mastery: ${existingBankMatch.mastery_score}/5). Logging today will boost its mastery (+1).`}
                  </span>
                </div>
              </div>
            ) : (
              word.trim() && (
                <div className="span-2 field-group">
                  <span className="field-label">How well do you know this word?</span>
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
                  ? 'Adding...'
                  : existingBankMatch && !alreadyLoggedToday
                    ? 'Log Review & Boost Mastery (+1)'
                    : 'Add to Journal & Vocab Bank'}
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
            <span>Vocab Studied ({vocabList.length})</span>
            <span className="soft-text" style={{ fontWeight: 500 }}>
              Click a word for dates & mastery
            </span>
          </span>
          <ul className="vocab-list">
            {vocabList.map((item) => (
              <VocabInputRow
                key={item.id}
                item={item}
                language={language}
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
