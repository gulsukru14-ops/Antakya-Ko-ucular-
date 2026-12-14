import {
  BASE_FOV,
  BASE_RUN_SPEED,
  CHARACTERS,
  CULTURAL_CARDS,
  LANE_X_POSITIONS,
  MAX_FOV,
  MAX_RUN_SPEED,
  POWERUP_META,
  SCENE_ZONE_ORDER,
  SCENE_ZONES,
  STORY_THEMES,
  TOTAL_STORY_LEVELS,
  type CharacterConfig,
  type CharacterId,
  type CollectibleKind,
  type CulturalCard,
  type LevelConfig,
  type MarketCategory,
  type MarketOutfitItem,
  type MarketSaveState,
  type MarketSkateboardItem,
  type MarketSpecialItem,
  type ObstacleKind,
  type OutfitId,
  type PlayMode,
  type PowerUpKind,
  type RegionId,
  type SceneZoneConfig,
  type SceneZoneId,
  type SkateboardSkinId,
  type SpecialPerkId,
  type StoryCollectTarget,
  type StoryGameMode,
  type StoryProgress,
  type StoryThemeConfig,
} from './types';

export const BEST_SCORE_STORAGE_KEY = 'hatay_kosusu_best_score_v1';
export const STORY_UNLOCKED_STORAGE_KEY = 'acikBolum';
export const STORY_STARS_STORAGE_KEY = 'bolumYildizlari';

