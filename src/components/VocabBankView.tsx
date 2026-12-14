import { useMemo, useState } from 'react';
import {
  BookMarked,
  Eye,
  EyeOff,
  Globe,
  GraduationCap,
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  Volume2,
} from 'lucide-react';
import { formatDisplayDate } from '../lib/date';
import {
  ENGLISH_LEVELS,
  getLevelSystemForLanguage,
  getMasteryMeta,
  MANDARIN_LEVELS,
  normalizeVocabWord,
} from '../lib/levels';
import {
  classifyJapaneseScript,
  formatLanguageName,
  getJapaneseScriptLabel,
  isJapaneseLanguage,
} from '../lib/phonetics';
import {
  countDueWords,
  getWordPracticeMeta,
  isWordDue,
  XP_PER_MASTERY_LEVEL,
  type PracticeSrsMap,
} from '../lib/practiceEngine';
import { isSpeechSupported, speakWord } from '../lib/speech';
import type { JournalEntry, Language, VocabBankItem } from '../types/journal';

interface VocabBankViewProps {
  vocabBank: VocabBankItem[];
  entries: JournalEntry[];
  languages: Language[];
  activeLanguage: Language | null;
  localToday: string;
  srsMap: PracticeSrsMap;
  onSelectBankItem: (item: VocabBankItem) => void;
  onStartPractice: (filteredIds: string[]) => void;
}

type StatusFilter = 'all' | 'due' | 'low' | 'high';
type ScriptFilter = 'all' | 'hiragana' | 'katakana' | 'kanji';
type ViewMode = 'compact' | 'grid';
type SortOption =
  | 'recent'
  | 'mastery-asc'
  | 'mastery-desc'
  | 'level-asc'
  | 'stale'
  | 'most-studied'
  | 'least-studied'
  | 'alpha';

interface StudyStats {
  count: number;
  lastDate: string | null;
}

const PAGE_SIZE = 40;

const SORT_LABELS: Record<SortOption, string> = {
  recent: 'Recently Updated',
  'mastery-asc': 'Lowest Mastery',
  'mastery-desc': 'Highest Mastery',
  'level-asc': 'Level (A1–C2 / HSK)',
  stale: 'Oldest Studied',
  'most-studied': 'Most Studied',
  'least-studied': 'Least Studied',
  alpha: 'Word (A–Z)',
};

function getLevelRank(level: string | null): number {
  if (!level) return 999;
  const hskIdx = (MANDARIN_LEVELS as readonly string[]).indexOf(level);
  if (hskIdx >= 0) return hskIdx;
  const cefrIdx = (ENGLISH_LEVELS as readonly string[]).indexOf(level);
  if (cefrIdx >= 0) return 100 + cefrIdx;
  return 500;
}

function MasteryDots({
  score,
  tone,
  xp,
}: {
  score: number;
  tone: 'low' | 'mid' | 'high';
  xp: number;
}) {
  const clamped = Math.max(1, Math.min(5, Math.round(score)));
  const currentMeta = getMasteryMeta(clamped);
  const nextMeta = clamped < 5 ? getMasteryMeta(clamped + 1) : null;
  const tooltip = nextMeta
    ? `${clamped}/5 ${currentMeta.label} (${currentMeta.percent}%) • ${xp}/${XP_PER_MASTERY_LEVEL} XP to ${nextMeta.label}`
    : `${clamped}/5 ${currentMeta.label} (100%)`;

  return (
    <span
      className={`mastery-dots tone-${tone}`}
      title={tooltip}
      aria-label={tooltip}
    >
      {[1, 2, 3, 4, 5].map((dot) => (
        <span key={dot} className={`mastery-dot ${dot <= clamped ? 'filled' : ''}`} />
      ))}
    </span>
  );
}

