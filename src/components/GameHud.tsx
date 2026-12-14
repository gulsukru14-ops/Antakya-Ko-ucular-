import { Pause, SkipForward, Volume2, VolumeX } from 'lucide-react';
import type { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  isMuted: boolean;
  onPause: () => void;
  onToggleMute: () => void;
  onSkipTrack: () => void;
}

export function GameHud({
  hud,
  isMuted,
  onPause,
  onToggleMute,
  onSkipTrack,
}: GameHudProps) {
  const goalPct = hud.levelGoal
    ? Math.max(
        4,
        Math.min(
          100,
          (hud.levelGoal.progressCurrent /
            Math.max(1, hud.levelGoal.progressTarget)) *
            100,
        ),
      )
    : 0;

  const skatePct = hud.skateboardActive
    ? Math.max(
        0,
        Math.min(
          100,
          (hud.skateboardRemaining / Math.max(0.1, hud.skateboardDuration)) * 100,
        ),
      )
    : hud.skateboardCooldown > 0
      ? Math.max(
          0,
          Math.min(
            100,
            (1 - hud.skateboardCooldown / Math.max(0.1, hud.skateboardCooldownTotal)) *
              100,
          ),
        )
      : 100;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4">
      {/* Top Perimeter Bar — ultra-slim corners leaving >=90% of viewport open */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Compact Translucent Edge Strip */}
        <div
          className="flex flex-col gap-1 rounded-lg px-2.5 py-1.5"
          style={{ backgroundColor: 'rgba(14, 10, 7, 0.46)' }}
        >
          {/* Row 1: Score + Distance + Gold / Vault */}
          <div className="flex items-center gap-2.5">
            <div className="flex items-baseline gap-1.5">
              <span className="font-display hud-text-stroke text-xl font-black leading-none text-white tabular-nums sm:text-2xl">
                {hud.score.toLocaleString('tr-TR')}
              </span>
              {hud.multiplier > 1 && (
                <span className="text-[10px] font-black text-amber-300 tabular-nums">
                  {hud.multiplier}x
                </span>
              )}
              <span className="text-[11px] font-bold text-amber-100/75 tabular-nums">
                {hud.distance}m
              </span>
            </div>

            <span className="h-3.5 w-px bg-white/20" aria-hidden="true" />

            <div className="flex items-center gap-1.5">
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                <circle cx="12" cy="12" r="10" fill="#b45309" />
                <circle cx="12" cy="12" r="8.5" fill="#fbbf24" />
                <path d="M12 7.5 L14.5 12 L12 16.5 L9.5 12 Z" fill="#fef08a" />
              </svg>
              <span className="font-display text-base font-extrabold leading-none text-amber-300 tabular-nums">
                {hud.coins}
              </span>
              <span
                data-testid="hud-vault-gold"
                className="text-[10px] font-semibold text-amber-100/70 tabular-nums"
              >
                ({hud.vaultGold.toLocaleString('tr-TR')})
              </span>
            </div>
          </div>

          {/* Row 2: Slim Level Goal + Chase Bar + Skateboard Icon + Shield Icon */}
          <div className="flex flex-wrap items-center gap-2.5">
            {hud.playMode === 'story' && hud.levelGoal && (
              <div data-testid="level-goal-hud" className="min-w-[118px] max-w-[175px]">
                <div className="flex items-center justify-between gap-2 text-[10px] font-bold leading-none text-emerald-200 tabular-nums">
                  <span className="truncate">
                    B{hud.levelGoal.level} ·{' '}
                    {hud.levelGoal.finishArchSpawned
                      ? 'Bitiş!'
                      : hud.levelGoal.goalText}
                  </span>
                  {hud.levelGoal.timeRemainingSeconds !== null && (
                    <span
                      className={
                        hud.levelGoal.timeRemainingSeconds <= 8
                          ? 'text-rose-400'
                          : 'text-amber-300'
                      }
                    >
                      {hud.levelGoal.timeRemainingSeconds.toFixed(1)}s
                    </span>
                  )}
                </div>
                <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full transition-all duration-100"
                    style={{
                      width: `${Math.round(goalPct)}%`,
                      backgroundColor: hud.levelGoal.accentHex,
                    }}
                  />
                </div>
              </div>
            )}

            {hud.chaseAlert && (
              <div
                className="flex items-center gap-1.5"
                title="Zabıta Yakınlığı"
                aria-label="Zabıta Yakınlığı"
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                  <path
                    d="M4 15 L7 8 L17 8 L20 15 Z"
                    fill="#ef4444"
                    stroke="#f8fafc"
                    strokeWidth="1.5"
                  />
                  <circle cx="12" cy="11.5" r="2" fill="#facc15" />
                </svg>
                <div className="h-1 w-10 overflow-hidden rounded-full bg-white/20">
                  <div
                    className="h-full bg-rose-400 transition-all duration-100"
                    style={{
                      width: `${Math.round(
                        Math.max(15, Math.min(100, hud.chaseDangerRatio * 100)),
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            <div
              data-testid="skateboard-hud"
              className="flex items-center gap-1.5"
              title="Kaykay (Space / Çift Tık)"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                <path
                  d="M3 13 C5 10 7 11 12 11 C17 11 19 10 21 13"
                  fill="none"
                  stroke={
                    hud.skateboardActive
                      ? '#38bdf8'
                      : hud.skateboardCooldown > 0
                        ? '#9ca3af'
                        : '#c084fc'
                  }
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <circle cx="7.5" cy="16.5" r="1.8" fill="#e9d5ff" />
                <circle cx="16.5" cy="16.5" r="1.8" fill="#e9d5ff" />
              </svg>
              {hud.skateboardActive ? (
                <span className="text-[10px] font-black text-cyan-300 tabular-nums">
                  {hud.skateboardRemaining.toFixed(1)}s
                </span>
              ) : hud.skateboardCooldown > 0 ? (
                <div className="h-1 w-8 overflow-hidden rounded-full bg-white/20">
                  <div
                    className="h-full bg-purple-400/80 transition-all duration-100"
                    style={{ width: `${Math.round(skatePct)}%` }}
                  />
                </div>
              ) : (
                <div className="h-1 w-6 rounded-full bg-purple-400/85" />
              )}
            </div>

            {hud.starterShieldActive && (
              <div
                data-testid="shield-hud"
                className="flex items-center"
                title="Koruma Kalkanı Aktif"
                aria-label="Koruma Kalkanı Aktif"
              >
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                  <path
                    d="M12 3 L19 6 V12 C19 16.5 15.8 19.8 12 21.5 C8.2 19.8 5 16.5 5 12 V6 Z"
                    fill="#06b6d4"
                    stroke="#cffafe"
                    strokeWidth="1.5"
                  />
                </svg>
              </div>
            )}
          </div>
        </div>

        {/* Top-Right: Compact Action Buttons + Tiny 1-Line Region Whisper */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="skip-music-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onSkipTrack();
              }}
              aria-label="Sonraki Müzik [N]"
              title="Sonraki Müzik"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 text-amber-100 transition-colors hover:border-amber-300/60 hover:text-white sm:h-10 sm:w-10"
              style={{ backgroundColor: 'rgba(14, 10, 7, 0.46)' }}
            >
              <SkipForward className="h-4 w-4 text-emerald-300" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={isMuted ? 'Sesi Aç [M]' : 'Sesi Kapat [M]'}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 text-amber-100 transition-colors hover:border-amber-300/60 hover:text-white sm:h-10 sm:w-10"
              style={{ backgroundColor: 'rgba(14, 10, 7, 0.46)' }}
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4 text-rose-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-amber-300" />
              )}
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Oyunu Duraklat [P]"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-white/15 text-amber-100 transition-colors hover:border-amber-300/60 hover:text-white sm:h-10 sm:w-10"
              style={{ backgroundColor: 'rgba(14, 10, 7, 0.46)' }}
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          {hud.sceneZoneBadge && (
            <div
              key={hud.sceneZoneBadge.seq}
              data-testid="scene-zone-badge"
              className="animate-culture-card rounded-md px-2 py-0.5 text-[11px] font-bold tracking-wide text-white/95"
              style={{ backgroundColor: 'rgba(14, 10, 7, 0.46)' }}
            >
              <span style={{ color: hud.sceneZoneBadge.accentHex }}>◆ </span>
              {hud.sceneZoneBadge.title}
            </div>
          )}
        </div>
      </div>

      {/* Bottom-Left: Ultra-Slim Active Power-Up Countdown Strips */}
      <div className="flex flex-col gap-1.5 sm:max-w-[168px]">
        {hud.activePowerUps.map((pw) => {
          const pct = Math.max(
            0,
            Math.min(100, (pw.remainingSeconds / pw.totalSeconds) * 100),
          );
          return (
            <div
              key={pw.kind}
              className="w-36 rounded-md px-2 py-1"
              style={{ backgroundColor: 'rgba(14, 10, 7, 0.48)' }}
            >
              <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-white">
                <span className="truncate">{pw.label}</span>
                <span className="tabular-nums text-amber-300">
                  {pw.remainingSeconds.toFixed(1)}s
                </span>
              </div>
              <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full transition-all duration-100"
                  style={{ width: `${pct}%`, backgroundColor: pw.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
