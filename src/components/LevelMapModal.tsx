import { useMemo, useState } from 'react';
import { Gift, Lock, MapPin, Play, Star, X } from 'lucide-react';
import { getLevelConfig } from '../game/rules';
import {
  STORY_THEMES,
  TOTAL_STORY_LEVELS,
  type StoryGameMode,
  type StoryProgress,
} from '../game/types';

interface LevelMapModalProps {
  storyProgress: StoryProgress;
  selectedLevel: number;
  onSelectLevel: (level: number, autoStart?: boolean) => void;
  onClose: () => void;
}

const MODE_SHORT_LABEL: Record<StoryGameMode, string> = {
  collect: 'Toplama',
  chase: 'Kaçış',
  parkour: 'Parkur',
  time_trial: 'Hız',
};

const CHAPTER_SHORT_NAMES = [
  '1-100 Antakya',
  '101-200 Asi Nehri',
  '201-300 İskenderun',
  '301-400 Harbiye',
  '401-500 Zirve',
] as const;

export function LevelMapModal({
  storyProgress,
  selectedLevel,
  onSelectLevel,
  onClose,
}: LevelMapModalProps) {
  const initialChapter = Math.min(
    STORY_THEMES.length - 1,
    Math.floor((Math.max(1, selectedLevel) - 1) / 100),
  );
  const [chapterIdx, setChapterIdx] = useState(initialChapter);

  const activeTheme = STORY_THEMES[chapterIdx] ?? STORY_THEMES[0];
  const chapterStart = chapterIdx * 100 + 1;
  const chapterEnd = Math.min(TOTAL_STORY_LEVELS, chapterStart + 99);

  const totalStarsEarned = useMemo(
    () =>
      Object.values(storyProgress.bolumYildizlari).reduce(
        (acc, s) => acc + s,
        0,
      ),
    [storyProgress.bolumYildizlari],
  );

  const chapterLevels = useMemo(() => {
    const arr: number[] = [];
    for (let l = chapterStart; l <= chapterEnd; l++) {
      arr.push(l);
    }
    return arr;
  }, [chapterStart, chapterEnd]);

  const selectedConfig = useMemo(
    () => getLevelConfig(selectedLevel),
    [selectedLevel],
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-5"
      style={{ backgroundColor: 'rgba(12, 8, 5, 0.86)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="level-map-title"
    >
      <div
        className="flex h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-amber-300/40 shadow-2xl"
        style={{ backgroundColor: '#1b130d' }}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15">
              <MapPin className="h-5 w-5 text-amber-400" />
            </div>
            <div>
              <h2
                id="level-map-title"
                className="font-display text-xl font-black tracking-tight text-white sm:text-2xl"
              >
                Hatay Bölüm Haritası (1 - 500)
              </h2>
              <p className="text-xs font-medium text-amber-200/80">
                Açık Bölüm:{' '}
                <span className="font-bold tabular-nums text-amber-300">
                  {storyProgress.acikBolum} / {TOTAL_STORY_LEVELS}
                </span>{' '}
                · Toplam Yıldız:{' '}
                <span className="font-bold tabular-nums text-amber-300">
                  {totalStarsEarned} / {TOTAL_STORY_LEVELS * 3}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const latest = storyProgress.acikBolum;
                setChapterIdx(Math.floor((latest - 1) / 100));
                onSelectLevel(latest, false);
              }}
              className="cursor-pointer rounded-lg border border-amber-400/45 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 transition-colors hover:bg-amber-500/25"
            >
              Son Açık ({storyProgress.acikBolum})
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Haritayı Kapat"
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg border border-white/15 bg-stone-900 text-amber-100 transition-colors hover:border-amber-400 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 5 Chapter Theme Tabs */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-white/10 px-4 py-2.5 sm:px-6">
          {STORY_THEMES.map((theme, idx) => {
            const active = idx === chapterIdx;
            const unlockedInChapter = storyProgress.acikBolum >= idx * 100 + 1;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => setChapterIdx(idx)}
                className={`shrink-0 cursor-pointer rounded-lg border px-3 py-2 text-xs font-extrabold transition-all ${
                  active
                    ? 'border-amber-400 text-stone-950 shadow-md'
                    : unlockedInChapter
                      ? 'border-white/15 bg-stone-900/90 text-amber-100/85 hover:border-amber-300/45 hover:text-white'
                      : 'border-white/10 bg-stone-950/70 text-stone-400'
                }`}
                style={
                  active ? { backgroundColor: theme.accentHex } : undefined
                }
              >
                {CHAPTER_SHORT_NAMES[idx]}
              </button>
            );
          })}
        </div>

        {/* Active Chapter Banner */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5 sm:px-6"
          style={{ backgroundColor: 'rgba(12, 8, 5, 0.55)' }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="inline-block h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: activeTheme.accentHex }}
              />
              <span className="text-xs font-black uppercase tracking-wider text-amber-300">
                {activeTheme.levelRangeLabel}
              </span>
            </div>
            <h3 className="font-display text-base font-extrabold text-white sm:text-lg">
              {activeTheme.name}
            </h3>
            <p className="text-xs text-amber-100/75">{activeTheme.subtitle}</p>
          </div>

          <div className="rounded-lg border border-amber-300/30 bg-stone-900/90 px-3 py-1.5 text-right">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300/80">
              Seçili Bölüm #{selectedLevel}
            </div>
            <div className="text-xs font-extrabold text-white">
              {selectedConfig.modeTitle} · {selectedConfig.goalLabel}
            </div>
          </div>
        </div>

        {/* Scrollable 100-Level Grid */}
        <div
          data-testid="level-map-grid"
          className="flex-1 overflow-y-auto p-3 sm:p-5"
        >
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
            {chapterLevels.map((lvl) => {
              const unlocked = lvl <= storyProgress.acikBolum;
              const stars = storyProgress.bolumYildizlari[lvl] ?? 0;
              const isSelected = lvl === selectedLevel;
              const isMilestone = lvl % 10 === 0;
              const mode = getLevelConfig(lvl).mode;

              return (
                <button
                  key={lvl}
                  type="button"
                  disabled={!unlocked}
                  data-testid={`level-node-${lvl}`}
                  onClick={() => onSelectLevel(lvl, false)}
                  className={`relative flex min-h-[70px] flex-col items-center justify-between rounded-xl border p-2 text-center transition-all ${
                    !unlocked
                      ? 'cursor-not-allowed border-white/10 bg-stone-950/65 text-stone-500 opacity-75'
                      : isSelected
                        ? 'cursor-pointer border-amber-300 bg-amber-500/25 text-white ring-2 ring-amber-400'
                        : stars > 0
                          ? 'cursor-pointer border-emerald-400/35 bg-stone-900/95 text-white hover:border-amber-300'
                          : 'cursor-pointer border-amber-300/35 bg-stone-900/90 text-amber-50 hover:border-amber-300 hover:bg-stone-800'
                  }`}
                >
                  {isMilestone && (
                    <span
                      title="Her 10. Bölüm Sandık Ödülü"
                      className={`absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded ${
                        unlocked
                          ? 'bg-amber-500 text-stone-950'
                          : 'bg-stone-800 text-stone-400'
                      }`}
                    >
                      <Gift className="h-2.5 w-2.5" />
                    </span>
                  )}

                  <span className="font-display text-base font-black leading-none tabular-nums">
                    {lvl}
                  </span>

                  <span className="text-[9px] font-bold uppercase tracking-wide opacity-75">
                    {MODE_SHORT_LABEL[mode]}
                  </span>

                  {!unlocked ? (
                    <Lock className="h-3.5 w-3.5 text-stone-500" />
                  ) : (
                    <div
                      className="flex items-center gap-0.5"
                      aria-label={`${stars} yıldız`}
                    >
                      {[1, 2, 3].map((idx) => (
                        <Star
                          key={idx}
                          className={`h-3 w-3 ${
                            idx <= stars
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-stone-600'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer CTA */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-3 sm:px-6">
          <div className="text-xs text-amber-100/80">
            <span className="font-bold text-amber-300">
              Bölüm {selectedLevel}:
            </span>{' '}
            {selectedConfig.goalDescription}
          </div>
          <button
            type="button"
            onClick={() => onSelectLevel(selectedLevel, true)}
            className="font-display flex cursor-pointer items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-black text-stone-950 shadow-lg transition-colors hover:bg-amber-400"
          >
            <Play className="h-4 w-4 fill-stone-950" />
            Bölüm {selectedLevel} Oyna
          </button>
        </div>
      </div>
    </div>
  );
}