export function VocabBankView({
  vocabBank,
  entries,
  languages,
  activeLanguage,
  localToday,
  srsMap,
  onSelectBankItem,
  onStartPractice,
}: VocabBankViewProps) {
  const [search, setSearch] = useState('');
  const [showAllLanguages, setShowAllLanguages] = useState(false);
  const [missingMeaningOnly, setMissingMeaningOnly] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [scriptFilter, setScriptFilter] = useState<ScriptFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('recent');
  const [viewMode, setViewMode] = useState<ViewMode>('compact');
  const [hideReadings, setHideReadings] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const languageMap = useMemo(
    () => new Map(languages.map((l) => [l.id, l])),
    [languages]
  );

  // Precompute study count & last studied date for every bank item in a single O(E) pass
  const studyStatsMap = useMemo(() => {
    const byBankId = new Map<string, StudyStats>();
    const byLangWord = new Map<string, StudyStats>();

    const record = (map: Map<string, StudyStats>, key: string, entryDate: string) => {
      const existing = map.get(key);
      if (!existing) {
        map.set(key, { count: 1, lastDate: entryDate });
      } else {
        existing.count += 1;
        if (!existing.lastDate || entryDate > existing.lastDate) {
          existing.lastDate = entryDate;
        }
      }
    };

    for (const entry of entries) {
      for (const item of entry.vocab_items ?? []) {
        if (item.bank_id) {
          record(byBankId, item.bank_id, entry.entry_date);
        }
        const compositeKey = `${entry.language_id}:${normalizeVocabWord(item.word)}`;
        record(byLangWord, compositeKey, entry.entry_date);
      }
    }

    const resolved = new Map<string, StudyStats>();
    for (const bankItem of vocabBank) {
      const fromId = byBankId.get(bankItem.id);
      const fromWord = byLangWord.get(`${bankItem.language_id}:${bankItem.normalized_word}`);
      resolved.set(
        bankItem.id,
        fromId ?? fromWord ?? { count: 0, lastDate: null }
      );
    }
    return resolved;
  }, [entries, vocabBank]);

  const showJapaneseScriptFilters =
    !showAllLanguages && isJapaneseLanguage(activeLanguage);

  const levelSystem = getLevelSystemForLanguage(!showAllLanguages ? activeLanguage : null);

  const scopedBank = useMemo(() => {
    if (showAllLanguages || !activeLanguage) return vocabBank;
    return vocabBank.filter((item) => item.language_id === activeLanguage.id);
  }, [vocabBank, showAllLanguages, activeLanguage]);

  const dueInScope = useMemo(
    () => countDueWords(scopedBank, srsMap),
    [scopedBank, srsMap]
  );

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase();

    const matched = scopedBank.filter((item) => {
      if (levelFilter === 'unleveled' && item.level) return false;
      if (levelFilter !== 'all' && levelFilter !== 'unleveled' && item.level !== levelFilter) {
        return false;
      }
      if (showJapaneseScriptFilters && scriptFilter !== 'all') {
        if (classifyJapaneseScript(item.word) !== scriptFilter) return false;
      }
      if (statusFilter === 'due' && !isWordDue(item, srsMap)) return false;
      if (statusFilter === 'low' && item.mastery_score > 2) return false;
      if (statusFilter === 'high' && item.mastery_score < 4) return false;
      if (missingMeaningOnly && item.meaning.trim().length > 0) return false;

      if (!q) return true;
      return (
        item.word.toLowerCase().includes(q) ||
        item.reading.toLowerCase().includes(q) ||
        item.meaning.toLowerCase().includes(q)
      );
    });

    return [...matched].sort((a, b) => {
      const statsA = studyStatsMap.get(a.id) ?? { count: 0, lastDate: null };
      const statsB = studyStatsMap.get(b.id) ?? { count: 0, lastDate: null };

      switch (sortBy) {
        case 'mastery-asc':
          if (a.mastery_score !== b.mastery_score) return a.mastery_score - b.mastery_score;
          return b.updated_at.localeCompare(a.updated_at);
        case 'mastery-desc':
          if (a.mastery_score !== b.mastery_score) return b.mastery_score - a.mastery_score;
          return b.updated_at.localeCompare(a.updated_at);
        case 'level-asc': {
          const rankDiff = getLevelRank(a.level) - getLevelRank(b.level);
          if (rankDiff !== 0) return rankDiff;
          return a.word.localeCompare(b.word);
        }
        case 'stale': {
          const dateA = statsA.lastDate ?? '0000-00-00';
          const dateB = statsB.lastDate ?? '0000-00-00';
          if (dateA !== dateB) return dateA.localeCompare(dateB);
          return a.mastery_score - b.mastery_score;
        }
        case 'most-studied':
          if (statsA.count !== statsB.count) return statsB.count - statsA.count;
          return b.updated_at.localeCompare(a.updated_at);
        case 'least-studied':
          if (statsA.count !== statsB.count) return statsA.count - statsB.count;
          return a.mastery_score - b.mastery_score;
        case 'alpha':
          return a.word.localeCompare(b.word);
        case 'recent':
        default:
          return b.updated_at.localeCompare(a.updated_at);
      }
    });
  }, [
    scopedBank,
    levelFilter,
    showJapaneseScriptFilters,
    scriptFilter,
    statusFilter,
    missingMeaningOnly,
    search,
    srsMap,
    studyStatsMap,
    sortBy,
  ]);

  const visibleItems = useMemo(
    () => filteredAndSorted.slice(0, visibleCount),
    [filteredAndSorted, visibleCount]
  );

  // Auto-group visible items cleanly when sorted by Level or Mastery
  const groupedSections = useMemo(() => {
    const shouldGroup =
      sortBy === 'level-asc' || sortBy === 'mastery-asc' || sortBy === 'mastery-desc';
    if (!shouldGroup) {
      return [{ label: null as string | null, items: visibleItems }];
    }

    const sections: Array<{ label: string; items: VocabBankItem[] }> = [];
    const indexByLabel = new Map<string, number>();

    for (const item of visibleItems) {
      let label: string;
      if (sortBy === 'level-asc') {
        label = item.level ?? 'Unleveled';
      } else if (item.mastery_score <= 2) {
        label = 'Needs Review (1–2)';
      } else if (item.mastery_score === 3) {
        label = 'Getting It (3)';
      } else {
        label = 'Confident & Mastered (4–5)';
      }

      const existingIdx = indexByLabel.get(label);
      if (existingIdx !== undefined) {
        sections[existingIdx].items.push(item);
      } else {
        indexByLabel.set(label, sections.length);
        sections.push({ label, items: [item] });
      }
    }
    return sections;
  }, [visibleItems, sortBy]);

  const masteredCount = scopedBank.filter((b) => b.mastery_score >= 4).length;
  const activeLangName = formatLanguageName(activeLanguage) || 'Active Language';
  const hasActiveFilters =
    Boolean(search.trim()) ||
    statusFilter !== 'all' ||
    levelFilter !== 'all' ||
    scriptFilter !== 'all' ||
    missingMeaningOnly ||
    showAllLanguages;

  const speechAvailable = isSpeechSupported();

  const handleResetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setLevelFilter('all');
    setScriptFilter('all');
    setMissingMeaningOnly(false);
    setShowAllLanguages(false);
    setVisibleCount(PAGE_SIZE);
  };

  const renderBankItem = (item: VocabBankItem) => {
    const mastery = getMasteryMeta(item.mastery_score);
    const stats = studyStatsMap.get(item.id) ?? { count: 0, lastDate: null };
    const practiceMeta = getWordPracticeMeta(srsMap, item.id, localToday);
    const xp = mastery.score >= 5 ? 0 : practiceMeta.xp;
    const lang = languageMap.get(item.language_id);
    const scriptLabel = isJapaneseLanguage(lang) ? getJapaneseScriptLabel(item.word) : null;
    const canSpeak = speechAvailable && Boolean(item.word.trim());
    const due = isWordDue(item, srsMap);

    if (viewMode === 'compact') {
      return (
        <div key={item.id} className="bank-row">
          <button
            type="button"
            className="bank-row-trigger"
            onClick={() => onSelectBankItem(item)}
          >
            <div className="bank-row-main">
              <span className="bank-row-word">{item.word}</span>
              {item.reading && (
                <span className={`bank-row-reading ${hideReadings ? 'is-hidden-reading' : ''}`}>
                  {item.reading}
                </span>
              )}
              {item.meaning && <span className="bank-row-meaning">— {item.meaning}</span>}
            </div>

            <div className="bank-row-meta">
              {showAllLanguages && lang && (
                <span className="journal-lang-chip">{lang.badge_label || formatLanguageName(lang)}</span>
              )}
              {scriptLabel && <span className="script-badge">{scriptLabel}</span>}
              {item.level && <span className="level-badge">{item.level}</span>}
              {due && <span className="due-pill">Due</span>}
              {xp > 0 && (
                <span className="xp-micro-tag" title={`${xp}/${XP_PER_MASTERY_LEVEL} XP toward next mastery level`}>
                  {xp}xp
                </span>
              )}
              <MasteryDots score={mastery.score} tone={mastery.tone} xp={xp} />
            </div>
          </button>

          {canSpeak && (
            <button
              type="button"
              className="btn-icon bank-row-speak"
              onClick={() => speakWord(item.word, lang)}
              title={`Listen to ${item.word}`}
              aria-label={`Listen to ${item.word}`}
            >
              <Volume2 size={14} />
            </button>
          )}
        </div>
      );
    }

    return (
      <div key={item.id} className="bank-card is-grid-card">
        <button
          type="button"
          className="bank-card-trigger"
          onClick={() => onSelectBankItem(item)}
        >
          <div className="bank-card-top">
            <div className="vocab-word-line">
              <span className="vocab-word">{item.word}</span>
              {item.reading && (
                <span className={`vocab-reading ${hideReadings ? 'is-hidden-reading' : ''}`}>
                  ({item.reading})
                </span>
              )}
            </div>
            <MasteryDots score={mastery.score} tone={mastery.tone} xp={xp} />
          </div>

          <div className="bank-card-badges">
            {item.level && <span className="level-badge">{item.level}</span>}
            {scriptLabel && <span className="script-badge">{scriptLabel}</span>}
            {showAllLanguages && lang && (
              <span className="journal-lang-chip">{formatLanguageName(lang)}</span>
            )}
            {due && <span className="due-pill">Due</span>}
            {xp > 0 && (
              <span className="xp-micro-tag" title={`${xp}/${XP_PER_MASTERY_LEVEL} XP toward next mastery level`}>
                {xp}/100 XP
              </span>
            )}
          </div>

          {item.meaning ? (
            <div className="vocab-meaning bank-grid-meaning">{item.meaning}</div>
          ) : (
            <div className="soft-text" style={{ fontStyle: 'italic' }}>
              No meaning yet
            </div>
          )}

          <div className="bank-card-meta">
            <span className="soft-text">
              {stats.count}x
              {stats.lastDate ? ` · ${formatDisplayDate(stats.lastDate, localToday)}` : ''}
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
            <Volume2 size={15} />
          </button>
        )}
      </div>
    );
  };

  return (
    <section className="composer-stack" aria-label="Vocab Bank">
      <div className="card composer-stack" style={{ gap: 10 }}>
        <div className="card-header-row" style={{ flexWrap: 'wrap' }}>
          <div>
            <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <BookMarked size={17} />
              Vocab Bank · {showAllLanguages ? 'All Languages' : activeLangName}
            </h2>
            <span className="soft-text">
              {scopedBank.length} {scopedBank.length === 1 ? 'word' : 'words'} • {masteredCount}{' '}
              mastered • {dueInScope} due
            </span>
          </div>

          <div className="bank-mini-toggles">
            <button
              type="button"
              className={`bank-mini-toggle ${showAllLanguages ? 'active' : ''}`}
              aria-pressed={showAllLanguages}
              onClick={() => {
                setShowAllLanguages((prev) => !prev);
                setLevelFilter('all');
                setScriptFilter('all');
                setVisibleCount(PAGE_SIZE);
              }}
              title="Toggle between active language and all languages"
            >
              <Globe size={12} />
              All Langs
            </button>
            <button
              type="button"
              className={`bank-mini-toggle ${missingMeaningOnly ? 'active' : ''}`}
              aria-pressed={missingMeaningOnly}
              onClick={() => {
                setMissingMeaningOnly((prev) => !prev);
                setVisibleCount(PAGE_SIZE);
              }}
              title="Show only words missing a meaning"
            >
              No Meaning
            </button>
          </div>
        </div>

        {/* Row 1: Search + Hide Readings icon + List/Grid toggle + yellow Practice (N) button */}
        <div className="bank-toolbar-row1">
          <div className="bank-search-wrap">
            <Search size={14} className="bank-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="input bank-search-input"
              placeholder="Search word, reading, or meaning..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
            />
          </div>

          <button
            type="button"
            className={`btn-icon bank-tool-icon ${hideReadings ? 'active' : ''}`}
            aria-pressed={hideReadings}
            onClick={() => setHideReadings((prev) => !prev)}
            title={hideReadings ? 'Show readings (Pinyin/Romaji)' : 'Hide readings to self-test scripts'}
            aria-label={hideReadings ? 'Show readings' : 'Hide readings'}
          >
            {hideReadings ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>

          <button
            type="button"
            className="btn-icon bank-tool-icon"
            aria-pressed={viewMode === 'grid'}
            onClick={() => setViewMode((m) => (m === 'compact' ? 'grid' : 'compact'))}
            title={viewMode === 'compact' ? 'Switch to 2-column card grid' : 'Switch to compact list'}
            aria-label={viewMode === 'compact' ? 'Switch to card grid view' : 'Switch to compact list view'}
          >
            {viewMode === 'compact' ? <LayoutGrid size={15} /> : <List size={15} />}
          </button>

          <button
            type="button"
            className="btn-primary bank-practice-cta"
            disabled={filteredAndSorted.length === 0}
            onClick={() => onStartPractice(filteredAndSorted.map((item) => item.id))}
            title="Practice the currently filtered words"
          >
            <GraduationCap size={15} />
            Practice ({filteredAndSorted.length})
          </button>
        </div>

        {/* Row 2: Sort select + Level/Script select (when applicable) + slim status pills */}
        <div className="bank-toolbar-row2">
          <div className="bank-select-group">
            <select
              className="select bank-compact-select"
              aria-label="Sort vocabulary by"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as SortOption);
                setVisibleCount(PAGE_SIZE);
              }}
            >
              {(Object.keys(SORT_LABELS) as SortOption[]).map((key) => (
                <option key={key} value={key}>
                  Sort: {SORT_LABELS[key]}
                </option>
              ))}
            </select>

            {levelSystem.options.length > 0 && (
              <select
                className="select bank-compact-select"
                aria-label="Filter by level"
                value={levelFilter}
                onChange={(e) => {
                  setLevelFilter(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
              >
                <option value="all">All Levels</option>
                {levelSystem.options.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
                <option value="unleveled">Unleveled</option>
              </select>
            )}

            {showJapaneseScriptFilters && (
              <select
                className="select bank-compact-select"
                aria-label="Filter by Japanese script"
                value={scriptFilter}
                onChange={(e) => {
                  setScriptFilter(e.target.value as ScriptFilter);
                  setVisibleCount(PAGE_SIZE);
                }}
              >
                <option value="all">All Scripts</option>
                <option value="hiragana">Hiragana</option>
                <option value="katakana">Katakana</option>
                <option value="kanji">Kanji</option>
              </select>
            )}
          </div>

          <div className="bank-status-pills" role="group" aria-label="Filter by status">
            {(
              [
                ['all', 'All'],
                ['due', 'Due'],
                ['low', '1–2'],
                ['high', '4–5'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`filter-pill bank-slim-pill ${statusFilter === val ? 'active' : ''}`}
                onClick={() => {
                  setStatusFilter(val);
                  setVisibleCount(PAGE_SIZE);
                }}
              >
                {label}
              </button>
            ))}

            {hasActiveFilters && (
              <button
                type="button"
                className="bank-reset-link"
                onClick={handleResetFilters}
                title="Reset all filters"
              >
                <RotateCcw size={12} />
                Reset
              </button>
            )}
          </div>
        </div>

        <p role="status" className="visually-hidden">
          Showing {filteredAndSorted.length} words, sorted by {SORT_LABELS[sortBy]}.
        </p>
      </div>

      {filteredAndSorted.length === 0 ? (
        <div className="card composer-stack" style={{ gap: 8 }}>
          <p className="muted-text" style={{ margin: 0 }}>
            No matching words in your Vocab Bank.
          </p>
          {hasActiveFilters && (
            <div>
              <button type="button" className="btn-ghost" onClick={handleResetFilters}>
                <RotateCcw size={14} />
                Reset filters
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="composer-stack" style={{ gap: 10 }}>
          {groupedSections.map((section) => (
            <div key={section.label ?? 'flat'} className="composer-stack" style={{ gap: 6 }}>
              {section.label && (
                <div className="bank-group-header">
                  <span>{section.label}</span>
                  <span className="soft-text">{section.items.length}</span>
                </div>
              )}

              <div className={viewMode === 'compact' ? 'bank-compact-list' : 'bank-grid-list'}>
                {section.items.map(renderBankItem)}
              </div>
            </div>
          ))}

          {filteredAndSorted.length > visibleItems.length && (
            <div className="bank-pagination-bar">
              <span className="soft-text">
                Showing {visibleItems.length} of {filteredAndSorted.length} words
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                >
                  Show {Math.min(PAGE_SIZE, filteredAndSorted.length - visibleItems.length)} more
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setVisibleCount(filteredAndSorted.length)}
                >
                  Show all
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
