export interface MusicTrackMeta {
  id: string;
  title: string;
  fileName: string;
}

export const RUN_MUSIC_TRACKS: readonly MusicTrackMeta[] = [
  {
    id: 'submariner',
    title: 'AKDO, Lvbel C5 - SUBMARINER',
    fileName: 'AKDO__Lvbel_C5_-_SUBMARINER__wGiqpSxw1BE___39928386.m4a',
  },
  {
    id: 'bez_bebek',
    title: 'Bez Bebek - Jenerik Müziği',
    fileName:
      'Bez_Bebek_Orijinal_Dizi_M_zikleri_-_Mayki_Murat_Ba_aran_-_Jenerik_M_zi_i__C75TXaUmZ6M___76f5d56d.m4a',
  },
  {
    id: 'bir_guldun',
    title: 'Emre Fel ft. Funktakl - Bir Güldün',
    fileName: 'Emre_Fel_ft._Funktakl_-_Bir_G_ld_n__bnZoviZwjSc___4906427a.m4a',
  },
  {
    id: 'iki_kisiyiz',
    title: 'İki Kişiyiz Yanımda Batu Var (Remix)',
    fileName:
      '_ki_Ki_iyiz_Yan_mda_Batu_Var___Yasin__im_ek_Remix___ORGAN_ZE_x_Demet_Akal_n__0TyoHZ77p_o___41a7ce43.m4a',
  },
  {
    id: 'kosa_kosa',
    title: 'Sen Çağırsan Sevgilim Koşa Koşa Gelerem',
    fileName:
      'Kore_klip_Sen__a__rsan_Sevgilim_Ko_a_Ko_a_Gelerem__XC46SN4iXp0___65e56b67.m4a',
  },
  {
    id: 'gel_canim',
    title: 'Yusuf Johar - Gel Canım Gel Canım',
    fileName: 'YUSUF_JOHAR_2016_GEL_CANIM_GEL_CANIM__YEN___ie7rqBiwSDc___4a8b803b.m4a',
  },
] as const;

export const MIN_MUSIC_SEGMENT_SEC = 16;
export const MAX_MUSIC_SEGMENT_SEC = 42;
export const MUSIC_CROSSFADE_SEC = 1.25;
export const MUSIC_FADE_IN_SEC = 0.9;
export const MUSIC_MAX_VOLUME = 0.42;

export interface TrackSegmentPlan {
  startRatio: number;
  startOffsetSec: number;
  targetDurationSec: number;
  crossfadeLeadSec: number;
}

export function resolveMusicAssetUrl(fileName: string, baseUrl?: string): string {
  let resolvedBase = baseUrl;
  if (!resolvedBase) {
    const metaEnv =
      typeof import.meta !== 'undefined'
        ? (import.meta as { env?: { BASE_URL?: string } }).env
        : undefined;
    resolvedBase = metaEnv?.BASE_URL ?? './';
  }
  const normalizedBase = resolvedBase.endsWith('/')
    ? resolvedBase
    : `${resolvedBase}/`;
  return `${normalizedBase}assets/aistudio/${fileName}`;
}

export function createShuffledTrackQueue(
  trackCount: number,
  lastTrackIndex?: number,
  rng: () => number = Math.random,
): number[] {
  if (trackCount <= 0) return [];
  const indices = Array.from({ length: trackCount }, (_, idx) => idx);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.max(0, Math.floor(rng() * (i + 1))));
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }
  if (
    trackCount > 1 &&
    lastTrackIndex !== undefined &&
    indices[0] === lastTrackIndex
  ) {
    const swapIdx =
      1 + Math.min(trackCount - 2, Math.max(0, Math.floor(rng() * (trackCount - 1))));
    const tmp = indices[0];
    indices[0] = indices[swapIdx];
    indices[swapIdx] = tmp;
  }
  return indices;
}

