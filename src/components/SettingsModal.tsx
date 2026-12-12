import { useState, type FormEvent } from 'react';
import {
  COMPANION_MODE_OPTIONS,
  COMPANION_PLACEMENT_OPTIONS,
  COMPANION_SPECIES_OPTIONS,
  type CompanionPrefs,
} from '../lib/companion';
import { ModalDialog } from './ModalDialog';
import { ShelfPetSprites } from './ShelfPetSprites';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  dailyTarget: number;
  isDemoMode: boolean;
  companionPrefs: CompanionPrefs;
  onChangeCompanionPrefs: (next: CompanionPrefs) => void;
  onSaveTarget: (nextTarget: number) => Promise<void>;
  onResetDemoData?: () => void;
}

const PRESETS = [3, 5, 10, 15];

export function SettingsModal({
  open,
  onClose,
  dailyTarget,
  isDemoMode,
  companionPrefs,
  onChangeCompanionPrefs,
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
      title="Settings"
      titleId="settings-dialog-title"
    >
      <form onSubmit={handleSubmit} className="composer-stack">
        <p className="muted-text" style={{ margin: 0 }}>
          Set how many vocabulary words you aim to study each day. Journal entries below the goal are highlighted in red.
        </p>

        <div className="filter-pills">
          {PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              className={`filter-pill ${value === preset ? 'active' : ''}`}
              onClick={() => setValue(preset)}
            >
              {preset} vocab/day
            </button>
          ))}
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="daily-target-input">
            Custom Daily Goal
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
            Changes apply from today forward; past journal entries keep their original goal snapshot.
          </span>
        </div>

        <div
          className="composer-stack"
          style={{ paddingTop: 12, borderTop: '1px dashed var(--line)', gap: 10 }}
        >
          <span className="field-label" style={{ margin: 0 }}>
            Study Companion (Cozy Shelf Pet)
          </span>

          <div className="filter-pills" role="group" aria-label="Study companion mode">
            {COMPANION_MODE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={`filter-pill ${companionPrefs.mode === opt.value ? 'active' : ''}`}
                onClick={() =>
                  onChangeCompanionPrefs({ ...companionPrefs, mode: opt.value })
                }
              >
                {opt.label}
              </button>
            ))}
          </div>

          {companionPrefs.mode !== 'hidden' && (
            <>
              <div className="filter-pills" role="group" aria-label="Study companion placement">
                {COMPANION_PLACEMENT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    className={`filter-pill ${companionPrefs.placement === opt.value ? 'active' : ''}`}
                    onClick={() =>
                      onChangeCompanionPrefs({ ...companionPrefs, placement: opt.value })
                    }
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="companion-species-grid" role="group" aria-label="Study companion character">
                {COMPANION_SPECIES_OPTIONS.map((opt) => {
                  const active = companionPrefs.species === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      className={`companion-species-btn ${active ? 'active' : ''}`}
                      onClick={() =>
                        onChangeCompanionPrefs({ ...companionPrefs, species: opt.value })
                      }
                    >
                      <ShelfPetSprites
                        species={opt.value}
                        pose={companionPrefs.mode === 'rest' ? 'sleep' : 'idle'}
                        size={44}
                      />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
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
              Reset Local Sample Data
            </button>
          </div>
        )}

        <div className="dialog-actions">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}
