import { Trash2, Volume2 } from 'lucide-react';
import { getMasteryMeta } from '../lib/levels';
import { isSpeechSupported, speakWord } from '../lib/speech';
import type { Language, VocabBankItem, VocabItem } from '../types/journal';

interface VocabInputRowProps {
  item: VocabItem;
  language?: Language | null;
  bankItem?: VocabBankItem;
  onInspect?: (item: VocabItem) => void;
  onDelete?: (vocabId: string) => void;
  readOnly?: boolean;
}

export function VocabInputRow({
  item,
  language,
  bankItem,
  onInspect,
  onDelete,
  readOnly = false,
}: VocabInputRowProps) {
  const mastery = bankItem ? getMasteryMeta(bankItem.mastery_score) : null;
  const displayLevel = bankItem?.level ?? item.level;
  const canSpeak = isSpeechSupported() && Boolean(item.word.trim());

  return (
    <li className="vocab-row">
      <button
        type="button"
        className="vocab-row-trigger"
        onClick={() => onInspect?.(item)}
        title="Click to view study dates & mastery"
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

      <div className="vocab-row-actions">
        {canSpeak && (
          <button
            type="button"
            className="btn-icon"
            onClick={(e) => {
              e.stopPropagation();
              speakWord(item.word, language);
            }}
            title={`Listen to ${item.word}`}
            aria-label={`Listen to ${item.word}`}
          >
            <Volume2 size={15} />
          </button>
        )}

        {!readOnly && onDelete && (
          <button
            type="button"
            className="btn-icon danger"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(item.id);
            }}
            title={`Delete ${item.word}`}
            aria-label={`Delete ${item.word}`}
          >
            <Trash2 size={15} />
          </button>
        )}
      </div>
    </li>
  );
}