export function planTrackSegment(options: {
  trackDurationSec?: number;
  minDurationSec?: number;
  maxDurationSec?: number;
  preferredDurationSec?: number;
  preferredStartRatio?: number;
  rng?: () => number;
} = {}): TrackSegmentPlan {
  const rng = options.rng ?? Math.random;
  const minDur = Math.max(6, options.minDurationSec ?? MIN_MUSIC_SEGMENT_SEC);
  const maxDur = Math.max(minDur, options.maxDurationSec ?? MAX_MUSIC_SEGMENT_SEC);

  const rawDuration =
    options.preferredDurationSec !== undefined &&
    Number.isFinite(options.preferredDurationSec)
      ? Math.max(minDur, Math.min(maxDur, options.preferredDurationSec))
      : minDur + rng() * (maxDur - minDur);

  // 35% start near track intro (0..4%), 65% jump into varied mid-song parts (15%..58%)
  const startRatio =
    options.preferredStartRatio !== undefined &&
    Number.isFinite(options.preferredStartRatio)
      ? Math.max(0, Math.min(0.75, options.preferredStartRatio))
      : rng() < 0.35
        ? rng() * 0.04
        : 0.15 + rng() * 0.43;

  const trackDur = options.trackDurationSec;
  if (trackDur === undefined || !Number.isFinite(trackDur) || trackDur <= 0) {
    return {
      startRatio,
      startOffsetSec: 0,
      targetDurationSec: rawDuration,
      crossfadeLeadSec: Math.min(MUSIC_CROSSFADE_SEC, rawDuration * 0.25),
    };
  }

  const tailGuardSec = Math.min(0.8, trackDur * 0.08);
  const usableTrackSec = Math.max(1, trackDur - tailGuardSec);
  const targetDurationSec = Math.min(rawDuration, usableTrackSec);
  const maxStartOffset = Math.max(0, usableTrackSec - targetDurationSec);
  const startOffsetSec = Math.max(
    0,
    Math.min(maxStartOffset, trackDur * startRatio),
  );
  const remainingSec = Math.max(1, usableTrackSec - startOffsetSec);
  const finalDurationSec = Math.min(targetDurationSec, remainingSec);

  return {
    startRatio,
    startOffsetSec,
    targetDurationSec: finalDurationSec,
    crossfadeLeadSec: Math.min(MUSIC_CROSSFADE_SEC, finalDurationSec * 0.25),
  };
}

interface DeckRuntime {
  audio: HTMLAudioElement;
  trackIndex: number;
  state: 'idle' | 'fading_in' | 'playing' | 'fading_out';
  elapsedSec: number;
  fadeTimerSec: number;
  fadeDurationSec: number;
  fadeStartVol: number;
  currentVolume: number;
  preferredDurationSec: number;
  preferredStartRatio: number;
  targetDurationSec: number;
  crossfadeLeadSec: number;
  seekApplied: boolean;
  crossfadeTriggered: boolean;
  playGen: number;
}

export interface NowPlayingEvent {
  track: MusicTrackMeta;
  seq: number;
}

export class ShuffledMusicPlayer {
  private decks: [DeckRuntime, DeckRuntime] | null = null;
  private activeDeckIdx: 0 | 1 = 0;
  private queue: number[] = [];
  private lastTrackIndex: number | undefined = undefined;
  private muted = false;
  private wantPlaying = false;
  private paused = false;
  private hiddenPaused = false;
  private needsPlayRetry = false;
  private consecutiveErrors = 0;
  private playGenCounter = 0;
  private changeSeq = 0;
  private currentTrack: MusicTrackMeta | null = null;
  private onTrackChange?: (event: NowPlayingEvent) => void;
  private visibilityListener: (() => void) | null = null;
  private cleanupListeners: Array<() => void> = [];
  private disposed = false;

  constructor(options: { onTrackChange?: (event: NowPlayingEvent) => void } = {}) {
    this.onTrackChange = options.onTrackChange;
    if (typeof window !== 'undefined' && typeof Audio !== 'undefined') {
      this.initDecks();
    }
  }

  private createDeckRuntime(): DeckRuntime {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.loop = false;
    audio.volume = 0;
    return {
      audio,
      trackIndex: -1,
      state: 'idle',
      elapsedSec: 0,
      fadeTimerSec: 0,
      fadeDurationSec: MUSIC_FADE_IN_SEC,
      fadeStartVol: 0,
      currentVolume: 0,
      preferredDurationSec: MIN_MUSIC_SEGMENT_SEC,
      preferredStartRatio: 0,
      targetDurationSec: MIN_MUSIC_SEGMENT_SEC,
      crossfadeLeadSec: MUSIC_CROSSFADE_SEC,
      seekApplied: false,
      crossfadeTriggered: false,
      playGen: 0,
    };
  }

