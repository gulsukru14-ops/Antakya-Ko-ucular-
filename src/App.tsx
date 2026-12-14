/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { LevelMapModal } from './components/LevelMapModal';
import { MarketModal } from './components/MarketModal';
import { MenuModal } from './components/MenuModal';
import { GameOverModal, LevelCompleteModal, PauseModal } from './components/Modals';
import { SplashScreen } from './components/SplashScreen';
import { TitleOverlay } from './components/TitleOverlay';
import { SoundEngine } from './game/audio';
import type { CharacterLoadStatus } from './game/characterLoader';
import { RunnerEngine } from './game/engine';
import {
  SKATEBOARD_COOLDOWN,
  SKATEBOARD_DURATION,
  equipMarketItem,
  loadBestScore,
  loadMarketState,
  loadStoryProgress,
  purchaseMarketItem,
  saveMarketState,
} from './game/rules';
import {
  TOTAL_STORY_LEVELS,
  type CharacterId,
  type GameState,
  type HudSnapshot,
  type LevelCompleteSummary,
  type MarketCategory,
  type MarketSaveState,
  type PlayMode,
  type RegionId,
  type RunSummary,
  type StoryProgress,
} from './game/types';

function loadInitialMarketState(): MarketSaveState {
  const loaded = loadMarketState();
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const testVault = params.get('test_vault');
    if (testVault !== null) {
      const parsed = Number.parseInt(testVault, 10);
      if (
        Number.isFinite(parsed) &&
        parsed >= 0 &&
        window.sessionStorage.getItem('hatay_test_vault_seeded') !== testVault
      ) {
        window.sessionStorage.setItem('hatay_test_vault_seeded', testVault);
        return saveMarketState({ ...loaded, vaultGold: parsed });
      }
    }
  }
  return loaded;
}

