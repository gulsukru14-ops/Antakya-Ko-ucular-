import { ArrowRight, Check, Gift, Home, MapPin, Play, RotateCcw, ShoppingBag, Star, Trophy } from 'lucide-react';
import { useMemo, useRef } from 'react';
import type { LevelCompleteSummary, RunSummary } from '../game/types';
import { FlyingVaultCoinsLayer, useVaultCoinTransfer } from './VaultRewardTransfer';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onReturnToTitle: () => void;
}

export function PauseModal({
  onResume,
  onRestart,
  onReturnToTitle,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(15, 10, 6, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-amber-300/35 p-6 shadow-2xl"
        style={{ backgroundColor: '#1f1610' }}
      >
        <h2
          id="pause-title"
          className="font-display text-center text-2xl font-extrabold text-white"
        >
          Oyun Duraklatıldı
        </h2>
        <p className="mt-1 text-center text-xs font-medium text-amber-200/75">
          Devam etmek için hazır olduğunda koşuya dön.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
            className="font-display flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-3 text-base font-black text-stone-950 transition-colors hover:bg-amber-400"
          >
            <Play className="h-5 w-5 fill-stone-950" />
            Devam Et
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="font-display flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-amber-300/30 bg-stone-800 px-5 py-3 text-base font-bold text-white transition-colors hover:bg-stone-700"
          >
            <RotateCcw className="h-4 w-4" />
            Tekrar Oyna
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onReturnToTitle();
            }}
            className="font-display flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/15 bg-stone-900 px-5 py-3 text-sm font-bold text-amber-100 transition-colors hover:bg-stone-800"
          >
            <Home className="h-4 w-4" />
            Ana Menü
          </button>
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  summary: RunSummary;
  vaultGold: number;
  onRestart: () => void;
  onOpenMarket: () => void;
  onReturnToTitle: () => void;
  onCoinLand?: () => void;
  onRewardTransferComplete?: () => void;
}

export function GameOverModal({
  summary,
  vaultGold,
  onRestart,
  onOpenMarket,
  onReturnToTitle,
  onCoinLand,
  onRewardTransferComplete,
}: GameOverModalProps) {
  const headline = summary.timeExpired
    ? 'Süre Doldu!'
    : summary.caughtByPolice
      ? 'Yakalandın!'
      : 'Oyun Bitti';

  const coinsSourceRef = useRef<HTMLDivElement | null>(null);
  const vaultTargetRef = useRef<HTMLDivElement | null>(null);
  const sourceRefs = useMemo(() => [coinsSourceRef], []);

  const {
    displayedVault,
    pulseTick,
    isComplete,
    flyingCoins,
    coinProgress,
  } = useVaultCoinTransfer({
    earnedAmount: summary.coins,
    finalVaultGold: vaultGold,
    sourceRefs,
    targetRef: vaultTargetRef,
    onCoinLand,
    onTransferComplete: onRewardTransferComplete,
  });

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(15, 10, 6, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
    >
      <FlyingVaultCoinsLayer flyingCoins={flyingCoins} coinProgress={coinProgress} />

      <div
        className="w-full max-w-md rounded-2xl border border-amber-300/40 p-6 shadow-2xl"
        style={{ backgroundColor: '#1f1610' }}
      >
        <div className="text-center">
          {summary.isNewBest && (
            <div className="mb-2 inline-flex items-center gap-1.5 rounded bg-amber-500 px-2.5 py-0.5 text-xs font-black uppercase tracking-wider text-stone-950">
              <Trophy className="h-3.5 w-3.5" />
              Yeni Rekor!
            </div>
          )}
          <h2
            id="gameover-title"
            className="font-display text-3xl font-black tracking-tight text-white"
          >
            {headline}
          </h2>
          <p className="mt-1 text-xs font-semibold text-amber-200/75">
            {summary.playMode === 'story' && summary.level
              ? `Bölüm ${summary.level} · `
              : ''}
            {summary.timeExpired
              ? 'Bitiş Kemerine zamanında ulaşamadın · '
              : summary.caughtByPolice
                ? 'Zabıta ve polis köpeği seni yakaladı · '
                : ''}
            {summary.regionId === 'antakya'
              ? 'Antakya Tarihi Çarşı Rotası'
              : 'İskenderun Sahil Rotası'}
          </p>
        </div>

        {/* Stat Tiles */}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-amber-400/30 bg-stone-900/90 p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300/80">
              Toplam Skor
            </div>
            <div className="font-display mt-1 text-2xl font-black text-white tabular-nums">
              {summary.score.toLocaleString('tr-TR')}
            </div>
          </div>

          <div className="rounded-xl border border-amber-400/30 bg-stone-900/90 p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300/80">
              Rekor Skor
            </div>
            <div className="font-display mt-1 text-2xl font-black text-amber-300 tabular-nums">
              {summary.bestScore.toLocaleString('tr-TR')}
            </div>
          </div>

          <div
            ref={coinsSourceRef}
            className="rounded-xl border border-white/15 bg-stone-900/90 p-3.5"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-200/70">
              Toplanan Altın
            </div>
            <div className="font-display mt-1 text-xl font-extrabold text-amber-400 tabular-nums">
              +{summary.coins}
            </div>
          </div>

          <div className="rounded-xl border border-white/15 bg-stone-900/90 p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-200/70">
              Mesafe
            </div>
            <div className="font-display mt-1 text-xl font-extrabold text-white tabular-nums">
              {summary.distance} m
            </div>
          </div>

          <div
            ref={vaultTargetRef}
            data-testid="gameover-vault-box"
            className={`col-span-2 flex items-center justify-between rounded-xl border px-3.5 py-2.5 transition-transform duration-150 ${
              isComplete && summary.coins > 0
                ? 'animate-vault-shine border-amber-300/75 bg-amber-950/50'
                : 'border-amber-400/35 bg-black/45'
            }`}
            style={{
              transform: pulseTick > 0 && !isComplete ? 'scale(1.025)' : undefined,
            }}
          >
            <div className="flex items-center gap-2">
              <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
                <circle cx="12" cy="12" r="10" fill="#b45309" />
                <circle cx="12" cy="12" r="8.5" fill="#fbbf24" />
                <path d="M12 7.5 L14.5 12 L12 16.5 L9.5 12 Z" fill="#fef08a" />
              </svg>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-200/85">
                Altın Kasası
              </span>
              {isComplete && summary.coins > 0 && (
                <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-300">
                  <Check className="h-3.5 w-3.5" />
                  Kaydedildi
                </span>
              )}
            </div>
            <span
              data-testid="gameover-vault-value"
              className="font-display text-xl font-black text-amber-300 tabular-nums"
            >
              {displayedVault.toLocaleString('tr-TR')}
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="font-display flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-3.5 text-base font-black text-stone-950 transition-colors hover:bg-amber-400"
          >
            <RotateCcw className="h-4 w-4" />
            Tekrar Oyna
          </button>

          <button
            type="button"
            data-testid="gameover-market-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenMarket();
            }}
            className="font-display flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-amber-300/40 bg-stone-800 px-4 py-3.5 text-base font-bold text-amber-200 transition-colors hover:bg-stone-700"
          >
            <ShoppingBag className="h-4 w-4 text-amber-400" />
            Market
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onReturnToTitle();
            }}
            className="font-display flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/20 bg-stone-800 px-4 py-3.5 text-base font-bold text-white transition-colors hover:bg-stone-700"
          >
            <Home className="h-4 w-4" />
            Ana Menü
          </button>
        </div>
      </div>
    </div>
  );
}

