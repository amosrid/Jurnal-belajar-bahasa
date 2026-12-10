import { useState, type FormEvent } from 'react';
import { Calendar, Check } from 'lucide-react';
import { formatIndonesianDate } from '../lib/date';
import { getLevelSystemForLanguage, getMasteryMeta, MASTERY_SCALE } from '../lib/levels';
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
  onUpdateBankItem,
}: VocabDetailModalProps) {
  const [meaning, setMeaning] = useState(bankItem?.meaning ?? '');
  const [reading, setReading] = useState(bankItem?.reading ?? '');
  const [level, setLevel] = useState<string>(bankItem?.level ?? '');
  const [saving, setSaving] = useState(false);

  if (!bankItem) {
    return (
      <ModalDialog open={open} onClose={onClose} title="Detail Vocab" titleId="vocab-detail-title">
        <p className="muted-text">Vocab tidak ditemukan.</p>
      </ModalDialog>
    );
  }

  const levelSystem = getLevelSystemForLanguage(language);
  const mastery = getMasteryMeta(bankItem.mastery_score);
  const history = getStudyHistoryForBankItem(entries, bankItem);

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
      <div className="composer-stack">
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          {language && <span className="journal-lang-chip">{language.name}</span>}
          {bankItem.level && <span className="level-badge">{bankItem.level}</span>}
          <span className={`mastery-pill tone-${mastery.tone}`}>
            {mastery.percent}% • {mastery.label}
          </span>
        </div>

        <div className="field-group">
          <span className="field-label">Seberapa Oke Kamu dengan Vocab Ini?</span>
          <div className="mastery-picker" role="group" aria-label="Tingkat penguasaan vocab">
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
            <span>Kapan Pernah Belajar Ini ({history.length}x)</span>
          </span>
          {history.length === 0 ? (
            <p className="soft-text" style={{ margin: 0 }}>
              Belum ada riwayat tanggal tercatat.
            </p>
          ) : (
            <ul className="study-history-list">
              {history.map((occ) => (
                <li key={occ.vocabItemId} className="study-history-item">
                  <div className="study-history-top">
                    <span className="study-history-date">
                      <Calendar size={14} />
                      {formatIndonesianDate(occ.entryDate, localToday)}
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

        <form onSubmit={handleSaveDetails} className="composer-stack" style={{ paddingTop: 6, borderTop: '1px dashed var(--line)' }}>
          {(language?.phonetic_mode !== 'none' || reading) && (
            <div className="field-group">
              <label className="field-label" htmlFor="detail-reading">
                {language?.phonetic_mode === 'pinyin' ? 'Pinyin' : 'Pelafalan'}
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

          {levelSystem.options.length > 0 && (
            <div className="field-group">
              <label className="field-label" htmlFor="detail-level">
                {levelSystem.kind === 'hsk' ? 'Level HSK (Mandarin)' : 'Level CEFR (Inggris)'}
              </label>
              <select
                id="detail-level"
                className="select"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
              >
                <option value="">Belum ditentukan</option>
                {levelSystem.options.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="field-group">
            <label className="field-label" htmlFor="detail-meaning">
              Arti / Catatan
            </label>
            <input
              id="detail-meaning"
              type="text"
              className="input"
              value={meaning}
              onChange={(e) => setMeaning(e.target.value)}
            />
          </div>

          <div className="dialog-actions">
            <button type="button" className="btn-ghost" onClick={onClose}>
              Tutup
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              <Check size={15} />
              {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </div>
    </ModalDialog>
  );
}
