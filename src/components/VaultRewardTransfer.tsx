import { useEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';

interface FlyingCoin {
  id: number;
  p0x: number;
  p0y: number;
  p1x: number;
  p1y: number;
  p2x: number;
  p2y: number;
  delayMs: number;
  durationMs: number;
  landed: boolean;
}

export interface UseVaultTransferResult {
  displayedVault: number;
  pulseTick: number;
  isTransferring: boolean;
  isComplete: boolean;
  flyingCoins: FlyingCoin[];
  coinProgress: Record<number, { x: number; y: number; scale: number; opacity: number }>;
}

export function useVaultCoinTransfer({
  earnedAmount,
  finalVaultGold,
  sourceRefs,
  targetRef,
  onCoinLand,
  onTransferComplete,
}: {
  earnedAmount: number;
  finalVaultGold: number;
  sourceRefs: ReadonlyArray<RefObject<HTMLElement | null>>;
  targetRef: RefObject<HTMLElement | null>;
  onCoinLand?: () => void;
  onTransferComplete?: () => void;
}): UseVaultTransferResult {
  const safeEarned = Math.max(0, Math.round(earnedAmount));
  const startVault = useMemo(
    () => Math.max(0, finalVaultGold - safeEarned),
    [finalVaultGold, safeEarned],
  );

  const [displayedVault, setDisplayedVault] = useState<number>(() =>
    safeEarned > 0 ? startVault : finalVaultGold,
  );
  const [pulseTick, setPulseTick] = useState(0);
  const [isTransferring, setIsTransferring] = useState(safeEarned > 0);
  const [isComplete, setIsComplete] = useState(safeEarned === 0);
  const [flyingCoins, setFlyingCoins] = useState<FlyingCoin[]>([]);
  const [coinProgress, setCoinProgress] = useState<
    Record<number, { x: number; y: number; scale: number; opacity: number }>
  >({});

  const sourceRefsRef = useRef(sourceRefs);
  sourceRefsRef.current = sourceRefs;
  const targetRefRef = useRef(targetRef);
  targetRefRef.current = targetRef;
  const onCoinLandRef = useRef(onCoinLand);
  onCoinLandRef.current = onCoinLand;
  const onCompleteRef = useRef(onTransferComplete);
  onCompleteRef.current = onTransferComplete;

  useEffect(() => {
    if (safeEarned <= 0) {
      setDisplayedVault(finalVaultGold);
      setIsTransferring(false);
      setIsComplete(true);
      onCompleteRef.current?.();
      return;
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setDisplayedVault(finalVaultGold);
      setIsTransferring(false);
      setIsComplete(true);
      onCompleteRef.current?.();
      return;
    }

    let rafId = 0;
    let startTimerId = 0;
    let cancelled = false;

    setDisplayedVault(startVault);
    setIsTransferring(true);
    setIsComplete(false);

    startTimerId = window.setTimeout(() => {
      if (cancelled) return;
      const targetEl = targetRefRef.current.current;
      const targetRect = targetEl?.getBoundingClientRect();
      const vw = typeof window !== 'undefined' ? window.innerWidth : 400;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 700;

      const p2BaseX = targetRect
        ? targetRect.right - 36
        : vw * 0.5 + 80;
      const p2BaseY = targetRect
        ? targetRect.top + targetRect.height * 0.5
        : vh * 0.62;

      const validRects = sourceRefsRef.current
        .map((ref) => ref.current?.getBoundingClientRect() ?? null)
        .filter((r): r is DOMRect => Boolean(r && r.width > 0 && r.height > 0));

      const coinCount = Math.min(14, Math.max(6, Math.ceil(safeEarned / 5)));
      const coins: FlyingCoin[] = [];

      for (let i = 0; i < coinCount; i++) {
        const src =
          validRects.length > 0 ? validRects[i % validRects.length] : null;
        const jitterX = ((i % 3) - 1) * 14;
        const jitterY = ((i % 2) - 0.5) * 10;
        const p0x = src ? src.left + src.width * 0.5 + jitterX : vw * 0.5 - 60;
        const p0y = src ? src.top + src.height * 0.5 + jitterY : vh * 0.46;

        const p2x = p2BaseX + ((i % 3) - 1) * 4;
        const p2y = p2BaseY + ((i % 2) - 0.5) * 4;

        const arcSide = (i % 2 === 0 ? -1 : 1) * (36 + (i % 3) * 18);
        const midX = (p0x + p2x) * 0.5 + arcSide;
        const midY = Math.min(p0y, p2y) - (58 + (i % 4) * 16);

        coins.push({
          id: i,
          p0x,
          p0y,
          p1x: midX,
          p1y: Math.max(24, midY),
          p2x,
          p2y,
          delayMs: i * 68,
          durationMs: 520,
          landed: false,
        });
      }

      setFlyingCoins(coins);

      const t0 = performance.now();
      let landedSoFar = 0;

      const tick = (now: number) => {
        if (cancelled) return;
        const elapsed = now - t0;
        const nextPositions: Record<
          number,
          { x: number; y: number; scale: number; opacity: number }
        > = {};

        for (let i = 0; i < coins.length; i++) {
          const c = coins[i];
          const local = elapsed - c.delayMs;
          if (local < 0) {
            nextPositions[c.id] = { x: c.p0x, y: c.p0y, scale: 0.4, opacity: 0 };
            continue;
          }

          const rawT = Math.min(1, local / c.durationMs);
          if (rawT >= 1) {
            if (!c.landed) {
              c.landed = true;
              landedSoFar++;
              const nextVal = Math.round(
                startVault + (landedSoFar / coins.length) * (finalVaultGold - startVault),
              );
              setDisplayedVault(nextVal);
              setPulseTick((p) => p + 1);
              onCoinLandRef.current?.();
            }
            nextPositions[c.id] = { x: c.p2x, y: c.p2y, scale: 0.55, opacity: 0 };
            continue;
          }

          // Smooth ease-in-out quadratic Bezier interpolation
          const u = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
          const inv = 1 - u;
          const x = inv * inv * c.p0x + 2 * inv * u * c.p1x + u * u * c.p2x;
          const y = inv * inv * c.p0y + 2 * inv * u * c.p1y + u * u * c.p2y;
          const scale = 0.85 + Math.sin(u * Math.PI) * 0.42;
          const opacity = u > 0.88 ? Math.max(0, (1 - u) / 0.12) : 1;
          nextPositions[c.id] = { x, y, scale, opacity };
        }

        setCoinProgress(nextPositions);

        if (landedSoFar < coins.length) {
          rafId = requestAnimationFrame(tick);
        } else {
          setDisplayedVault(finalVaultGold);
          setIsTransferring(false);
          setIsComplete(true);
          setFlyingCoins([]);
          onCompleteRef.current?.();
        }
      };

      rafId = requestAnimationFrame(tick);
    }, 140);

    return () => {
      cancelled = true;
      window.clearTimeout(startTimerId);
      cancelAnimationFrame(rafId);
    };
  }, [finalVaultGold, safeEarned, startVault]);

  return {
    displayedVault,
    pulseTick,
    isTransferring,
    isComplete,
    flyingCoins,
    coinProgress,
  };
}

export function FlyingVaultCoinsLayer({
  flyingCoins,
  coinProgress,
}: {
  flyingCoins: FlyingCoin[];
  coinProgress: Record<number, { x: number; y: number; scale: number; opacity: number }>;
}) {
  if (flyingCoins.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
      aria-hidden="true"
    >
      {flyingCoins.map((c) => {
        const pos = coinProgress[c.id];
        if (!pos || pos.opacity <= 0.01) return null;
        return (
          <div
            key={c.id}
            className="fixed left-0 top-0 -ml-3.5 -mt-3.5 will-change-transform"
            style={{
              transform: `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0) scale(${pos.scale.toFixed(2)})`,
              opacity: pos.opacity,
            }}
          >
            <svg viewBox="0 0 28 28" className="h-7 w-7 drop-shadow-[0_2px_6px_rgba(251,191,36,0.65)]">
              <circle cx="14" cy="14" r="12" fill="#b45309" />
              <circle cx="14" cy="14" r="10" fill="#fbbf24" />
              <circle cx="14" cy="14" r="7" fill="none" stroke="#fef08a" strokeWidth="1.6" />
              <path d="M14 8.5 L17 14 L14 19.5 L11 14 Z" fill="#fef08a" />
            </svg>
          </div>
        );
      })}
    </div>
  );
}
