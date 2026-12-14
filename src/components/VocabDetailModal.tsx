import { useState, type FormEvent } from 'react';
import { Calendar, Check, Volume2 } from 'lucide-react';
import { formatDisplayDate } from '../lib/date';
import { getLevelSystemForLanguage, getMasteryMeta, MASTERY_SCALE } from '../lib/levels';
import { formatLanguageName, getJapaneseScriptLabel, isJapaneseLanguage, isKoreanLanguage } from '../lib/phonetics';
import {
  DAILY_MAX_XP_GAIN,
  XP_PER_MASTERY_LEVEL,
  type WordPracticeMeta,
} from '../lib/practiceEngine';
import { isSpeechSupported, speakWord } from '../lib/speech';
import { getStudyHistoryForBankItem } from '../lib/vocabBankLogic';
import type { JournalEntry, Language, VocabBankItem } from '../types/journal';
import { ModalDialog } from './ModalDialog';

interface VocabDetailModalProps {
  open: boolean;
  onClose: () => void;
  bankItem: VocabBankItem | null;
  language: Language | null;
  entries: JournalEntry[];
  localToday: string;
  practiceMeta?: WordPracticeMeta | null;
  onUpdateBankItem: (
    bankId: string,
    patch: Partial<Pick<VocabBankItem, 'mastery_score' | 'level' | 'meaning' | 'reading'>>
  ) => Promise<void>;
}

