import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Eye,
  Flame,
  GraduationCap,
  Layers,
  Link2,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  getPracticeCoachReaction,
  type CompanionPose,
  type CompanionReaction,
  type CompanionSpecies,
} from '../lib/companion';
import { getMasteryMeta } from '../lib/levels';
import { formatLanguageName } from '../lib/phonetics';
import {
  applyFlashcardReview,
  applyMatchRoundResult,
  buildFlashcardQueue,
  buildMatchRound,
  countDueWords,
  getDefaultMatchMode,
  getWordPracticeMeta,
  resolvePracticeReading,
  XP_PER_MASTERY_LEVEL,
  type FlashcardPromptMode,
  type FlashcardRating,
  type MatchPairMode,
  type MatchRound,
  type MatchTile,
  type PracticeSrsMap,
  type WordPracticeMeta,
} from '../lib/practiceEngine';
import { isSpeechSupported, speakWord } from '../lib/speech';
import type { Language, VocabBankItem } from '../types/journal';
import { ShelfPetSprites } from './ShelfPetSprites';

interface PracticeViewProps {
  vocabBank: VocabBankItem[];
  languages: Language[];
  activeLanguage: Language | null;
  localToday: string;
  srsMap: PracticeSrsMap;
  onUpdateSrsEntry: (bankId: string, nextMeta: WordPracticeMeta) => void;
  onUpdateBankMastery: (bankId: string, nextMastery: number) => Promise<void>;
  subsetIds: string[] | null;
  onClearSubset: () => void;
  companionSpecies: CompanionSpecies;
  onTriggerCompanionReaction: (reaction: CompanionReaction) => void;
}

type PracticeMode = 'flashcards' | 'match';

interface SessionResultEntry {
  bankId: string;
  word: string;
  reading: string;
  previousMastery: number;
  nextMastery: number;
  xpApplied: number;
  leveledUp: boolean;
  cappedToday: boolean;
}