  private initDecks(): void {
    const d0 = this.createDeckRuntime();
    const d1 = this.createDeckRuntime();
    this.decks = [d0, d1];

    ([0, 1] as const).forEach((deckIdx) => {
      const deck = this.decks![deckIdx];
      const onLoadedMetadata = () => {
        if (this.disposed) return;
        this.applyMetadataSeek(deck);
      };
      const onEnded = () => {
        if (this.disposed) return;
        if (
          this.wantPlaying &&
          !this.paused &&
          !this.hiddenPaused &&
          deckIdx === this.activeDeckIdx &&
          (deck.state === 'playing' || deck.state === 'fading_in')
        ) {
          this.advanceToNextTrack(false);
        }
      };
      const onError = () => {
        if (this.disposed) return;
        if (
          this.wantPlaying &&
          deckIdx === this.activeDeckIdx &&
          deck.state !== 'idle' &&
          deck.state !== 'fading_out'
        ) {
          this.consecutiveErrors += 1;
          if (this.consecutiveErrors < RUN_MUSIC_TRACKS.length) {
            this.advanceToNextTrack(false);
          } else {
            this.needsPlayRetry = true;
          }
        }
      };

      deck.audio.addEventListener('loadedmetadata', onLoadedMetadata);
      deck.audio.addEventListener('ended', onEnded);
      deck.audio.addEventListener('error', onError);
      this.cleanupListeners.push(() => {
        deck.audio.removeEventListener('loadedmetadata', onLoadedMetadata);
        deck.audio.removeEventListener('ended', onEnded);
        deck.audio.removeEventListener('error', onError);
      });
    });

    if (typeof document !== 'undefined') {
      this.visibilityListener = () => {
        if (this.disposed) return;
        if (document.hidden) {
          if (this.wantPlaying && !this.paused) {
            this.hiddenPaused = true;
            this.pauseDeckAudio();
          }
        } else if (this.hiddenPaused) {
          this.hiddenPaused = false;
          if (this.wantPlaying && !this.paused && !this.muted) {
            this.resumeActiveDeck();
          }
        }
      };
      document.addEventListener('visibilitychange', this.visibilityListener);
    }
  }

  public setOnTrackChange(cb?: (event: NowPlayingEvent) => void): void {
    this.onTrackChange = cb;
  }

  public getCurrentTrack(): MusicTrackMeta | null {
    return this.currentTrack;
  }

  public getChangeSeq(): number {
    return this.changeSeq;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (!this.decks) return;
    for (const deck of this.decks) {
      deck.audio.muted = muted;
      if (muted) {
        deck.audio.volume = 0;
      } else {
        deck.audio.volume = Math.max(0, Math.min(1, deck.currentVolume));
      }
    }
    if (!muted && this.wantPlaying && !this.paused && !this.hiddenPaused) {
      this.resumeActiveDeck();
    }
  }

  public unlock(): void {
    if (this.disposed || !this.decks) return;
    if (
      this.wantPlaying &&
      !this.paused &&
      !this.hiddenPaused &&
      !this.muted &&
      this.needsPlayRetry
    ) {
      this.needsPlayRetry = false;
      this.resumeActiveDeck();
    }
  }

  public startRunMusic(): MusicTrackMeta | null {
    if (this.disposed) return null;
    this.wantPlaying = true;
    this.paused = false;
    this.hiddenPaused = typeof document !== 'undefined' && document.hidden;
    this.consecutiveErrors = 0;
    this.needsPlayRetry = false;
    return this.advanceToNextTrack(true);
  }

  public pause(): void {
    this.paused = true;
    this.pauseDeckAudio();
  }

  public resume(): void {
    if (this.disposed || !this.wantPlaying) return;
    this.paused = false;
    this.hiddenPaused = typeof document !== 'undefined' && document.hidden;
    if (!this.hiddenPaused && !this.muted) {
      this.resumeActiveDeck();
    }
  }

