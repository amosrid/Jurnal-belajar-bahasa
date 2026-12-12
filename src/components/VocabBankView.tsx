import { useMemo, useState } from 'react';
import { BookMarked, Search, Volume2 } from 'lucide-react';
import { formatDisplayDate } from '../lib/date';
import { getLevelSystemForLanguage, getMasteryMeta } from '../lib/levels';
import {
  classifyJapaneseScript,
  formatLanguageName,
  getJapaneseScriptLabel,
  isJapaneseLanguage,
} from '../lib/phonetics';
import { isSpeechSupported, speakWord } from '../lib/speech';
import { getStudyHistoryForBankItem } from '../lib/vocabBankLogic';
import type { JournalEntry, Language, VocabBankItem } from '../types/journal';

interface VocabBankViewProps {
  vocabBank: VocabBankItem[];
  entries: JournalEntry[];
  languages: Language[];
  activeLanguage: Language | null;
  localToday: string;
  onSelectBankItem: (item: VocabBankItem) => void;
}

type MasteryFilter = 'all' | 'low' | 'mid' | 'high';
type ScriptFilter = 'all' | 'hiragana' | 'katakana' | 'kanji';

export function VocabBankView({
  vocabBank,
  entries,
  languages,
  activeLanguage,
  localToday,
  onSelectBankItem,
}: VocabBankViewProps) {
  const [search, setSearch] = useState('');
  const [scopeLang, setScopeLang] = useState<'active' | 'all'>('active');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [masteryFilter, setMasteryFilter] = useState<MasteryFilter>('all');
  const [scriptFilter, setScriptFilter] = useState<ScriptFilter>('all');

  const languageMap = useMemo(
    () => new Map(languages.map((l) => [l.id, l])),
    [languages]
  );

  const showJapaneseScriptFilters =
    scopeLang === 'active' && isJapaneseLanguage(activeLanguage);

  const levelSystem = getLevelSystemForLanguage(scopeLang === 'active' ? activeLanguage : null);

  const scopedBank = useMemo(() => {
    return vocabBank.filter((item) => {
      if (scopeLang === 'active' && activeLanguage && item.language_id !== activeLanguage.id) {
        return false;
      }
      return true;
    });
  }, [vocabBank, scopeLang, activeLanguage]);

  const scriptCounts = useMemo(() => {
    const counts = { hiragana: 0, katakana: 0, kanji: 0 };
    if (!showJapaneseScriptFilters) return counts;
    for (const item of scopedBank) {
      const kind = classifyJapaneseScript(item.word);
      if (kind === 'hiragana') counts.hiragana += 1;
      else if (kind === 'katakana') counts.katakana += 1;
      else if (kind === 'kanji') counts.kanji += 1;
    }
    return counts;
  }, [scopedBank, showJapaneseScriptFilters]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedBank.filter((item) => {
      if (levelFilter !== 'all' && item.level !== levelFilter) {
        return false;
      }
      if (showJapaneseScriptFilters && scriptFilter !== 'all') {
        if (classifyJapaneseScript(item.word) !== scriptFilter) return false;
      }
      if (masteryFilter === 'low' && item.mastery_score > 2) return false;
      if (masteryFilter === 'mid' && item.mastery_score !== 3) return false;
      if (masteryFilter === 'high' && item.mastery_score < 4) return false;

      if (!q) return true;
      return (
        item.word.toLowerCase().includes(q) ||
        item.reading.toLowerCase().includes(q) ||
        item.meaning.toLowerCase().includes(q)
      );
    });
  }, [scopedBank, levelFilter, showJapaneseScriptFilters, scriptFilter, masteryFilter, search]);

  const masteredCount = scopedBank.filter((b) => b.mastery_score >= 4).length;
  const activeLangName = formatLanguageName(activeLanguage) || 'Active Language';

  return (
    <section className="composer-stack" aria-label="Vocab Bank">
      <div className="card composer-stack">
        <div className="card-header-row" style={{ flexWrap: 'wrap' }}>
          <div>
            <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <BookMarked size={17} />
              Vocab Bank {scopeLang === 'active' && activeLanguage ? `(${activeLangName})` : '(All Languages)'}
            </h2>
            <span className="soft-text">
              {scopedBank.length} unique {scopedBank.length === 1 ? 'word' : 'words'} • {masteredCount} confident/mastered. Click a word to view when you studied it.
            </span>
          </div>

          <div className="filter-pills">
            <button
              type="button"
              className={`filter-pill ${scopeLang === 'active' ? 'active' : ''}`}
              onClick={() => {
                setScopeLang('active');
                setLevelFilter('all');
                setScriptFilter('all');
              }}
            >
              {activeLangName}
            </button>
            <button
              type="button"
              className={`filter-pill ${scopeLang === 'all' ? 'active' : ''}`}
              onClick={() => {
                setScopeLang('all');
                setLevelFilter('all');
                setScriptFilter('all');
              }}
            >
              All Languages
            </button>
          </div>
        </div>

        <div style={{ position: 'relative' }}>
          <Search
            size={15}
            style={{
              position: 'absolute',
              left: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--ink-soft)',
              pointerEvents: 'none',
            }}
          />
          <input
            type="search"
            className="input"
            style={{ paddingLeft: 34 }}
            placeholder="Search word, reading, or meaning..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="filter-pills" aria-label="Filter by mastery">
            <button
              type="button"
              className={`filter-pill ${masteryFilter === 'all' ? 'active' : ''}`}
              onClick={() => setMasteryFilter('all')}
            >
              All ({scopedBank.length})
            </button>
            <button
              type="button"
              className={`filter-pill ${masteryFilter === 'low' ? 'active' : ''}`}
              onClick={() => setMasteryFilter('low')}
            >
              Needs Review (1–2)
            </button>
            <button
              type="button"
              className={`filter-pill ${masteryFilter === 'mid' ? 'active' : ''}`}
              onClick={() => setMasteryFilter('mid')}
            >
              Getting It (3)
            </button>
            <button
              type="button"
              className={`filter-pill ${masteryFilter === 'high' ? 'active' : ''}`}
              onClick={() => setMasteryFilter('high')}
            >
              Confident (4–5)
            </button>
          </div>

          {showJapaneseScriptFilters && (
            <div className="filter-pills" aria-label="Filter by Japanese script">
              <button
                type="button"
                className={`filter-pill ${scriptFilter === 'all' ? 'active' : ''}`}
                onClick={() => setScriptFilter('all')}
              >
                All Scripts ({scopedBank.length})
              </button>
              <button
                type="button"
                className={`filter-pill ${scriptFilter === 'hiragana' ? 'active' : ''}`}
                onClick={() => setScriptFilter('hiragana')}
              >
                Hiragana ({scriptCounts.hiragana})
              </button>
              <button
                type="button"
                className={`filter-pill ${scriptFilter === 'katakana' ? 'active' : ''}`}
                onClick={() => setScriptFilter('katakana')}
              >
                Katakana ({scriptCounts.katakana})
              </button>
              <button
                type="button"
                className={`filter-pill ${scriptFilter === 'kanji' ? 'active' : ''}`}
                onClick={() => setScriptFilter('kanji')}
              >
                Kanji ({scriptCounts.kanji})
              </button>
            </div>
          )}

          {levelSystem.options.length > 0 && (
            <div className="filter-pills" aria-label="Filter by level">
              <button
                type="button"
                className={`filter-pill ${levelFilter === 'all' ? 'active' : ''}`}
                onClick={() => setLevelFilter('all')}
              >
                All Levels
              </button>
              {levelSystem.options.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  className={`filter-pill ${levelFilter === lvl ? 'active' : ''}`}
                  onClick={() => setLevelFilter(lvl)}
                >
                  {lvl}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card">
          <p className="muted-text" style={{ margin: 0 }}>
            No matching words in your Vocab Bank yet. Add new words from the Daily Journal tab.
          </p>
        </div>
      ) : (
        <div className="feed-list">
          {filtered.map((item) => {
            const mastery = getMasteryMeta(item.mastery_score);
            const history = getStudyHistoryForBankItem(entries, item);
            const lastDate = history[0]?.entryDate;
            const lang = languageMap.get(item.language_id);
            const scriptLabel = isJapaneseLanguage(lang)
              ? getJapaneseScriptLabel(item.word)
              : null;
            const canSpeak = isSpeechSupported() && Boolean(item.word.trim());

            return (
              <div key={item.id} className="bank-card">
                <button
                  type="button"
                  className="bank-card-trigger"
                  onClick={() => onSelectBankItem(item)}
                >
                  <div className="bank-card-top">
                    <div className="vocab-word-line">
                      <span className="vocab-word">{item.word}</span>
                      {item.reading && <span className="vocab-reading">({item.reading})</span>}
                      {scriptLabel && <span className="script-badge">{scriptLabel}</span>}
                      {item.level && <span className="level-badge">{item.level}</span>}
                      {scopeLang === 'all' && lang && (
                        <span className="journal-lang-chip">{formatLanguageName(lang)}</span>
                      )}
                    </div>

                    <span className={`mastery-pill tone-${mastery.tone}`}>
                      {mastery.score}/5 • {mastery.label}
                    </span>
                  </div>

                  {item.meaning && (
                    <div className="vocab-meaning" style={{ textAlign: 'left' }}>
                      {item.meaning}
                    </div>
                  )}

                  <div className="bank-card-meta">
                    <div className="bank-mini-bar" aria-hidden="true">
                      <div
                        className={`bank-mini-fill tone-${mastery.tone}`}
                        style={{ width: `${mastery.percent}%` }}
                      />
                    </div>
                    <span className="soft-text">
                      Studied {history.length}x
                      {lastDate ? ` • Last: ${formatDisplayDate(lastDate, localToday)}` : ''}
                    </span>
                  </div>
                </button>

                {canSpeak && (
                  <button
                    type="button"
                    className="btn-icon bank-speak-btn"
                    onClick={() => speakWord(item.word, lang)}
                    title={`Listen to ${item.word}`}
                    aria-label={`Listen to ${item.word}`}
                  >
                    <Volume2 size={16} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