export function getCharacterConfig(id: CharacterId): CharacterConfig {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

export function computeRunSpeed(distanceMeters: number): number {
  const clamped = Math.max(0, distanceMeters);
  const progress = Math.min(1, clamped / 2400);
  // Smooth ease-out speed ramp
  const eased = 1 - Math.pow(1 - progress, 1.4);
  return BASE_RUN_SPEED + (MAX_RUN_SPEED - BASE_RUN_SPEED) * eased;
}

export function computeDynamicFov(speed: number): number {
  const ratio = Math.max(
    0,
    Math.min(1, (speed - BASE_RUN_SPEED) / (MAX_RUN_SPEED - BASE_RUN_SPEED)),
  );
  return BASE_FOV + (MAX_FOV - BASE_FOV) * ratio;
}

export interface ObstacleBox {
  x: number;
  z: number;
  halfWidth: number;
  minY: number;
  maxY: number;
  halfDepth: number;
  kind: ObstacleKind;
}

export interface PlayerCollider {
  x: number;
  y: number; // bottom Y of player feet
  z: number;
  halfWidth: number;
  height: number; // reduced when sliding
  halfDepth: number;
}

export type CollisionOutcome = 'none' | 'hit' | 'near_miss';

export function getObstacleBoundingBox(
  kind: ObstacleKind,
  laneIndex: number,
  z: number,
): ObstacleBox {
  const x = LANE_X_POSITIONS[laneIndex] ?? 0;
  switch (kind) {
    case 'wooden_barrier':
      return {
        x,
        z,
        halfWidth: 0.88,
        minY: 0,
        maxY: 1.05,
        halfDepth: 0.42,
        kind,
      };
    case 'kunefe_stall':
      return {
        x,
        z,
        halfWidth: 0.92,
        minY: 0,
        maxY: 1.15,
        halfDepth: 0.62,
        kind,
      };
    case 'hanging_sign':
      // High overhead beam: clear underneath up to 1.12m, blocked above!
      return {
        x,
        z,
        halfWidth: 1.02,
        minY: 1.14,
        maxY: 2.65,
        halfDepth: 0.38,
        kind,
      };
    case 'green_block':
      return {
        x,
        z,
        halfWidth: 0.92,
        minY: 0,
        maxY: 1.02,
        halfDepth: 0.56,
        kind,
      };
    case 'dolmus':
      return {
        x,
        z,
        halfWidth: 0.98,
        minY: 0,
        maxY: 2.35,
        halfDepth: 2.35,
        kind,
      };
  }
}

export interface PlannedObstacle {
  kind: ObstacleKind;
  lane: number;
  zOffset: number;
  moving: boolean;
}

export interface PlannedCollectibleRun {
  lane: number;
  zOffset: number;
  shape: 'line' | 'arc' | 'slide_line';
  count: number;
  peakHeight: number;
  mode: 'meat_line' | 'meat_arc' | 'mixed';
}

export interface PlannedSpawnGroup {
  obstacles: PlannedObstacle[];
  collectibles: PlannedCollectibleRun[];
  clearLane: number;
  powerUpLane: number;
}

/**
 * Deterministic, collision-safe pattern planner:
 * - Guarantees at least 1 completely unobstructed escape lane in every group.
 * - Ensures no two obstacles share a lane within the same group.
 * - Balances Künefe Ocağı, Uzun Çarşı Bariyeri, Yeşil İstif Bloğu, Uzun Çarşı Üst Tente, and Dolmuş.
 * - Avoids placing a moving Dolmuş behind a lane that already has a closer static obstacle.
 */
export function planSpawnGroup(
  patternIndex: number,
  lastStaticObstacleLanes: readonly number[] = [],
): PlannedSpawnGroup {
  const laneA = (patternIndex * 7 + (patternIndex % 3)) % 3;
  const laneB = (laneA + 1) % 3;
  const laneC = (laneA + 2) % 3;
  const variant = patternIndex % 8;

  const obstacles: PlannedObstacle[] = [];
  const collectibles: PlannedCollectibleRun[] = [];

  if (variant === 0) {
    // Künefe Ocağı + curved döner/et jump arc + clear meat line
    obstacles.push({ kind: 'kunefe_stall', lane: laneA, zOffset: 0, moving: false });
    obstacles.push({ kind: 'green_block', lane: laneB, zOffset: -3.5, moving: false });
    collectibles.push({
      lane: laneA,
      zOffset: 0,
      shape: 'arc',
      count: 5,
      peakHeight: 2.0,
      mode: 'meat_arc',
    });
    collectibles.push({
      lane: laneC,
      zOffset: 1,
      shape: 'line',
      count: 5,
      peakHeight: 0.85,
      mode: 'meat_line',
    });
  } else if (variant === 1) {
    // Uzun Çarşı Bariyeri/Tentesi (jump) + Uzun Çarşı Üst Tabela (slide) + clear lane
    obstacles.push({ kind: 'wooden_barrier', lane: laneA, zOffset: 0, moving: false });
    obstacles.push({ kind: 'hanging_sign', lane: laneB, zOffset: -1.5, moving: false });
    collectibles.push({
      lane: laneA,
      zOffset: 0,
      shape: 'arc',
      count: 5,
      peakHeight: 1.95,
      mode: 'meat_arc',
    });
    collectibles.push({
      lane: laneB,
      zOffset: 1.5,
      shape: 'slide_line',
      count: 4,
      peakHeight: 0.48,
      mode: 'meat_line',
    });
    collectibles.push({
      lane: laneC,
      zOffset: 0,
      shape: 'line',
      count: 4,
      peakHeight: 0.85,
      mode: 'mixed',
    });
  } else if (variant === 2) {
    // Yeşil İstif Bloğu + Künefe Ocağı + clear lane
    obstacles.push({ kind: 'green_block', lane: laneA, zOffset: 0, moving: false });
    obstacles.push({ kind: 'kunefe_stall', lane: laneC, zOffset: -2.5, moving: false });
    collectibles.push({
      lane: laneA,
      zOffset: 0,
      shape: 'arc',
      count: 5,
      peakHeight: 1.95,
      mode: 'meat_arc',
    });
    collectibles.push({
      lane: laneB,
      zOffset: 1.5,
      shape: 'line',
      count: 5,
      peakHeight: 0.85,
      mode: 'meat_line',
    });
    return {
      obstacles,
      collectibles,
      clearLane: laneB,
      powerUpLane: laneB,
    };
  } else if (variant === 3) {
    // Dolmuş (untouched vehicle) + Uzun Çarşı Bariyeri + clear meat lane
    const canMoveDolmus = !lastStaticObstacleLanes.includes(laneA);
    obstacles.push({
      kind: 'dolmus',
      lane: laneA,
      zOffset: 0,
      moving: canMoveDolmus,
    });
    obstacles.push({ kind: 'wooden_barrier', lane: laneB, zOffset: 1.2, moving: false });
    collectibles.push({
      lane: laneC,
      zOffset: 2,
      shape: 'line',
      count: 6,
      peakHeight: 0.85,
      mode: 'meat_line',
    });
  } else if (variant === 4) {
    // Twin Uzun Çarşı slide signs + Yeşil İstif Bloğu? No, keep laneC completely clear!
    obstacles.push({ kind: 'hanging_sign', lane: laneA, zOffset: 0, moving: false });
    obstacles.push({ kind: 'hanging_sign', lane: laneB, zOffset: 0, moving: false });
    collectibles.push({
      lane: laneA,
      zOffset: 2,
      shape: 'slide_line',
      count: 4,
      peakHeight: 0.48,
      mode: 'meat_line',
    });
    collectibles.push({
      lane: laneC,
      zOffset: 1,
      shape: 'line',
      count: 5,
      peakHeight: 0.85,
      mode: 'mixed',
    });
  } else if (variant === 5) {
    // Künefe Ocağı + Dolmuş (stationary in laneC) + open laneA
    obstacles.push({ kind: 'kunefe_stall', lane: laneB, zOffset: 0, moving: false });
    obstacles.push({ kind: 'dolmus', lane: laneC, zOffset: -4.2, moving: false });
    collectibles.push({
      lane: laneB,
      zOffset: 0,
      shape: 'arc',
      count: 5,
      peakHeight: 2.0,
      mode: 'meat_arc',
    });
    collectibles.push({
      lane: laneA,
      zOffset: 1,
      shape: 'line',
      count: 5,
      peakHeight: 0.85,
      mode: 'meat_line',
    });
    return {
      obstacles,
      collectibles,
      clearLane: laneA,
      powerUpLane: laneA,
    };
  } else if (variant === 6) {
    // Yeşil İstif Bloğu + Uzun Çarşı Bariyeri staggered + clear laneC
    obstacles.push({ kind: 'green_block', lane: laneA, zOffset: 0, moving: false });
    obstacles.push({ kind: 'wooden_barrier', lane: laneB, zOffset: -4.2, moving: false });
    collectibles.push({
      lane: laneA,
      zOffset: 0,
      shape: 'arc',
      count: 5,
      peakHeight: 1.95,
      mode: 'meat_arc',
    });
    collectibles.push({
      lane: laneC,
      zOffset: 1,
      shape: 'line',
      count: 5,
      peakHeight: 0.85,
      mode: 'meat_line',
    });
  } else {
    // Dolmuş + Yeşil İstif Bloğu + open middle laneB
    const canMoveDolmus = !lastStaticObstacleLanes.includes(laneA);
    obstacles.push({
      kind: 'dolmus',
      lane: laneA,
      zOffset: 0,
      moving: canMoveDolmus,
    });
    obstacles.push({ kind: 'green_block', lane: laneC, zOffset: -4.8, moving: false });
    collectibles.push({
      lane: laneB,
      zOffset: 2.5,
      shape: 'line',
      count: 6,
      peakHeight: 0.85,
      mode: 'meat_line',
    });
    return {
      obstacles,
      collectibles,
      clearLane: laneB,
      powerUpLane: laneB,
    };
  }

  return {
    obstacles,
    collectibles,
    clearLane: laneC,
    powerUpLane: laneC,
  };
}

export function evaluateObstacleInteraction(
  player: PlayerCollider,
  obstacle: ObstacleBox,
): CollisionOutcome {
  const dx = Math.abs(player.x - obstacle.x);
  const dz = Math.abs(player.z - obstacle.z);
  const playerTop = player.y + player.height;
  const playerBottom = player.y;

  const overlapX = dx < player.halfWidth + obstacle.halfWidth;
  const overlapZ = dz < player.halfDepth + obstacle.halfDepth;
  const overlapY = playerTop > obstacle.minY && playerBottom < obstacle.maxY;

  if (overlapX && overlapZ && overlapY) {
    return 'hit';
  }

  // Near-miss check ("Kıl Payı!") when passing close without hitting
  const closeZ = dz < player.halfDepth + obstacle.halfDepth + 0.35;
  if (!closeZ) {
    return 'none';
  }

  const nearHorizontal =
    overlapY &&
    !overlapX &&
    dx < player.halfWidth + obstacle.halfWidth + 0.95;

  const nearJumpOver =
    overlapX &&
    playerBottom >= obstacle.maxY &&
    playerBottom < obstacle.maxY + 0.65;

  const nearSlideUnder =
    overlapX &&
    obstacle.minY > 0.5 &&
    playerTop <= obstacle.minY &&
    playerTop > obstacle.minY - 0.55;

  if (nearHorizontal || nearJumpOver || nearSlideUnder) {
    return 'near_miss';
  }

  return 'none';
}

export function computeNearMissPoints(character: CharacterConfig): number {
  return Math.round(50 * character.nearMissBonusMultiplier);
}

export function computePowerUpDuration(
  kind: PowerUpKind,
  character: CharacterConfig,
): number {
  const base = POWERUP_META[kind].baseDuration;
  return Number((base * character.powerDurationMultiplier).toFixed(2));
}

export function advanceMultiplier(
  currentMultiplier: number,
  character: CharacterConfig,
  maxMultiplier = 5,
): number {
  const next = currentMultiplier + character.multiplierGrowthPerCollectible;
  return Math.min(maxMultiplier, Number(next.toFixed(3)));
}

export function getEffectiveScoreMultiplier(
  baseMultiplier: number,
  isNarElixirActive: boolean,
): number {
  const rounded = Math.max(1, Math.floor(baseMultiplier));
  return isNarElixirActive ? rounded * 2 : rounded;
}

export function getCollectiblePoints(
  kind: CollectibleKind,
  effectiveMultiplier: number,
): number {
  const base =
    kind === 'kunefe_dessert' ? 50 : kind === 'kebab_meat' ? 35 : 10;
  return base * effectiveMultiplier;
}

export function getNextCulturalMilestone(
  distanceMeters: number,
  shownCardIds: ReadonlySet<string>,
): CulturalCard | null {
  for (const card of CULTURAL_CARDS) {
    if (distanceMeters >= card.milestoneMeters && !shownCardIds.has(card.id)) {
      return card;
    }
  }
  return null;
}

export function loadBestScore(storage?: Pick<Storage, 'getItem'>): number {
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return 0;
    const raw = store.getItem(BEST_SCORE_STORAGE_KEY);
    const parsed = raw ? Number.parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(
  score: number,
  storage?: Pick<Storage, 'getItem' | 'setItem'>,
): { bestScore: number; isNewBest: boolean } {
  const cleanScore = Math.max(0, Math.round(score));
  const prevBest = loadBestScore(storage);
  const isNewBest = cleanScore > prevBest;
  const bestScore = Math.max(prevBest, cleanScore);
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (store && isNewBest) {
      store.setItem(BEST_SCORE_STORAGE_KEY, String(bestScore));
    }
  } catch {
    // Ignore storage quota/private mode errors
  }
  return { bestScore, isNewBest };
}

// ---------------------------------------------------------------------------
// 1. Trampoline High-Jump Physics (2.5x peak height)
// ---------------------------------------------------------------------------
export const NORMAL_JUMP_VELOCITY = 13.8;
export const GRAVITY_ACCEL = 36.5;
export const TRAMPOLINE_HEIGHT_MULTIPLIER = 2.5;

export function computeTrampolineJumpVelocity(
  jumpForceMultiplier = 1.0,
): number {
  return (
    NORMAL_JUMP_VELOCITY *
    jumpForceMultiplier *
    Math.sqrt(TRAMPOLINE_HEIGHT_MULTIPLIER)
  );
}

// ---------------------------------------------------------------------------
// 2. Police & Dog Chase Mechanics (Subway Surfers style pursuit)
// ---------------------------------------------------------------------------
export const INITIAL_CHASE_GAP = 2.55;
export const CHASE_DANGER_GAP = 2.15;
export const MAX_CHASE_GAP = 10.5;

export interface ChaseState {
  gapMeters: number;
  alertTimer: number;
}

export type HitSeverity = 'stumble' | 'crash';

export function createInitialChaseState(): ChaseState {
  return {
    gapMeters: INITIAL_CHASE_GAP,
    alertTimer: 2.2,
  };
}

export function classifyHitSeverity(
  player: PlayerCollider,
  obstacle: ObstacleBox,
): HitSeverity {
  const dx = Math.abs(player.x - obstacle.x);
  const edgeThreshold = player.halfWidth + obstacle.halfWidth - 0.36;
  const isLateralGraze = dx >= edgeThreshold;
  const isTopLipClip =
    obstacle.minY === 0 && obstacle.maxY - player.y <= 0.28;

  if (obstacle.kind === 'dolmus') {
    return isLateralGraze ? 'stumble' : 'crash';
  }
  if (isLateralGraze || isTopLipClip) {
    return 'stumble';
  }
  return 'crash';
}

export function stepChaseState(
  state: ChaseState,
  dt: number,
  opts: { speedBoostActive: boolean; donerActive: boolean },
): ChaseState {
  const cleanRate =
    0.72 + (opts.speedBoostActive ? 1.85 : 0) + (opts.donerActive ? 1.25 : 0);
  const nextGap = Math.min(MAX_CHASE_GAP, state.gapMeters + cleanRate * dt);
  const nextAlert = Math.max(0, state.alertTimer - dt);
  return {
    gapMeters: nextGap,
    alertTimer: nextAlert,
  };
}

export function resolveChaseOnCollision(
  state: ChaseState,
  severity: HitSeverity,
): { nextState: ChaseState; caught: boolean } {
  if (severity === 'crash') {
    return {
      nextState: { gapMeters: 0.45, alertTimer: 4.0 },
      caught: true,
    };
  }
  if (state.gapMeters <= CHASE_DANGER_GAP) {
    return {
      nextState: { gapMeters: 0.45, alertTimer: 4.0 },
      caught: true,
    };
  }
  return {
    nextState: { gapMeters: 1.55, alertTimer: 4.2 },
    caught: false,
  };
}

// ---------------------------------------------------------------------------
// 3. Overpass + Ramp & Stone River Bridge Elevation Solver
// ---------------------------------------------------------------------------
export interface OverpassSurface {
  z: number;
  rampLane: number;
  deckLanes: readonly [number, number];
  deckHeight: number;
}

export interface BridgeSurface {
  z: number;
  raisedLane: number;
  deckHeight: number;
  raisedHeight: number;
}

export function computeSurfaceHeightAt(
  playerX: number,
  playerY: number,
  overpasses: readonly OverpassSurface[],
  bridges: readonly BridgeSurface[],
): number {
  let floorY = 0;

  // Stone river bridge: main deck (0.42m) + raised side walkway (1.08m) with entry/exit slopes
  for (const b of bridges) {
    const relZ = -b.z; // positive while player advances from bridge front (+11) toward back (-11)
    if (relZ >= -11 && relZ <= 11) {
      const distFromEdge = 11 - Math.abs(relZ);
      const slopeT = Math.min(1, Math.max(0, distFromEdge / 3.0));
      let bridgeY = b.deckHeight * slopeT;

      const raisedX = LANE_X_POSITIONS[b.raisedLane] ?? 0;
      if (Math.abs(playerX - raisedX) < 1.15 && playerY >= b.raisedHeight * slopeT - 0.62) {
        bridgeY = Math.max(bridgeY, b.raisedHeight * slopeT);
      }
      floorY = Math.max(floorY, bridgeY);
    }
  }

  // Overpass with front ramp (z + 14 -> z + 8) and elevated deck (z + 8 -> z - 8)
  for (const ov of overpasses) {
    const rampStartZ = ov.z + 14;
    const rampEndZ = ov.z + 8;
    const deckEndZ = ov.z - 8;

    const rampX = LANE_X_POSITIONS[ov.rampLane] ?? 0;
    if (
      0 <= rampStartZ &&
      0 >= rampEndZ &&
      Math.abs(playerX - rampX) < 1.2
    ) {
      const t = (rampStartZ - 0) / (rampStartZ - rampEndZ);
      const rampY = ov.deckHeight * Math.min(1, Math.max(0, t));
      if (playerY >= rampY - 0.65) {
        floorY = Math.max(floorY, rampY);
      }
    }

    if (0 <= rampEndZ && 0 >= deckEndZ) {
      const minDeckX = (LANE_X_POSITIONS[ov.deckLanes[0]] ?? 0) - 1.24;
      const maxDeckX = (LANE_X_POSITIONS[ov.deckLanes[1]] ?? 0) + 1.24;
      if (
        playerX >= minDeckX &&
        playerX <= maxDeckX &&
        playerY >= ov.deckHeight - 0.65
      ) {
        floorY = Math.max(floorY, ov.deckHeight);
      }
    }
  }

  return floorY;
}

export interface SurfaceWallBoundsInput {
  playerX: number;
  playerY: number;
  playerVy: number;
  playerHeight: number;
  targetLane: number;
  overpasses: readonly OverpassSurface[];
  bridges: readonly BridgeSurface[];
}

export interface SurfaceWallBoundsResult {
  playerX: number;
  playerY: number;
  playerVy: number;
  targetLane: number;
  floorY: number;
}

/**
 * Enforces solid lateral boundaries on overpass railings, ramp curbs, bridge raised
 * stone curbs, and roadside walls, plus prevents head clipping into the overpass underside.
 */
export function resolveSurfaceAndWallBounds(
  input: SurfaceWallBoundsInput,
): SurfaceWallBoundsResult {
  let playerX = Math.max(-3.45, Math.min(3.45, input.playerX));
  let playerY = input.playerY;
  let playerVy = input.playerVy;
  let targetLane = Math.max(0, Math.min(2, input.targetLane));

  for (const ov of input.overpasses) {
    const rampStartZ = ov.z + 14;
    const rampEndZ = ov.z + 8;
    const deckEndZ = ov.z - 8;

    // 1. Ramp zone (z + 14 down to z + 8)
    if (0 <= rampStartZ && 0 >= rampEndZ) {
      const rampX = LANE_X_POSITIONS[ov.rampLane] ?? 0;
      const t = Math.min(1, Math.max(0, rampStartZ / (rampStartZ - rampEndZ)));
      const rampY = ov.deckHeight * t;
      const onRampFootprint = Math.abs(playerX - rampX) <= 1.22;

      if (onRampFootprint && playerY >= rampY - 0.55 && playerY < rampY + 0.65) {
        // Running on ramp surface: keep inside ramp side curbs
        const minRampX = rampX - 0.94;
        const maxRampX = rampX + 0.94;
        if (playerX < minRampX) playerX = minRampX;
        if (playerX > maxRampX) playerX = maxRampX;
        targetLane = ov.rampLane;
      } else if (rampY > 0.75 && playerY < rampY - 0.45) {
        // Adjacent ground lane: prevent clipping into solid ramp side wall
        const rampHalfBlock = 1.32;
        if (Math.abs(playerX - rampX) < rampHalfBlock) {
          if (playerX <= rampX) {
            playerX = Math.max(-3.45, rampX - rampHalfBlock);
            if (targetLane === ov.rampLane && ov.rampLane > 0) {
              targetLane = ov.rampLane - 1;
            }
          } else {
            playerX = Math.min(3.45, rampX + rampHalfBlock);
            if (targetLane === ov.rampLane && ov.rampLane < 2) {
              targetLane = ov.rampLane + 1;
            }
          }
        }
      }
    }

    // 2. Elevated deck zone (z + 8 down to z - 8)
    if (0 <= rampEndZ && 0 >= deckEndZ) {
      const minDeckX = (LANE_X_POSITIONS[ov.deckLanes[0]] ?? 0) - 1.24;
      const maxDeckX = (LANE_X_POSITIONS[ov.deckLanes[1]] ?? 0) + 1.24;
      const railHalfThickness = 0.42;

      if (playerY >= ov.deckHeight - 0.65 && playerY < ov.deckHeight + 0.78) {
        if (playerX >= minDeckX && playerX <= maxDeckX) {
          // On overpass topY: keep securely inside handrails
          const safeMinX = minDeckX + railHalfThickness;
          const safeMaxX = maxDeckX - railHalfThickness;
          if (playerX < safeMinX) playerX = safeMinX;
          if (playerX > safeMaxX) playerX = safeMaxX;
          if (targetLane < ov.deckLanes[0]) targetLane = ov.deckLanes[0];
          if (targetLane > ov.deckLanes[1]) targetLane = ov.deckLanes[1];
        } else if (playerX > maxDeckX && playerX < maxDeckX + railHalfThickness) {
          // Approaching deck edge from outside right: block outer handrail
          playerX = Math.min(3.45, maxDeckX + railHalfThickness);
          if (targetLane <= ov.deckLanes[1] && ov.deckLanes[1] < 2) {
            targetLane = ov.deckLanes[1] + 1;
          }
        } else if (playerX < minDeckX && playerX > minDeckX - railHalfThickness) {
          // Approaching deck edge from outside left: block outer handrail
          playerX = Math.max(-3.45, minDeckX - railHalfThickness);
          if (targetLane >= ov.deckLanes[0] && ov.deckLanes[0] > 0) {
            targetLane = ov.deckLanes[0] - 1;
          }
        }
      } else if (
        playerX >= minDeckX - 0.25 &&
        playerX <= maxDeckX + 0.25 &&
        playerY < ov.deckHeight - 1.0
      ) {
        // Running beneath overpass deck: block head from passing through deck bottom slab
        const deckBottomY = ov.deckHeight - 0.34;
        if (playerY + input.playerHeight > deckBottomY) {
          playerY = Math.max(0, deckBottomY - input.playerHeight);
          if (playerVy > 0) playerVy = 0;
        }
      }
    }
  }

  // 3. Stone river bridge raised walkway vertical stone curb
  for (const br of input.bridges) {
    const relZ = -br.z;
    if (relZ >= -8.5 && relZ <= 8.5) {
      const raisedX = LANE_X_POSITIONS[br.raisedLane] ?? 0;
      if (playerY < br.raisedHeight - 0.35) {
        const curbHalf = 1.32;
        if (Math.abs(playerX - raisedX) < curbHalf) {
          if (playerX <= raisedX) {
            playerX = Math.max(-3.45, raisedX - curbHalf);
          } else {
            playerX = Math.min(3.45, raisedX + curbHalf);
          }
          if (targetLane === br.raisedLane) {
            targetLane = br.raisedLane === 0 ? 1 : 1;
          }
        }
      }
    }
  }

  const floorY = computeSurfaceHeightAt(
    playerX,
    playerY,
    input.overpasses,
    input.bridges,
  );

  return {
    playerX,
    playerY,
    playerVy,
    targetLane,
    floorY,
  };
}

// ---------------------------------------------------------------------------
// 4. Double-Tap Skateboard Mechanics (Kaykay Mekaniği)
// ---------------------------------------------------------------------------
export const SKATEBOARD_DURATION = 7.5;
export const SKATEBOARD_COOLDOWN = 5.0;
export const SKATEBOARD_GRACE_DURATION = 1.35;

export interface SkateboardState {
  activeTimer: number;
  cooldownTimer: number;
  graceTimer: number;
}

export function createInitialSkateboardState(): SkateboardState {
  return {
    activeTimer: 0,
    cooldownTimer: 0,
    graceTimer: 0,
  };
}

export function activateSkateboard(
  state: SkateboardState,
  durationSeconds = SKATEBOARD_DURATION,
): { nextState: SkateboardState; activated: boolean } {
  if (state.activeTimer > 0 || state.cooldownTimer > 0) {
    return { nextState: state, activated: false };
  }
  return {
    nextState: {
      activeTimer: durationSeconds,
      cooldownTimer: 0,
      graceTimer: 0,
    },
    activated: true,
  };
}

export function stepSkateboardState(
  state: SkateboardState,
  dt: number,
): SkateboardState {
  let { activeTimer, cooldownTimer, graceTimer } = state;

  if (graceTimer > 0) {
    graceTimer = Math.max(0, graceTimer - dt);
  }

  if (activeTimer > 0) {
    activeTimer = Math.max(0, activeTimer - dt);
    if (activeTimer === 0) {
      cooldownTimer = SKATEBOARD_COOLDOWN;
    }
  } else if (cooldownTimer > 0) {
    cooldownTimer = Math.max(0, cooldownTimer - dt);
  }

  return {
    activeTimer,
    cooldownTimer,
    graceTimer,
  };
}

export function consumeSkateboardOnHit(
  state: SkateboardState,
): { nextState: SkateboardState; absorbed: boolean } {
  if (state.activeTimer <= 0) {
    return { nextState: state, absorbed: false };
  }
  return {
    nextState: {
      activeTimer: 0,
      cooldownTimer: SKATEBOARD_COOLDOWN,
      graceTimer: SKATEBOARD_GRACE_DURATION,
    },
    absorbed: true,
  };
}

// ---------------------------------------------------------------------------
// 5. Kalıcı Altın Kasası & Subway Surfers Tarzı Market Sistemi
// ---------------------------------------------------------------------------
export const MARKET_STORAGE_KEY = 'hatay_kosusu_market_v1';

export const MARKET_OUTFITS: readonly MarketOutfitItem[] = [
  {
    id: 'holiday_knit',
    name: 'Yılbaşı Kazağı',
    subtitle: 'Klasik Kış & Kar Kombini',
    description:
      'Karakterin özgün yılbaşı kazağı, sıcak atkısı ve şapka kombini ile Hatay sokaklarına uygun klasik stil.',
    price: 0,
    primaryColor: '#b91c1c',
    secondaryColor: '#f8fafc',
    accentColor: '#dc2626',
  },
  {
    id: 'winter_parka',
    name: 'Kışlık Mont & Atkı',
    subtitle: 'Buz Mavisi & Lacivert Seri',
    description:
      'Kar yağışına karşı kalın lacivert kapüşonlu kışlık mont, gümüş fermuar ve buz mavisi yün detaylar.',
    price: 60,
    primaryColor: '#1e3a8a',
    secondaryColor: '#bae6fd',
    accentColor: '#38bdf8',
  },
  {
    id: 'street_track',
    name: 'Sokak Stili Eşofman',
    subtitle: 'Antrasit & Turkuaz Spor',
    description:
      'Antakya ve İskenderun sokaklarında dinamik koşu için neon turkuaz şeritli modern spor eşofman takımı.',
    price: 120,
    primaryColor: '#18181b',
    secondaryColor: '#2dd4bf',
    accentColor: '#06b6d4',
  },
  {
    id: 'royal_gold',
    name: 'Altın Kraliyet Kombini',
    subtitle: 'Bordo Kadife & Altın Sırma',
    description:
      'Tarihi Hatay saraylarından ilham alan bordo-mor kadife dokulu ve parlak altın sırmalı özel koleksiyon.',
    price: 220,
    primaryColor: '#581c87',
    secondaryColor: '#fde047',
    accentColor: '#f59e0b',
  },
  {
    id: 'antakya_velvet',
    name: 'Antakya Kadife Kaban',
    subtitle: 'Nar Çiçeği & Krem Kürklü',
    description:
      'Uzun Çarşı akşamları için sıcak nar kırmızısı kadife dokulu, krem yün yakalı zarif kış kabanı.',
    price: 280,
    primaryColor: '#9f1239',
    secondaryColor: '#fef3c7',
    accentColor: '#fb7185',
  },
  {
    id: 'harbiye_emerald',
    name: 'Harbiye Zümrüt Parka',
    subtitle: 'Çam Yeşili & Gümüş Detay',
    description:
      'Harbiye şelalelerinin doğasından ilham alan su geçirmez zümrüt yeşili dağcı parkası.',
    price: 340,
    primaryColor: '#065f46',
    secondaryColor: '#a7f3d0',
    accentColor: '#34d399',
  },
  {
    id: 'iskenderun_navy',
    name: 'Körfez Denizci Montu',
    subtitle: 'Derin Lacivert & Beyaz Şerit',
    description:
      'İskenderun sahil rüzgarına dayanıklı çift sıra düğmeli denizci kış montu ve beyaz şeritler.',
    price: 400,
    primaryColor: '#0c4a6e',
    secondaryColor: '#f8fafc',
    accentColor: '#0ea5e9',
  },
  {
    id: 'kunefe_amber',
    name: 'Künefe Ateşi Ceket',
    subtitle: 'Sıcak Bakır & Altın İlmek',
    description:
      'Tarihi künefe ocaklarının sıcaklığını taşıyan bakır turuncusu ve altın nakışlı özel ceket.',
    price: 460,
    primaryColor: '#9a3412',
    secondaryColor: '#fde047',
    accentColor: '#fb923c',
  },
  {
    id: 'amanos_carbon',
    name: 'Amanos Karbon Taktik',
    subtitle: 'Mat Siyah & Kızıl Çizgi',
    description:
      'Yüksek tempolu koşular için rüzgar kesen karbon dokulu siyah-kızıl akrobatik koşu zırhı.',
    price: 540,
    primaryColor: '#111827',
    secondaryColor: '#ef4444',
    accentColor: '#f87171',
  },
  {
    id: 'snow_crystal',
    name: 'Kar Kristali Kürklü Mont',
    subtitle: 'Buz Beyazı & Gümüş Mavi',
    description:
      'Parıldayan gümüş kar tanesi işlemeli beyaz-buz mavisi kış koleksiyonu.',
    price: 620,
    primaryColor: '#0369a1',
    secondaryColor: '#f0f9ff',
    accentColor: '#7dd3fc',
  },
  {
    id: 'asi_sunset',
    name: 'Asi Gün Batımı Takımı',
    subtitle: 'Mercan Mor & Altın Çizgi',
    description:
      'Asi Nehri üzerindeki gün batımı renklerini yansıtan mercan ve altın geçişli özel tasarım.',
    price: 720,
    primaryColor: '#be185d',
    secondaryColor: '#fcd34d',
    accentColor: '#f43f5e',
  },
  {
    id: 'midnight_neon',
    name: 'Gece Şampiyonu Neon',
    subtitle: 'Obsidyen & Mor Neon Işık',
    description:
      'Hatay Şampiyonlar Zirvesi gece etabı için ışıldayan mor-altın çizgili efsanevi kostüm.',
    price: 850,
    primaryColor: '#1e1b4b',
    secondaryColor: '#c084fc',
    accentColor: '#facc15',
  },
];

export const MARKET_SKATEBOARDS: readonly MarketSkateboardItem[] = [
  {
    id: 'classic',
    name: 'Klasik Sokak Kaykayı',
    subtitle: 'Mor & Gök Mavisi Çizgili',
    description:
      'Çift dokunuşla açılan dengeli başlangıç kaykayı. Çarpmalara karşı 1 kez koruma kalkanı sağlar.',
    price: 0,
    speedBonus: 0,
    deckColor: '#312e81',
    railColor: '#9b30ff',
    sparkPrimaryHex: 0x9b30ff,
    sparkSecondaryHex: 0x38bdf8,
  },
  {
    id: 'flame',
    name: 'Alevli Hız Kaykayı',
    subtitle: 'Turuncu Ateş & Hız Takviyesi',
    description:
      'Kızıl-turuncu alev gövdesi ve kor raylarıyla kaykay sırasında ekstra +1.8 hız ve ateş kıvılcımları sunar.',
    price: 80,
    speedBonus: 1.8,
    deckColor: '#9a3412',
    railColor: '#f97316',
    sparkPrimaryHex: 0xf97316,
    sparkSecondaryHex: 0xfacc15,
  },
  {
    id: 'frost',
    name: 'Buz Kristali Kaykay',
    subtitle: 'Soğuk Kar & Kristal İz',
    description:
      'Kış karı temasına uygun buz mavisi gövde, kristal neon raylar ve +1.2 ek akıcı kayış hızı.',
    price: 140,
    speedBonus: 1.2,
    deckColor: '#0c4a6e',
    railColor: '#38bdf8',
    sparkPrimaryHex: 0xbae6fd,
    sparkSecondaryHex: 0x38bdf8,
  },
  {
    id: 'royal',
    name: 'Altın Vizyoner Kaykay',
    subtitle: 'Mor & Altın Özel Seri',
    description:
      'Altın varaklı özel tahta, mor enerji rayları ve +2.0 yüksek hız bonusuyla en prestijli koleksiyon.',
    price: 240,
    speedBonus: 2.0,
    deckColor: '#4c1d95',
    railColor: '#facc15',
    sparkPrimaryHex: 0xfacc15,
    sparkSecondaryHex: 0x9b30ff,
  },
  {
    id: 'emerald_dash',
    name: 'Harbiye Zümrüt Kaykay',
    subtitle: 'Yeşil Doğa & +2.2 Hız',
    description:
      'Harbiye yaylasının hızına uygun zümrüt yeşil karbon tahta ve parlak su yeşili kıvılcımlar.',
    price: 300,
    speedBonus: 2.2,
    deckColor: '#064e3b',
    railColor: '#34d399',
    sparkPrimaryHex: 0x34d399,
    sparkSecondaryHex: 0xa7f3d0,
  },
  {
    id: 'sunset_wave',
    name: 'Asi Dalgası Kaykayı',
    subtitle: 'Mercan Turuncu & +2.4 Hız',
    description:
      'Akdeniz günbatımı renginde aerodinamik kavisli güverte ve akıcı +2.4 ek hız artışı.',
    price: 360,
    speedBonus: 2.4,
    deckColor: '#881337',
    railColor: '#fb7185',
    sparkPrimaryHex: 0xfb7185,
    sparkSecondaryHex: 0xfde047,
  },
  {
    id: 'neon_cyber',
    name: 'Gece Neon Sürat',
    subtitle: 'Mor-Cyan Işıklı & +2.6 Hız',
    description:
      'Çift neon raylı gece yarısı kaykayı. Yüksek hızda gökkuşağı kıvılcım izi bırakır.',
    price: 430,
    speedBonus: 2.6,
    deckColor: '#1e1b4b',
    railColor: '#e879f9',
    sparkPrimaryHex: 0xe879f9,
    sparkSecondaryHex: 0x22d3ee,
  },
  {
    id: 'copper_kunefe',
    name: 'Bakır Künefe Tepsisi',
    subtitle: 'Antakya Bakırı & +2.8 Hız',
    description:
      'Usta işi Antakya bakırından ilham alan altın kenarlı efsanevi kaykay ve sıcak kor izi.',
    price: 510,
    speedBonus: 2.8,
    deckColor: '#7c2d12',
    railColor: '#fbbf24',
    sparkPrimaryHex: 0xfbbf24,
    sparkSecondaryHex: 0xf97316,
  },
  {
    id: 'marine_turbo',
    name: 'Körfez Turbo Kaykay',
    subtitle: 'Deniz Mavisi & +3.0 Hız',
    description:
      'İskenderun sahil yolunda rüzgarı yaran çift türbin çizgili +3.0 hızlı profesyonel kaykay.',
    price: 600,
    speedBonus: 3.0,
    deckColor: '#0f172a',
    railColor: '#0ea5e9',
    sparkPrimaryHex: 0x0ea5e9,
    sparkSecondaryHex: 0xf8fafc,
  },
  {
    id: 'crimson_hawk',
    name: 'Amanos Kartal Kaykayı',
    subtitle: 'Siyah-Kızıl & +3.2 Hız',
    description:
      'Dağcı serisi ultra hafif gövde ve keskin kızıl kenar raylarıyla +3.2 ek sürat.',
    price: 700,
    speedBonus: 3.2,
    deckColor: '#18181b',
    railColor: '#ef4444',
    sparkPrimaryHex: 0xef4444,
    sparkSecondaryHex: 0xfca5a5,
  },
  {
    id: 'obsidian_pro',
    name: 'Gölge Obsidyen Pro',
    subtitle: 'Gümüş Karbon & +3.5 Hız',
    description:
      'Elmas kesim siyah karbon güverte ve platin akslarla maksimum manevra dengesi.',
    price: 820,
    speedBonus: 3.5,
    deckColor: '#09090b',
    railColor: '#e2e8f0',
    sparkPrimaryHex: 0xe2e8f0,
    sparkSecondaryHex: 0x94a3b8,
  },
  {
    id: 'hatay_legend',
    name: 'Hatay Şampiyonu Kaykay',
    subtitle: 'Altın Taç Seri & +4.0 Hız',
    description:
      'Oyunun en hızlı ve en nadir kraliyet kaykayı! Altın-mor enerji izi ve +4.0 hız bonusu.',
    price: 960,
    speedBonus: 4.0,
    deckColor: '#3b0764',
    railColor: '#fde047',
    sparkPrimaryHex: 0xfde047,
    sparkSecondaryHex: 0xc084fc,
  },
];

export const MARKET_SPECIALS: readonly MarketSpecialItem[] = [
  {
    id: 'starter_shield',
    name: 'Başlangıç Koruma Kalkanı',
    subtitle: 'İlk Çarpmada Kurtul (Maks. 3 Şarj)',
    description:
      'Koşuya altın koruma kalkanıyla başlarsın. İlk engele çarptığında kalkan kırılır ve zabıta seni yakalayamaz!',
    price: 50,
    consumable: true,
    maxCharges: 3,
    accentColor: '#22d3ee',
  },
  {
    id: 'magnet_coin_boost',
    name: 'Mıknatıs & Altın Takviyesi',
    subtitle: 'Kalıcı Pasif · +1 Kasa Altını & %35 Menzil',
    description:
      'Mıknatıs çekim alanını %35 genişletir ve topladığın her altın parçası için kasana +1 ekstra altın ekler.',
    price: 110,
    consumable: false,
    maxCharges: 1,
    accentColor: '#fbbf24',
  },
  {
    id: 'extended_gear',
    name: 'Uzun Ömürlü Kaykay & Güçler',
    subtitle: 'Kalıcı Pasif · +2.5sn Kaykay & +%25 Güç Süresi',
    description:
      'Kaykay kullanım süresini 10 saniyeye çıkarır ve Döner, Künefe Mıknatıs ile Nar Ekşisi sürelerini %25 uzatır.',
    price: 160,
    consumable: false,
    maxCharges: 1,
    accentColor: '#c084fc',
  },
];

export function createDefaultMarketState(): MarketSaveState {
  return {
    vaultGold: 0,
    unlockedCharacters: ['furkan'],
    equippedCharacter: 'furkan',
    unlockedOutfits: ['holiday_knit'],
    equippedOutfit: 'holiday_knit',
    unlockedSkateboards: ['classic'],
    equippedSkateboard: 'classic',
    starterShieldCharges: 0,
    ownedPerks: [],
    activePerks: [],
  };
}

function normalizeCharacterId(id: unknown): CharacterId | null {
  if (id === 'ahmet') return 'furkan';
  return typeof id === 'string' ? (id as CharacterId) : null;
}

function sanitizeMarketState(raw: unknown): MarketSaveState {
  const def = createDefaultMarketState();
  if (!raw || typeof raw !== 'object') return def;
  const obj = raw as Partial<MarketSaveState>;

  const validChars = new Set<CharacterId>(CHARACTERS.map((c) => c.id));
  const validOutfits = new Set<OutfitId>(MARKET_OUTFITS.map((o) => o.id));
  const validBoards = new Set<SkateboardSkinId>(
    MARKET_SKATEBOARDS.map((b) => b.id),
  );
  const validPerks = new Set<SpecialPerkId>(['magnet_coin_boost', 'extended_gear']);

  const unlockedCharacters = Array.isArray(obj.unlockedCharacters)
    ? Array.from(
        new Set<CharacterId>([
          'furkan',
          ...obj.unlockedCharacters
            .map((x) => normalizeCharacterId(x))
            .filter((x): x is CharacterId => x !== null && validChars.has(x)),
        ]),
      )
    : def.unlockedCharacters;

  const normalizedEquipped = normalizeCharacterId(obj.equippedCharacter);
  const equippedCharacter =
    normalizedEquipped && unlockedCharacters.includes(normalizedEquipped)
      ? normalizedEquipped
      : 'furkan';

  const unlockedOutfits = Array.isArray(obj.unlockedOutfits)
    ? Array.from(
        new Set<OutfitId>([
          'holiday_knit',
          ...obj.unlockedOutfits.filter((x): x is OutfitId =>
            validOutfits.has(x),
          ),
        ]),
      )
    : def.unlockedOutfits;

  const equippedOutfit =
    obj.equippedOutfit && unlockedOutfits.includes(obj.equippedOutfit)
      ? obj.equippedOutfit
      : 'holiday_knit';

  const unlockedSkateboards = Array.isArray(obj.unlockedSkateboards)
    ? Array.from(
        new Set<SkateboardSkinId>([
          'classic',
          ...obj.unlockedSkateboards.filter((x): x is SkateboardSkinId =>
            validBoards.has(x),
          ),
        ]),
      )
    : def.unlockedSkateboards;

  const equippedSkateboard =
    obj.equippedSkateboard &&
    unlockedSkateboards.includes(obj.equippedSkateboard)
      ? obj.equippedSkateboard
      : 'classic';

  const ownedPerks = Array.isArray(obj.ownedPerks)
    ? Array.from(
        new Set<SpecialPerkId>(
          obj.ownedPerks.filter((x): x is SpecialPerkId => validPerks.has(x)),
        ),
      )
    : [];

  const activePerks = Array.isArray(obj.activePerks)
    ? Array.from(
        new Set<SpecialPerkId>(
          obj.activePerks.filter(
            (x): x is SpecialPerkId =>
              validPerks.has(x) && ownedPerks.includes(x),
          ),
        ),
      )
    : [];

  const vaultGold =
    typeof obj.vaultGold === 'number' &&
    Number.isFinite(obj.vaultGold) &&
    obj.vaultGold > 0
      ? Math.floor(obj.vaultGold)
      : 0;

  const starterShieldCharges =
    typeof obj.starterShieldCharges === 'number' &&
    Number.isFinite(obj.starterShieldCharges) &&
    obj.starterShieldCharges > 0
      ? Math.min(3, Math.floor(obj.starterShieldCharges))
      : 0;

  return {
    vaultGold,
    unlockedCharacters,
    equippedCharacter,
    unlockedOutfits,
    equippedOutfit,
    unlockedSkateboards,
    equippedSkateboard,
    starterShieldCharges,
    ownedPerks,
    activePerks,
  };
}

export function loadMarketState(
  storage?: Pick<Storage, 'getItem'>,
): MarketSaveState {
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return createDefaultMarketState();
    const raw = store.getItem(MARKET_STORAGE_KEY);
    if (!raw) return createDefaultMarketState();
    return sanitizeMarketState(JSON.parse(raw));
  } catch {
    return createDefaultMarketState();
  }
}

