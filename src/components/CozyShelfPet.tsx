import { useCallback, useEffect, useRef, useState } from 'react';
import { Heart, Leaf, Sparkles, Volume2, X } from 'lucide-react';
import {
  COMPANION_SPECIES_OPTIONS,
  getAmbientLines,
  getCompanionPetReaction,
  getCompanionTreat,
  getLanguageCheer,
  pickMiniQuizWord,
  type CompanionPose,
  type CompanionPrefs,
  type CompanionReaction,
} from '../lib/companion';
import { formatLanguageName } from '../lib/phonetics';
import { isSpeechSupported, speakWord } from '../lib/speech';
import type { Language, StreakSummary, VocabBankItem } from '../types/journal';
import { ShelfPetSprites } from './ShelfPetSprites';

interface CozyShelfPetProps {
  prefs: CompanionPrefs;
  streak: StreakSummary;
  activeLanguage: Language | null;
  languages: Language[];
  vocabBank: VocabBankItem[];
  reaction: CompanionReaction | null;
  onClearReaction: () => void;
  onTriggerReaction?: (reaction: CompanionReaction) => void;
}

type PetBehavior = 'walk' | 'idle' | 'sit' | 'sleep';
type BubbleZone = 'left' | 'center' | 'right';

const WALK_POSES: readonly CompanionPose[] = ['walk-1', 'walk-2', 'walk-3', 'walk-4'];
const MIN_X_PCT = 10;
const MAX_X_PCT = 88;
const WALK_SPEED_PCT_PER_SEC = 8.5;
const IDLE_SLEEP_MS = 35000;
const AMBIENT_ROTATE_MS = 12000;

