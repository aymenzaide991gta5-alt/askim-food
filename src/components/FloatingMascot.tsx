import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  MascotFx,
  MascotMood,
  SECRET_RECIPE_PUNCHLINE,
  SECRET_RECIPE_SETUP,
  pickRandomPhrase,
} from '../data/mascotPhrases';
import { MascotEvent, buildMascotReaction } from '../data/mascotReactions';

type DockSide = 'left' | 'right';

interface FloatingParticle {
  id: number;
  emoji: string;
  tx: number;
  rot: number;
}

interface FallingFry {
  id: number;
  leftPx: number;
  fx: number;
  frot: number;
  delay: number;
  width: number;
  height: number;
}

export interface FloatingMascotProps {
  cartCount?: number;
  mascotEvent?: MascotEvent | null;
}

const EDGE_MARGIN = 14;
const IDLE_TIMEOUT_MS = 50_000;
const BRIEF_NAP_WAKE_MS = 5_500;
const BUBBLE_DURATION_MS = 4_200;
const HOVER_COOLDOWN_MS = 16_000;

export function FloatingMascot({ cartCount = 0, mascotEvent = null }: FloatingMascotProps) {
  const [minimized, setMinimized] = useState(false);
  const [side, setSide] = useState<DockSide>('right');
  const [posY, setPosY] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.max(120, window.innerHeight - 170) : 520
  );
  const [dragging, setDragging] = useState(false);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [scrollBounce, setScrollBounce] = useState(0);

  const [mood, setMood] = useState<MascotMood>('idle');
  const [activeFx, setActiveFx] = useState<MascotFx | null>(null);
  const [waking, setWaking] = useState(false);
  const [bubbleText, setBubbleText] = useState<string | null>(null);
  const [particles, setParticles] = useState<FloatingParticle[]>([]);
  const [fries, setFries] = useState<FallingFry[]>([]);

  const bubbleTimerRef = useRef<number | null>(null);
  const moodTimerRef = useRef<number | null>(null);
  const fxTimerRef = useRef<number | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const randomTimerRef = useRef<number | null>(null);
  const lastTextRef = useRef<string | undefined>(undefined);
  const lastHoverGreetRef = useRef<number>(0);
  const awaitingRecipePunchlineRef = useRef<boolean>(false);
  const particleIdRef = useRef(0);
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const lastScrollYRef = useRef(typeof window !== 'undefined' ? window.scrollY : 0);
  const scrollTimerRef = useRef<number | null>(null);
  const mascotBtnRef = useRef<HTMLDivElement | null>(null);
  const isSleepingRef = useRef(false);
  const cartCountRef = useRef(cartCount);

  useEffect(() => {
    cartCountRef.current = cartCount;
  }, [cartCount]);

  const getSize = () => (typeof window !== 'undefined' && window.innerWidth < 640 ? 58 : 65);

  const spawnParticles = useCallback((emojis: string[]) => {
    if (emojis.length === 0) return;
    const count = emojis.length;
    const batch = emojis.map((emoji, idx) => ({
      id: ++particleIdRef.current,
      emoji,
      tx: (idx - (count - 1) / 2) * 20 + (Math.random() * 8 - 4),
      rot: (Math.random() - 0.5) * 44,
    }));
    setParticles((prev) => [...prev.slice(-6), ...batch]);
    window.setTimeout(() => {
      const ids = new Set(batch.map((p) => p.id));
      setParticles((prev) => prev.filter((p) => !ids.has(p.id)));
    }, 1800);
  }, []);

  const spawnFallingFries = useCallback(() => {
    const batch: FallingFry[] = Array.from({ length: 5 }, (_, idx) => ({
      id: ++particleIdRef.current,
      leftPx: 14 + idx * 9 + (Math.random() * 4 - 2),
      fx: (idx - 2) * 16 + (Math.random() * 10 - 5),
      frot: (idx % 2 === 0 ? 1 : -1) * (160 + Math.random() * 160),
      delay: idx * 0.08,
      width: 6,
      height: 18 + Math.round(Math.random() * 8),
    }));
    setFries(batch);
    window.setTimeout(() => {
      const ids = new Set(batch.map((f) => f.id));
      setFries((prev) => prev.filter((f) => !ids.has(f.id)));
    }, 1900);
  }, []);

  const clearTimers = () => {
    if (bubbleTimerRef.current !== null) window.clearTimeout(bubbleTimerRef.current);
    if (moodTimerRef.current !== null) window.clearTimeout(moodTimerRef.current);
    if (fxTimerRef.current !== null) window.clearTimeout(fxTimerRef.current);
  };

  const resetIdleTimer = useCallback(() => {
    if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
    idleTimerRef.current = window.setTimeout(() => {
      if (dragging || minimized) return;
      const p = pickRandomPhrase('onIdle', lastTextRef.current);
      lastTextRef.current = p.text;
      awaitingRecipePunchlineRef.current = false;
      isSleepingRef.current = true;
      setMood(p.anim === 'wave' ? 'wave' : 'sleep');
      setActiveFx(p.fx ?? null);
      setBubbleText(p.text);
      if (p.particles?.length) spawnParticles(p.particles);

      if (bubbleTimerRef.current !== null) window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = window.setTimeout(() => {
        setBubbleText(null);
      }, BUBBLE_DURATION_MS);

      if (fxTimerRef.current !== null) window.clearTimeout(fxTimerRef.current);
      fxTimerRef.current = window.setTimeout(() => {
        setActiveFx(null);
      }, BUBBLE_DURATION_MS);

      // Auto-wake after a brief cute nap so the mascot stays lively and keeps rotating all 100 phrases
      moodTimerRef.current = window.setTimeout(() => {
        isSleepingRef.current = false;
        setMood('idle');
      }, BRIEF_NAP_WAKE_MS);
    }, IDLE_TIMEOUT_MS);
  }, [dragging, minimized, spawnParticles]);

  const showBubble = useCallback(
    (
      text: string,
      nextMood: MascotMood,
      fx: MascotFx | null,
      customParticles?: string[],
      keepAlive = true
    ) => {
      clearTimers();
      isSleepingRef.current = false;
      setMood(nextMood);
      setActiveFx(fx);
      setBubbleText(text);

      if (fx === 'drop-fries') {
        spawnFallingFries();
      }

      if (customParticles && customParticles.length > 0) {
        spawnParticles(customParticles);
      } else if (fx === 'love' || nextMood === 'love') {
        spawnParticles(['❤️', '🌹', '💛', '🌹', '❤️']);
      }

      bubbleTimerRef.current = window.setTimeout(() => {
        setBubbleText(null);
      }, BUBBLE_DURATION_MS);

      const moodDuration =
        fx === 'melt-cheese' ? 3500 : fx === 'dizzy-stars' ? 2800 : Math.max(1900, BUBBLE_DURATION_MS - 300);

      moodTimerRef.current = window.setTimeout(() => {
        setMood('idle');
      }, moodDuration);

      fxTimerRef.current = window.setTimeout(() => {
        setActiveFx(null);
      }, moodDuration + 200);

      if (keepAlive) resetIdleTimer();
    },
    [resetIdleTimer, spawnFallingFries, spawnParticles]
  );

  const speak = useCallback(
    (category: 'onClick' | 'onLoad' | 'randomTalk', keepAlive = true) => {
      // Handle 2-step Secret Recipe Joke punchline on the very next intentional click
      if (category === 'onClick' && awaitingRecipePunchlineRef.current) {
        awaitingRecipePunchlineRef.current = false;
        lastTextRef.current = SECRET_RECIPE_PUNCHLINE;
        showBubble(SECRET_RECIPE_PUNCHLINE, 'laugh', 'laugh', ['😉', '🤫', '😂'], keepAlive);
        return;
      }

      const phrase = pickRandomPhrase(
        category,
        lastTextRef.current,
        category === 'randomTalk' ? cartCountRef.current : undefined
      );
      lastTextRef.current = phrase.text;

      if (phrase.fx === 'secret-recipe' && phrase.setupText) {
        awaitingRecipePunchlineRef.current = true;
        showBubble(phrase.setupText || SECRET_RECIPE_SETUP, 'wink', 'secret-recipe', ['🤫', '😉'], keepAlive);
        return;
      }

      showBubble(phrase.text, phrase.anim, phrase.fx ?? null, phrase.particles, keepAlive);
    },
    [showBubble]
  );

  // Welcome greeting on load
  useEffect(() => {
    const greetTimer = window.setTimeout(() => {
      speak('onLoad', true);
    }, 1400);
    return () => window.clearTimeout(greetTimer);
  }, [speak]);

  // Smart dynamic reactions for dice random picker, adding a named meal, and opening the cart
  const lastEventSeqRef = useRef<number | null>(null);
  useEffect(() => {
    if (!mascotEvent || mascotEvent.seq === lastEventSeqRef.current) return;
    lastEventSeqRef.current = mascotEvent.seq;
    if (minimized) setMinimized(false);
    awaitingRecipePunchlineRef.current = false;
    const reaction = buildMascotReaction(mascotEvent);
    lastTextRef.current = reaction.text;
    showBubble(reaction.text, reaction.anim, reaction.fx ?? null, reaction.particles, true);
  }, [mascotEvent, minimized, showBubble]);

  // Autonomous lively random talk every 7.5–10.5s (keeps cycling through all 50 randomTalk phrases)
  useEffect(() => {
    let active = true;
    function scheduleNext() {
      const delay = 7_500 + Math.random() * 3_000;
      randomTimerRef.current = window.setTimeout(() => {
        if (!active) return;
        if (!minimized && !isSleepingRef.current && !dragging) {
          speak('randomTalk', false);
        }
        scheduleNext();
      }, delay);
    }
    scheduleNext();
    return () => {
      active = false;
      if (randomTimerRef.current !== null) window.clearTimeout(randomTimerRef.current);
    };
  }, [dragging, minimized, speak]);

  // Keep docked within viewport height on resize
  useEffect(() => {
    const onResize = () => {
      const size = getSize();
      setPosY((prev) => Math.max(80, Math.min(window.innerHeight - size - 24, prev)));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Scroll reaction with springy tilt & momentum
  useEffect(() => {
    const onScroll = () => {
      const curY = window.scrollY;
      const delta = curY - lastScrollYRef.current;
      lastScrollYRef.current = curY;
      const clamped = Math.max(-14, Math.min(14, delta * 0.35));
      setScrollBounce(clamped);
      if (scrollTimerRef.current !== null) window.clearTimeout(scrollTimerRef.current);
      scrollTimerRef.current = window.setTimeout(() => {
        setScrollBounce(0);
      }, 180);
      resetIdleTimer();
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (scrollTimerRef.current !== null) window.clearTimeout(scrollTimerRef.current);
    };
  }, [resetIdleTimer]);

  // Clean timers on unmount
  useEffect(() => {
    return () => {
      clearTimers();
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      if (randomTimerRef.current !== null) window.clearTimeout(randomTimerRef.current);
    };
  }, []);

  function getDockedX(targetSide: DockSide): number {
    const size = getSize();
    return targetSide === 'left' ? EDGE_MARGIN : window.innerWidth - size - EDGE_MARGIN;
  }

  function startDrag(clientX: number, clientY: number) {
    const curX = getDockedX(side);
    dragStartRef.current = {
      pointerX: clientX,
      pointerY: clientY,
      startX: curX,
      startY: posY,
      moved: false,
    };
    setDragging(true);
    setDragPos({ x: curX, y: posY });
  }

  function moveDrag(clientX: number, clientY: number) {
    const start = dragStartRef.current;
    if (!start) return;
    const dx = clientX - start.pointerX;
    const dy = clientY - start.pointerY;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
      start.moved = true;
    }
    if (!start.moved) return;
    const size = getSize();
    const nx = Math.max(4, Math.min(window.innerWidth - size - 4, start.startX + dx));
    const ny = Math.max(68, Math.min(window.innerHeight - size - 12, start.startY + dy));
    setDragPos({ x: nx, y: ny });
  }

  function endDrag() {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    setDragging(false);

    if (!start) return;

    if (start.moved && dragPos) {
      const size = getSize();
      const centerX = dragPos.x + size / 2;
      const nextSide: DockSide = centerX < window.innerWidth / 2 ? 'left' : 'right';
      setSide(nextSide);
      setPosY(Math.max(76, Math.min(window.innerHeight - size - 20, dragPos.y)));
      setDragPos(null);
      resetIdleTimer();
    } else {
      setDragPos(null);
      if (isSleepingRef.current) {
        isSleepingRef.current = false;
        setWaking(true);
        window.setTimeout(() => setWaking(false), 580);
      }
      speak('onClick', true);
    }
  }

  function handleMouseEnter() {
    if (dragging || minimized || isSleepingRef.current || bubbleText) return;
    const now = Date.now();
    if (now - lastHoverGreetRef.current < HOVER_COOLDOWN_MS) return;
    lastHoverGreetRef.current = now;
    speak('onLoad', true);
  }

  // Global mouse/touch listeners only while actively dragging
  useEffect(() => {
    if (!dragging) return;
    const onMouseMove = (e: MouseEvent) => moveDrag(e.clientX, e.clientY);
    const onMouseUp = () => endDrag();
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) {
        if (dragStartRef.current?.moved) e.preventDefault();
        moveDrag(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onTouchEnd = () => endDrag();

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  });

  if (minimized) {
    return (
      <button
        type="button"
        onClick={() => {
          setMinimized(false);
          speak('onLoad', true);
        }}
        aria-label="إظهار مساعد أشكيم فود"
        style={{
          top: `${Math.min(
            Math.max(120, posY),
            (typeof window !== 'undefined' ? window.innerHeight : 700) - 80
          )}px`,
          [side]: 0,
        }}
        className={`fixed z-40 flex h-12 w-7 items-center justify-center bg-[#f7e300] text-[#0a0a0a] shadow-lg transition-transform hover:scale-105 cursor-pointer ${
          side === 'right' ? 'rounded-r-xl' : 'rounded-l-xl'
        }`}
      >
        {side === 'right' ? (
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        ) : (
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    );
  }

  const currentLeft = dragging && dragPos ? dragPos.x : undefined;
  const currentTop = dragging && dragPos ? dragPos.y : posY;

  const wrapperStyle: React.CSSProperties =
    dragging && dragPos
      ? {
          left: `${currentLeft}px`,
          top: `${currentTop}px`,
          right: 'auto',
          transition: 'none',
        }
      : {
          [side]: `${EDGE_MARGIN}px`,
          top: `${posY}px`,
          transform: `translateY(${scrollBounce}px) rotate(${scrollBounce * 0.9}deg)`,
          transition:
            'top 320ms cubic-bezier(0.16, 1, 0.3, 1), left 320ms cubic-bezier(0.16, 1, 0.3, 1), right 320ms cubic-bezier(0.16, 1, 0.3, 1), transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
        };

  const animClass = waking
    ? 'mascot-anim-wake'
    : mood === 'melt'
      ? 'mascot-anim-melt'
      : mood === 'dizzy'
        ? 'mascot-anim-dizzy'
        : mood === 'zap'
          ? 'mascot-anim-zap'
          : mood === 'wave'
            ? 'mascot-anim-wave'
            : mood === 'sparkle'
              ? 'mascot-anim-sparkle'
              : mood === 'wink'
                ? 'mascot-anim-wink'
                : mood === 'laugh'
                  ? 'mascot-anim-laugh'
                  : mood === 'tickle'
                    ? 'mascot-anim-tickle'
                    : mood === 'sleep'
                      ? 'mascot-anim-sleep'
                      : mood === 'love'
                        ? 'mascot-anim-love'
                        : mood === 'cry'
                          ? 'mascot-anim-cry'
                          : mood === 'talk'
                            ? 'mascot-anim-talk'
                            : 'mascot-anim-idle';

  const isSpeaking = Boolean(bubbleText) && mood !== 'sleep';
  const bubbleOnLeft = side === 'right';
  const isYawning = mood === 'sleep' && activeFx === 'yawn';

  return (
    <div
      ref={mascotBtnRef}
      style={wrapperStyle}
      className="fixed z-40 select-none touch-none group"
      data-testid="floating-mascot"
      data-mood={mood}
      data-fx={activeFx ?? ''}
    >
      {/* Smart-flipped Speech Bubble (outer wrapper stays vertically centered so centerDiffPx === 0) */}
      {bubbleText && (
        <div
          role="status"
          aria-live="polite"
          dir="rtl"
          data-testid="mascot-bubble"
          className={`pointer-events-none absolute top-1/2 -translate-y-1/2 w-max max-w-[225px] sm:max-w-[260px] ${
            bubbleOnLeft ? 'right-[72px] sm:right-[80px]' : 'left-[72px] sm:left-[80px]'
          }`}
        >
          <div className="bubble-enter relative rounded-2xl border border-[#f7e300]/75 bg-[#141414]/95 px-3.5 py-2.5 text-xs sm:text-sm font-bold leading-relaxed text-white shadow-2xl backdrop-blur-md">
            {bubbleText}
            {/* Tail pointing toward mascot */}
            <span
              aria-hidden="true"
              className={`absolute top-1/2 -translate-y-1/2 h-3 w-3 rotate-45 bg-[#141414] border-[#f7e300]/75 ${
                bubbleOnLeft
                  ? '-right-[7px] border-t border-r'
                  : '-left-[7px] border-b border-l'
              }`}
            />
          </div>
        </div>
      )}

      {/* Floating Mood & Word-Specific Emoji Particles */}
      {particles.map((p) => (
        <span
          key={p.id}
          aria-hidden="true"
          style={
            {
              '--tx': `${p.tx}px`,
              '--rot': `${p.rot}deg`,
              left: '50%',
              top: '0px',
            } as React.CSSProperties
          }
          className="mascot-particle pointer-events-none absolute text-lg"
        >
          {p.emoji}
        </span>
      ))}

      {/* Orbiting dizzy stars when activeFx === 'dizzy-stars' */}
      {activeFx === 'dizzy-stars' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        >
          <span className="mascot-orbit-star absolute -ml-2 -mt-2 text-sm">⭐</span>
          <span
            className="mascot-orbit-star absolute -ml-2 -mt-2 text-sm"
            style={{ animationDelay: '-0.36s' }}
          >
            💫
          </span>
          <span
            className="mascot-orbit-star absolute -ml-2 -mt-2 text-xs"
            style={{ animationDelay: '-0.72s' }}
          >
            ✨
          </span>
        </div>
      )}

      {/* Falling golden fries physically dropping from the mascot */}
      {fries.map((fry) => (
        <svg
          key={fry.id}
          aria-hidden="true"
          viewBox="0 0 8 24"
          style={
            {
              left: `${fry.leftPx}px`,
              top: '44px',
              width: `${fry.width}px`,
              height: `${fry.height}px`,
              animationDelay: `${fry.delay}s`,
              '--fx': `${fry.fx}px`,
              '--frot': `${fry.frot}deg`,
            } as React.CSSProperties
          }
          className="mascot-fry-drop pointer-events-none absolute z-0 drop-shadow-md"
        >
          <rect x="0.5" y="0.5" width="7" height="23" rx="2" fill="#facc15" stroke="#b45309" strokeWidth="1" />
          <line x1="2.4" y1="3" x2="2.4" y2="20" stroke="#fef08a" strokeWidth="1" strokeLinecap="round" />
        </svg>
      ))}

      {/* Dripping yellow cheese strands while melting */}
      {activeFx === 'melt-cheese' && (
        <svg
          aria-hidden="true"
          viewBox="0 0 64 34"
          className="pointer-events-none absolute left-0 right-0 -bottom-5 z-0 h-8 w-full overflow-visible"
        >
          <path
            className="mascot-cheese-strand"
            d="M14 0 C14 14 11 20 15 24 C19 20 18 14 18 0 Z"
            fill="#f7e300"
          />
          <path
            className="mascot-cheese-strand"
            style={{ animationDelay: '0.18s' }}
            d="M27 0 C27 18 24 28 31 32 C37 28 35 18 35 0 Z"
            fill="#ffdf00"
          />
          <path
            className="mascot-cheese-strand"
            style={{ animationDelay: '0.32s' }}
            d="M44 0 C44 12 42 18 47 21 C51 18 49 12 49 0 Z"
            fill="#f7e300"
          />
        </svg>
      )}

      {/* Sleepy Zzz particles */}
      {mood === 'sleep' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2"
        >
          <span className="mascot-zzz-particle absolute text-xs font-black text-[#f7e300]">Z</span>
          <span
            className="mascot-zzz-particle absolute text-[11px] font-bold text-white/80"
            style={{ animationDelay: '0.7s', left: '6px' }}
          >
            z
          </span>
          <span
            className="mascot-zzz-particle absolute text-[10px] font-bold text-[#f7e300]/80"
            style={{ animationDelay: '1.4s', left: '12px' }}
          >
            z
          </span>
        </div>
      )}

      {/* Subtle minimize control */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setMinimized(true);
        }}
        aria-label="إخفاء الشخصية مؤقتاً"
        className={`absolute -top-1.5 ${
          side === 'right' ? '-left-1.5' : '-right-1.5'
        } z-20 flex h-5 w-5 items-center justify-center rounded-full border border-white/25 bg-[#141414] text-neutral-300 opacity-0 transition-opacity hover:border-[#f7e300] hover:text-[#f7e300] group-hover:opacity-100 focus-visible:opacity-100 cursor-pointer`}
      >
        <X className="h-3 w-3" aria-hidden="true" />
      </button>

      {/* Main Circular Living Mascot (65px desktop / 58px mobile) housing the Askim yellow heart logo */}
      <button
        type="button"
        aria-label="شخصية أشكيم فود التفاعلية - انقر أو اسحب"
        onMouseEnter={handleMouseEnter}
        onMouseDown={(e) => {
          if (e.button !== 0) return;
          startDrag(e.clientX, e.clientY);
        }}
        onTouchStart={(e) => {
          if (e.touches[0]) {
            startDrag(e.touches[0].clientX, e.touches[0].clientY);
          }
        }}
        className={`mascot-glow relative z-10 flex h-[58px] w-[58px] sm:h-[65px] sm:w-[65px] items-center justify-center rounded-full bg-[#0f0f0f] cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-4 ${animClass}`}
      >
        <svg viewBox="0 0 64 60" className="h-full w-full p-1" aria-hidden="true">
          <defs>
            <radialGradient id="askimHeartMascotGrad" cx="34%" cy="26%" r="72%">
              <stop offset="0%" stopColor="#fff34d" />
              <stop offset="65%" stopColor="#f7e300" />
              <stop offset="100%" stopColor="#e3c000" />
            </radialGradient>
          </defs>

          {/* Iconic Askim Food Yellow Heart Body */}
          <path
            d="M32 54.5C31.1 54.5 30.2 54.1 29.5 53.5C15.8 42.1 6 33.4 6 21.8C6 12.6 13.1 6 21.6 6C26.4 6 30.1 8.4 32 11.4C33.9 8.4 37.6 6 42.4 6C50.9 6 58 12.6 58 21.8C58 33.4 48.2 42.1 34.5 53.5C33.8 54.1 32.9 54.5 32 54.5Z"
            fill="url(#askimHeartMascotGrad)"
            stroke="#fff799"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />

          {/* Subtle glossy highlight on the left lobe of the heart */}
          <ellipse
            cx="19.5"
            cy="13.8"
            rx="5.6"
            ry="2.5"
            transform="rotate(-24 19.5 13.8)"
            fill="#ffffff"
            opacity="0.52"
          />

          {/* Subtle fork/spoon notch echoes near the outer upper silhouette */}
          <path
            d="M11.6 17.5 L14 20.6"
            stroke="#0a0a0a"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.14"
          />
          <path
            d="M52.4 17.5 L50 20.6"
            stroke="#0a0a0a"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.14"
          />

          {/* Cute rosy cheeks */}
          <ellipse cx="16.5" cy="30.8" rx="4.4" ry="2.6" fill="#f97316" opacity="0.45" />
          <ellipse cx="47.5" cy="30.8" rx="4.4" ry="2.6" fill="#f97316" opacity="0.45" />

          {/* ===== Eyes synchronized with mood ===== */}
          {mood === 'laugh' ? (
            <>
              <path
                d="M17 25.5 Q22 19.5 27 25.5"
                stroke="#0a0a0a"
                strokeWidth="3.5"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M37 25.5 Q42 19.5 47 25.5"
                stroke="#0a0a0a"
                strokeWidth="3.5"
                strokeLinecap="round"
                fill="none"
              />
            </>
          ) : mood === 'love' ? (
            <>
              <path
                d="M22 28.5 C17.3 24.4 16 20.7 18.8 18.9 C20.4 17.9 21.5 19.2 22 20.3 C22.5 19.2 23.6 17.9 25.2 18.9 C28 20.7 26.7 24.4 22 28.5 Z"
                fill="#dc2626"
              />
              <path
                d="M42 28.5 C37.3 24.4 36 20.7 38.8 18.9 C40.4 17.9 41.5 19.2 42 20.3 C42.5 19.2 43.6 17.9 45.2 18.9 C48 20.7 46.7 24.4 42 28.5 Z"
                fill="#dc2626"
              />
            </>
          ) : mood === 'dizzy' ? (
            <>
              <path
                d="M22 24 m-4.5 0 a4.5 4.5 0 1 0 9 0 a3.2 3.2 0 1 0 -6.4 0 a1.8 1.8 0 1 0 3.6 0"
                stroke="#0a0a0a"
                strokeWidth="2.1"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M42 24 m-4.5 0 a4.5 4.5 0 1 0 9 0 a3.2 3.2 0 1 0 -6.4 0 a1.8 1.8 0 1 0 3.6 0"
                stroke="#0a0a0a"
                strokeWidth="2.1"
                strokeLinecap="round"
                fill="none"
              />
            </>
          ) : mood === 'sparkle' ? (
            <>
              <path
                d="M22 17.5 L23.9 22.1 L28.5 24 L23.9 25.9 L22 30.5 L20.1 25.9 L15.5 24 L20.1 22.1 Z"
                fill="#0a0a0a"
              />
              <circle cx="22" cy="24" r="1.6" fill="#ffffff" />
              <path
                d="M42 17.5 L43.9 22.1 L48.5 24 L43.9 25.9 L42 30.5 L40.1 25.9 L35.5 24 L40.1 22.1 Z"
                fill="#0a0a0a"
              />
              <circle cx="42" cy="24" r="1.6" fill="#ffffff" />
            </>
          ) : mood === 'sleep' ? (
            <>
              <path
                d="M17 24.5 Q22 28.5 27 24.5"
                stroke="#0a0a0a"
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M37 24.5 Q42 28.5 47 24.5"
                stroke="#0a0a0a"
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="none"
              />
            </>
          ) : mood === 'wink' ? (
            <>
              <g className="mascot-eye-blink">
                <circle cx="22" cy="23.5" r="4.4" fill="#0a0a0a" />
                <circle cx="23.6" cy="21.9" r="1.6" fill="#ffffff" />
              </g>
              <path
                d="M37.5 24.8 Q42.2 20.5 47 24.8"
                stroke="#0a0a0a"
                strokeWidth="3.4"
                strokeLinecap="round"
                fill="none"
              />
            </>
          ) : mood === 'tickle' ? (
            <>
              <path
                d="M17.5 20.5 L25 24 L17.5 27.5"
                stroke="#0a0a0a"
                strokeWidth="3.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <path
                d="M46.5 20.5 L39 24 L46.5 27.5"
                stroke="#0a0a0a"
                strokeWidth="3.1"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </>
          ) : mood === 'melt' ? (
            <>
              <path
                d="M17.5 23.5 Q22 27.5 26.5 23.5"
                stroke="#0a0a0a"
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M37.5 23.5 Q42 27.5 46.5 23.5"
                stroke="#0a0a0a"
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="none"
              />
            </>
          ) : mood === 'zap' ? (
            <>
              <circle cx="22" cy="23" r="4.8" fill="#0a0a0a" />
              <circle cx="23.8" cy="21.2" r="1.9" fill="#ffffff" />
              <circle cx="20.2" cy="24.5" r="0.9" fill="#f7e300" />
              <circle cx="42" cy="23" r="4.8" fill="#0a0a0a" />
              <circle cx="43.8" cy="21.2" r="1.9" fill="#ffffff" />
              <circle cx="40.2" cy="24.5" r="0.9" fill="#f7e300" />
            </>
          ) : mood === 'cry' ? (
            <>
              {/* Sad eyebrows + watery eyes + falling blue tears */}
              <path
                d="M16.5 18.8 Q21 15.8 26 19.5"
                stroke="#0a0a0a"
                strokeWidth="2.1"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M47.5 18.8 Q43 15.8 38 19.5"
                stroke="#0a0a0a"
                strokeWidth="2.1"
                strokeLinecap="round"
                fill="none"
              />
              <circle cx="22" cy="24" r="4.3" fill="#0a0a0a" />
              <circle cx="20.6" cy="22.4" r="1.7" fill="#e0f2fe" />
              <circle cx="23.4" cy="25.2" r="0.9" fill="#38bdf8" />
              <circle cx="42" cy="24" r="4.3" fill="#0a0a0a" />
              <circle cx="40.6" cy="22.4" r="1.7" fill="#e0f2fe" />
              <circle cx="43.4" cy="25.2" r="0.9" fill="#38bdf8" />
              <path
                className="mascot-tear"
                d="M19.5 28 C17.5 31 16.5 33.2 19.5 34.4 C22.5 33.2 21.5 31 19.5 28 Z"
                fill="#38bdf8"
              />
              <path
                className="mascot-tear"
                style={{ animationDelay: '0.45s' }}
                d="M44.5 28 C42.5 31 41.5 33.2 44.5 34.4 C47.5 33.2 46.5 31 44.5 28 Z"
                fill="#38bdf8"
              />
            </>
          ) : (
            <>
              <g className="mascot-eye-blink">
                <circle cx="22" cy="23.5" r="4.4" fill="#0a0a0a" />
                <circle cx="23.6" cy="21.9" r="1.6" fill="#ffffff" />
              </g>
              <g className="mascot-eye-blink">
                <circle cx="42" cy="23.5" r="4.4" fill="#0a0a0a" />
                <circle cx="43.6" cy="21.9" r="1.6" fill="#ffffff" />
              </g>
            </>
          )}

          {/* ===== Mouth synchronized with mood ===== */}
          {mood === 'laugh' ? (
            <g>
              <path d="M23.5 34 Q32 46.5 40.5 34 Z" fill="#0a0a0a" />
              <ellipse cx="32" cy="40.2" rx="4.2" ry="2.4" fill="#fb7185" />
            </g>
          ) : isYawning ? (
            <ellipse cx="32" cy="37.5" rx="5.2" ry="6.2" fill="#0a0a0a" />
          ) : mood === 'sleep' ? (
            <ellipse cx="32" cy="36.5" rx="3.2" ry="2.4" fill="#0a0a0a" />
          ) : mood === 'dizzy' ? (
            <path
              d="M24 37 Q28 33 32 37 T40 37"
              stroke="#0a0a0a"
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
            />
          ) : mood === 'melt' ? (
            <g>
              <path
                d="M24 35 Q32 43 40 35"
                stroke="#0a0a0a"
                strokeWidth="3.1"
                strokeLinecap="round"
                fill="none"
              />
              <ellipse cx="38.5" cy="39.5" rx="2.3" ry="3.4" fill="#ffffff" opacity="0.85" />
            </g>
          ) : mood === 'cry' ? (
            <path
              d="M24 40 Q32 31.5 40 40"
              stroke="#0a0a0a"
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
            />
          ) : mood === 'tickle' ? (
            <ellipse cx="32" cy="37" rx="4.4" ry="5" fill="#0a0a0a" />
          ) : isSpeaking ? (
            <ellipse
              className="mascot-mouth-talk"
              cx="32"
              cy="36.5"
              rx="6"
              ry="3.2"
              fill="#0a0a0a"
            />
          ) : mood === 'wink' || mood === 'love' || mood === 'sparkle' || mood === 'zap' ? (
            <path
              d="M24.5 34.5 Q32 42.5 39.5 34.5"
              stroke="#0a0a0a"
              strokeWidth="3.1"
              strokeLinecap="round"
              fill="none"
            />
          ) : (
            <path
              d="M25.5 35 Q32 40.5 38.5 35"
              stroke="#0a0a0a"
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
            />
          )}
        </svg>
      </button>
    </div>
  );
}
