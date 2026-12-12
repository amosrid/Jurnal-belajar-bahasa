import { useState, type FormEvent } from 'react';
import type { PhoneticMode } from '../types/journal';
import { ModalDialog } from './ModalDialog';

interface CustomLanguageModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (input: { name: string; badgeLabel: string; phoneticMode: PhoneticMode }) => Promise<void>;
}

export function CustomLanguageModal({ open, onClose, onCreate }: CustomLanguageModalProps) {
  const [name, setName] = useState('');
  const [badgeLabel, setBadgeLabel] = useState('');
  const [phoneticMode, setPhoneticMode] = useState<PhoneticMode>('none');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    await onCreate({ name, badgeLabel, phoneticMode });
    setSaving(false);
    setName('');
    setBadgeLabel('');
    setPhoneticMode('none');
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Add Custom Language"
      titleId="custom-lang-dialog-title"
    >
      <form onSubmit={handleSubmit} className="composer-stack">
        <div className="field-group">
          <label className="field-label" htmlFor="custom-lang-name">
            Language Name
          </label>
          <input
            id="custom-lang-name"
            type="text"
            className="input"
            required
            autoFocus
            placeholder="e.g. Spanish, German, Arabic, French"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="custom-lang-badge">
            Short Badge / Script (optional)
          </label>
          <input
            id="custom-lang-badge"
            type="text"
            className="input"
            maxLength={8}
            placeholder="e.g. ES, DE, 한국어"
            value={badgeLabel}
            onChange={(e) => setBadgeLabel(e.target.value)}
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="custom-lang-phonetic">
            Reading Aid
          </label>
          <select
            id="custom-lang-phonetic"
            className="select"
            value={phoneticMode}
            onChange={(e) => setPhoneticMode(e.target.value as PhoneticMode)}
          >
            <option value="none">None / No reading column needed</option>
            <option value="romaji">Manual reading field (Pronunciation / IPA / Romaji)</option>
            <option value="pinyin">Auto-Pinyin (Hanzi ↔ Pinyin)</option>
            <option value="korean">Auto-Romanization (Korean Hangul)</option>
          </select>
        </div>

        <div className="dialog-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={saving || !name.trim()}>
            {saving ? 'Saving...' : 'Save Language'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
