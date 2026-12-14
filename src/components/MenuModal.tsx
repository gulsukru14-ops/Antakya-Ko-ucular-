import {
  Coins,
  Infinity as InfinityIcon,
  MapPin,
  Play,
  ShoppingBag,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getLevelConfig, MARKET_OUTFITS, MARKET_SKATEBOARDS } from '../game/rules';
import {
  CHARACTERS,
  REGIONS,
  type MarketCategory,
  type PlayMode,
  type RegionId,
  type StoryProgress,
} from '../game/types';

interface MenuModalProps {
  playMode: PlayMode;
  selectedLevel: number;
  storyProgress: StoryProgress;
  selectedRegion: RegionId;
  bestScore: number;
  vaultGold: number;
  isMuted: boolean;
  onSelectPlayMode: (mode: PlayMode) => void;
  onSelectRegion: (id: RegionId) => void;
  onOpenLevelMap: () => void;
  onOpenMarket: (category?: MarketCategory) => void;
  onToggleMute: () => void;
  onStart: () => void;
  onClose: () => void;
}

export function MenuModal({
  playMode,
  selectedLevel,
  storyProgress,
  selectedRegion,
  bestScore,
  vaultGold,
  isMuted,
  onSelectPlayMode,
  onSelectRegion,
  onOpenLevelMap,
  onOpenMarket,
  onToggleMute,
  onStart,
  onClose,
}: MenuModalProps) {
  const levelCfg = getLevelConfig(selectedLevel);
  const levelStars = storyProgress.bolumYildizlari[selectedLevel] ?? 0;

  return (
    <div
      data-testid="menu-modal"
      className="fixed inset-0 z-30 flex items-end justify-center p-4 sm:items-center"
      style={{ backgroundColor: 'rgba(10, 7, 5, 0.56)' }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="menu-modal-title"
    >
      <div
        className="w-full max-w-md rounded-3xl border border-amber-200/15 p-5 shadow-[0_24px_70px_rgba(0,0,0,0.72)] sm:p-6"
        style={{
          background:
            'linear-gradient(165deg, rgba(36, 25, 18, 0.92) 0%, rgba(19, 13, 10, 0.94) 100%)',
          boxShadow:
            'inset 0 1px 0 rgba(255, 240, 220, 0.12), 0 24px 64px rgba(0, 0, 0, 0.72)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2
              id="menu-modal-title"
              className="font-display text-2xl font-black tracking-tight text-amber-50"
            >
              Menü
            </h2>
            <p className="text-xs font-medium text-amber-200/70">
              Hatay Koşusu 3D
            </p>
          </div>

          <button
            type="button"
            data-testid="close-menu-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onClose();
            }}
            aria-label="Menüyü Kapat"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-2xl border border-white/10 text-amber-100/85 transition-colors hover:border-amber-300/40 hover:text-white"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.06)' }}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Play Mode Toggle */}
        <div
          className="mt-5 grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 p-1"
          style={{ backgroundColor: 'rgba(0, 0, 0, 0.28)' }}
        >
          <button
            type="button"
            data-testid="mode-story-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onSelectPlayMode('story');
            }}
            aria-pressed={playMode === 'story'}
            className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold whitespace-nowrap transition-all sm:text-sm ${
              playMode === 'story'
                ? 'bg-amber-500 text-stone-950 shadow-md'
                : 'text-amber-100/75 hover:text-white'
            }`}
          >
            <MapPin className="h-4 w-4 shrink-0" />
            <span>500 Bölüm</span>
          </button>

          <button
            type="button"
            data-testid="mode-endless-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onSelectPlayMode('endless');
            }}
            aria-pressed={playMode === 'endless'}
            className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-extrabold whitespace-nowrap transition-all sm:text-sm ${
              playMode === 'endless'
                ? 'bg-sky-400 text-stone-950 shadow-md'
                : 'text-amber-100/75 hover:text-white'
            }`}
          >
            <InfinityIcon className="h-4 w-4 shrink-0" />
            <span>Sonsuz Mod</span>
          </button>
        </div>

        {/* Active Level / Endless Route */}
        <div
          className="mt-3 rounded-2xl border border-white/10 p-3.5"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.04)' }}
        >
          {playMode === 'story' ? (
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-display text-base font-black text-white tabular-nums">
                    Bölüm {selectedLevel}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3].map((idx) => (
                      <Star
                        key={idx}
                        className={`h-3.5 w-3.5 ${
                          idx <= levelStars
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-stone-600'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div className="mt-0.5 truncate text-xs font-semibold text-amber-300">
                  {levelCfg.theme.name}
                </div>
                <div className="mt-0.5 truncate text-[11px] text-amber-100/70">
                  {levelCfg.modeTitle} · {levelCfg.goalLabel}
                </div>
              </div>

              <button
                type="button"
                data-testid="open-level-map-btn"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenLevelMap();
                }}
                className="font-display flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/20 px-3.5 py-2 text-xs font-black whitespace-nowrap text-amber-200 transition-colors hover:bg-amber-500/35 hover:text-white"
              >
                <MapPin className="h-4 w-4 text-amber-400" />
                <span>Bölüm Haritası</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {REGIONS.map((reg) => {
                const active = reg.id === selectedRegion;
                return (
                  <button
                    key={reg.id}
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectRegion(reg.id);
                    }}
                    aria-pressed={active}
                    className={`min-h-11 cursor-pointer rounded-xl border px-3 py-2 text-left transition-all ${
                      active
                        ? 'border-amber-300/70 text-white shadow-sm'
                        : 'border-white/10 text-amber-100/75 hover:border-white/25 hover:text-white'
                    }`}
                    style={{
                      backgroundColor: active
                        ? reg.id === 'antakya'
                          ? 'rgba(180, 83, 9, 0.72)'
                          : 'rgba(2, 132, 199, 0.72)'
                        : 'rgba(0, 0, 0, 0.25)',
                    }}
                  >
                    <div className="font-display text-sm font-bold leading-tight">
                      {reg.id === 'antakya' ? 'Antakya Çarşı' : 'İskenderun Sahil'}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] opacity-80">
                      {reg.id === 'antakya' ? 'Tarihi taş kemerler' : 'Palmiye & Akdeniz'}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Market Button */}
        <button
          type="button"
          data-testid="open-market-btn"
          onClick={(e) => {
            e.currentTarget.blur();
            onOpenMarket('characters');
          }}
          className="mt-3 flex min-h-12 w-full cursor-pointer items-center justify-between rounded-2xl border border-amber-300/30 px-4 py-3 text-left transition-colors hover:border-amber-300/60"
          style={{ backgroundColor: 'rgba(255, 255, 255, 0.06)' }}
        >
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-sm font-black text-amber-50">
                Market
              </div>
              <div className="text-[11px] text-amber-200/70">
                {CHARACTERS.length} Karakter · {MARKET_OUTFITS.length} Kostüm · {MARKET_SKATEBOARDS.length} Kaykay
              </div>
            </div>
          </div>
          <span className="text-xs font-bold text-amber-300">Aç</span>
        </button>

        {/* Vault Balance, Best Score & Sound Toggle */}
        <div className="mt-3 flex items-center gap-2.5">
          <div
            data-testid="title-vault-balance"
            className="flex min-h-11 flex-1 items-center justify-between rounded-2xl border border-white/10 px-3.5 py-2"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.04)' }}
          >
            <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-200/80">
              <Coins className="h-4 w-4 text-amber-400" />
              Kasa
            </span>
            <span className="font-display text-base font-black text-amber-300 tabular-nums">
              {vaultGold.toLocaleString('tr-TR')}
            </span>
          </div>

          {bestScore > 0 && (
            <div
              className="flex min-h-11 items-center gap-1.5 rounded-2xl border border-white/10 px-3 py-2"
              style={{ backgroundColor: 'rgba(255, 255, 255, 0.04)' }}
            >
              <Trophy className="h-4 w-4 text-amber-400" />
              <span className="font-display text-sm font-bold text-white tabular-nums">
                {bestScore.toLocaleString('tr-TR')}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={isMuted ? 'Sesi Aç' : 'Sesi Kapat'}
            className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-2xl border border-white/10 px-3.5 py-2 text-xs font-bold whitespace-nowrap text-amber-100 transition-colors hover:border-amber-300/40 hover:text-white"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.06)' }}
          >
            {isMuted ? (
              <>
                <VolumeX className="h-4 w-4 text-rose-400" />
                <span>Sessiz</span>
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4 text-amber-300" />
                <span>Ses Açık</span>
              </>
            )}
          </button>
        </div>

        {/* Primary Play CTA inside Menu */}
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onStart();
          }}
          className="font-display mt-4 flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-amber-500 px-5 py-3 text-base font-black tracking-wide text-stone-950 shadow-lg transition-transform hover:bg-amber-400 active:scale-[0.99]"
        >
          <Play className="h-5 w-5 fill-stone-950" />
          <span>
            {playMode === 'story' ? `BÖLÜM ${selectedLevel} OYNA` : 'SONSUZ KOŞUYA BAŞLA'}
          </span>
        </button>
      </div>
    </div>
  );
}