export function saveMarketState(
  state: MarketSaveState,
  storage?: Pick<Storage, 'setItem'>,
): MarketSaveState {
  const clean = sanitizeMarketState(state);
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (store) {
      store.setItem(MARKET_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Ignore storage quota / private mode restrictions
  }
  return clean;
}

export function addGoldToVault(
  state: MarketSaveState,
  amount: number,
  storage?: Pick<Storage, 'setItem'>,
): MarketSaveState {
  const delta = Math.max(0, Math.floor(amount));
  if (delta <= 0) return state;
  const next: MarketSaveState = {
    ...state,
    vaultGold: state.vaultGold + delta,
  };
  return saveMarketState(next, storage);
}

export interface MarketActionResult {
  nextState: MarketSaveState;
  status: 'purchased' | 'equipped' | 'already_owned' | 'insufficient_gold' | 'not_found';
  message: string;
}

export function purchaseMarketItem(
  state: MarketSaveState,
  category: MarketCategory,
  itemId: string,
  storage?: Pick<Storage, 'setItem'>,
): MarketActionResult {
  if (category === 'characters') {
    const char = CHARACTERS.find((c) => c.id === itemId);
    if (!char) {
      return { nextState: state, status: 'not_found', message: 'Karakter bulunamadı.' };
    }
    if (state.unlockedCharacters.includes(char.id)) {
      const next = saveMarketState(
        { ...state, equippedCharacter: char.id },
        storage,
      );
      return {
        nextState: next,
        status: 'already_owned',
        message: `${char.name} seçildi!`,
      };
    }
    if (state.vaultGold < char.price) {
      return {
        nextState: state,
        status: 'insufficient_gold',
        message: 'Yeterli altın yok!',
      };
    }
    const next = saveMarketState(
      {
        ...state,
        vaultGold: state.vaultGold - char.price,
        unlockedCharacters: [...state.unlockedCharacters, char.id],
        equippedCharacter: char.id,
      },
      storage,
    );
    return {
      nextState: next,
      status: 'purchased',
      message: `${char.name} açıldı ve seçildi!`,
    };
  }

  if (category === 'outfits') {
    const item = MARKET_OUTFITS.find((o) => o.id === itemId);
    if (!item) {
      return { nextState: state, status: 'not_found', message: 'Ürün bulunamadı.' };
    }
    if (state.unlockedOutfits.includes(item.id)) {
      const next = saveMarketState(
        { ...state, equippedOutfit: item.id },
        storage,
      );
      return {
        nextState: next,
        status: 'already_owned',
        message: `${item.name} kuşandı!`,
      };
    }
    if (state.vaultGold < item.price) {
      return {
        nextState: state,
        status: 'insufficient_gold',
        message: 'Yeterli altın yok!',
      };
    }
    const next = saveMarketState(
      {
        ...state,
        vaultGold: state.vaultGold - item.price,
        unlockedOutfits: [...state.unlockedOutfits, item.id],
        equippedOutfit: item.id,
      },
      storage,
    );
    return {
      nextState: next,
      status: 'purchased',
      message: `${item.name} satın alındı ve kuşanıldı!`,
    };
  }

  if (category === 'skateboards') {
    const item = MARKET_SKATEBOARDS.find((b) => b.id === itemId);
    if (!item) {
      return { nextState: state, status: 'not_found', message: 'Kaykay bulunamadı.' };
    }
    if (state.unlockedSkateboards.includes(item.id)) {
      const next = saveMarketState(
        { ...state, equippedSkateboard: item.id },
        storage,
      );
      return {
        nextState: next,
        status: 'already_owned',
        message: `${item.name} seçildi!`,
      };
    }
    if (state.vaultGold < item.price) {
      return {
        nextState: state,
        status: 'insufficient_gold',
        message: 'Yeterli altın yok!',
      };
    }
    const next = saveMarketState(
      {
        ...state,
        vaultGold: state.vaultGold - item.price,
        unlockedSkateboards: [...state.unlockedSkateboards, item.id],
        equippedSkateboard: item.id,
      },
      storage,
    );
    return {
      nextState: next,
      status: 'purchased',
      message: `${item.name} satın alındı ve kuşanıldı!`,
    };
  }

  const special = MARKET_SPECIALS.find((s) => s.id === itemId);
  if (!special) {
    return { nextState: state, status: 'not_found', message: 'Özel eşya bulunamadı.' };
  }

  if (special.id === 'starter_shield') {
    if (state.starterShieldCharges >= special.maxCharges) {
      return {
        nextState: state,
        status: 'already_owned',
        message: 'Başlangıç Kalkanı stokun dolu (3/3)!',
      };
    }
    if (state.vaultGold < special.price) {
      return {
        nextState: state,
        status: 'insufficient_gold',
        message: 'Yeterli altın yok!',
      };
    }
    const next = saveMarketState(
      {
        ...state,
        vaultGold: state.vaultGold - special.price,
        starterShieldCharges: state.starterShieldCharges + 1,
      },
      storage,
    );
    return {
      nextState: next,
      status: 'purchased',
      message: `Başlangıç Kalkanı eklendi (${next.starterShieldCharges}/${special.maxCharges})!`,
    };
  }

  if (state.ownedPerks.includes(special.id)) {
    const isActive = state.activePerks.includes(special.id);
    const next = saveMarketState(
      {
        ...state,
        activePerks: isActive
          ? state.activePerks
          : [...state.activePerks, special.id],
      },
      storage,
    );
    return {
      nextState: next,
      status: 'already_owned',
      message: `${special.name} zaten açık ve aktif!`,
    };
  }

  if (state.vaultGold < special.price) {
    return {
      nextState: state,
      status: 'insufficient_gold',
      message: 'Yeterli altın yok!',
    };
  }

  const next = saveMarketState(
    {
      ...state,
      vaultGold: state.vaultGold - special.price,
      ownedPerks: [...state.ownedPerks, special.id],
      activePerks: [...state.activePerks, special.id],
    },
    storage,
  );
  return {
    nextState: next,
    status: 'purchased',
    message: `${special.name} satın alındı ve aktif edildi!`,
  };
}

export function equipMarketItem(
  state: MarketSaveState,
  category: MarketCategory,
  itemId: string,
  storage?: Pick<Storage, 'setItem'>,
): MarketActionResult {
  if (category === 'characters') {
    const char = CHARACTERS.find((c) => c.id === itemId);
    if (!char || !state.unlockedCharacters.includes(char.id)) {
      return { nextState: state, status: 'not_found', message: 'Önce açmalısın.' };
    }
    const next = saveMarketState(
      { ...state, equippedCharacter: char.id },
      storage,
    );
    return {
      nextState: next,
      status: 'equipped',
      message: `${char.name} seçildi!`,
    };
  }

  if (category === 'outfits') {
    const item = MARKET_OUTFITS.find((o) => o.id === itemId);
    if (!item || !state.unlockedOutfits.includes(item.id)) {
      return { nextState: state, status: 'not_found', message: 'Önce satın almalısın.' };
    }
    const next = saveMarketState(
      { ...state, equippedOutfit: item.id },
      storage,
    );
    return {
      nextState: next,
      status: 'equipped',
      message: `${item.name} kuşanıldı!`,
    };
  }

  if (category === 'skateboards') {
    const item = MARKET_SKATEBOARDS.find((b) => b.id === itemId);
    if (!item || !state.unlockedSkateboards.includes(item.id)) {
      return { nextState: state, status: 'not_found', message: 'Önce satın almalısın.' };
    }
    const next = saveMarketState(
      { ...state, equippedSkateboard: item.id },
      storage,
    );
    return {
      nextState: next,
      status: 'equipped',
      message: `${item.name} kuşanıldı!`,
    };
  }

  const special = MARKET_SPECIALS.find((s) => s.id === itemId);
  if (!special || special.consumable || !state.ownedPerks.includes(special.id)) {
    return { nextState: state, status: 'not_found', message: 'Etkinleştirilemiyor.' };
  }

  const currentlyActive = state.activePerks.includes(special.id);
  const nextActive = currentlyActive
    ? state.activePerks.filter((p) => p !== special.id)
    : [...state.activePerks, special.id];
  const next = saveMarketState(
    { ...state, activePerks: nextActive },
    storage,
  );
  return {
    nextState: next,
    status: 'equipped',
    message: currentlyActive
      ? `${special.name} devre dışı bırakıldı.`
      : `${special.name} aktif edildi!`,
  };
}

export function consumeStarterShieldForRun(
  state: MarketSaveState,
  storage?: Pick<Storage, 'setItem'>,
): { nextState: MarketSaveState; shieldActivated: boolean } {
  if (state.starterShieldCharges <= 0) {
    return { nextState: state, shieldActivated: false };
  }
  const next = saveMarketState(
    { ...state, starterShieldCharges: state.starterShieldCharges - 1 },
    storage,
  );
  return { nextState: next, shieldActivated: true };
}

export function getEquippedSkateboardConfig(
  skinId: SkateboardSkinId,
): MarketSkateboardItem {
  return (
    MARKET_SKATEBOARDS.find((b) => b.id === skinId) ?? MARKET_SKATEBOARDS[0]
  );
}

export function getActiveSpecialModifiers(state: MarketSaveState): {
  extraVaultCoinPerPickup: number;
  magnetRangeMultiplier: number;
  skateboardDuration: number;
  powerDurationMultiplier: number;
} {
  const hasMagnetBoost = state.activePerks.includes('magnet_coin_boost');
  const hasExtendedGear = state.activePerks.includes('extended_gear');
  return {
    extraVaultCoinPerPickup: hasMagnetBoost ? 1 : 0,
    magnetRangeMultiplier: hasMagnetBoost ? 1.35 : 1.0,
    skateboardDuration: hasExtendedGear
      ? SKATEBOARD_DURATION + 2.5
      : SKATEBOARD_DURATION,
    powerDurationMultiplier: hasExtendedGear ? 1.25 : 1.0,
  };
}

// ---------------------------------------------------------------------------
// 6. 500-Bölüm Haritası, 5 Hatay Teması, 4 Oynanış Modu & Kalıcı İlerleme
// ---------------------------------------------------------------------------
const MODE_ROTATION: readonly StoryGameMode[] = [
  'collect',
  'chase',
  'parkour',
  'time_trial',
];

const COLLECT_TARGET_ROTATION: readonly StoryCollectTarget[] = [
  'kebab_meat',
  'gold_coin',
  'kunefe_dessert',
];

export function getStoryThemeForLevel(levelInput: number): StoryThemeConfig {
  const level = Math.max(1, Math.min(TOTAL_STORY_LEVELS, Math.floor(levelInput)));
  const chapterIdx = Math.min(
    STORY_THEMES.length - 1,
    Math.floor((level - 1) / 100),
  );
  return STORY_THEMES[chapterIdx] ?? STORY_THEMES[0];
}

export function getLevelConfig(levelInput: number): LevelConfig {
  const level = Math.max(1, Math.min(TOTAL_STORY_LEVELS, Math.floor(levelInput)));
  const theme = getStoryThemeForLevel(level);
  const t = (level - 1) / (TOTAL_STORY_LEVELS - 1);
  const mode = MODE_ROTATION[(level - 1) % MODE_ROTATION.length];
  const speedMultiplier = Number((1.0 + t * 0.34).toFixed(3));
  const completionBonusGold = 20 + Math.floor((level - 1) / 20) * 5;
  const milestoneChestGold =
    level % 10 === 0 ? 100 + Math.floor(level / 10) * 5 : 0;

  if (mode === 'collect') {
    const collectIdx = Math.floor((level - 1) / 4) % COLLECT_TARGET_ROTATION.length;
    const collectTarget = COLLECT_TARGET_ROTATION[collectIdx];
    const targetCount =
      collectTarget === 'gold_coin'
        ? 14 + Math.round(t * 26)
        : collectTarget === 'kebab_meat'
          ? 12 + Math.round(t * 22)
          : 5 + Math.round(t * 10);
    const itemName =
      collectTarget === 'gold_coin'
        ? 'Altın'
        : collectTarget === 'kebab_meat'
          ? 'Et Şiş'
          : 'Künefe';
    const targetDistance = 240 + Math.round(t * 280);
    return {
      level,
      themeId: theme.id,
      theme,
      mode,
      modeTitle: 'Lezzet & Altın Toplama',
      goalLabel: `${targetCount} ${itemName} Topla`,
      goalDescription: `${targetCount} ${itemName} toplayarak Bitiş Kemerini aç ve çizgiyi geç.`,
      collectTarget,
      targetCount,
      targetDistance,
      timeLimitSeconds: 0,
      speedMultiplier,
      completionBonusGold,
      milestoneChestGold,
    };
  }

  if (mode === 'chase') {
    const targetDistance = 240 + Math.round(t * 360);
    return {
      level,
      themeId: theme.id,
      theme,
      mode,
      modeTitle: 'Polis & Köpekten Kaçış',
      goalLabel: `${targetDistance}m Kaçışı Tamamla`,
      goalDescription:
        'Zabıta ve köpek daha agresif takip ediyor! Yakalanmadan Bitiş Kemerine ulaş.',
      targetCount: targetDistance,
      targetDistance,
      timeLimitSeconds: 0,
      speedMultiplier,
      completionBonusGold,
      milestoneChestGold,
    };
  }

  if (mode === 'parkour') {
    const targetCount = 4 + Math.round(t * 9);
    const targetDistance = 240 + Math.round(t * 300);
    return {
      level,
      themeId: theme.id,
      theme,
      mode,
      modeTitle: 'Parkur & Akrobasi',
      goalLabel: `${targetCount} Akrobasi Hareketi`,
      goalDescription:
        'Trambolinden zıpla, kaykay aç veya üst/alt geçitlerden geçerek Bitiş Kemerine ulaş.',
      targetCount,
      targetDistance,
      timeLimitSeconds: 0,
      speedMultiplier,
      completionBonusGold,
      milestoneChestGold,
    };
  }

  // time_trial
  const targetDistance = 250 + Math.round(t * 370);
  const avgSpeed = BASE_RUN_SPEED * speedMultiplier * 1.06;
  const timeLimitSeconds = Math.max(
    24,
    Math.ceil(targetDistance / avgSpeed + 9 - t * 2),
  );
  return {
    level,
    themeId: theme.id,
    theme,
    mode,
    modeTitle: 'Zamana Karşı Hız',
    goalLabel: `${timeLimitSeconds}sn İçinde ${targetDistance}m`,
    goalDescription:
      'Hız takviyelerini topla, süre dolmadan Bitiş Kemerinden geç!',
    targetCount: targetDistance,
    targetDistance,
    timeLimitSeconds,
    speedMultiplier,
    completionBonusGold,
    milestoneChestGold,
  };
}

export function loadStoryProgress(
  storage?: Pick<Storage, 'getItem'>,
): StoryProgress {
  const def: StoryProgress = { acikBolum: 1, bolumYildizlari: {} };
  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return def;

    const rawLevel = store.getItem(STORY_UNLOCKED_STORAGE_KEY);
    const parsedLevel = rawLevel ? Number.parseInt(rawLevel, 10) : 1;
    const acikBolum =
      Number.isFinite(parsedLevel) && parsedLevel >= 1
        ? Math.min(TOTAL_STORY_LEVELS, Math.floor(parsedLevel))
        : 1;

    const rawStars = store.getItem(STORY_STARS_STORAGE_KEY);
    const bolumYildizlari: Record<number, 1 | 2 | 3> = {};
    if (rawStars) {
      const parsed = JSON.parse(rawStars) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          const lvl = Number.parseInt(k, 10);
          if (
            Number.isFinite(lvl) &&
            lvl >= 1 &&
            lvl <= TOTAL_STORY_LEVELS &&
            (v === 1 || v === 2 || v === 3)
          ) {
            bolumYildizlari[lvl] = v;
          }
        }
      }
    }

    return { acikBolum, bolumYildizlari };
  } catch {
    return def;
  }
}