const INITIAL_HUD: HudSnapshot = {
  playMode: 'story',
  levelGoal: null,
  score: 0,
  distance: 0,
  coins: 0,
  vaultGold: 0,
  multiplier: 1,
  speedKmh: 50,
  speedBoostActive: false,
  chaseAlert: true,
  chaseDangerRatio: 0.72,
  skateboardActive: false,
  skateboardRemaining: 0,
  skateboardDuration: SKATEBOARD_DURATION,
  skateboardCooldown: 0,
  skateboardCooldownTotal: SKATEBOARD_COOLDOWN,
  starterShieldActive: false,
  activePowerUps: [],
  nearMiss: null,
  pickupToast: null,
  culturalCard: null,
  monumentCard: null,
  sceneZoneBadge: null,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RunnerEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);

  const [gameState, setGameState] = useState<GameState>('title');
  const [playMode, setPlayMode] = useState<PlayMode>('story');
  const [storyProgress, setStoryProgress] = useState<StoryProgress>(() =>
    loadStoryProgress(),
  );
  const [selectedLevel, setSelectedLevel] = useState<number>(
    () => loadStoryProgress().acikBolum,
  );
  const [splashVisible, setSplashVisible] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') !== '1' && params.get('skip_splash') !== '1';
  });
  const [engineReady, setEngineReady] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [levelMapOpen, setLevelMapOpen] = useState(false);
  const [marketState, setMarketState] = useState<MarketSaveState>(() =>
    loadInitialMarketState(),
  );
  const [selectedCharacter, setSelectedCharacter] = useState<CharacterId>(
    () => marketState.equippedCharacter,
  );
  const [selectedRegion, setSelectedRegion] = useState<RegionId>('antakya');
  const [bestScore, setBestScore] = useState<number>(() => loadBestScore());
  const [marketOpen, setMarketOpen] = useState(false);
  const [marketInitialTab, setMarketInitialTab] =
    useState<MarketCategory>('characters');
  const [marketFeedback, setMarketFeedback] = useState<{
    tone: 'error' | 'success';
    message: string;
  } | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    vaultGold: marketState.vaultGold,
  }));
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [levelCompleteSummary, setLevelCompleteSummary] =
    useState<LevelCompleteSummary | null>(null);
  const [charLoadStatus, setCharLoadStatus] = useState<CharacterLoadStatus | null>(
    null,
  );
  const [charStatusDismissed, setCharStatusDismissed] = useState(false);

  useEffect(() => {
    document.body.dataset.state = gameState;
  }, [gameState]);

  useEffect(() => {
    setCharStatusDismissed(false);
  }, [selectedCharacter]);

  const handleToggleMute = useCallback(() => {
    if (!soundRef.current) return;
    const nextMuted = soundRef.current.toggleMute();
    setIsMuted(nextMuted);
  }, []);

  const handleSkipTrack = useCallback(() => {
    const sound = soundRef.current;
    if (!sound) return;
    const next = sound.skipMusicTrack();
    if (next) {
      setHud((prev) => ({
        ...prev,
        musicTrackTitle: next.title,
        musicTrackSeq: sound.getMusicChangeSeq(),
      }));
    }
  }, []);

  const handleRewardCoinLand = useCallback(() => {
    soundRef.current?.playCoin();
  }, []);

  const handleRewardTransferComplete = useCallback(() => {
    const persisted = saveMarketState(marketStateRef.current);
    setMarketState(persisted);
  }, []);

  const handleStart = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    setMenuOpen(false);
    setMarketOpen(false);
    setLevelMapOpen(false);
    setRunSummary(null);
    setLevelCompleteSummary(null);
    const activeChar = marketStateRef.current.equippedCharacter;
    setSelectedCharacter(activeChar);
    engine.selectCharacter(activeChar);
    engine.setPlayConfig(playMode, selectedLevel);
    setHud((prev) => ({
      ...INITIAL_HUD,
      playMode,
      vaultGold: prev.vaultGold,
    }));
    setGameState('playing');
    document.body.dataset.state = 'playing';
    engine.startRun();
  }, [playMode, selectedLevel]);

  const handlePause = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const current = engine.getState();
    if (current === 'playing') {
      engine.pauseRun();
      setGameState('paused');
    } else if (current === 'paused') {
      engine.resumeRun();
      setGameState('playing');
    }
  }, []);

  const handleResume = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.resumeRun();
    setGameState('playing');
  }, []);

  const handleReturnToTitle = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.returnToTitle();
    const activeChar = marketStateRef.current.equippedCharacter;
    setSelectedCharacter(activeChar);
    engine.selectCharacter(activeChar);
    setRunSummary(null);
    setLevelCompleteSummary(null);
    setStoryProgress(loadStoryProgress());
    setBestScore(loadBestScore());
    setGameState('title');
  }, []);

  const handleSelectPlayMode = useCallback(
    (mode: PlayMode) => {
      setPlayMode(mode);
      engineRef.current?.setPlayConfig(mode, selectedLevel);
    },
    [selectedLevel],
  );

  const handleSelectLevel = useCallback((lvl: number, autoStart = false) => {
    const clamped = Math.max(1, Math.min(TOTAL_STORY_LEVELS, Math.floor(lvl)));
    setPlayMode('story');
    setSelectedLevel(clamped);
    engineRef.current?.setPlayConfig('story', clamped);
    if (autoStart) {
      const engine = engineRef.current;
      if (!engine) return;
      setLevelMapOpen(false);
      setMarketOpen(false);
      setRunSummary(null);
      setLevelCompleteSummary(null);
      setHud((prev) => ({
        ...INITIAL_HUD,
        playMode: 'story',
        vaultGold: prev.vaultGold,
      }));
      setGameState('playing');
      document.body.dataset.state = 'playing';
      engine.startRun();
    }
  }, []);

  const handleNextLevel = useCallback(() => {
    const current = levelCompleteSummary?.level ?? selectedLevel;
    const nextLvl =
      current < TOTAL_STORY_LEVELS ? current + 1 : TOTAL_STORY_LEVELS;
    handleSelectLevel(nextLvl, true);
  }, [handleSelectLevel, levelCompleteSummary, selectedLevel]);

  const handleOpenMarket = useCallback(
    (category: MarketCategory = 'characters') => {
      setMenuOpen(false);
      setMarketInitialTab(category);
      setMarketFeedback(null);
      setMarketOpen(true);
    },
    [],
  );

  const handleBuyMarketItem = useCallback(
    (category: MarketCategory, itemId: string) => {
      const res = purchaseMarketItem(marketState, category, itemId);
      setMarketState(res.nextState);
      engineRef.current?.setMarketState(res.nextState);
      if (
        category === 'characters' &&
        res.status !== 'insufficient_gold' &&
        res.status !== 'not_found'
      ) {
        setSelectedCharacter(res.nextState.equippedCharacter);
        engineRef.current?.selectCharacter(res.nextState.equippedCharacter);
      }
      if (res.status === 'insufficient_gold') {
        setMarketFeedback({ tone: 'error', message: res.message });
      } else {
        setMarketFeedback({ tone: 'success', message: res.message });
      }
    },
    [marketState],
  );

  const handleEquipMarketItem = useCallback(
    (category: MarketCategory, itemId: string) => {
      const res = equipMarketItem(marketState, category, itemId);
      setMarketState(res.nextState);
      engineRef.current?.setMarketState(res.nextState);
      if (category === 'characters' && res.status !== 'not_found') {
        setSelectedCharacter(res.nextState.equippedCharacter);
        engineRef.current?.selectCharacter(res.nextState.equippedCharacter);
      }
      setMarketFeedback({ tone: 'success', message: res.message });
    },
    [marketState],
  );

  const callbacksRef = useRef({
    onStart: handleStart,
    onPause: handlePause,
    onToggleMute: handleToggleMute,
  });
  callbacksRef.current = {
    onStart: handleStart,
    onPause: handlePause,
    onToggleMute: handleToggleMute,
  };

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const sound = new SoundEngine();
    soundRef.current = sound;

    const engine = new RunnerEngine(mountEl, sound, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onMarketStateChange: (nextMarket) => setMarketState(nextMarket),
      onCharacterLoadStatus: (status) => setCharLoadStatus(status),
      onGameOver: (summary) => {
        setRunSummary(summary);
        setBestScore(summary.bestScore);
        setGameState('gameover');
      },
      onLevelComplete: (summary) => {
        setLevelCompleteSummary(summary);
        setStoryProgress(loadStoryProgress());
        setSelectedLevel(summary.nextLevelUnlocked);
        setBestScore(loadBestScore());
        setGameState('level_complete');
      },
      onPauseRequest: () => callbacksRef.current.onPause(),
      onMuteToggleRequest: () => callbacksRef.current.onToggleMute(),
      onStartFromTitleRequest: () => {
        if (
          !splashVisibleRef.current &&
          !menuOpenRef.current &&
          !marketOpenRef.current &&
          !levelMapOpenRef.current
        ) {
          callbacksRef.current.onStart();
        }
      },
    });
    engine.setMarketState(marketStateRef.current);
    engine.setPlayConfig(playModeRef.current, selectedLevelRef.current);
    engineRef.current = engine;
    const initialLoadStatus = engine.getActiveCharacterLoadStatus();
    if (initialLoadStatus) {
      setCharLoadStatus(initialLoadStatus);
    }
    setEngineReady(true);

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      setSplashVisible(false);
      setGameState('playing');
      document.body.dataset.state = 'playing';
      engine.startRun();
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const splashVisibleRef = useRef(splashVisible);
  splashVisibleRef.current = splashVisible;
  const menuOpenRef = useRef(menuOpen);
  menuOpenRef.current = menuOpen;
  const marketOpenRef = useRef(marketOpen);
  marketOpenRef.current = marketOpen;
  const levelMapOpenRef = useRef(levelMapOpen);
  levelMapOpenRef.current = levelMapOpen;
  const marketStateRef = useRef(marketState);
  marketStateRef.current = marketState;
  const playModeRef = useRef(playMode);
  playModeRef.current = playMode;
  const selectedLevelRef = useRef(selectedLevel);
  selectedLevelRef.current = selectedLevel;

  const handleSelectCharacter = (id: CharacterId) => {
    setSelectedCharacter(id);
    if (marketState.unlockedCharacters.includes(id)) {
      const res = equipMarketItem(marketState, 'characters', id);
      setMarketState(res.nextState);
      engineRef.current?.setMarketState(res.nextState);
    }
    engineRef.current?.selectCharacter(id);
  };

  const handleSelectRegion = (id: RegionId) => {
    setSelectedRegion(id);
    engineRef.current?.selectRegion(id);
  };

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#1a120b]">
      {/* Isolated WebGL Canvas Mount */}
      <div
        ref={canvasMountRef}
        data-testid="game-canvas-mount"
        className="absolute inset-0 h-full w-full"
      />

      {gameState === 'title' && !splashVisible && (
        <TitleOverlay
          selectedCharacter={selectedCharacter}
          unlockedCharacters={marketState.unlockedCharacters}
          onSelectCharacter={handleSelectCharacter}
          onStart={handleStart}
          onOpenMenu={() => setMenuOpen(true)}
          onOpenMarket={handleOpenMarket}
        />
      )}

      {!splashVisible &&
        charLoadStatus &&
        !charStatusDismissed &&
        (gameState === 'title' || gameState === 'playing') && (
          <div
            data-testid="glb-load-status"
            data-source={charLoadStatus.source}
            className={`pointer-events-auto absolute z-20 flex max-w-[270px] items-start gap-2 rounded-xl border px-2.5 py-1.5 text-[11px] leading-snug shadow-lg sm:max-w-[330px] ${
              gameState === 'title'
                ? 'left-3 top-3 sm:left-5 sm:top-5'
                : 'left-2.5 top-[72px] sm:left-4 sm:top-[82px]'
            } ${
              charLoadStatus.source === 'glb'
                ? 'border-emerald-400/35 bg-[#0f2419]/90 text-emerald-100'
                : 'border-amber-400/45 bg-[#2a170b]/92 text-amber-100'
            }`}
          >
            <span
              className={`mt-0.5 shrink-0 font-bold ${
                charLoadStatus.source === 'glb'
                  ? 'text-emerald-300'
                  : 'text-amber-300'
              }`}
            >
              {charLoadStatus.source === 'glb' ? 'GLB' : 'YEDEK'}
            </span>
            <div className="min-w-0 flex-1 break-words">
              {charLoadStatus.source === 'glb' ? (
                <p>
                  <span className="font-bold text-white">
                    {charLoadStatus.charName}
                  </span>{' '}
                  ·{' '}
                  <span className="font-mono text-[10px] text-emerald-200">
                    {charLoadStatus.modelUrl}
                  </span>
                </p>
              ) : (
                <>
                  <p className="font-bold text-amber-200">
                    {charLoadStatus.charName} (.glb yüklenemedi)
                  </p>
                  <p className="text-[10px] text-amber-100/90">
                    {charLoadStatus.reason}
                  </p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setCharStatusDismissed(true)}
              aria-label="Model durum kutusunu kapat"
              className="shrink-0 rounded px-1 text-xs font-bold text-white/65 hover:text-white"
            >
              ×
            </button>
          </div>
        )}

      {menuOpen && gameState === 'title' && !splashVisible && (
        <MenuModal
          playMode={playMode}
          selectedLevel={selectedLevel}
          storyProgress={storyProgress}
          selectedRegion={selectedRegion}
          bestScore={bestScore}
          vaultGold={marketState.vaultGold}
          isMuted={isMuted}
          onSelectPlayMode={handleSelectPlayMode}
          onSelectRegion={handleSelectRegion}
          onOpenLevelMap={() => {
            setMenuOpen(false);
            setLevelMapOpen(true);
          }}
          onOpenMarket={handleOpenMarket}
          onToggleMute={handleToggleMute}
          onStart={handleStart}
          onClose={() => setMenuOpen(false)}
        />
      )}

      {gameState === 'playing' && (
        <GameHud
          hud={hud}
          isMuted={isMuted}
          onPause={handlePause}
          onToggleMute={handleToggleMute}
          onSkipTrack={handleSkipTrack}
        />
      )}

      {gameState === 'paused' && (
        <PauseModal
          onResume={handleResume}
          onRestart={handleStart}
          onReturnToTitle={handleReturnToTitle}
        />
      )}

      {gameState === 'gameover' && runSummary && (
        <GameOverModal
          summary={runSummary}
          vaultGold={marketState.vaultGold}
          onRestart={handleStart}
          onOpenMarket={() => handleOpenMarket('characters')}
          onReturnToTitle={handleReturnToTitle}
          onCoinLand={handleRewardCoinLand}
          onRewardTransferComplete={handleRewardTransferComplete}
        />
      )}

      {gameState === 'level_complete' && levelCompleteSummary && (
        <LevelCompleteModal
          summary={levelCompleteSummary}
          vaultGold={marketState.vaultGold}
          onNextLevel={handleNextLevel}
          onOpenMarket={() => handleOpenMarket('characters')}
          onOpenLevelMap={() => setLevelMapOpen(true)}
          onReturnToTitle={handleReturnToTitle}
          onCoinLand={handleRewardCoinLand}
          onRewardTransferComplete={handleRewardTransferComplete}
        />
      )}

      {levelMapOpen && (
        <LevelMapModal
          storyProgress={storyProgress}
          selectedLevel={selectedLevel}
          onSelectLevel={handleSelectLevel}
          onClose={() => setLevelMapOpen(false)}
        />
      )}

      {marketOpen && (
        <MarketModal
          marketState={marketState}
          initialCategory={marketInitialTab}
          feedback={marketFeedback}
          onBuy={handleBuyMarketItem}
          onEquip={handleEquipMarketItem}
          onClose={() => {
            setMarketOpen(false);
            if (!marketState.unlockedCharacters.includes(selectedCharacter)) {
              setSelectedCharacter(marketState.equippedCharacter);
              engineRef.current?.selectCharacter(marketState.equippedCharacter);
            }
          }}
        />
      )}

      {splashVisible && (
        <SplashScreen
          engineReady={engineReady}
          onComplete={() => setSplashVisible(false)}
        />
      )}
    </main>
  );
}
