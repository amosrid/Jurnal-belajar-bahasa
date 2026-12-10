import { useState, type FormEvent } from 'react';
import { ModalDialog } from './ModalDialog';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  dailyTarget: number;
  isDemoMode: boolean;
  onSaveTarget: (nextTarget: number) => Promise<void>;
  onResetDemoData?: () => void;
}

const PRESETS = [3, 5, 10, 15];

export function SettingsModal({
  open,
  onClose,
  dailyTarget,
  isDemoMode,
  onSaveTarget,
  onResetDemoData,
}: SettingsModalProps) {
  const [value, setValue] = useState(dailyTarget);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await onSaveTarget(value);
    setSaving(false);
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Target Vocab Harian"
      titleId="settings-dialog-title"
    >
      <form onSubmit={handleSubmit} className="composer-stack">
        <p className="muted-text" style={{ margin: 0 }}>
          Tentukan berapa kosakata yang ingin kamu biasakan setiap hari. Jurnal di bawah target akan ditandai merah di riwayat.
        </p>

        <div className="filter-pills">
          {PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              className={`filter-pill ${value === preset ? 'active' : ''}`}
              onClick={() => setValue(preset)}
            >
              {preset} vocab/hari
            </button>
          ))}
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="daily-target-input">
            Jumlah Target Kustom
          </label>
          <input
            id="daily-target-input"
            type="number"
            min={1}
            max={200}
            className="input"
            value={value}
            onChange={(e) => setValue(Math.max(1, Number(e.target.value) || 1))}
          />
          <span className="soft-text">
            Perubahan target hanya berlaku untuk hari ini dan ke depan; jurnal hari lalu tetap memakai target lamanya.
          </span>
        </div>

        {isDemoMode && onResetDemoData && (
          <div style={{ paddingTop: 8, borderTop: '1px dashed var(--line)' }}>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                onResetDemoData();
                onClose();
              }}
            >
              Reset Data Contoh Lokal
            </button>
          </div>
        )}

        <div className="dialog-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Batal
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Menyimpan...' : 'Simpan Target'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