function zoneFromXPct(xPct: number): BubbleZone {
  if (xPct < 24) return 'left';
  if (xPct > 72) return 'right';
  return 'center';
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export function CozyShelfPet({
  prefs,
  streak,
  activeLanguage,
  languages,
  vocabBank,
  reaction,
  onClearReaction,
  onTriggerReaction,
}: CozyShelfPetProps) {
  const [behavior, setBehavior] = useState<PetBehavior>('walk');
  const [facingRight, setFacingRight] = useState(false);
  const [bubbleZone, setBubbleZone] = useState<BubbleZone>('right');
  const [walkFrame, setWalkFrame] = useState<0 | 1 | 2 | 3>(0);
  const [isBlinking, setIsBlinking] = useState(false);
  const [tailWag, setTailWag] = useState(false);
  const [ambientIndex, setAmbientIndex] = useState(0);

  const [popoverOpen, setPopoverOpen] = useState(false);
  const [quizWord, setQuizWord] = useState<VocabBankItem | null>(null);
  const [meaningRevealed, setMeaningRevealed] = useState(false);
  const [quizFeedback, setQuizFeedback] = useState<string | null>(null);

  const prefersReducedMotion = usePrefersReducedMotion();
  const isFloating = prefs.placement === 'floating';
  const effectiveBehavior: PetBehavior = isFloating && behavior === 'walk' ? 'idle' : behavior;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const actorRef = useRef<HTMLDivElement | null>(null);
  const xPctRef = useRef(76);
  const dirRef = useRef<1 | -1>(-1);
  const lastActivityRef = useRef<number>(0);

  const setActorEl = useCallback(
    (el: HTMLDivElement | null) => {
      actorRef.current = el;
      if (el) {
        el.style.left = prefs.mode === 'rest' ? '82%' : `${xPctRef.current.toFixed(3)}%`;
      }
    },
    [prefs.mode]
  );

  // Track user pointer/keyboard activity to wake pet or sleep after 35s idle
  useEffect(() => {
    lastActivityRef.current = Date.now();
    const markActive = () => {
      lastActivityRef.current = Date.now();
      setBehavior((prev) => (prev === 'sleep' ? 'idle' : prev));
    };

    window.addEventListener('pointerdown', markActive, { passive: true });
    window.addEventListener('keydown', markActive, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', markActive);
      window.removeEventListener('keydown', markActive);
    };
  }, []);

  // Autonomous behavior state machine
  // Floating mode alternates idle <-> sit (and sleeps on idle timeout).
  // Shelf mode alternates walk -> idle/sit -> walk (and sleeps on idle timeout).
  useEffect(() => {
    if (
      prefs.mode !== 'active' ||
      prefersReducedMotion ||
      popoverOpen ||
      Boolean(reaction?.pose)
    ) {
      return;
    }

    let phaseTimer: number | null = null;

    const scheduleNextPhase = (current: PetBehavior) => {
      if (current === 'sleep') return;

      const delayMs = isFloating
        ? 4000 + Math.random() * 3000
        : current === 'walk'
          ? 3200 + Math.random() * 3300
          : current === 'sit'
            ? 3500 + Math.random() * 2000
            : 2000 + Math.random() * 1800;

      phaseTimer = window.setTimeout(() => {
        const idleMs = Date.now() - lastActivityRef.current;
        if (idleMs > IDLE_SLEEP_MS) {
          setBehavior('sleep');
          return;
        }

        if (isFloating) {
          const next: PetBehavior = current === 'idle' ? 'sit' : 'idle';
          setBehavior(next);
          scheduleNextPhase(next);
          return;
        }

        if (current === 'walk') {
          const next: PetBehavior = Math.random() < 0.45 ? 'sit' : 'idle';
          setBehavior(next);
          scheduleNextPhase(next);
        } else {
          if (Math.random() < 0.35) {
            const nextDir: 1 | -1 = dirRef.current === 1 ? -1 : 1;
            dirRef.current = nextDir;
            setFacingRight(nextDir === 1);
          }
          setBehavior('walk');
          scheduleNextPhase('walk');
        }
      }, delayMs);
    };

    scheduleNextPhase(effectiveBehavior);

    const idleCheck = window.setInterval(() => {
      if (Date.now() - lastActivityRef.current > IDLE_SLEEP_MS) {
        setBehavior('sleep');
      }
    }, 2000);

    return () => {
      if (phaseTimer !== null) window.clearTimeout(phaseTimer);
      window.clearInterval(idleCheck);
    };
  }, [
    prefs.mode,
    isFloating,
    prefersReducedMotion,
    popoverOpen,
    reaction?.pose,
    effectiveBehavior,
  ]);

  // 60fps smooth horizontal glide during shelf walk
  useEffect(() => {
    if (
      isFloating ||
      prefs.mode !== 'active' ||
      effectiveBehavior !== 'walk' ||
      prefersReducedMotion ||
      popoverOpen ||
      Boolean(reaction?.pose)
    ) {
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      let nextX = xPctRef.current + dirRef.current * WALK_SPEED_PCT_PER_SEC * dt;
      if (nextX <= MIN_X_PCT) {
        nextX = MIN_X_PCT;
        if (dirRef.current !== 1) {
          dirRef.current = 1;
          setFacingRight(true);
        }
      } else if (nextX >= MAX_X_PCT) {
        nextX = MAX_X_PCT;
        if (dirRef.current !== -1) {
          dirRef.current = -1;
          setFacingRight(false);
        }
      }

      xPctRef.current = nextX;
      if (actorRef.current) {
        actorRef.current.style.left = `${nextX.toFixed(3)}%`;
      }

      const nextZone = zoneFromXPct(nextX);
      setBubbleZone((prev) => (prev === nextZone ? prev : nextZone));

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    isFloating,
    prefs.mode,
    effectiveBehavior,
    prefersReducedMotion,
    popoverOpen,
    reaction?.pose,
  ]);

  // Crisp 150ms walk-cycle sprite frames (shelf walking only)
  useEffect(() => {
    if (
      isFloating ||
      prefs.mode !== 'active' ||
      effectiveBehavior !== 'walk' ||
      prefersReducedMotion ||
      popoverOpen ||
      Boolean(reaction?.pose)
    ) {
      return;
    }

    const frameTimer = window.setInterval(() => {
      setWalkFrame((prev) => ((prev + 1) % 4) as 0 | 1 | 2 | 3);
    }, 150);

    return () => window.clearInterval(frameTimer);
  }, [
    isFloating,
    prefs.mode,
    effectiveBehavior,
    prefersReducedMotion,
    popoverOpen,
    reaction?.pose,
  ]);

  // Lively tail-wagging when perched idle or sitting
  useEffect(() => {
    if (
      prefs.mode !== 'active' ||
      (effectiveBehavior !== 'idle' && effectiveBehavior !== 'sit') ||
      prefersReducedMotion ||
      popoverOpen ||
      Boolean(reaction?.pose)
    ) {
      return;
    }

    const wagTimer = window.setInterval(() => {
      setTailWag((prev) => !prev);
    }, 540);

    return () => window.clearInterval(wagTimer);
  }, [prefs.mode, effectiveBehavior, prefersReducedMotion, popoverOpen, reaction?.pose]);

  // Gentle blinking while standing idle
  useEffect(() => {
    if (
      prefs.mode !== 'active' ||
      effectiveBehavior !== 'idle' ||
      prefersReducedMotion ||
      popoverOpen ||
      Boolean(reaction?.pose)
    ) {
      return;
    }

    let closeTimer: number | null = null;
    const blinkInterval = window.setInterval(() => {
      setIsBlinking(true);
      closeTimer = window.setTimeout(() => {
        setIsBlinking(false);
      }, 160);
    }, 2800);

    return () => {
      window.clearInterval(blinkInterval);
      if (closeTimer !== null) window.clearTimeout(closeTimer);
    };
  }, [prefs.mode, effectiveBehavior, prefersReducedMotion, popoverOpen, reaction?.pose]);

  // Rotate the always-on floating speech bubble lines
  useEffect(() => {
    if (!isFloating || prefs.mode === 'hidden') return;
    const rotateTimer = window.setInterval(() => {
      setAmbientIndex((prev) => prev + 1);
    }, AMBIENT_ROTATE_MS);
    return () => window.clearInterval(rotateTimer);
  }, [isFloating, prefs.mode]);

  // Clear transient reaction bubble/pose after its duration
  useEffect(() => {
    if (!reaction) return;
    const timer = window.setTimeout(onClearReaction, reaction.durationMs);
    return () => window.clearTimeout(timer);
  }, [reaction, onClearReaction]);

  // Close popover on Escape or outside click
  useEffect(() => {
    if (!popoverOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPopoverOpen(false);
      }
    };
    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setPopoverOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [popoverOpen]);

  if (prefs.mode === 'hidden') {
    return null;
  }

  let effectivePose: CompanionPose;
  if (reaction?.pose) {
    effectivePose = reaction.pose;
  } else if (popoverOpen) {
    effectivePose = 'idle';
  } else if (prefs.mode === 'rest') {
    effectivePose = 'sleep';
  } else if (prefersReducedMotion) {
    effectivePose = effectiveBehavior === 'sleep' ? 'sleep' : 'idle';
  } else if (effectiveBehavior === 'sleep') {
    effectivePose = 'sleep';
  } else if (effectiveBehavior === 'sit') {
    effectivePose = tailWag ? 'sit-wag' : 'sit';
  } else if (effectiveBehavior === 'idle') {
    effectivePose = isBlinking ? 'idle-blink' : tailWag ? 'idle-wag' : 'idle';
  } else {
    effectivePose = WALK_POSES[walkFrame];
  }

  const ambientLines = getAmbientLines({
    language: activeLanguage,
    streak,
    sleeping: effectivePose === 'sleep',
  });
  const ambientText = ambientLines[ambientIndex % ambientLines.length];
  const floatingBubbleText = reaction?.text ?? ambientText;

  const speciesLabel =
    COMPANION_SPECIES_OPTIONS.find((s) => s.value === prefs.species)?.label ?? 'Study Buddy';
  const treat = getCompanionTreat(prefs.species);

  const remainingToday = Math.max(0, streak.daily_target - streak.today_vocab_total);
  const statusLine = streak.completed_today
    ? 'Flame is safe today!'
    : `${remainingToday} more vocab to reach today's goal!`;

  const quizLang = quizWord
    ? languages.find((l) => l.id === quizWord.language_id) ?? activeLanguage
    : activeLanguage;

  const bubbleAlignClass =
    isFloating || prefs.mode === 'rest'
      ? 'align-right'
      : bubbleZone === 'left'
        ? 'align-left'
        : bubbleZone === 'right'
          ? 'align-right'
          : 'align-center';

  const handleTogglePopover = () => {
    lastActivityRef.current = Date.now();
    setBehavior('idle');

    if (popoverOpen) {
      setPopoverOpen(false);
      return;
    }

    const picked = pickMiniQuizWord(vocabBank, activeLanguage?.id ?? null, quizWord?.id);
    setQuizWord(picked);
    setMeaningRevealed(false);
    setQuizFeedback(null);
    setPopoverOpen(true);
  };

  const handleNextQuizWord = () => {
    const picked = pickMiniQuizWord(vocabBank, activeLanguage?.id ?? null, quizWord?.id);
    setQuizWord(picked);
    setMeaningRevealed(false);
    setQuizFeedback(null);
  };

  const handlePetAction = () => {
    lastActivityRef.current = Date.now();
    setBehavior('idle');
    setPopoverOpen(false);
    onTriggerReaction?.({
      id: Date.now(),
      text: getCompanionPetReaction(prefs.species),
      pose: 'celebrate',
      durationMs: 3200,
    });
  };

  const handleFeedTreat = () => {
    lastActivityRef.current = Date.now();
    setBehavior('idle');
    setPopoverOpen(false);
    onTriggerReaction?.({
      id: Date.now(),
      text: treat.reactionText,
      pose: 'celebrate',
      durationMs: 3400,
    });
  };

  return (
    <div ref={containerRef} className={`shelf-pet-root ${isFloating ? 'is-floating' : ''}`}>
      {isFloating ? (
        <div className="floating-pet-stage">
          {!popoverOpen && (
            <div
              key={floatingBubbleText}
              className={`shelf-pet-bubble is-ambient ${bubbleAlignClass}`}
              role={reaction?.text ? 'status' : undefined}
            >
              {floatingBubbleText}
            </div>
          )}

          <button
            type="button"
            className={`shelf-pet-btn ${effectivePose === 'celebrate' ? 'is-celebrating' : ''}`}
            onClick={handleTogglePopover}
            aria-expanded={popoverOpen}
            aria-label={`${speciesLabel} study companion — click to pet, feed, or practice`}
            title={`${speciesLabel} — click to interact or quiz`}
          >
            <ShelfPetSprites
              species={prefs.species}
              pose={effectivePose}
              size={78}
              flipX={false}
            />
          </button>

          <div className="floating-pet-perch" aria-hidden="true" />
        </div>
      ) : (
        <div className="shelf-pet-track">
          <div
            ref={setActorEl}
            className="shelf-pet-actor-wrap"
            style={prefs.mode === 'rest' ? { left: '82%' } : undefined}
          >
            {reaction?.text && !popoverOpen && (
              <div className={`shelf-pet-bubble ${bubbleAlignClass}`} role="status">
                {reaction.text}
              </div>
            )}

            <button
              type="button"
              className={`shelf-pet-btn ${effectivePose === 'celebrate' ? 'is-celebrating' : ''}`}
              onClick={handleTogglePopover}
              aria-expanded={popoverOpen}
              aria-label={`${speciesLabel} study companion — click to pet, feed, or practice`}
              title={`${speciesLabel} — click to interact or quiz`}
            >
              <ShelfPetSprites
                species={prefs.species}
                pose={effectivePose}
                size={52}
                flipX={prefs.mode === 'active' && facingRight && effectivePose !== 'study'}
              />
            </button>
          </div>
        </div>
      )}

      {popoverOpen && (
        <div
          className={`shelf-pet-quiz-popover ${isFloating ? 'is-floating' : ''}`}
          role="dialog"
          aria-label="Study companion menu"
        >
          <div className="shelf-pet-popover-top">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sparkles size={14} color="var(--yellow-deep)" />
              <span className="shelf-pet-popover-name">{speciesLabel}</span>
              <span className="soft-text">• {getLanguageCheer(activeLanguage)}</span>
            </div>
            <button
              type="button"
              className="btn-icon"
              aria-label="Close companion card"
              onClick={() => setPopoverOpen(false)}
            >
              <X size={14} />
            </button>
          </div>

          <p className="soft-text" style={{ margin: '0 0 8px' }}>
            {statusLine}
          </p>

          <div className="shelf-pet-care-bar">
            <button type="button" className="shelf-pet-care-btn" onClick={handlePetAction}>
              <Heart size={13} />
              Pet
            </button>
            <button type="button" className="shelf-pet-care-btn" onClick={handleFeedTreat}>
              <Leaf size={13} />
              {treat.label}
            </button>
          </div>

          {quizWord ? (
            <div className="shelf-pet-quiz-box">
              <div className="shelf-pet-quiz-header">
                <span className="soft-text" style={{ fontWeight: 700 }}>
                  Quick Recall {quizLang ? `(${formatLanguageName(quizLang)})` : ''}
                </span>
                {isSpeechSupported() && (
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => speakWord(quizWord.word, quizLang)}
                    title={`Listen to ${quizWord.word}`}
                    aria-label={`Listen to ${quizWord.word}`}
                  >
                    <Volume2 size={14} />
                  </button>
                )}
              </div>

              <div className="shelf-pet-quiz-word">
                <strong>{quizWord.word}</strong>
                {quizWord.reading && <span className="vocab-reading">({quizWord.reading})</span>}
              </div>

              {meaningRevealed ? (
                <div className="composer-stack" style={{ gap: 8 }}>
                  <div className="shelf-pet-quiz-meaning">{quizWord.meaning}</div>
                  {quizFeedback ? (
                    <div className="shelf-pet-quiz-actions">
                      <span className="soft-text" style={{ fontWeight: 700, color: 'var(--ink)' }}>
                        {quizFeedback}
                      </span>
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ padding: '4px 10px', fontSize: '0.76rem' }}
                        onClick={handleNextQuizWord}
                      >
                        Next word
                      </button>
                    </div>
                  ) : (
                    <div className="shelf-pet-quiz-actions">
                      <button
                        type="button"
                        className="meaning-use-btn"
                        onClick={() => setQuizFeedback('Nice memory! Keep it up!')}
                      >
                        Got it!
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ padding: '4px 10px', fontSize: '0.76rem' }}
                        onClick={() => setQuizFeedback('Good catch — review it today!')}
                      >
                        Still learning
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="shelf-pet-quiz-actions">
                  <button
                    type="button"
                    className="meaning-use-btn"
                    onClick={() => setMeaningRevealed(true)}
                  >
                    Show meaning
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    style={{ padding: '4px 10px', fontSize: '0.76rem' }}
                    onClick={handleNextQuizWord}
                  >
                    Next word
                  </button>
                </div>
              )}
            </div>
          ) : (
            <p className="muted-text" style={{ margin: 0, fontSize: '0.82rem' }}>
              Add words with meanings to your Vocab Bank and click me anytime for a 1-word recall check!
            </p>
          )}
        </div>
      )}
    </div>
  );
}
