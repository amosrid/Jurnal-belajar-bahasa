import { Plus, Trash2 } from 'lucide-react';
import type { Language } from '../types/journal';

interface LanguageSelectorProps {
  languages: Language[];
  activeLanguageId: string;
  onSelect: (id: string) => void;
  onOpenAddCustom: () => void;
  onDeleteCustom: (id: string) => void;
}

export function LanguageSelector({
  languages,
  activeLanguageId,
  onSelect,
  onOpenAddCustom,
  onDeleteCustom,
}: LanguageSelectorProps) {
  return (
    <section aria-label="Pilih bahasa belajar">
      <div className="lang-bar">
        {languages.map((lang) => {
          const isActive = lang.id === activeLanguageId;
          return (
            <div key={lang.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <button
                type="button"
                className={`lang-pill ${isActive ? 'active' : ''}`}
                onClick={() => onSelect(lang.id)}
                aria-pressed={isActive}
              >
                <span>{lang.name}</span>
                {lang.badge_label && <span className="lang-pill-badge">{lang.badge_label}</span>}
              </button>
              {!lang.is_default && isActive && (
                <button
                  type="button"
                  className="btn-icon danger"
                  onClick={() => onDeleteCustom(lang.id)}
                  title={`Hapus bahasa custom ${lang.name}`}
                  aria-label={`Hapus bahasa custom ${lang.name}`}
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          );
        })}

        <button
          type="button"
          className="lang-pill lang-pill-add"
          onClick={onOpenAddCustom}
        >
          <Plus size={14} />
          Custom
        </button>
      </div>
    </section>
  );
}