export function VocabDetailModal({
  open,
  onClose,
  bankItem,
  language,
  entries,
  localToday,
  practiceMeta,
  onUpdateBankItem,
}: VocabDetailModalProps) {
  const [meaning, setMeaning] = useState(bankItem?.meaning ?? '');
  const [reading, setReading] = useState(bankItem?.reading ?? '');
  const [level, setLevel] = useState<string>(bankItem?.level ?? '');
  const [saving, setSaving] = useState(false);

  if (!bankItem) {
    return (
      <ModalDialog open={open} onClose={onClose} title="Vocab Details" titleId="vocab-detail-title">
        <p className="muted-text">Vocab entry not found.</p>
      </ModalDialog>
    );
  }

  const levelSystem = getLevelSystemForLanguage(language);
  const mastery = getMasteryMeta(bankItem.mastery_score);
  const nextMastery = mastery.score < 5 ? getMasteryMeta(mastery.score + 1) : null;
  const currentXp = mastery.score >= 5 ? 0 : Math.max(0, Math.min(XP_PER_MASTERY_LEVEL - 1, practiceMeta?.xp ?? 0));
  const dailyCapped =
    practiceMeta?.dailyDate === localToday &&
    (practiceMeta?.dailyNetXpGained ?? 0) >= DAILY_MAX_XP_GAIN;
  const history = getStudyHistoryForBankItem(entries, bankItem);
  const isKorean = isKoreanLanguage(language);
  const scriptLabel = isJapaneseLanguage(language) ? getJapaneseScriptLabel(bankItem.word) : null;
  const showReading = language?.phonetic_mode !== 'none' || isKorean || Boolean(reading);
  const showLevel = levelSystem.options.length > 0;
  const canSpeak = isSpeechSupported() && Boolean(bankItem.word.trim());

  const handleSaveDetails = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await onUpdateBankItem(bankItem.id, {
      meaning: meaning.trim(),
      reading: reading.trim(),
      level: level || null,
    });
    setSaving(false);
    onClose();
  };

  const handleSelectMastery = async (score: number) => {
    await onUpdateBankItem(bankItem.id, { mastery_score: score });
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={bankItem.word}
      titleId="vocab-detail-title"
    >
      <div className="vocab-detail-stack">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
            {language && <span className="journal-lang-chip">{formatLanguageName(language)}</span>}
            {scriptLabel && <span className="script-badge">{scriptLabel}</span>}
            {bankItem.level && <span className="level-badge">{bankItem.level}</span>}
            <span className={`mastery-pill tone-${mastery.tone}`}>
              {mastery.percent}% • {mastery.label}
            </span>
          </div>

          {canSpeak && (
            <button
              type="button"
              className="btn-ghost listen-btn"
              onClick={() => speakWord(bankItem.word, language)}
              title={`Listen to ${bankItem.word}`}
            >
              <Volume2 size={14} />
              Listen
            </button>
          )}
        </div>

        <div className="field-group">
          <div className="xp-detail-header">
            <span className="field-label" style={{ margin: 0 }}>
              How well do you know this word?
            </span>
            {nextMastery && (
              <span className="soft-text" style={{ fontWeight: 700 }}>
                {currentXp}/{XP_PER_MASTERY_LEVEL} XP to {nextMastery.label}
                {dailyCapped ? ' • Daily cap' : ''}
              </span>
            )}
          </div>
          {nextMastery && (
            <div className="xp-progress-track" aria-hidden="true">
              <div
                className="xp-progress-fill"
                style={{ width: `${Math.round((currentXp / XP_PER_MASTERY_LEVEL) * 100)}%` }}
              />
            </div>
          )}
          <div className="mastery-picker" role="group" aria-label="Vocab mastery level">
            {MASTERY_SCALE.map((step) => {
              const active = bankItem.mastery_score === step.score;
              return (
                <button
                  key={step.score}
                  type="button"
                  className={`mastery-step-btn ${active ? 'active' : ''}`}
                  onClick={() => void handleSelectMastery(step.score)}
                >
                  <span className="mastery-step-num">{step.score}</span>
                  <span className="mastery-step-text">{step.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="field-group">
          <span className="field-label">
            <span>Study Dates ({history.length}x)</span>
          </span>
          {history.length === 0 ? (
            <p className="soft-text" style={{ margin: 0 }}>
              No study dates recorded yet.
            </p>
          ) : (
            <ul className="study-history-list">
              {history.map((occ) => (
                <li key={occ.vocabItemId} className="study-history-item">
                  <div className="study-history-top">
                    <span className="study-history-date">
                      <Calendar size={13} />
                      {formatDisplayDate(occ.entryDate, localToday)}
                    </span>
                    <span className="soft-text">{occ.entryDate}</span>
                  </div>
                  {occ.notes.trim() && (
                    <p className="study-history-note">{occ.notes}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <form
          onSubmit={handleSaveDetails}
          className="vocab-detail-stack"
          style={{ paddingTop: 8, borderTop: '1px dashed var(--line)' }}
        >
          {(showReading || showLevel) && (
            <div className="vocab-form-grid">
              {showReading && (
                <div className={`field-group ${showLevel ? '' : 'span-2'}`}>
                  <label className="field-label" htmlFor="detail-reading">
                    {language?.phonetic_mode === 'pinyin'
                      ? 'Pinyin'
                      : isKorean
                        ? 'Romanization'
                        : 'Reading'}
                  </label>
                  <input
                    id="detail-reading"
                    type="text"
                    className="input"
                    value={reading}
                    onChange={(e) => setReading(e.target.value)}
                  />
                </div>
              )}

              {showLevel && (
                <div className={`field-group ${showReading ? '' : 'span-2'}`}>
                  <label className="field-label" htmlFor="detail-level">
                    {levelSystem.kind === 'hsk' ? 'HSK Level' : 'CEFR Level'}
                  </label>
                  <select
                    id="detail-level"
                    className="select"
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                  >
                    <option value="">Not set</option>
                    {levelSystem.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          <div className="field-group">
            <label className="field-label" htmlFor="detail-meaning">
              Meaning / Note
            </label>
            <input
              id="detail-meaning"
              type="text"
              className="input"
              value={meaning}
              onChange={(e) => setMeaning(e.target.value)}
            />
          </div>

          <div className="dialog-actions" style={{ marginTop: 6 }}>
            <button type="button" className="btn-ghost" onClick={onClose}>
              Close
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              <Check size={15} />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </ModalDialog>
  );
}