interface LevelCompleteModalProps {
  summary: LevelCompleteSummary;
  vaultGold: number;
  onNextLevel: () => void;
  onOpenMarket: () => void;
  onOpenLevelMap: () => void;
  onReturnToTitle: () => void;
  onCoinLand?: () => void;
  onRewardTransferComplete?: () => void;
}

export function LevelCompleteModal({
  summary,
  vaultGold,
  onNextLevel,
  onOpenMarket,
  onOpenLevelMap,
  onReturnToTitle,
  onCoinLand,
  onRewardTransferComplete,
}: LevelCompleteModalProps) {
  const coinsSourceRef = useRef<HTMLDivElement | null>(null);
  const bonusSourceRef = useRef<HTMLDivElement | null>(null);
  const chestSourceRef = useRef<HTMLDivElement | null>(null);
  const vaultTargetRef = useRef<HTMLDivElement | null>(null);

  const sourceRefs = useMemo(
    () =>
      summary.milestoneChestGold > 0
        ? [coinsSourceRef, bonusSourceRef, chestSourceRef]
        : [coinsSourceRef, bonusSourceRef],
    [summary.milestoneChestGold],
  );

  const {
    displayedVault,
    pulseTick,
    isComplete,
    flyingCoins,
    coinProgress,
  } = useVaultCoinTransfer({
    earnedAmount: summary.totalGoldEarned,
    finalVaultGold: vaultGold,
    sourceRefs,
    targetRef: vaultTargetRef,
    onCoinLand,
    onTransferComplete: onRewardTransferComplete,
  });

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 18, 14, 0.8)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="level-complete-title"
    >
      <FlyingVaultCoinsLayer flyingCoins={flyingCoins} coinProgress={coinProgress} />

      <div
        className="w-full max-w-md rounded-2xl border border-emerald-400/45 p-6 shadow-2xl"
        style={{ backgroundColor: '#16201b' }}
      >
        <div className="text-center">
          <div className="mb-2 flex items-center justify-center gap-1.5">
            {[1, 2, 3].map((idx) => (
              <Star
                key={idx}
                className={`h-8 w-8 ${
                  idx <= summary.stars
                    ? 'fill-amber-400 text-amber-300 drop-shadow'
                    : 'text-stone-600'
                }`}
              />
            ))}
          </div>

          <h2
            id="level-complete-title"
            className="font-display text-3xl font-black tracking-tight text-white"
          >
            Bölüm Tamamlandı!
          </h2>
          <p className="mt-1 text-xs font-bold text-emerald-300">
            Bölüm {summary.level} · {summary.themeName}
          </p>
          <p className="text-[11px] font-medium text-amber-100/75">
            {summary.modeTitle} · {summary.distance} m · {summary.score.toLocaleString('tr-TR')} Skor
          </p>
        </div>

        {summary.milestoneChestGold > 0 && (
          <div
            ref={chestSourceRef}
            className="mt-4 flex items-center gap-3 rounded-xl border border-amber-400/60 bg-amber-500/20 p-3"
          >
            <Gift className="h-7 w-7 shrink-0 text-amber-300" />
            <div className="text-xs text-amber-100">
              <div className="font-display text-sm font-black text-amber-300">
                {summary.level}. Bölüm Özel Sandık Ödülü!
              </div>
              <div>
                +{summary.milestoneChestGold} Kasa Altını
                {summary.milestoneShieldGranted ? ' + 1 Koruma Kalkanı!' : ''}
              </div>
            </div>
          </div>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <div
            ref={coinsSourceRef}
            className="rounded-xl border border-white/15 bg-black/35 p-3"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-200/75">
              Toplanan Altın
            </div>
            <div className="font-display mt-0.5 text-xl font-black text-amber-300 tabular-nums">
              +{summary.coinsCollected}
            </div>
          </div>

          <div
            ref={bonusSourceRef}
            className="rounded-xl border border-white/15 bg-black/35 p-3"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300/85">
              Bölüm Bonusu
            </div>
            <div className="font-display mt-0.5 text-xl font-black text-emerald-300 tabular-nums">
              +{summary.completionBonusGold}
            </div>
          </div>

          <div
            ref={vaultTargetRef}
            data-testid="level-complete-vault-box"
            className={`col-span-2 flex items-center justify-between rounded-xl border px-3.5 py-2.5 transition-transform duration-150 ${
              isComplete && summary.totalGoldEarned > 0
                ? 'animate-vault-shine border-amber-300/80 bg-amber-950/55'
                : 'border-amber-400/35 bg-black/45'
            }`}
            style={{
              transform: pulseTick > 0 && !isComplete ? 'scale(1.025)' : undefined,
            }}
          >
            <div className="flex items-center gap-2">
              <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
                <circle cx="12" cy="12" r="10" fill="#b45309" />
                <circle cx="12" cy="12" r="8.5" fill="#fbbf24" />
                <path d="M12 7.5 L14.5 12 L12 16.5 L9.5 12 Z" fill="#fef08a" />
              </svg>
              <span className="text-xs font-bold uppercase tracking-wider text-amber-200/85">
                Altın Kasası
              </span>
              {isComplete && summary.totalGoldEarned > 0 && (
                <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-emerald-300">
                  <Check className="h-3.5 w-3.5" />
                  Kaydedildi
                </span>
              )}
            </div>
            <span
              data-testid="level-complete-vault-value"
              className="font-display text-xl font-black text-amber-300 tabular-nums"
            >
              {displayedVault.toLocaleString('tr-TR')}
            </span>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            data-testid="next-level-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onNextLevel();
            }}
            className="font-display flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-emerald-500 px-5 py-3.5 text-base font-black text-stone-950 shadow-lg transition-colors hover:bg-emerald-400"
          >
            {summary.hasNextLevel
              ? `Sonraki Bölüm (${summary.level + 1})`
              : '500. Bölümü Tekrarla'}
            <ArrowRight className="h-5 w-5" />
          </button>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenMarket();
              }}
              className="font-display flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-amber-300/40 bg-stone-800 px-3 py-2.5 text-xs font-bold text-amber-200 transition-colors hover:bg-stone-700"
            >
              <ShoppingBag className="h-4 w-4 text-amber-400" />
              Market
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenLevelMap();
              }}
              className="font-display flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-stone-800 px-3 py-2.5 text-xs font-bold text-white transition-colors hover:bg-stone-700"
            >
              <MapPin className="h-4 w-4 text-emerald-400" />
              Harita
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onReturnToTitle();
              }}
              className="font-display flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-stone-900 px-3 py-2.5 text-xs font-bold text-amber-100 transition-colors hover:bg-stone-800"
            >
              <Home className="h-4 w-4" />
              Menü
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}