export function PracticeView({
  vocabBank,
  languages,
  activeLanguage,
  localToday,
  srsMap,
  onUpdateSrsEntry,
  onUpdateBankMastery,
  subsetIds,
  onClearSubset,
  companionSpecies,
  onTriggerCompanionReaction,
}: PracticeViewProps) {
  const [practiceMode, setPracticeMode] = useState<PracticeMode>('flashcards');
  const [scopeLang, setScopeLang] = useState<'active' | 'all'>('active');
  const [promptMode, setPromptMode] = useState<FlashcardPromptMode>('script-only');
  const [matchMode, setMatchMode] = useState<MatchPairMode>(() =>
    getDefaultMatchMode(activeLanguage)
  );
  const [autoSpeakMatch, setAutoSpeakMatch] = useState(false);

  const [coachPose, setCoachPose] = useState<CompanionPose>('study');
  const [coachNote, setCoachNote] = useState<string>(
    'Tap a card or press Space to test your recall!'
  );

  // Flashcard session state
  const [sessionSeed, setSessionSeed] = useState(0);
  const [requeuedIds, setRequeuedIds] = useState<string[]>([]);
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [peekedReading, setPeekedReading] = useState(false);
  const [flashResults, setFlashResults] = useState<SessionResultEntry[]>([]);
  const [flashDone, setFlashDone] = useState(false);

  // Match Pairs round state
  const [matchRoundSeed, setMatchRoundSeed] = useState(0);
  const [recentMatchIds, setRecentMatchIds] = useState<string[]>([]);
  const [selectedLeft, setSelectedLeft] = useState<MatchTile | null>(null);
  const [selectedRight, setSelectedRight] = useState<MatchTile | null>(null);
  const [matchedBankIds, setMatchedBankIds] = useState<string[]>([]);
  const [wrongTileIds, setWrongTileIds] = useState<string[]>([]);
  const [mistakesByBankId, setMistakesByBankId] = useState<Record<string, number>>({});
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [roundResults, setRoundResults] = useState<SessionResultEntry[] | null>(null);

  const wrongTimerRef = useRef<number | null>(null);
  const speechAvailable = isSpeechSupported();

  useEffect(() => {
    return () => {
      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current);
      }
    };
  }, []);

  const languageMap = useMemo(
    () => new Map(languages.map((l) => [l.id, l])),
    [languages]
  );

  const subsetSet = useMemo(
    () => (subsetIds && subsetIds.length > 0 ? new Set(subsetIds) : null),
    [subsetIds]
  );

  const scopedPool = useMemo(() => {
    if (subsetSet) {
      return vocabBank.filter((item) => subsetSet.has(item.id));
    }
    if (scopeLang === 'active' && activeLanguage) {
      return vocabBank.filter((item) => item.language_id === activeLanguage.id);
    }
    return vocabBank;
  }, [vocabBank, subsetSet, scopeLang, activeLanguage]);

  const dueCount = useMemo(() => countDueWords(scopedPool, srsMap), [scopedPool, srsMap]);

  // Keep a stable flashcard deck snapshot per sessionSeed/scope/promptMode
  const baseFlashcardDeck = useMemo(() => {
    const eligible =
      promptMode === 'meaning-to-word'
        ? scopedPool.filter((item) => item.meaning.trim().length > 0)
        : scopedPool;
    // Reference sessionSeed so restarting rebuilds from latest SRS priorities
    void sessionSeed;
    return buildFlashcardQueue(eligible, srsMap, { maxCards: 25 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentionally freeze deck order for the active session until restarted
  }, [scopedPool.length, scopeLang, subsetIds, promptMode, sessionSeed]);

  const bankById = useMemo(() => new Map(vocabBank.map((b) => [b.id, b])), [vocabBank]);

  const fullFlashQueue = useMemo(() => {
    const baseIds = baseFlashcardDeck.map((item) => item.id);
    const allIds = [...baseIds, ...requeuedIds];
    return allIds
      .map((id) => bankById.get(id))
      .filter((item): item is VocabBankItem => Boolean(item));
  }, [baseFlashcardDeck, requeuedIds, bankById]);

  const currentCard: VocabBankItem | null = !flashDone ? fullFlashQueue[cardIndex] ?? null : null;
  const currentCardLang = currentCard ? languageMap.get(currentCard.language_id) ?? null : null;
  const currentCardReading = currentCard
    ? resolvePracticeReading(currentCard, currentCardLang)
    : '';
  const currentCardMeta = currentCard
    ? getWordPracticeMeta(srsMap, currentCard.id, localToday)
    : null;

  // Match Pairs round snapshot (frozen until matchRoundSeed / mode / scope changes)
  const currentMatchRound: MatchRound = useMemo(() => {
    void matchRoundSeed;
    return buildMatchRound({
      vocabBank: scopedPool,
      languageMap,
      srsMap,
      mode: matchMode,
      roundSize: 5,
      excludeIds: new Set(recentMatchIds),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keep tiles stable mid-round until user starts next round
  }, [scopedPool.length, scopeLang, subsetIds, matchMode, matchRoundSeed]);

  const resetFlashcardSession = useCallback(() => {
    setSessionSeed((s) => s + 1);
    setRequeuedIds([]);
    setCardIndex(0);
    setIsFlipped(false);
    setPeekedReading(false);
    setFlashResults([]);
    setFlashDone(false);
    setCoachPose('study');
    setCoachNote('Fresh deck ready! Try recalling before flipping.');
  }, []);

  const resetMatchRound = useCallback((carryExcludeIds: string[] = []) => {
    setRecentMatchIds(carryExcludeIds);
    setMatchRoundSeed((s) => s + 1);
    setSelectedLeft(null);
    setSelectedRight(null);
    setMatchedBankIds([]);
    setWrongTileIds([]);
    setMistakesByBankId({});
    setCombo(0);
    setRoundResults(null);
    setCoachPose('study');
    setCoachNote('Match each left prompt with its pair on the right!');
  }, []);

  const handleRateFlashcard = useCallback(
    async (rating: FlashcardRating) => {
      if (!currentCard) return;
      if (peekedReading && rating === 'easy') return;

      const meta = getWordPracticeMeta(srsMap, currentCard.id, localToday);
      const outcome = applyFlashcardReview({
        item: currentCard,
        meta,
        rating,
        peekedReading,
        localToday,
      });

      onUpdateSrsEntry(currentCard.id, outcome.nextMeta);
      if (outcome.nextMastery !== currentCard.mastery_score) {
        await onUpdateBankMastery(currentCard.id, outcome.nextMastery);
      }

      const entry: SessionResultEntry = {
        bankId: currentCard.id,
        word: currentCard.word,
        reading: currentCardReading,
        previousMastery: outcome.previousMastery,
        nextMastery: outcome.nextMastery,
        xpApplied: outcome.xpApplied,
        leveledUp: outcome.leveledUp,
        cappedToday: outcome.cappedToday,
      };
      setFlashResults((prev) => [...prev, entry]);

      if (rating === 'again') {
        setRequeuedIds((prev) => [...prev, currentCard.id]);
        const reaction = getPracticeCoachReaction({ kind: 'mistake' });
        setCoachPose('sit');
        setCoachNote(reaction.text);
        onTriggerCompanionReaction(reaction);
      } else if (outcome.leveledUp) {
        const reaction = getPracticeCoachReaction({
          kind: 'level-up',
          word: currentCard.word,
          nextMastery: outcome.nextMastery,
        });
        setCoachPose('celebrate');
        setCoachNote(reaction.text);
        onTriggerCompanionReaction(reaction);
      } else if (rating === 'easy') {
        const reaction = getPracticeCoachReaction({
          kind: 'answer-easy',
          xpApplied: outcome.xpApplied,
          cappedToday: outcome.cappedToday,
        });
        setCoachPose('celebrate');
        setCoachNote(reaction.text);
        onTriggerCompanionReaction(reaction);
      } else if (rating === 'good') {
        const reaction = getPracticeCoachReaction({
          kind: 'answer-good',
          xpApplied: outcome.xpApplied,
          cappedToday: outcome.cappedToday,
        });
        setCoachPose('celebrate');
        setCoachNote(reaction.text);
        onTriggerCompanionReaction(reaction);
      } else {
        setCoachPose('study');
        setCoachNote(
          outcome.cappedToday
            ? 'Good effort! Daily XP cap reached for this word.'
            : `Steady progress! +${outcome.xpApplied} XP`
        );
      }

      const nextIdx = cardIndex + 1;
      const totalAfterRequeue = fullFlashQueue.length + (rating === 'again' ? 1 : 0);
      if (nextIdx >= totalAfterRequeue) {
        setFlashDone(true);
        setIsFlipped(false);
        setPeekedReading(false);
      } else {
        setCardIndex(nextIdx);
        setIsFlipped(false);
        setPeekedReading(false);
      }
    },
    [
      currentCard,
      currentCardReading,
      peekedReading,
      srsMap,
      localToday,
      onUpdateSrsEntry,
      onUpdateBankMastery,
      onTriggerCompanionReaction,
      cardIndex,
      fullFlashQueue.length,
    ]
  );

  // Anki keyboard shortcuts in Flashcards mode
  useEffect(() => {
    if (practiceMode !== 'flashcards' || !currentCard || flashDone) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('dialog[open]')) return;

      if ((e.code === 'Space' || e.key === 'Enter') && !isFlipped) {
        e.preventDefault();
        setIsFlipped(true);
        return;
      }

      if ((e.key === 'r' || e.key === 'R') && speechAvailable) {
        e.preventDefault();
        speakWord(currentCard.word, currentCardLang);
        return;
      }

      if (!isFlipped) return;

      if (e.key === '1') {
        e.preventDefault();
        void handleRateFlashcard('again');
      } else if (e.key === '2') {
        e.preventDefault();
        void handleRateFlashcard('hard');
      } else if (e.key === '3') {
        e.preventDefault();
        void handleRateFlashcard('good');
      } else if (e.key === '4' && !peekedReading) {
        e.preventDefault();
        void handleRateFlashcard('easy');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    practiceMode,
    currentCard,
    currentCardLang,
    flashDone,
    isFlipped,
    peekedReading,
    speechAvailable,
    handleRateFlashcard,
  ]);

  const finishMatchRound = useCallback(
    async (finalMistakes: Record<string, number>) => {
      const results: SessionResultEntry[] = [];
      let totalMistakes = 0;

      for (const pair of currentMatchRound.pairs) {
        const latestItem = bankById.get(pair.bankItem.id) ?? pair.bankItem;
        const mistakes = finalMistakes[latestItem.id] ?? 0;
        totalMistakes += mistakes;
        const meta = getWordPracticeMeta(srsMap, latestItem.id, localToday);
        const outcome = applyMatchRoundResult({
          item: latestItem,
          meta,
          mistakesOnWord: mistakes,
          localToday,
        });

        onUpdateSrsEntry(latestItem.id, outcome.nextMeta);
        if (outcome.nextMastery !== latestItem.mastery_score) {
          await onUpdateBankMastery(latestItem.id, outcome.nextMastery);
        }

        results.push({
          bankId: latestItem.id,
          word: latestItem.word,
          reading: pair.reading,
          previousMastery: outcome.previousMastery,
          nextMastery: outcome.nextMastery,
          xpApplied: outcome.xpApplied,
          leveledUp: outcome.leveledUp,
          cappedToday: outcome.cappedToday,
        });
      }

      setRoundResults(results);

      const pairCount = Math.max(1, currentMatchRound.pairs.length);
      const accuracyPct = Math.max(
        0,
        Math.round((pairCount / (pairCount + totalMistakes)) * 100)
      );
      const leveledUpWord = results.find((r) => r.leveledUp);

      const reaction = leveledUpWord
        ? getPracticeCoachReaction({
            kind: 'level-up',
            word: leveledUpWord.word,
            nextMastery: leveledUpWord.nextMastery,
          })
        : getPracticeCoachReaction({ kind: 'round-clear', accuracyPct });

      setCoachPose('celebrate');
      setCoachNote(reaction.text);
      onTriggerCompanionReaction(reaction);
    },
    [
      currentMatchRound.pairs,
      bankById,
      srsMap,
      localToday,
      onUpdateSrsEntry,
      onUpdateBankMastery,
      onTriggerCompanionReaction,
    ]
  );

  const evaluateMatchAttempt = (left: MatchTile, right: MatchTile) => {
    if (left.bankId === right.bankId) {
      const nextMatched = [...matchedBankIds, left.bankId];
      const nextCombo = combo + 1;
      setMatchedBankIds(nextMatched);
      setCombo(nextCombo);
      setBestCombo((prev) => Math.max(prev, nextCombo));
      setSelectedLeft(null);
      setSelectedRight(null);

      if (autoSpeakMatch && speechAvailable) {
        const pair = currentMatchRound.pairs.find((p) => p.bankItem.id === left.bankId);
        if (pair) {
          speakWord(pair.bankItem.word, languageMap.get(pair.bankItem.language_id) ?? null);
        }
      }

      if (nextMatched.length >= currentMatchRound.pairs.length) {
        void finishMatchRound(mistakesByBankId);
      } else if (nextCombo >= 3) {
        const reaction = getPracticeCoachReaction({ kind: 'combo', combo: nextCombo });
        setCoachPose('celebrate');
        setCoachNote(reaction.text);
        onTriggerCompanionReaction(reaction);
      } else {
        setCoachPose('study');
        setCoachNote(`Nice match! ${nextMatched.length}/${currentMatchRound.pairs.length} paired.`);
      }
    } else {
      const nextMistakes = {
        ...mistakesByBankId,
        [left.bankId]: (mistakesByBankId[left.bankId] ?? 0) + 1,
        [right.bankId]: (mistakesByBankId[right.bankId] ?? 0) + 1,
      };
      setMistakesByBankId(nextMistakes);
      setCombo(0);
      setWrongTileIds([left.id, right.id]);
      setSelectedLeft(null);
      setSelectedRight(null);

      const reaction = getPracticeCoachReaction({ kind: 'mistake' });
      setCoachPose('sit');
      setCoachNote(reaction.text);
      onTriggerCompanionReaction(reaction);

      if (wrongTimerRef.current !== null) {
        window.clearTimeout(wrongTimerRef.current);
      }
      wrongTimerRef.current = window.setTimeout(() => {
        setWrongTileIds([]);
        wrongTimerRef.current = null;
      }, 480);
    }
  };

  const handleSelectTile = (tile: MatchTile) => {
    if (matchedBankIds.includes(tile.bankId) || roundResults) return;

    if (tile.side === 'left') {
      if (selectedLeft?.id === tile.id) {
        setSelectedLeft(null);
        return;
      }
      if (selectedRight) {
        evaluateMatchAttempt(tile, selectedRight);
      } else {
        setSelectedLeft(tile);
      }
    } else {
      if (selectedRight?.id === tile.id) {
        setSelectedRight(null);
        return;
      }
      if (selectedLeft) {
        evaluateMatchAttempt(selectedLeft, tile);
      } else {
        setSelectedRight(tile);
      }
    }
  };

  const activeLangName = formatLanguageName(activeLanguage) || 'Active Language';
  const sessionXpTotal = flashResults.reduce((acc, r) => acc + Math.max(0, r.xpApplied), 0);
  const leveledUpFlash = flashResults.filter((r) => r.leveledUp);

  return (
    <section className="composer-stack" aria-label="Practice Arena">
      <div className="card composer-stack">
        <div className="card-header-row" style={{ flexWrap: 'wrap' }}>
          <div>
            <h2 className="section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <GraduationCap size={17} />
              Practice Arena
            </h2>
            <span className="soft-text">
              {scopedPool.length} words in pool • {dueCount} due for review • 100 XP = +1 Mastery (max +1/day per word)
            </span>
          </div>

          <div className="filter-pills" role="tablist" aria-label="Practice mode">
            <button
              type="button"
              role="tab"
              aria-selected={practiceMode === 'flashcards'}
              className={`filter-pill ${practiceMode === 'flashcards' ? 'active' : ''}`}
              onClick={() => setPracticeMode('flashcards')}
            >
              <Layers size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
              Flashcards
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={practiceMode === 'match'}
              className={`filter-pill ${practiceMode === 'match' ? 'active' : ''}`}
              onClick={() => {
                setPracticeMode('match');
                resetMatchRound();
              }}
            >
              <Link2 size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
              Match Pairs
            </button>
          </div>
        </div>

        <div className="practice-scope-row">
          {subsetSet ? (
            <div className="practice-subset-chip">
              <Sparkles size={13} />
              <span>Practicing {scopedPool.length} filtered words from Vocab Bank</span>
              <button
                type="button"
                className="btn-icon"
                style={{ width: 22, height: 22 }}
                aria-label="Clear filtered practice subset"
                onClick={() => {
                  onClearSubset();
                  resetFlashcardSession();
                  resetMatchRound();
                }}
              >
                <X size={13} />
              </button>
            </div>
          ) : (
            <div className="filter-pills" aria-label="Practice language scope">
              <button
                type="button"
                className={`filter-pill ${scopeLang === 'active' ? 'active' : ''}`}
                onClick={() => {
                  setScopeLang('active');
                  setMatchMode(getDefaultMatchMode(activeLanguage));
                  resetFlashcardSession();
                  resetMatchRound();
                }}
              >
                {activeLangName}
              </button>
              <button
                type="button"
                className={`filter-pill ${scopeLang === 'all' ? 'active' : ''}`}
                onClick={() => {
                  setScopeLang('all');
                  resetFlashcardSession();
                  resetMatchRound();
                }}
              >
                All Languages
              </button>
            </div>
          )}

          <div className="practice-coach-strip" role="status">
            <ShelfPetSprites species={companionSpecies} pose={coachPose} size={36} />
            <span className="practice-coach-text">{coachNote}</span>
          </div>
        </div>
      </div>

      {practiceMode === 'flashcards' ? (
        <div className="card composer-stack">
          <div className="card-header-row" style={{ flexWrap: 'wrap' }}>
            <div className="filter-pills" role="group" aria-label="Flashcard front prompt">
              <button
                type="button"
                className={`filter-pill ${promptMode === 'script-only' ? 'active' : ''}`}
                onClick={() => {
                  setPromptMode('script-only');
                  resetFlashcardSession();
                }}
              >
                Script Only
              </button>
              <button
                type="button"
                className={`filter-pill ${promptMode === 'meaning-to-word' ? 'active' : ''}`}
                onClick={() => {
                  setPromptMode('meaning-to-word');
                  resetFlashcardSession();
                }}
              >
                Meaning → Script
              </button>
              <button
                type="button"
                className={`filter-pill ${promptMode === 'word-with-reading' ? 'active' : ''}`}
                onClick={() => {
                  setPromptMode('word-with-reading');
                  resetFlashcardSession();
                }}
              >
                Script + Reading
              </button>
            </div>

            {fullFlashQueue.length > 0 && !flashDone && (
              <span className="soft-text" style={{ fontWeight: 700 }}>
                Card {Math.min(cardIndex + 1, fullFlashQueue.length)} / {fullFlashQueue.length}
              </span>
            )}
          </div>

          {fullFlashQueue.length === 0 ? (
            <p className="muted-text" style={{ margin: '8px 0 0' }}>
              {promptMode === 'meaning-to-word'
                ? 'No words with meanings in this pool yet. Switch to Script Only or add meanings in Daily Journal.'
                : 'No vocabulary words in this language yet. Log a few words in Daily Journal first!'}
            </p>
          ) : flashDone ? (
            <div className="practice-summary-box">
              <ShelfPetSprites species={companionSpecies} pose="celebrate" size={58} />
              <h3 className="section-title" style={{ margin: 0 }}>
                Session Complete!
              </h3>
              <p className="muted-text" style={{ margin: 0, textAlign: 'center' }}>
                Reviewed <strong>{flashResults.length}</strong> cards • Earned{' '}
                <strong>+{sessionXpTotal} XP</strong>
                {leveledUpFlash.length > 0 && (
                  <>
                    {' '}
                    • <strong>{leveledUpFlash.length}</strong> Mastery level-up
                    {leveledUpFlash.length > 1 ? 's' : ''}!
                  </>
                )}
              </p>

              {leveledUpFlash.length > 0 && (
                <div className="practice-levelup-chips">
                  {leveledUpFlash.map((r, i) => (
                    <span key={`${r.bankId}-${i}`} className="status-badge met">
                      <Check size={12} />
                      {r.word} {r.previousMastery}/5 → {r.nextMastery}/5
                    </span>
                  ))}
                </div>
              )}

              <div className="filter-pills" style={{ justifyContent: 'center' }}>
                <button type="button" className="btn-primary" onClick={resetFlashcardSession}>
                  <RotateCcw size={15} />
                  Practice Another Deck
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    setPracticeMode('match');
                    resetMatchRound();
                  }}
                >
                  <Link2 size={15} />
                  Switch to Match Pairs
                </button>
              </div>
            </div>
          ) : currentCard ? (
            <div className="composer-stack" style={{ gap: 12 }}>
              <div className={`flashcard-surface ${isFlipped ? 'is-flipped' : ''}`}>
                <div className="flashcard-top-meta">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    {currentCardLang && (
                      <span className="journal-lang-chip">
                        {formatLanguageName(currentCardLang)}
                      </span>
                    )}
                    {isFlipped && currentCard.level && (
                      <span className="level-badge">{currentCard.level}</span>
                    )}
                  </div>

                  {currentCardMeta && (
                    <span
                      className={`mastery-pill tone-${getMasteryMeta(currentCard.mastery_score).tone}`}
                    >
                      {currentCard.mastery_score}/5 •{' '}
                      {currentCard.mastery_score >= 5
                        ? 'Mastered'
                        : `${currentCardMeta.xp}/${XP_PER_MASTERY_LEVEL} XP`}
                    </span>
                  )}
                </div>

                <div className="flashcard-body">
                  {promptMode === 'meaning-to-word' ? (
                    <>
                      <div className="flashcard-meaning-prompt">{currentCard.meaning}</div>
                      {isFlipped && (
                        <div className="flashcard-answer-block">
                          <div className="flashcard-script">{currentCard.word}</div>
                          {currentCardReading && (
                            <div className="flashcard-reading">{currentCardReading}</div>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="flashcard-script">{currentCard.word}</div>
                      {(promptMode === 'word-with-reading' || isFlipped || peekedReading) &&
                        currentCardReading && (
                          <div className="flashcard-reading">{currentCardReading}</div>
                        )}
                      {isFlipped && (
                        <div className="flashcard-answer-block">
                          <div className="flashcard-meaning-reveal">
                            {currentCard.meaning.trim() || 'No meaning saved yet'}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="flashcard-utility-row">
                  {!isFlipped &&
                    promptMode === 'script-only' &&
                    currentCardReading &&
                    !peekedReading && (
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                        onClick={() => {
                          setPeekedReading(true);
                          setCoachPose('study');
                          setCoachNote('Peeked reading! Easy rating is locked for this card.');
                        }}
                      >
                        <Eye size={14} />
                        Peek Reading
                      </button>
                    )}

                  {speechAvailable && (isFlipped || promptMode !== 'meaning-to-word') && (
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                      onClick={() => speakWord(currentCard.word, currentCardLang)}
                      title="Listen (shortcut: R)"
                    >
                      <Volume2 size={14} />
                      Listen (R)
                    </button>
                  )}
                </div>
              </div>

              {!isFlipped ? (
                <button
                  type="button"
                  className="btn-primary"
                  style={{ width: '100%' }}
                  onClick={() => {
                    setIsFlipped(true);
                  }}
                >
                  Show Answer (Space)
                </button>
              ) : (
                <div className="composer-stack" style={{ gap: 6 }}>
                  {peekedReading && (
                    <span className="soft-text" style={{ textAlign: 'center' }}>
                      You peeked at the reading — Easy is disabled for honest mastery tracking.
                    </span>
                  )}
                  <div className="anki-rating-grid" role="group" aria-label="Rate your recall">
                    <button
                      type="button"
                      className="anki-rate-btn tone-again"
                      onClick={() => void handleRateFlashcard('again')}
                    >
                      <span className="anki-rate-title">1 · Again</span>
                      <span className="anki-rate-sub">-50 XP · Repeat</span>
                    </button>
                    <button
                      type="button"
                      className="anki-rate-btn tone-hard"
                      onClick={() => void handleRateFlashcard('hard')}
                    >
                      <span className="anki-rate-title">2 · Hard</span>
                      <span className="anki-rate-sub">+25 XP · 12h</span>
                    </button>
                    <button
                      type="button"
                      className="anki-rate-btn tone-good"
                      onClick={() => void handleRateFlashcard('good')}
                    >
                      <span className="anki-rate-title">3 · Good</span>
                      <span className="anki-rate-sub">+50 XP · 1–3d</span>
                    </button>
                    <button
                      type="button"
                      className="anki-rate-btn tone-easy"
                      disabled={peekedReading}
                      onClick={() => void handleRateFlashcard('easy')}
                    >
                      <span className="anki-rate-title">4 · Easy</span>
                      <span className="anki-rate-sub">+1 Level · 4d+</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      ) : (
        <div className="card composer-stack">
          <div className="card-header-row" style={{ flexWrap: 'wrap' }}>
            <div className="filter-pills" role="group" aria-label="Match pair type">
              <button
                type="button"
                className={`filter-pill ${matchMode === 'reading-to-script' ? 'active' : ''}`}
                onClick={() => {
                  setMatchMode('reading-to-script');
                  resetMatchRound();
                }}
              >
                Reading ↔ Script
              </button>
              <button
                type="button"
                className={`filter-pill ${matchMode === 'word-to-meaning' ? 'active' : ''}`}
                onClick={() => {
                  setMatchMode('word-to-meaning');
                  resetMatchRound();
                }}
              >
                Word ↔ Meaning
              </button>
              <button
                type="button"
                className={`filter-pill ${matchMode === 'reading-to-meaning' ? 'active' : ''}`}
                onClick={() => {
                  setMatchMode('reading-to-meaning');
                  resetMatchRound();
                }}
              >
                Reading ↔ Meaning
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {combo >= 2 && (
                <span className="status-badge met">
                  <Flame size={12} />
                  {combo}x Combo
                </span>
              )}
              {speechAvailable && (
                <button
                  type="button"
                  className={`bank-mini-toggle ${autoSpeakMatch ? 'active' : ''}`}
                  aria-pressed={autoSpeakMatch}
                  onClick={() => setAutoSpeakMatch((v) => !v)}
                  title="Auto-pronounce matched words"
                >
                  {autoSpeakMatch ? <Volume2 size={13} /> : <VolumeX size={13} />}
                  Audio
                </button>
              )}
            </div>
          </div>

          {currentMatchRound.pairs.length < 2 ? (
            <div className="composer-stack" style={{ gap: 10 }}>
              <p className="muted-text" style={{ margin: 0 }}>
                Need at least 2 distinct words with{' '}
                {matchMode === 'reading-to-script'
                  ? 'readings (Pinyin/Romaji/Romanization)'
                  : matchMode === 'word-to-meaning'
                    ? 'meanings'
                    : 'both readings and meanings'}{' '}
                to build a Match Pairs round.
              </p>
              {matchMode !== 'word-to-meaning' && (
                <div>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      setMatchMode('word-to-meaning');
                      resetMatchRound();
                    }}
                  >
                    Try Word ↔ Meaning instead
                  </button>
                </div>
              )}
            </div>
          ) : roundResults ? (
            <div className="practice-summary-box">
              <ShelfPetSprites species={companionSpecies} pose="celebrate" size={56} />
              <h3 className="section-title" style={{ margin: 0 }}>
                Round Cleared!
              </h3>
              <p className="muted-text" style={{ margin: 0 }}>
                Best combo: <strong>{bestCombo}x</strong> • Matched{' '}
                <strong>{roundResults.length}</strong> pairs
              </p>

              <div className="match-results-list">
                {roundResults.map((res) => (
                  <div key={res.bankId} className="match-result-row">
                    <div className="vocab-word-line">
                      <span className="vocab-word">{res.word}</span>
                      {res.reading && <span className="vocab-reading">({res.reading})</span>}
                    </div>
                    <span
                      className={`mastery-pill ${
                        res.leveledUp
                          ? 'tone-high'
                          : res.xpApplied > 0
                            ? 'tone-mid'
                            : 'tone-low'
                      }`}
                    >
                      {res.leveledUp
                        ? `Level Up ${res.nextMastery}/5!`
                        : res.cappedToday
                          ? 'Daily cap'
                          : `${res.xpApplied >= 0 ? '+' : ''}${res.xpApplied} XP`}
                    </span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  const usedIds = currentMatchRound.pairs.map((p) => p.bankItem.id);
                  resetMatchRound(usedIds);
                }}
              >
                <RotateCcw size={15} />
                Next Round ({Math.min(5, scopedPool.length)} Pairs)
              </button>
            </div>
          ) : (
            <div className="composer-stack" style={{ gap: 10 }}>
              <div className="card-header-row">
                <span className="soft-text">
                  Tap one tile on the left and its match on the right (clean match = +35 XP).
                </span>
                <span className="soft-text" style={{ fontWeight: 700 }}>
                  {matchedBankIds.length}/{currentMatchRound.pairs.length} matched
                </span>
              </div>

              <div className="match-board">
                <div className="match-column" aria-label="Prompts">
                  {currentMatchRound.leftTiles.map((tile) => {
                    const isMatched = matchedBankIds.includes(tile.bankId);
                    const isSelected = selectedLeft?.id === tile.id;
                    const isWrong = wrongTileIds.includes(tile.id);

                    return (
                      <button
                        key={tile.id}
                        type="button"
                        disabled={isMatched}
                        className={`match-tile ${isSelected ? 'is-selected' : ''} ${
                          isMatched ? 'is-matched' : ''
                        } ${isWrong ? 'is-wrong' : ''}`}
                        onClick={() => handleSelectTile(tile)}
                      >
                        <span className="match-tile-text">{tile.text}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="match-column" aria-label="Targets">
                  {currentMatchRound.rightTiles.map((tile) => {
                    const isMatched = matchedBankIds.includes(tile.bankId);
                    const isSelected = selectedRight?.id === tile.id;
                    const isWrong = wrongTileIds.includes(tile.id);

                    return (
                      <button
                        key={tile.id}
                        type="button"
                        disabled={isMatched}
                        className={`match-tile ${
                          matchMode === 'reading-to-script' ? 'is-script-tile' : ''
                        } ${isSelected ? 'is-selected' : ''} ${isMatched ? 'is-matched' : ''} ${
                          isWrong ? 'is-wrong' : ''
                        }`}
                        onClick={() => handleSelectTile(tile)}
                      >
                        <span className="match-tile-text">{tile.text}</span>
                        {tile.subLabel && <span className="match-tile-sub">{tile.subLabel}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
