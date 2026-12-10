import { useMemo, useState } from 'react';
import { BookMarked, Search } from 'lucide-react';
import { formatIndonesianDate } from '../lib/date';
import { getLevelSystemForLanguage, getMasteryMeta } from '../lib/levels';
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

  const languageMap = useMemo(
    () => new Map(languages.map((l) => [l.id, l])),
    [languages]
  );

  const levelSystem = getLevelSystemForLanguage(scopeLang === 'active' ? activeLanguage : null);

  const scopedBank = useMemo(() => {
    return vocabBank.filter((item) => {
      if (scopeLang === 'active' && activeLanguage && item.language_id !== activeLanguage.id) {
        return false;
      }
      return true;
    });
  }, [vocabBank, scopeLang, activeLanguage]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedBank.filter((item) => {
      if (levelFilter !== 'all' && item.level !== levelFilter) {
        return false;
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
  }, [scopedBank, levelFilter, masteryFilter, search]);

  const masteredCount = scopedBank.filter((b) => b.mastery_score >= 4).length;

  return (
    <section className="composer-stack" aria-label="Bank Kosakata">
      <div className="card composer-stack">
        <div className="card-header-row" style={{ flexWrap: 'wrap' }}>
          <div>
            <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <BookMarked size={17} />
              Bank Vocab {scopeLang === 'active' && activeLanguage ? `(${activeLanguage.name})` : '(Semua Bahasa)'}
            </h2>
            <span className="soft-text">
              {scopedBank.length} kata unik • {masteredCount} sudah lancar/hafal. Klik kata untuk lihat kapan saja pernah dipelajari.
            </span>
          </div>

          <div className="filter-pills">
            <button
              type="button"
              className={`filter-pill ${scopeLang === 'active' ? 'active' : ''}`}
              onClick={() => {
                setScopeLang('active');
                setLevelFilter('all');
              }}
            >
              {activeLanguage?.name ?? 'Bahasa Aktif'}
            </button>
            <button
              type="button"
              className={`filter-pill ${scopeLang === 'all' ? 'active' : ''}`}
              onClick={() => {
                setScopeLang('all');
                setLevelFilter('all');
              }}
            >
              Semua Bahasa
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
            placeholder="Cari kata, pinyin, atau arti..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="filter-pills" aria-label="Filter penguasaan">
            <button
              type="button"
              className={`filter-pill ${masteryFilter === 'all' ? 'active' : ''}`}
              onClick={() => setMasteryFilter('all')}
            >
              Semua ({scopedBank.length})
            </button>
            <button
              type="button"
              className={`filter-pill ${masteryFilter === 'low' ? 'active' : ''}`}
              onClick={() => setMasteryFilter('low')}
            >
              Perlu Diulang (1–2)
            </button>
            <button
              type="button"
              className={`filter-pill ${masteryFilter === 'mid' ? 'active' : ''}`}
              onClick={() => setMasteryFilter('mid')}
            >
              Lumayan (3)
            </button>
            <button
              type="button"
              className={`filter-pill ${masteryFilter === 'high' ? 'active' : ''}`}
              onClick={() => setMasteryFilter('high')}
            >
              Sudah Oke (4–5)
            </button>
          </div>

          {levelSystem.options.length > 0 && (
            <div className="filter-pills" aria-label="Filter level">
              <button
                type="button"
                className={`filter-pill ${levelFilter === 'all' ? 'active' : ''}`}
                onClick={() => setLevelFilter('all')}
              >
                Semua Level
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
            Belum ada vocab yang cocok di Bank Vocab. Tambahkan kata baru dari tab Jurnal Harian.
          </p>
        </div>
      ) : (
        <div className="feed-list">
          {filtered.map((item) => {
            const mastery = getMasteryMeta(item.mastery_score);
            const history = getStudyHistoryForBankItem(entries, item);
            const lastDate = history[0]?.entryDate;
            const lang = languageMap.get(item.language_id);

            return (
              <button
                key={item.id}
                type="button"
                className="bank-card"
                onClick={() => onSelectBankItem(item)}
              >
                <div className="bank-card-top">
                  <div className="vocab-word-line">
                    <span className="vocab-word">{item.word}</span>
                    {item.reading && <span className="vocab-reading">({item.reading})</span>}
                    {item.level && <span className="level-badge">{item.level}</span>}
                    {scopeLang === 'all' && lang && (
                      <span className="journal-lang-chip">{lang.name}</span>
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
                    {history.length}x dipelajari
                    {lastDate ? ` • Terakhir: ${formatIndonesianDate(lastDate, localToday)}` : ''}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
