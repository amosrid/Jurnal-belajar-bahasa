import { Trash2 } from 'lucide-react';
import { getMasteryMeta } from '../lib/levels';
import type { VocabBankItem, VocabItem } from '../types/journal';

interface VocabInputRowProps {
  item: VocabItem;
  bankItem?: VocabBankItem;
  onInspect?: (item: VocabItem) => void;
  onDelete?: (vocabId: string) => void;
  readOnly?: boolean;
}

export function VocabInputRow({
  item,
  bankItem,
  onInspect,
  onDelete,
  readOnly = false,
}: VocabInputRowProps) {
  const mastery = bankItem ? getMasteryMeta(bankItem.mastery_score) : null;
  const displayLevel = bankItem?.level ?? item.level;

  return (
    <li className="vocab-row">
      <button
        type="button"
        className="vocab-row-trigger"
        onClick={() => onInspect?.(item)}
        title="Klik untuk melihat riwayat belajar & penguasaan vocab"
      >
        <div className="vocab-row-main">
          <div className="vocab-word-line">
            <span className="vocab-word">{item.word}</span>
            {item.reading && <span className="vocab-reading">({item.reading})</span>}
            {displayLevel && <span className="level-badge">{displayLevel}</span>}
            {mastery && (
              <span className={`mastery-pill tone-${mastery.tone}`}>
                {mastery.percent}%
              </span>
            )}
          </div>
          {item.meaning && <span className="vocab-meaning">{item.meaning}</span>}
        </div>
      </button>

      {!readOnly && onDelete && (
        <button
          type="button"
          className="btn-icon danger"
          onClick={(e) => {
            e.stopPropagation();
            onDelete(item.id);
          }}
          title={`Hapus ${item.word}`}
          aria-label={`Hapus ${item.word}`}
        >
          <Trash2 size={15} />
        </button>
      )}
    </li>
  );
}
