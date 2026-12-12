import { useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronDown, ChevronUp, Edit3 } from 'lucide-react';
import { formatDisplayDate } from '../lib/date';
import { formatLanguageName } from '../lib/phonetics';
import type { JournalEntry, Language, VocabBankItem, VocabItem } from '../types/journal';
import { VocabInputRow } from './VocabInputRow';

interface JournalFeedProps {
  entries: JournalEntry[];
  languages: Language[];
  vocabBank: VocabBankItem[];
  activeLanguageId: string;
  localToday: string;
  onSelectForEdit: (languageId: string, entryDate: string) => void;
  onInspectVocab: (item: VocabItem) => void;
}

type FeedFilter = 'all' | 'active_lang' | 'missed';

export function JournalFeed({
  entries,
  languages,
  vocabBank,
  activeLanguageId,
  localToday,
  onSelectForEdit,
  onInspectVocab,
}: JournalFeedProps) {
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const languageMap = new Map(languages.map((l) => [l.id, l]));
  const bankMap = new Map(vocabBank.map((b) => [b.id, b]));

  const filtered = entries.filter((entry) => {
    const hasContent = entry.vocab_count > 0 || entry.notes.trim().length > 0;
    if (!hasContent) return false;

    if (filter === 'active_lang') {
      return entry.language_id === activeLanguageId;
    }
    if (filter === 'missed') {
      return entry.vocab_count < entry.target_snapshot;
    }
    return true;
  });

  const missedCount = entries.filter(
    (e) => (e.vocab_count > 0 || e.notes.trim().length > 0) && e.vocab_count < e.target_snapshot
  ).length;

  const activeLangName = formatLanguageName(languageMap.get(activeLanguageId)) || 'Active Language';

  return (
    <section className="composer-stack" aria-label="Journal history">
      <div className="feed-header">
        <h2 className="section-title">Journal History</h2>

        <div className="filter-pills" role="group" aria-label="Filter journal history">
          <button
            type="button"
            className={`filter-pill ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All
          </button>
          <button
            type="button"
            className={`filter-pill ${filter === 'active_lang' ? 'active' : ''}`}
            onClick={() => setFilter('active_lang')}
          >
            {activeLangName}
          </button>
          <button
            type="button"
            className={`filter-pill ${filter === 'missed' ? 'active' : ''}`}
            onClick={() => setFilter('missed')}
          >
            Missed Goal ({missedCount})
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <p className="muted-text" style={{ margin: 0 }}>
            {filter === 'missed'
              ? 'All journal entries met their daily vocab goal!'
              : 'No journal entries yet. Log your first vocabulary word above.'}
          </p>
        </div>
      ) : (
        <div className="feed-list">
          {filtered.map((entry) => {
            const lang = languageMap.get(entry.language_id);
            const isMissed = entry.vocab_count < entry.target_snapshot;
            const isExpanded = expandedId === entry.id;
            const vocabItems = entry.vocab_items ?? [];

            return (
              <article
                key={entry.id}
                className={`journal-card ${isMissed ? 'is-missed' : ''}`}
              >
                <button
                  type="button"
                  className="journal-card-btn"
                  aria-expanded={isExpanded}
                  onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                >
                  <div className="journal-card-top">
                    <div className="journal-meta">
                      <span className="journal-date">
                        {formatDisplayDate(entry.entry_date, localToday)}
                      </span>
                      {lang && <span className="journal-lang-chip">{formatLanguageName(lang)}</span>}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className={`status-badge ${isMissed ? 'missed' : 'met'}`}>
                        {isMissed ? <AlertCircle size={13} /> : <CheckCircle2 size={13} />}
                        {isMissed
                          ? `Missed: ${entry.vocab_count}/${entry.target_snapshot}`
                          : `Goal met: ${entry.vocab_count}/${entry.target_snapshot}`}
                      </span>
                      {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </div>
                  </div>

                  {entry.notes.trim() && !isExpanded && (
                    <p className="journal-notes-preview">{entry.notes}</p>
                  )}
                </button>

                {isExpanded && (
                  <div className="journal-card-expanded">
                    {entry.notes.trim() && (
                      <p className="journal-notes-full">{entry.notes}</p>
                    )}

                    {vocabItems.length > 0 ? (
                      <ul className="vocab-list">
                        {vocabItems.map((item) => (
                          <VocabInputRow
                            key={item.id}
                            item={item}
                            language={lang ?? null}
                            bankItem={item.bank_id ? bankMap.get(item.bank_id) : undefined}
                            onInspect={onInspectVocab}
                            readOnly
                          />
                        ))}
                      </ul>
                    ) : (
                      <p className="soft-text" style={{ margin: 0 }}>
                        No vocab logged for this entry yet.
                      </p>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ padding: '6px 12px', fontSize: '0.8rem' }}
                        onClick={() => {
                          onSelectForEdit(entry.language_id, entry.entry_date);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        <Edit3 size={14} />
                        Edit This Entry
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