export function saveStoryLevelResult(
  levelInput: number,
  stars: 1 | 2 | 3,
  storage?: Pick<Storage, 'getItem' | 'setItem'>,
): StoryProgress {
  const level = Math.max(1, Math.min(TOTAL_STORY_LEVELS, Math.floor(levelInput)));
  const current = loadStoryProgress(storage);
  const prevStars = current.bolumYildizlari[level] ?? 0;
  const nextStars = Math.max(prevStars, stars) as 1 | 2 | 3;
  const nextUnlocked = Math.min(
    TOTAL_STORY_LEVELS,
    Math.max(current.acikBolum, level + 1),
  );
  const nextProgress: StoryProgress = {
    acikBolum: nextUnlocked,
    bolumYildizlari: {
      ...current.bolumYildizlari,
      [level]: nextStars,
    },
  };

  try {
    const store =
      storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (store) {
      store.setItem(STORY_UNLOCKED_STORAGE_KEY, String(nextProgress.acikBolum));
      store.setItem(
        STORY_STARS_STORAGE_KEY,
        JSON.stringify(nextProgress.bolumYildizlari),
      );
    }
  } catch {
    // Ignore storage quota / private mode restrictions
  }

  return nextProgress;
}

export function computeLevelStars(opts: {
  stumbles: number;
  timeRemainingSeconds: number | null;
  timeTotalSeconds: number | null;
}): 1 | 2 | 3 {
  if (
    opts.timeRemainingSeconds !== null &&
    opts.timeTotalSeconds !== null &&
    opts.timeTotalSeconds > 0
  ) {
    const ratio = opts.timeRemainingSeconds / opts.timeTotalSeconds;
    if (opts.stumbles === 0 && ratio >= 0.22) return 3;
    if (ratio >= 0.1) return 2;
    return 1;
  }
  if (opts.stumbles === 0) return 3;
  if (opts.stumbles === 1) return 2;
  return 1;
}