  public stopWithFade(fadeSec = 0.45): void {
    this.wantPlaying = false;
    this.paused = false;
    this.needsPlayRetry = false;
    this.currentTrack = null;
    if (!this.decks) return;
    for (const deck of this.decks) {
      if (deck.state !== 'idle') {
        this.beginFadeOut(deck, Math.max(0.05, fadeSec));
      }
    }
  }

  public skipToNext(): MusicTrackMeta | null {
    if (this.disposed || !this.wantPlaying) return null;
    this.paused = false;
    this.consecutiveErrors = 0;
    return this.advanceToNextTrack(true);
  }

  private pauseDeckAudio(): void {
    if (!this.decks) return;
    for (const deck of this.decks) {
      if (!deck.audio.paused) {
        deck.audio.pause();
      }
    }
  }

  private resumeActiveDeck(): void {
    if (!this.decks || this.muted || this.paused || this.hiddenPaused) return;
    const active = this.decks[this.activeDeckIdx];
    if (active.state === 'idle' || active.trackIndex < 0) {
      this.advanceToNextTrack(false);
      return;
    }
    const gen = active.playGen;
    const playPromise = active.audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          if (this.disposed || active.playGen !== gen) return;
          this.consecutiveErrors = 0;
          this.needsPlayRetry = false;
        })
        .catch(() => {
          if (this.disposed || active.playGen !== gen) return;
          this.needsPlayRetry = true;
        });
    }
  }

  private dequeueNextTrackIndex(): number {
    if (this.queue.length === 0) {
      this.queue = createShuffledTrackQueue(
        RUN_MUSIC_TRACKS.length,
        this.lastTrackIndex,
      );
    }
    const nextIdx = this.queue.shift() ?? 0;
    this.lastTrackIndex = nextIdx;
    return nextIdx;
  }

  private advanceToNextTrack(crossfadeOutgoing: boolean): MusicTrackMeta | null {
    if (this.disposed || RUN_MUSIC_TRACKS.length === 0) return null;

    const nextTrackIdx = this.dequeueNextTrackIndex();
    const track = RUN_MUSIC_TRACKS[nextTrackIdx];
    this.currentTrack = track;
    this.changeSeq += 1;
    this.onTrackChange?.({ track, seq: this.changeSeq });

    if (!this.decks) return track;

    const prevDeck = this.decks[this.activeDeckIdx];
    const nextDeckIdx: 0 | 1 = this.activeDeckIdx === 0 ? 1 : 0;
    const nextDeck = this.decks[nextDeckIdx];
    this.activeDeckIdx = nextDeckIdx;

    if (prevDeck.state !== 'idle') {
      if (crossfadeOutgoing && prevDeck.currentVolume > 0.01) {
        this.beginFadeOut(prevDeck, MUSIC_CROSSFADE_SEC);
      } else {
        this.resetDeck(prevDeck);
      }
    }

    const plan = planTrackSegment();
    this.playGenCounter += 1;
    const gen = this.playGenCounter;

    nextDeck.trackIndex = nextTrackIdx;
    nextDeck.state = 'fading_in';
    nextDeck.elapsedSec = 0;
    nextDeck.fadeTimerSec = 0;
    nextDeck.fadeDurationSec = MUSIC_FADE_IN_SEC;
    nextDeck.fadeStartVol = 0;
    nextDeck.currentVolume = 0;
    nextDeck.preferredDurationSec = plan.targetDurationSec;
    nextDeck.preferredStartRatio = plan.startRatio;
    nextDeck.targetDurationSec = plan.targetDurationSec;
    nextDeck.crossfadeLeadSec = plan.crossfadeLeadSec;
    nextDeck.seekApplied = false;
    nextDeck.crossfadeTriggered = false;
    nextDeck.playGen = gen;

    const audio = nextDeck.audio;
    audio.muted = this.muted;
    audio.volume = 0;
    audio.src = resolveMusicAssetUrl(track.fileName);
    try {
      audio.load();
    } catch {
      // Ignore if environment does not implement HTMLMediaElement.load
    }

    if (!this.hiddenPaused && !this.paused) {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (this.disposed || nextDeck.playGen !== gen) return;
            this.consecutiveErrors = 0;
            this.needsPlayRetry = false;
            this.applyMetadataSeek(nextDeck);
          })
          .catch(() => {
            if (this.disposed || nextDeck.playGen !== gen) return;
            this.needsPlayRetry = true;
          });
      }
    }

    return track;
  }

  private applyMetadataSeek(deck: DeckRuntime): void {
    if (deck.seekApplied) return;
    const dur = deck.audio.duration;
    if (!Number.isFinite(dur) || dur <= 0) return;

    const refined = planTrackSegment({
      trackDurationSec: dur,
      preferredDurationSec: deck.preferredDurationSec,
      preferredStartRatio: deck.preferredStartRatio,
    });
    deck.targetDurationSec = refined.targetDurationSec;
    deck.crossfadeLeadSec = refined.crossfadeLeadSec;
    deck.seekApplied = true;

    if (refined.startOffsetSec > 0.25) {
      try {
        deck.audio.currentTime = refined.startOffsetSec;
      } catch {
        // Ignore non-seekable streams
      }
    }
  }

  private beginFadeOut(deck: DeckRuntime, durationSec: number): void {
    if (deck.state === 'idle') return;
    deck.state = 'fading_out';
    deck.fadeTimerSec = 0;
    deck.fadeDurationSec = Math.max(0.05, durationSec);
    deck.fadeStartVol = deck.currentVolume;
  }

  private resetDeck(deck: DeckRuntime): void {
    deck.state = 'idle';
    deck.elapsedSec = 0;
    deck.fadeTimerSec = 0;
    deck.currentVolume = 0;
    deck.audio.volume = 0;
    if (!deck.audio.paused) {
      deck.audio.pause();
    }
  }

  public update(dt: number): void {
    if (this.disposed || !this.decks) return;
    const safeDt = Math.min(Math.max(dt, 0), 0.1);

    for (let i = 0; i < 2; i++) {
      const deck = this.decks[i];
      if (deck.state === 'idle') continue;

      if (deck.state === 'fading_out') {
        deck.fadeTimerSec += safeDt;
        const t = Math.min(1, deck.fadeTimerSec / Math.max(0.05, deck.fadeDurationSec));
        deck.currentVolume = deck.fadeStartVol * (1 - t);
        deck.audio.volume = this.muted
          ? 0
          : Math.max(0, Math.min(1, deck.currentVolume));
        if (t >= 1) {
          this.resetDeck(deck);
        }
        continue;
      }

      if (this.paused || this.hiddenPaused || !this.wantPlaying) {
        continue;
      }

      if (deck.state === 'fading_in') {
        deck.fadeTimerSec += safeDt;
        const t = Math.min(1, deck.fadeTimerSec / Math.max(0.05, deck.fadeDurationSec));
        deck.currentVolume = MUSIC_MAX_VOLUME * t;
        deck.audio.volume = this.muted
          ? 0
          : Math.max(0, Math.min(1, deck.currentVolume));
        if (t >= 1) {
          deck.state = 'playing';
          deck.currentVolume = MUSIC_MAX_VOLUME;
        }
      } else if (deck.state === 'playing') {
        deck.currentVolume = MUSIC_MAX_VOLUME;
        deck.audio.volume = this.muted ? 0 : MUSIC_MAX_VOLUME;
      }

      if (!deck.audio.paused) {
        deck.elapsedSec += safeDt;
      }

      if (
        i === this.activeDeckIdx &&
        !deck.crossfadeTriggered &&
        deck.elapsedSec >= Math.max(2, deck.targetDurationSec - deck.crossfadeLeadSec)
      ) {
        deck.crossfadeTriggered = true;
        this.advanceToNextTrack(true);
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.wantPlaying = false;
    this.currentTrack = null;
    if (this.visibilityListener && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityListener);
      this.visibilityListener = null;
    }
    for (const off of this.cleanupListeners) {
      off();
    }
    this.cleanupListeners = [];
    if (this.decks) {
      for (const deck of this.decks) {
        this.resetDeck(deck);
        deck.audio.removeAttribute('src');
        try {
          deck.audio.load();
        } catch {
          // Ignore
        }
      }
      this.decks = null;
    }
  }
}