// ---------------------------------------------------------------------------
// 7. Çoklu Bölge Sahne Yöneticisi (6 Ayrı Atmosfer & Taş Köprü Geçişleri)
// ---------------------------------------------------------------------------
export const SCENE_ZONE_SEGMENT_METERS = 165;

const CHAPTER_ZONE_CYCLES: readonly (readonly SceneZoneId[])[] = [
  ['uzun_carsi', 'tas_kopru', 'asi_kiyisi', 'gece_kis_isiklari'],
  ['tas_kopru', 'asi_kiyisi', 'uzun_carsi', 'gece_kis_isiklari'],
  ['iskenderun_sahil', 'tas_kopru', 'asi_kiyisi', 'gece_kis_isiklari'],
  ['harbiye_yayla', 'tas_kopru', 'asi_kiyisi', 'uzun_carsi'],
  ['gece_kis_isiklari', 'tas_kopru', 'harbiye_yayla', 'iskenderun_sahil', 'uzun_carsi'],
];

export function getSceneZoneConfig(id: SceneZoneId): SceneZoneConfig {
  return SCENE_ZONES[id] ?? SCENE_ZONES.uzun_carsi;
}

export function getInitialSceneZoneForLevel(levelInput: number): SceneZoneId {
  const level = Math.max(1, Math.min(TOTAL_STORY_LEVELS, Math.floor(levelInput)));
  const chapterIdx = Math.min(
    CHAPTER_ZONE_CYCLES.length - 1,
    Math.floor((level - 1) / 100),
  );
  const cycle = CHAPTER_ZONE_CYCLES[chapterIdx] ?? SCENE_ZONE_ORDER;
  const offsetInChapter = (level - 1) % 100;
  return cycle[offsetInChapter % cycle.length] ?? 'uzun_carsi';
}

export function getInitialSceneZoneForEndless(regionId: RegionId): SceneZoneId {
  return regionId === 'iskenderun' ? 'iskenderun_sahil' : 'uzun_carsi';
}

export function getNextSceneZone(
  current: SceneZoneId,
  playMode: PlayMode,
  levelInput?: number,
): SceneZoneId {
  if (playMode === 'story' && levelInput !== undefined) {
    const level = Math.max(1, Math.min(TOTAL_STORY_LEVELS, Math.floor(levelInput)));
    const chapterIdx = Math.min(
      CHAPTER_ZONE_CYCLES.length - 1,
      Math.floor((level - 1) / 100),
    );
    const cycle = CHAPTER_ZONE_CYCLES[chapterIdx] ?? SCENE_ZONE_ORDER;
    const idx = cycle.indexOf(current);
    if (idx >= 0) {
      return cycle[(idx + 1) % cycle.length];
    }
  }
  const idx = SCENE_ZONE_ORDER.indexOf(current);
  return SCENE_ZONE_ORDER[(idx + 1) % SCENE_ZONE_ORDER.length];
}


