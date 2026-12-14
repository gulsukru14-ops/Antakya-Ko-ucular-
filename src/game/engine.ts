import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { SoundEngine } from './audio';
import {
  applyStandardCharacterMotionPose,
  buildCharacterById,
  type CharacterRig,
} from './characterFactory';
import { loadCharacter, type CharacterLoadStatus } from './characterLoader';
import {
  buildAntakyaBuilding,
  buildAsiSkylineCluster,
  buildBougainvilleaWall,
  buildBridgeHeadCluster,
  buildCloudCluster,
  buildCoastalLamp,
  buildCollectibleModel,
  buildDistantShoreline,
  buildFestivePineTree,
  buildFinishArchModel,
  buildHighlandCluster,
  buildIskenderunBuilding,
  buildMonumentModel,
  buildNightFestiveCluster,
  buildObstacleModel,
  buildOliveTree,
  buildOverpassModel,
  buildPalmTree,
  buildPoliceDogRig,
  buildPoliceOfficerRig,
  buildPowerUpModel,
  buildRiverRailing,
  buildSkyDome,
  buildSpeedPadModel,
  buildStoneClockTower,
  buildStoneRiverBridgeModel,
  buildTrampolineModel,
  buildUnderpassTunnelModel,
  buildWaterfrontTerrace,
  type PoliceDogRig,
  type PoliceRig,
  type TrampolineRig,
} from './models';
import {
  CHASE_DANGER_GAP,
  GRAVITY_ACCEL,
  MAX_CHASE_GAP,
  NORMAL_JUMP_VELOCITY,
  SCENE_ZONE_SEGMENT_METERS,
  SKATEBOARD_COOLDOWN,
  SKATEBOARD_DURATION,
  activateSkateboard,
  addGoldToVault,
  advanceMultiplier,
  classifyHitSeverity,
  computeDynamicFov,
  computeLevelStars,
  computeNearMissPoints,
  computePowerUpDuration,
  computeRunSpeed,
  computeSurfaceHeightAt,
  computeTrampolineJumpVelocity,
  consumeSkateboardOnHit,
  consumeStarterShieldForRun,
  createInitialChaseState,
  createInitialSkateboardState,
  evaluateObstacleInteraction,
  getActiveSpecialModifiers,
  getCharacterConfig,
  getCollectiblePoints,
  getEffectiveScoreMultiplier,
  getEquippedSkateboardConfig,
  getInitialSceneZoneForEndless,
  getInitialSceneZoneForLevel,
  getLevelConfig,
  getNextCulturalMilestone,
  getNextSceneZone,
  getObstacleBoundingBox,
  getSceneZoneConfig,
  getStoryThemeForLevel,
  loadMarketState,
  planSpawnGroup,
  resolveChaseOnCollision,
  resolveSurfaceAndWallBounds,
  saveBestScore,
  saveMarketState,
  saveStoryLevelResult,
  stepChaseState,
  stepSkateboardState,
  type BridgeSurface,
  type ChaseState,
  type OverpassSurface,
  type SkateboardState,
} from './rules';
import { createProceduralTexturePack, type ProceduralTexturePack } from './textures';
import {
  BASE_FOV,
  BASE_RUN_SPEED,
  CHARACTERS,
  LANE_X_POSITIONS,
  MONUMENT_META,
  POWERUP_META,
  TOTAL_STORY_LEVELS,
  type ActivePowerUpStatus,
  type CharacterId,
  type CollectibleKind,
  type CulturalCard,
  type GameState,
  type HudLevelGoal,
  type HudSnapshot,
  type LevelCompleteSummary,
  type LevelConfig,
  type MarketSaveState,
  type MonumentCard,
  type MonumentKind,
  type NearMissEvent,
  type ObstacleKind,
  type PickupFeedbackEvent,
  type PlayMode,
  type PowerUpKind,
  type RegionId,
  type RunSummary,
  type SceneZoneBadge,
  type SceneZoneConfig,
  type SceneZoneId,
  type StoryThemeConfig,
} from './types';

interface PooledObstacle {
  kind: ObstacleKind;
  mesh: THREE.Group;
  active: boolean;
  lane: number;
  baseY: number;
  z: number;
  speedOffset: number;
  nearMissAwarded: boolean;
  smashed: boolean;
  smashVx: number;
  smashVy: number;
  smashVz: number;
  smashRot: number;
}

interface PooledCollectible {
  kind: CollectibleKind;
  mesh: THREE.Group;
  active: boolean;
  lane: number;
  baseY: number;
  x: number;
  y: number;
  z: number;
  magnetized: boolean;
}

interface PooledPowerUp {
  kind: PowerUpKind;
  mesh: THREE.Group;
  active: boolean;
  lane: number;
  z: number;
}

interface PooledSpeedPad {
  mesh: THREE.Group;
  active: boolean;
  lane: number;
  z: number;
  triggered: boolean;
}

interface PooledTrampoline {
  rig: TrampolineRig;
  active: boolean;
  lane: number;
  z: number;
  triggered: boolean;
  bounceAnim: number;
}

interface PooledOverpass extends OverpassSurface {
  mesh: THREE.Group;
  active: boolean;
}

interface PooledUnderpass {
  mesh: THREE.Group;
  active: boolean;
  z: number;
}

interface PooledBridge extends BridgeSurface {
  mesh: THREE.Group;
  active: boolean;
}

interface PooledMonument {
  kind: MonumentKind;
  mesh: THREE.Group;
  active: boolean;
  z: number;
  cardShown: boolean;
}

interface TrackChunk {
  group: THREE.Group;
  antakyaDecor: THREE.Group;
  iskenderunDecor: THREE.Group;
  bridgeHeadDecor: THREE.Group;
  skylineDecor: THREE.Group;
  highlandDecor: THREE.Group;
  nightLightsDecor: THREE.Group;
  leftTrees: THREE.Object3D[];
  rightSideProps: THREE.Object3D[];
  roadsideWalls: THREE.Object3D[];
  wantBridgeHead: boolean;
  wantSkyline: boolean;
  wantHighland: boolean;
  wantNightLights: boolean;
  z: number;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

const CHUNK_LENGTH = 24;
const CHUNK_COUNT = 7;
const PARTICLE_COUNT = 140;
const SNOW_COUNT = 260;
const MONUMENT_ORDER: readonly MonumentKind[] = [
  'habibi_neccar',
  'ulu_camii',
  'kaptan_pasa',
  'meclis_binasi',
  'ataturk_aniti',
];
const POWERUP_KINDS: readonly PowerUpKind[] = [
  'doner',
  'kunefe_magnet',
  'nar_elixir',
];
const ARCH_INTERVAL_METERS = 88;
const SETPIECE_INTERVAL_METERS = 64;

// Pre-allocated scratch math objects (zero GC in render loop)
const _mat4 = new THREE.Matrix4();
const _vec3 = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scaleVec = new THREE.Vector3();
const _targetColor = new THREE.Color();

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onGameOver: (summary: RunSummary) => void;
  onLevelComplete?: (summary: LevelCompleteSummary) => void;
  onPauseRequest: () => void;
  onMuteToggleRequest: () => void;
  onStartFromTitleRequest: () => void;
  onMarketStateChange?: (state: MarketSaveState) => void;
  onCharacterLoadStatus?: (status: CharacterLoadStatus) => void;
}

export class RunnerEngine {
  private container: HTMLElement;
  private sound: SoundEngine;
  private callbacks: EngineCallbacks;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private dirLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private skyMat!: THREE.ShaderMaterial;
  private skyMesh!: THREE.Mesh;
  private clouds: THREE.Group[] = [];
  private textures!: ProceduralTexturePack;
  private isSoftwareGl = false;

  private clock = new THREE.Clock();
  private smoothedDt = 1 / 60;
  private frameId = 0;
  private isTimerFrame = false;
  private disposed = false;

  private gameState: GameState = 'title';
  private characterId: CharacterId = 'furkan';
  private regionId: RegionId = 'antakya';
  private activeBaseRegion: RegionId = 'antakya';
  private playMode: PlayMode = 'story';
  private storyLevel = 1;
  private activeLevelConfig: LevelConfig = getLevelConfig(1);
  private activeTheme: StoryThemeConfig = getStoryThemeForLevel(1);
  private activeZoneId: SceneZoneId = getInitialSceneZoneForLevel(1);
  private activeZoneConfig: SceneZoneConfig = getSceneZoneConfig(this.activeZoneId);
  private nextZoneDistance = SCENE_ZONE_SEGMENT_METERS;
  private activeZoneBadge: SceneZoneBadge | null = null;
  private zoneBadgeTimer = 0;
  private zoneBadgeSeq = 0;
  private insideTunnel = false;

  // Target atmosphere colors/scalars for smooth region transitions (zero allocations per frame)
  private targetSkyTopHex = this.activeZoneConfig.skyTopHex;
  private targetSkyHorizonHex = this.activeZoneConfig.skyHorizonHex;
  private targetFogHex = this.activeZoneConfig.fogHex;
  private targetFogDensity = this.activeZoneConfig.fogDensity;
  private targetSunHex = this.activeZoneConfig.sunHex;
  private targetSunIntensity = this.activeZoneConfig.sunIntensity;
  private targetHemiSkyHex = this.activeZoneConfig.hemiSkyHex;
  private targetHemiGroundHex = this.activeZoneConfig.hemiGroundHex;
  private targetHemiIntensity = this.activeZoneConfig.hemiIntensity;
  private targetRimHex = this.activeZoneConfig.rimHex;
  private targetRimIntensity = this.activeZoneConfig.rimIntensity;
  private targetGroundHex = this.activeZoneConfig.groundHex;
  private targetSeaHex = this.activeZoneConfig.seaHex;
  private targetWaterRoughness = this.activeZoneConfig.waterRoughness;
  private targetWaterMetalness = this.activeZoneConfig.waterMetalness;
  private targetRoadTintHex = this.activeZoneConfig.roadTintHex;
  private targetSnowHex = this.activeZoneConfig.snowHex;
  private targetSnowOpacity = this.activeZoneConfig.snowOpacity;

  // Character rigs cache
  private characterRigs = new Map<CharacterId, CharacterRig>();
  private characterLoadStatuses = new Map<CharacterId, CharacterLoadStatus>();
  private activeRig!: CharacterRig;
  private playerShadow!: THREE.Mesh;
  private policeRig!: PoliceRig;
  private policeDogRig!: PoliceDogRig;
  private policeShadow!: THREE.Mesh;
  private policeDogShadow!: THREE.Mesh;

  // World & Pools
  private roadMat!: THREE.MeshStandardMaterial;
  private chunks: TrackChunk[] = [];
  private seaPlane!: THREE.Mesh;
  private groundPlane!: THREE.Mesh;
  private obstaclePool: PooledObstacle[] = [];
  private coinPool: PooledCollectible[] = [];
  private powerUpPool: PooledPowerUp[] = [];
  private speedPadPool: PooledSpeedPad[] = [];
  private trampolinePool: PooledTrampoline[] = [];
  private overpassPool: PooledOverpass[] = [];
  private underpassPool: PooledUnderpass[] = [];
  private bridgePool: PooledBridge[] = [];
  private activeOverpassesBuf: OverpassSurface[] = [];
  private activeBridgesBuf: BridgeSurface[] = [];
  private monumentPool: PooledMonument[] = [];
  private archPool: PooledMonument[] = [];
  private monumentCursor = 0;
  private nextMonumentZ = -68;
  private nextArchZ = -32;
  private nextSetpieceZ = -84;
  private setpieceCursor = 0;
  private lastStaticObstacleLanes: number[] = [];
  private particleMesh!: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private snowPoints!: THREE.Points;
  private snowPositions!: Float32Array;
  private snowSpeeds!: Float32Array;
  private snowDrifts!: Float32Array;

  // Player kinematics
  private targetLane = 1;
  private playerX = 0;
  private playerTilt = 0;
  private camLookX = 0;
  private playerY = 0;
  private playerVy = 0;
  private currentFloorY = 0;
  private isGrounded = true;
  private slideTimer = 0;
  private jumpBufferTimer = 0;
  private trampolineFlipTimer = 0;
  private squashX = 1;
  private squashY = 1;
  private runPhase = 0;
  private prevStepSign = 1;
  private titleSpinAngle = 0.14;
  private titleIdleKind: 'idle_breathe' | 'walk_march' | 'joy_jump' | 'dance_groove' | 'wave_greet' = 'wave_greet';
  private titleIdleTimer = 0;
  private titleIdleDuration = 2.6;
  private titleAnimPhase = 0;
  private titleShowcaseStep = 0;

  // Police & Dog Chase state
  private chaseState: ChaseState = createInitialChaseState();
  private policeX = -0.45;
  private dogX = 0.68;
  private stumbleWobbleTimer = 0;
  private stumbleSlowTimer = 0;
  private stumbleGraceCooldown = 0;
  private caughtByPolice = false;
  private chaseStepTimer = 0;

  // Double-tap Skateboard & Market state
  private marketState: MarketSaveState = loadMarketState();
  private starterShieldActive = false;
  private currentSkateDuration = SKATEBOARD_DURATION;
  private skateboardState: SkateboardState = createInitialSkateboardState();
  private skateTrailCooldown = 0;
  private lastTapTime = 0;
  private lastTapX = 0;
  private lastTapY = 0;

  // Run telemetry & rules state
  private distance = 0;
  private score = 0;
  private coins = 0;
  private multiplier = 1.0;
  private currentSpeed = BASE_RUN_SPEED;
  private speedBoostTimer = 0;
  private nextSpawnZ = -26;
  private spawnPatternIndex = 0;

  // Power-ups
  private powerTimers: Record<PowerUpKind, number> = {
    doner: 0,
    kunefe_magnet: 0,
    nar_elixir: 0,
  };
  private powerTotals: Record<PowerUpKind, number> = {
    doner: 1,
    kunefe_magnet: 1,
    nar_elixir: 1,
  };

  // Juice / Camera / Cards
  private trauma = 0;
  private hitstopTimer = 0;
  private dyingTimer = 0;
  private isDying = false;
  private trailCooldown = 0;
  private slideParticleCooldown = 0;
  private nearMissSeq = 0;
  private activeNearMiss: NearMissEvent | null = null;
  private nearMissTimer = 0;
  private pickupToastSeq = 0;
  private activePickupToast: PickupFeedbackEvent | null = null;
  private pickupToastTimer = 0;
  private shownMilestones = new Set<string>();
  private activeCulturalCard: CulturalCard | null = null;
  private culturalCardTimer = 0;
  private activeMonumentCard: MonumentCard | null = null;
  private monumentCardTimer = 0;
  private hudSyncTimer = 0;

  // 500-Level Story & Finish Arch state
  private finishArchGroup!: THREE.Group;
  private finishArchActive = false;
  private finishArchZ = -100;
  private isLevelCompleting = false;
  private levelCompleteTimer = 0;
  private levelConfettiCooldown = 0;
  private pendingLevelSummary: LevelCompleteSummary | null = null;
  private storyCollectCount = 0;
  private storyParkourCount = 0;
  private storyTimeRemaining = 0;
  private storyTimeExpired = false;
  private storyStumblesCount = 0;
  private storyIntroBannerTimer = 0;
  private countedOverpasses = new Set<PooledOverpass>();
  private countedUnderpasses = new Set<PooledUnderpass>();
  private countedBridges = new Set<PooledBridge>();

  // Touch swipe state
  private touchStartX = 0;
  private touchStartY = 0;
  private touchHandled = false;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    container: HTMLElement,
    sound: SoundEngine,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.sound = sound;
    this.callbacks = callbacks;

    this.initRendererAndScene();
    this.initCharacterRigs();
    this.initTrackAndPools();
    if (this.playMode === 'story') {
      this.applySceneZone(getInitialSceneZoneForLevel(this.storyLevel), true, false);
    } else {
      this.applySceneZone(getInitialSceneZoneForEndless(this.regionId), true, false);
    }
    this.characterId = this.marketState.equippedCharacter;
    this.selectCharacter(this.characterId);
    this.sound.setOnMusicTrackChange(() => {
      if (!this.disposed && this.gameState === 'playing') {
        this.emitHud();
      }
    });
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Render frame 0 immediately so first paint is never black
    this.updateTitleShowcase(0);
    this.renderer.render(this.scene, this.camera);

    this.clock.start();
    this.scheduleNextFrame();
  }

  private detectSoftwareGl(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initRendererAndScene(): void {
    this.isSoftwareGl = this.detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.activeZoneConfig.skyHorizonHex);
    this.scene.fog = new THREE.FogExp2(
      this.activeZoneConfig.fogHex,
      this.activeZoneConfig.fogDensity,
    );

    // Gradient sky dome + soft drifting clouds
    const sky = buildSkyDome();
    this.skyMesh = sky.mesh;
    this.skyMat = sky.material;
    this.scene.add(this.skyMesh);

    for (let i = 0; i < 8; i++) {
      const cloud = buildCloudCluster();
      cloud.position.set(
        (i % 2 === 0 ? -1 : 1) * (18 + (i * 11) % 35),
        28 + (i % 3) * 6,
        -30 - i * 18,
      );
      cloud.scale.setScalar(1.3 + (i % 3) * 0.45);
      this.scene.add(cloud);
      this.clouds.push(cloud);
    }

    // Mandatory studio PBR environment map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(BASE_FOV, width / height, 0.2, 240);
    this.camera.position.set(0, 4.2, 7.6);

    // 3-point warm sunlight + cool hemisphere sky fill lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xf7c594, 0x6b472d, 0.88);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffd28a, 2.15);
    this.dirLight.position.set(16, 24, 14);
    this.dirLight.target.position.set(0, 0, -10);
    if (!this.isSoftwareGl) {
      this.dirLight.castShadow = true;
      this.dirLight.shadow.mapSize.set(1024, 1024);
      this.dirLight.shadow.radius = 2.0;
      this.dirLight.shadow.camera.near = 2;
      this.dirLight.shadow.camera.far = 75;
      this.dirLight.shadow.camera.left = -14;
      this.dirLight.shadow.camera.right = 14;
      this.dirLight.shadow.camera.top = 16;
      this.dirLight.shadow.camera.bottom = -26;
      this.dirLight.shadow.bias = -0.00045;
      this.dirLight.shadow.normalBias = 0.022;
    }
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.rimLight = new THREE.DirectionalLight(0xbae6fd, 0.58);
    this.rimLight.position.set(-16, 14, -24);
    this.scene.add(this.rimLight);

    this.textures = createProceduralTexturePack(
      this.renderer.capabilities.getMaxAnisotropy(),
    );
  }

  private initCharacterRigs(): void {
    for (const char of CHARACTERS) {
      const rig = buildCharacterById(char.id, this.textures);
      rig.applyOutfit(this.marketState.equippedOutfit);
      rig.applySkateboardSkin(this.marketState.equippedSkateboard);
      rig.root.visible = false;
      this.scene.add(rig.root);
      this.characterRigs.set(char.id, rig);

      this.characterLoadStatuses.set(char.id, {
        charId: char.id,
        charName: char.name,
        source: 'procedural_fallback',
        modelUrl: null,
        manifestUrl: null,
        clipCount: 0,
        reason: `${char.name}: .glb kontrol ediliyor...`,
        attemptedUrls: [],
      });

      // Merkezi loadCharacter(charId) çağrısı: models/characters/ ve modeller/karakterler/
      // içinde .glb varsa normalize edip bağlar; yoksa oyun beklemeden yedek karakterle devam eder.
      void loadCharacter(char.id, {
        textures: this.textures,
        targetRig: rig,
        shouldAbort: () => this.disposed,
      }).then((result) => {
        if (this.disposed) return;
        const status: CharacterLoadStatus = {
          charId: result.charId,
          charName: result.charName,
          source: result.source,
          modelUrl: result.modelUrl,
          manifestUrl: result.manifestUrl,
          clipCount: result.clipCount,
          reason: result.reason,
          attemptedUrls: result.attemptedUrls,
        };
        this.characterLoadStatuses.set(char.id, status);
        if (char.id === this.characterId) {
          this.callbacks.onCharacterLoadStatus?.(status);
        }
      });
    }

    const shadowGeo = new THREE.CircleGeometry(0.68, 20);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadowTex,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    });
    this.playerShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.playerShadow.position.set(0, 0.02, 0);
    this.scene.add(this.playerShadow);

    // Police Officer & Police Dog rigs (shown during active chase)
    this.policeRig = buildPoliceOfficerRig(this.textures);
    this.policeRig.root.visible = false;
    this.scene.add(this.policeRig.root);

    this.policeDogRig = buildPoliceDogRig();
    this.policeDogRig.root.visible = false;
    this.scene.add(this.policeDogRig.root);

    this.policeShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.policeShadow.visible = false;
    this.scene.add(this.policeShadow);

    this.policeDogShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.policeDogShadow.visible = false;
    this.scene.add(this.policeDogShadow);
  }

  private initTrackAndPools(): void {
    // Right-hand town & road ground terrain (ends cleanly at x = -7.2 so left river stays open)
    const groundGeo = new THREE.PlaneGeometry(200, 300);
    groundGeo.rotateX(-Math.PI / 2);
    const groundTex = this.textures.sidewalkTex.clone();
    groundTex.wrapS = THREE.RepeatWrapping;
    groundTex.wrapT = THREE.RepeatWrapping;
    groundTex.repeat.set(40, 60);
    groundTex.needsUpdate = true;
    const groundBump = this.textures.sidewalkBump.clone();
    groundBump.wrapS = THREE.RepeatWrapping;
    groundBump.wrapT = THREE.RepeatWrapping;
    groundBump.repeat.set(40, 60);
    groundBump.needsUpdate = true;
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      bumpMap: groundBump,
      bumpScale: 0.03,
      color: 0xc8b292,
      roughness: 0.9,
      metalness: 0.02,
    });
    this.groundPlane = new THREE.Mesh(groundGeo, groundMat);
    this.groundPlane.position.set(92.8, -0.04, -100);
    this.groundPlane.receiveShadow = true;
    this.scene.add(this.groundPlane);

    // Continuous shimmering water plane along the LEFT flank (Asi Nehri in Antakya / Akdeniz in İskenderun)
    const seaGeo = new THREE.PlaneGeometry(90, 300);
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = new THREE.MeshStandardMaterial({
      map: this.textures.seaWaterTex,
      bumpMap: this.textures.seaWaterBump,
      bumpScale: 0.055,
      color: 0xffffff,
      roughness: 0.16,
      metalness: 0.28,
    });
    this.seaPlane = new THREE.Mesh(seaGeo, seaMat);
    this.seaPlane.position.set(-52, -0.22, -100);
    this.seaPlane.visible = true;
    this.scene.add(this.seaPlane);

    // Track segments & scenery chunks
    const roadGeo = new THREE.PlaneGeometry(9.2, CHUNK_LENGTH);
    roadGeo.rotateX(-Math.PI / 2);
    const sidewalkGeo = new THREE.BoxGeometry(2.6, 0.16, CHUNK_LENGTH);
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: this.textures.sidewalkTex,
      bumpMap: this.textures.sidewalkBump,
      bumpScale: 0.04,
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0.03,
    });
    const quayWallGeo = new THREE.BoxGeometry(0.48, 0.74, CHUNK_LENGTH);
    const quayWallMat = new THREE.MeshStandardMaterial({
      map: this.textures.habibiStoneTex,
      bumpMap: this.textures.stoneWallBump,
      bumpScale: 0.04,
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.03,
    });

    this.roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.stoneRoadTex,
      bumpMap: this.textures.stoneRoadBump,
      bumpScale: 0.045,
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0.04,
    });

    for (let i = 0; i < CHUNK_COUNT; i++) {
      const group = new THREE.Group();
      const road = new THREE.Mesh(roadGeo, this.roadMat);
      road.position.y = 0.005;
      road.receiveShadow = true;
      group.add(road);

      for (const sx of [-5.9, 5.9]) {
        const sw = new THREE.Mesh(sidewalkGeo, sidewalkMat);
        sw.position.set(sx, 0.08, 0);
        sw.receiveShadow = true;
        group.add(sw);
      }

      // Left riverbank quay stone wall + wrought-iron & stone railing + opposite shore skyline
      const quayWall = new THREE.Mesh(quayWallGeo, quayWallMat);
      quayWall.position.set(-7.04, -0.14, 0);
      quayWall.receiveShadow = true;
      group.add(quayWall);

      const riverRailing = buildRiverRailing(this.textures, CHUNK_LENGTH);
      riverRailing.position.set(-7.0, 0.16, 0);
      group.add(riverRailing);

      const distantShore = buildDistantShoreline(this.textures, CHUNK_LENGTH, i);
      group.add(distantShore);

      const leftTrees: THREE.Object3D[] = [riverRailing];
      const rightSideProps: THREE.Object3D[] = [];
      const roadsideWalls: THREE.Object3D[] = [];

      if (i % 2 === 0) {
        const leftLamp = buildCoastalLamp();
        leftLamp.position.set(-6.55, 0.16, -5.5);
        leftLamp.rotation.y = 0;
        group.add(leftLamp);
        leftTrees.push(leftLamp);
      }

      // Balanced left & right scenery: keep riverfront/railing open on left, add balanced sidewalk trees
      // and occasional riverside stone terraces (clock tower / historic building) so structures aren't all piled on right
      const antakyaDecor = new THREE.Group();
      const iskenderunDecor = new THREE.Group();

      // Left sidewalk trees (staggered so left river view stays open and airy)
      if (i % 2 === 0) {
        const treeZ = i === 2 ? -6.8 : 4.2;
        const leftTreeA =
          i % 4 === 0 ? buildOliveTree(this.textures) : buildFestivePineTree();
        leftTreeA.position.set(-5.95, 0.16, treeZ);
        antakyaDecor.add(leftTreeA);
        leftTrees.push(leftTreeA);

        const leftTreeI =
          i % 4 === 0 ? buildPalmTree(this.textures) : buildFestivePineTree();
        leftTreeI.position.set(-5.95, 0.16, treeZ);
        iskenderunDecor.add(leftTreeI);
        leftTrees.push(leftTreeI);
      } else {
        const leftPineA = buildFestivePineTree();
        leftPineA.position.set(-5.95, 0.16, -3.5);
        antakyaDecor.add(leftPineA);
        leftTrees.push(leftPineA);

        const leftOliveI = buildOliveTree(this.textures);
        leftOliveI.position.set(-5.95, 0.16, -3.5);
        iskenderunDecor.add(leftOliveI);
        leftTrees.push(leftOliveI);
      }

      // Left waterfront stone terrace piers on chunks 2 and 5 (clock tower & historic building balancing left/right)
      if (i === 2 || i === 5) {
        const leftTerraceA = buildWaterfrontTerrace(this.textures, 6.4, 9.2);
        leftTerraceA.position.set(-11.4, 0, 0);
        antakyaDecor.add(leftTerraceA);

        const leftTerraceI = buildWaterfrontTerrace(this.textures, 6.4, 9.2);
        leftTerraceI.position.set(-11.4, 0, 0);
        iskenderunDecor.add(leftTerraceI);

        if (i === 2) {
          const leftClockA = buildStoneClockTower(this.textures);
          leftClockA.position.set(-11.4, 0.16, 0);
          antakyaDecor.add(leftClockA);

          const leftClockI = buildStoneClockTower(this.textures);
          leftClockI.position.set(-11.4, 0.16, 0);
          iskenderunDecor.add(leftClockI);
        } else {
          const leftHouseA = buildAntakyaBuilding(this.textures, i);
          leftHouseA.rotation.y = Math.PI; // Awning faces +X toward street
          leftHouseA.position.set(-11.6, 0.16, 0);
          antakyaDecor.add(leftHouseA);

          const leftHouseI = buildIskenderunBuilding(this.textures, i);
          leftHouseI.rotation.y = Math.PI;
          leftHouseI.position.set(-11.6, 0.16, 0);
          iskenderunDecor.add(leftHouseI);
        }
      }

      // Right sidewalk trees & lamps + right-side second-row skyline (leaving x = 8.4..17.6 clear for mosques/monuments)
      if (i === 4) {
        const rightClockA = buildStoneClockTower(this.textures);
        rightClockA.position.set(20.6, 0, -2.5);
        antakyaDecor.add(rightClockA);

        const rightClockI = buildStoneClockTower(this.textures);
        rightClockI.position.set(20.6, 0, -2.5);
        iskenderunDecor.add(rightClockI);
      } else {
        const backBldA = buildAntakyaBuilding(this.textures, i + 1);
        backBldA.position.set(22.2, 0, (i % 2 === 0 ? 1 : -1) * 2.5);
        antakyaDecor.add(backBldA);

        const backBldI = buildIskenderunBuilding(this.textures, i + 1);
        backBldI.position.set(22.2, 0, (i % 2 === 0 ? 1 : -1) * 2.5);
        iskenderunDecor.add(backBldI);
      }

      if (i % 3 === 0) {
        const wallR = buildBougainvilleaWall(this.textures);
        wallR.position.set(19.0, 0, 5.2);
        antakyaDecor.add(wallR);

        const wallRI = buildBougainvilleaWall(this.textures);
        wallRI.position.set(19.0, 0, 5.2);
        iskenderunDecor.add(wallRI);
      }

      // Close roadside stone wall displaying purple "Yapımcı HAKAN GÜL" clearly beside the sidewalk
      if (i % 2 === 1) {
        const closeWallA = buildBougainvilleaWall(this.textures);
        closeWallA.position.set(8.45, 0.16, -0.4);
        antakyaDecor.add(closeWallA);
        roadsideWalls.push(closeWallA);

        const closeWallI = buildBougainvilleaWall(this.textures);
        closeWallI.position.set(8.45, 0.16, -0.4);
        iskenderunDecor.add(closeWallI);
        roadsideWalls.push(closeWallI);
      }

      if (i % 2 === 1) {
        const oliveR = buildOliveTree(this.textures);
        oliveR.position.set(7.65, 0.16, 6.0);
        antakyaDecor.add(oliveR);
        rightSideProps.push(oliveR);

        const palmR_I = buildPalmTree(this.textures);
        palmR_I.position.set(7.65, 0.16, 6.0);
        iskenderunDecor.add(palmR_I);
        rightSideProps.push(palmR_I);
      } else {
        const palmR = buildPalmTree(this.textures);
        palmR.position.set(7.65, 0.16, 6.2);
        antakyaDecor.add(palmR);
        rightSideProps.push(palmR);

        const festivePineR = buildFestivePineTree();
        festivePineR.position.set(7.65, 0.16, -2.8);
        antakyaDecor.add(festivePineR);
        rightSideProps.push(festivePineR);

        const oliveI = buildOliveTree(this.textures);
        oliveI.position.set(7.65, 0.16, 5.4);
        iskenderunDecor.add(oliveI);
        rightSideProps.push(oliveI);

        const festivePineI = buildFestivePineTree();
        festivePineI.position.set(7.65, 0.16, -2.8);
        iskenderunDecor.add(festivePineI);
        rightSideProps.push(festivePineI);
      }

      const antakyaLamp = buildCoastalLamp();
      antakyaLamp.position.set(7.35, 0.16, -7.2);
      antakyaLamp.rotation.y = Math.PI;
      antakyaDecor.add(antakyaLamp);
      rightSideProps.push(antakyaLamp);
      group.add(antakyaDecor);

      const lamp = buildCoastalLamp();
      lamp.position.set(7.35, 0.16, -6.8);
      lamp.rotation.y = Math.PI;
      iskenderunDecor.add(lamp);
      rightSideProps.push(lamp);

      iskenderunDecor.visible = false;
      group.add(iskenderunDecor);

      const bridgeHeadDecor = buildBridgeHeadCluster(this.textures, i);
      bridgeHeadDecor.visible = false;
      group.add(bridgeHeadDecor);

      const skylineDecor = buildAsiSkylineCluster(this.textures, i);
      skylineDecor.visible = false;
      group.add(skylineDecor);

      const highlandDecor = buildHighlandCluster(this.textures, i);
      highlandDecor.visible = false;
      group.add(highlandDecor);

      const nightLightsDecor = buildNightFestiveCluster(this.textures, i);
      nightLightsDecor.visible = false;
      group.add(nightLightsDecor);

      const z = 12 - i * CHUNK_LENGTH;
      group.position.set(0, 0, z);
      this.scene.add(group);
      this.chunks.push({
        group,
        antakyaDecor,
        iskenderunDecor,
        bridgeHeadDecor,
        skylineDecor,
        highlandDecor,
        nightLightsDecor,
        leftTrees,
        rightSideProps,
        roadsideWalls,
        wantBridgeHead: false,
        wantSkyline: false,
        wantHighland: false,
        wantNightLights: false,
        z,
      });
    }

    // Iconic Hatay Monuments Pool (spawned along the route on the right plaza without overlapping buildings)
    for (const kind of MONUMENT_ORDER) {
      const mesh = buildMonumentModel(kind, this.textures);
      mesh.visible = false;
      this.scene.add(mesh);
      this.monumentPool.push({
        kind,
        mesh,
        active: false,
        z: 0,
        cardShown: false,
      });
    }

    // Dedicated Wide "UZUN ÇARŞI" Stone Arches spanning over the road at regular intervals
    for (let i = 0; i < 3; i++) {
      const mesh = buildMonumentModel('uzun_carsi', this.textures);
      mesh.visible = false;
      this.scene.add(mesh);
      this.archPool.push({
        kind: 'uzun_carsi',
        mesh,
        active: false,
        z: 0,
        cardShown: false,
      });
    }

    // Obstacle Pool (dolmuş untouched; added green_block)
    const obstacleCounts: Record<ObstacleKind, number> = {
      wooden_barrier: 7,
      kunefe_stall: 6,
      hanging_sign: 5,
      green_block: 6,
      dolmus: 5,
    };
    (Object.keys(obstacleCounts) as ObstacleKind[]).forEach((kind) => {
      for (let i = 0; i < obstacleCounts[kind]; i++) {
        const mesh = buildObstacleModel(kind, this.textures, this.regionId);
        mesh.visible = false;
        this.scene.add(mesh);
        this.obstaclePool.push({
          kind,
          mesh,
          active: false,
          lane: 1,
          baseY: 0,
          z: 0,
          speedOffset: 0,
          nearMissAwarded: false,
          smashed: false,
          smashVx: 0,
          smashVy: 0,
          smashVz: 0,
          smashRot: 0,
        });
      }
    });

    // Diversified Collectibles Pool (Gold Coins, Grilled Meat / Döner Skewers, Golden Künefe Trays)
    const collectibleCounts: Record<CollectibleKind, number> = {
      gold_coin: 42,
      kebab_meat: 42,
      kunefe_dessert: 28,
    };
    (Object.keys(collectibleCounts) as CollectibleKind[]).forEach((kind) => {
      for (let i = 0; i < collectibleCounts[kind]; i++) {
        const mesh = buildCollectibleModel(kind, this.textures);
        mesh.visible = false;
        this.scene.add(mesh);
        this.coinPool.push({
          kind,
          mesh,
          active: false,
          lane: 1,
          baseY: 0.85,
          x: 0,
          y: 0.85,
          z: 0,
          magnetized: false,
        });
      }
    });

    // Power-Up Pool
    const pKinds: PowerUpKind[] = ['doner', 'kunefe_magnet', 'nar_elixir'];
    for (const kind of pKinds) {
      for (let i = 0; i < 2; i++) {
        const mesh = buildPowerUpModel(kind, this.textures);
        mesh.visible = false;
        this.scene.add(mesh);
        this.powerUpPool.push({
          kind,
          mesh,
          active: false,
          lane: 1,
          z: 0,
        });
      }
    }

    // Speed Pad Pool
    for (let i = 0; i < 4; i++) {
      const mesh = buildSpeedPadModel(this.textures);
      mesh.visible = false;
      this.scene.add(mesh);
      this.speedPadPool.push({
        mesh,
        active: false,
        lane: 1,
        z: 0,
        triggered: false,
      });
    }

    // Trampoline High-Jump Pool
    for (let i = 0; i < 4; i++) {
      const rig = buildTrampolineModel();
      rig.group.visible = false;
      this.scene.add(rig.group);
      this.trampolinePool.push({
        rig,
        active: false,
        lane: 1,
        z: 0,
        triggered: false,
        bounceAnim: 0,
      });
    }

    // Overpass + Ramp Setpiece Pool (3 pre-built lane configurations)
    const overpassConfigs: Array<{ rampLane: number; deckLanes: readonly [number, number] }> = [
      { rampLane: 0, deckLanes: [0, 1] },
      { rampLane: 2, deckLanes: [1, 2] },
      { rampLane: 1, deckLanes: [0, 1] },
    ];
    for (const cfg of overpassConfigs) {
      const mesh = buildOverpassModel(this.textures, cfg.rampLane, cfg.deckLanes);
      mesh.visible = false;
      this.scene.add(mesh);
      this.overpassPool.push({
        mesh,
        active: false,
        z: 0,
        rampLane: cfg.rampLane,
        deckLanes: cfg.deckLanes,
        deckHeight: 2.75,
      });
    }

    // Underpass Stone Tunnel Pool
    for (let i = 0; i < 3; i++) {
      const mesh = buildUnderpassTunnelModel(this.textures);
      mesh.visible = false;
      this.scene.add(mesh);
      this.underpassPool.push({
        mesh,
        active: false,
        z: 0,
      });
    }

    // Historic Stone River Bridge Pool
    for (const raisedLane of [0, 2, 0]) {
      const mesh = buildStoneRiverBridgeModel(this.textures, raisedLane);
      mesh.visible = false;
      this.scene.add(mesh);
      this.bridgePool.push({
        mesh,
        active: false,
        z: 0,
        raisedLane,
        deckHeight: 0.42,
        raisedHeight: 1.08,
      });
    }

    // 500-Level Finish Arch (Bitiş Kemeri)
    this.finishArchGroup = buildFinishArchModel(this.textures);
    this.finishArchGroup.visible = false;
    this.scene.add(this.finishArchGroup);

    // Pooled InstancedMesh Particle Ring Buffer (smooth spheres instead of boxes)
    const pGeo = new THREE.SphereGeometry(0.085, 8, 6);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_COUNT);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        color: new THREE.Color(0xffffff),
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, this.particles[i].color);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }

    // Continuous Winter Snowfall (THREE.Points)
    this.initSnowParticles();

    // Pre-place first landmark visible in the title vista
    this.placeFirstTitleLandmark();
  }

  private initSnowParticles(): void {
    this.snowPositions = new Float32Array(SNOW_COUNT * 3);
    this.snowSpeeds = new Float32Array(SNOW_COUNT);
    this.snowDrifts = new Float32Array(SNOW_COUNT);

    for (let i = 0; i < SNOW_COUNT; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * 72;
      this.snowPositions[i * 3 + 1] = 0.2 + Math.random() * 23.8;
      this.snowPositions[i * 3 + 2] = -90 + Math.random() * 104;
      this.snowSpeeds[i] = 2.6 + Math.random() * 2.8;
      this.snowDrifts[i] = Math.random() * Math.PI * 2;
    }

    const snowGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(this.snowPositions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    snowGeo.setAttribute('position', posAttr);

    const snowMat = new THREE.PointsMaterial({
      map: this.textures.snowFlakeTex,
      size: 0.44,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      color: 0xffffff,
      fog: true,
    });

    this.snowPoints = new THREE.Points(snowGeo, snowMat);
    this.snowPoints.castShadow = false;
    this.snowPoints.receiveShadow = false;
    this.snowPoints.frustumCulled = false;
    this.scene.add(this.snowPoints);
  }

  private placeFirstTitleLandmark(): void {
    for (const mon of this.monumentPool) {
      mon.active = false;
      mon.mesh.visible = false;
      mon.cardShown = false;
    }
    for (const arch of this.archPool) {
      arch.active = false;
      arch.mesh.visible = false;
      arch.cardShown = false;
    }

    // Place prominent Uzun Çarşı stone arch directly over the road in the title vista & opening run
    const firstArch = this.archPool[0];
    if (firstArch) {
      firstArch.active = true;
      firstArch.z = -32;
      firstArch.cardShown = false;
      firstArch.mesh.visible = true;
      firstArch.mesh.position.set(0, 0, -32);
      firstArch.mesh.rotation.set(0, 0, 0);
    }
    const secondArch = this.archPool[1];
    if (secondArch) {
      secondArch.active = true;
      secondArch.z = -32 - ARCH_INTERVAL_METERS;
      secondArch.cardShown = false;
      secondArch.mesh.visible = true;
      secondArch.mesh.position.set(0, 0, -32 - ARCH_INTERVAL_METERS);
      secondArch.mesh.rotation.set(0, 0, 0);
    }
    this.nextArchZ = -32 - ARCH_INTERVAL_METERS * 2;

    const primaryKind: MonumentKind =
      this.activeBaseRegion === 'iskenderun' ? 'kaptan_pasa' : 'habibi_neccar';
    const mosque = this.monumentPool.find((m) => m.kind === primaryKind);
    if (mosque) {
      mosque.active = true;
      mosque.z = -72;
      mosque.cardShown = false;
      mosque.mesh.visible = true;
      mosque.mesh.position.set(13.8, 0, -72);
      mosque.mesh.rotation.y = 0; // Portico & facade signs face -X (toward road)
    }
    this.monumentCursor = 1;
    this.nextMonumentZ = -138;
    this.syncLeftTreeArchClearance();
  }

  private syncLeftTreeArchClearance(): void {
    for (const chunk of this.chunks) {
      for (const tree of chunk.leftTrees) {
        const worldZ = chunk.z + tree.position.z;
        let blocked = false;
        for (const arch of this.archPool) {
          if (arch.active && Math.abs(worldZ - arch.z) < 3.8) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          for (const tun of this.underpassPool) {
            if (tun.active && Math.abs(worldZ - tun.z) < 13.5) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          for (const br of this.bridgePool) {
            if (br.active && Math.abs(worldZ - br.z) < 12.5) {
              blocked = true;
              break;
            }
          }
        }
        tree.visible = !blocked;
      }

      for (const prop of chunk.rightSideProps) {
        const worldZ = chunk.z + prop.position.z;
        let blocked = false;
        for (const tun of this.underpassPool) {
          if (tun.active && Math.abs(worldZ - tun.z) < 13.5) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          for (const br of this.bridgePool) {
            if (br.active && Math.abs(worldZ - br.z) < 12.5) {
              blocked = true;
              break;
            }
          }
        }
        prop.visible = !blocked;
      }

      for (const wall of chunk.roadsideWalls) {
        const worldZ = chunk.z + wall.position.z;
        let blocked = false;
        for (const mon of this.monumentPool) {
          if (mon.active && Math.abs(worldZ - mon.z) < 10.5) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          for (const arch of this.archPool) {
            if (arch.active && Math.abs(worldZ - arch.z) < 5.0) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          for (const tun of this.underpassPool) {
            if (tun.active && Math.abs(worldZ - tun.z) < 13.5) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          for (const br of this.bridgePool) {
            if (br.active && Math.abs(worldZ - br.z) < 12.5) {
              blocked = true;
              break;
            }
          }
        }
        wall.visible = !blocked;
      }

      const nearUnderpass = this.underpassPool.some(
        (tun) => tun.active && Math.abs(chunk.z - tun.z) < 22,
      );
      const nearBridge = this.bridgePool.some(
        (br) => br.active && Math.abs(chunk.z - br.z) < 21,
      );
      const nearArch = this.archPool.some(
        (arch) => arch.active && Math.abs(chunk.z - arch.z) < 12,
      );

      chunk.bridgeHeadDecor.visible =
        chunk.wantBridgeHead && !nearUnderpass && !nearBridge;
      chunk.skylineDecor.visible = chunk.wantSkyline;
      chunk.highlandDecor.visible =
        chunk.wantHighland && !nearUnderpass && !nearBridge;
      chunk.nightLightsDecor.visible =
        chunk.wantNightLights && !nearUnderpass && !nearArch;
    }
  }

  public getActiveCharacterLoadStatus(): CharacterLoadStatus | null {
    return this.characterLoadStatuses.get(this.characterId) ?? null;
  }

  public selectCharacter(id: CharacterId): void {
    const changed = this.characterId !== id;
    this.characterId = id;
    for (const [cid, rig] of this.characterRigs.entries()) {
      rig.root.visible = cid === id;
      if (cid === id) {
        this.activeRig = rig;
      }
    }
    const status = this.characterLoadStatuses.get(id);
    if (status) {
      this.callbacks.onCharacterLoadStatus?.(status);
    }
    if (this.gameState === 'title') {
      if (changed) {
        this.triggerTitleCharacterReaction(id);
      }
      this.updateTitleShowcase(0);
    } else {
      this.syncCharacterTransform();
    }
  }

  private triggerTitleCharacterReaction(id: CharacterId): void {
    const idx = Math.max(0, CHARACTERS.findIndex((c) => c.id === id));
    const bucket = idx % 3;
    this.titleIdleTimer = 0;
    this.titleAnimPhase = 0;
    this.titleShowcaseStep = 0;
    if (bucket === 0) {
      this.titleIdleKind = 'joy_jump';
      this.titleIdleDuration = 2.35;
    } else if (bucket === 1) {
      this.titleIdleKind = 'dance_groove';
      this.titleIdleDuration = 3.4;
    } else {
      this.titleIdleKind = 'wave_greet';
      this.titleIdleDuration = 2.5;
    }
  }

  private pickNextTitleIdleAnim(): void {
    const idx = Math.max(0, CHARACTERS.findIndex((c) => c.id === this.characterId));
    this.titleShowcaseStep += 1;
    const cycle: ReadonlyArray<'walk_march' | 'joy_jump' | 'dance_groove' | 'wave_greet' | 'idle_breathe'> =
      idx % 2 === 0
        ? ['walk_march', 'joy_jump', 'idle_breathe', 'dance_groove', 'wave_greet']
        : ['dance_groove', 'walk_march', 'wave_greet', 'joy_jump', 'idle_breathe'];

    const next = cycle[(this.titleShowcaseStep + idx) % cycle.length];
    this.titleIdleKind = next;
    this.titleIdleTimer = 0;
    this.titleAnimPhase = 0;
    switch (next) {
      case 'walk_march':
        this.titleIdleDuration = 3.3;
        break;
      case 'joy_jump':
        this.titleIdleDuration = 2.35;
        break;
      case 'dance_groove':
        this.titleIdleDuration = 3.7;
        break;
      case 'wave_greet':
        this.titleIdleDuration = 2.5;
        break;
      case 'idle_breathe':
        this.titleIdleDuration = 1.75;
        break;
    }
  }

  public selectRegion(id: RegionId): void {
    this.regionId = id;
    if (this.playMode === 'endless') {
      this.applySceneZone(getInitialSceneZoneForEndless(id), true, false);
      if (this.gameState === 'title') {
        this.placeFirstTitleLandmark();
      }
    }
  }

  public setPlayConfig(mode: PlayMode, level?: number): void {
    this.playMode = mode;
    if (mode === 'story') {
      this.storyLevel = Math.max(
        1,
        Math.min(TOTAL_STORY_LEVELS, Math.floor(level ?? this.storyLevel)),
      );
      this.activeLevelConfig = getLevelConfig(this.storyLevel);
      this.activeTheme = this.activeLevelConfig.theme;
      this.applySceneZone(getInitialSceneZoneForLevel(this.storyLevel), true, false);
    } else {
      this.applySceneZone(getInitialSceneZoneForEndless(this.regionId), true, false);
    }
    if (this.gameState === 'title') {
      this.placeFirstTitleLandmark();
    }
  }

  private switchBaseRegionDecor(
    id: RegionId,
    forceRebuildDolmus = false,
    updateChunksImmediately = true,
  ): void {
    const regionChanged = forceRebuildDolmus && this.activeBaseRegion !== id;
    this.activeBaseRegion = id;

    const roadTex =
      id === 'antakya'
        ? this.textures.stoneRoadTex
        : this.textures.coastalTileTex;
    const roadBump =
      id === 'antakya'
        ? this.textures.stoneRoadBump
        : this.textures.coastalTileBump;
    this.roadMat.map = roadTex;
    this.roadMat.bumpMap = roadBump;
    this.roadMat.needsUpdate = true;

    if (updateChunksImmediately) {
      for (const chunk of this.chunks) {
        chunk.antakyaDecor.visible = id === 'antakya';
        chunk.iskenderunDecor.visible = id === 'iskenderun';
      }
    }

    if (regionChanged) {
      for (const obs of this.obstaclePool) {
        if (obs.kind === 'dolmus') {
          const wasVisible = obs.mesh.visible;
          const pos = obs.mesh.position.clone();
          this.scene.remove(obs.mesh);
          obs.mesh = buildObstacleModel('dolmus', this.textures, id);
          obs.mesh.visible = wasVisible;
          obs.mesh.position.copy(pos);
          this.scene.add(obs.mesh);
        }
      }
    }
  }

  private applyZoneDecorToChunk(chunk: TrackChunk, zone: SceneZoneConfig): void {
    chunk.antakyaDecor.visible = zone.baseRegion === 'antakya';
    chunk.iskenderunDecor.visible = zone.baseRegion === 'iskenderun';
    chunk.wantBridgeHead = zone.showBridgeApproach;
    chunk.wantSkyline = zone.showSkylineProps;
    chunk.wantHighland = zone.showHighlandProps;
    chunk.wantNightLights = zone.showNightLights;
  }

  private applySceneZone(
    zoneId: SceneZoneId,
    immediate = false,
    emitBadge = true,
  ): void {
    const zone = getSceneZoneConfig(zoneId);
    this.activeZoneId = zone.id;
    this.activeZoneConfig = zone;

    this.targetSkyTopHex = zone.skyTopHex;
    this.targetSkyHorizonHex = zone.skyHorizonHex;
    this.targetFogHex = zone.fogHex;
    this.targetFogDensity = zone.fogDensity;
    this.targetSunHex = zone.sunHex;
    this.targetSunIntensity = zone.sunIntensity;
    this.targetHemiSkyHex = zone.hemiSkyHex;
    this.targetHemiGroundHex = zone.hemiGroundHex;
    this.targetHemiIntensity = zone.hemiIntensity;
    this.targetRimHex = zone.rimHex;
    this.targetRimIntensity = zone.rimIntensity;
    this.targetGroundHex = zone.groundHex;
    this.targetSeaHex = zone.seaHex;
    this.targetWaterRoughness = zone.waterRoughness;
    this.targetWaterMetalness = zone.waterMetalness;
    this.targetRoadTintHex = zone.roadTintHex;
    this.targetSnowHex = zone.snowHex;
    this.targetSnowOpacity = zone.snowOpacity;

    this.switchBaseRegionDecor(zone.baseRegion, immediate, immediate);

    if (immediate) {
      for (const chunk of this.chunks) {
        this.applyZoneDecorToChunk(chunk, zone);
      }
      this.snapSceneAtmosphere();
      this.syncLeftTreeArchClearance();
    } else if (zone.id === 'tas_kopru' && !this.finishArchActive) {
      const hasActiveBridge = this.bridgePool.some((b) => b.active);
      if (!hasActiveBridge) {
        this.nextSetpieceZ = Math.max(this.nextSetpieceZ, -72);
      }
    }

    if (emitBadge) {
      this.zoneBadgeSeq++;
      this.activeZoneBadge = {
        id: zone.id,
        title: zone.name,
        subtitle: zone.subtitle,
        accentHex: zone.accentHex,
        seq: this.zoneBadgeSeq,
      };
      this.zoneBadgeTimer = 3.1;
    }
  }

  private snapSceneAtmosphere(): void {
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.setHex(this.targetSkyHorizonHex);
    }
    this.skyMat.uniforms.topColor.value.setHex(this.targetSkyTopHex);
    this.skyMat.uniforms.horizonColor.value.setHex(this.targetSkyHorizonHex);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(this.targetFogHex);
      this.scene.fog.density = this.targetFogDensity;
    }
    this.dirLight.color.setHex(this.targetSunHex);
    this.dirLight.intensity = this.insideTunnel ? 0.72 : this.targetSunIntensity;
    this.hemiLight.color.setHex(this.targetHemiSkyHex);
    this.hemiLight.groundColor.setHex(this.targetHemiGroundHex);
    this.hemiLight.intensity = this.insideTunnel ? 0.56 : this.targetHemiIntensity;
    this.rimLight.color.setHex(this.targetRimHex);
    this.rimLight.intensity = this.targetRimIntensity;

    const groundMat = this.groundPlane.material as THREE.MeshStandardMaterial;
    groundMat.color.setHex(this.targetGroundHex);
    this.seaPlane.visible = true;
    const seaMat = this.seaPlane.material as THREE.MeshStandardMaterial;
    seaMat.color.setHex(this.targetSeaHex);
    seaMat.roughness = this.targetWaterRoughness;
    seaMat.metalness = this.targetWaterMetalness;
    this.roadMat.color.setHex(this.targetRoadTintHex);

    if (this.snowPoints) {
      const snowMat = this.snowPoints.material as THREE.PointsMaterial;
      snowMat.color.setHex(this.targetSnowHex);
      snowMat.opacity = this.targetSnowOpacity;
    }
  }

  private lerpSceneAtmosphere(dt: number): void {
    const t = 1 - Math.exp(-2.1 * dt);

    if (this.scene.background instanceof THREE.Color) {
      _targetColor.setHex(this.targetSkyHorizonHex);
      this.scene.background.lerp(_targetColor, t);
    }
    _targetColor.setHex(this.targetSkyTopHex);
    (this.skyMat.uniforms.topColor.value as THREE.Color).lerp(_targetColor, t);
    _targetColor.setHex(this.targetSkyHorizonHex);
    (this.skyMat.uniforms.horizonColor.value as THREE.Color).lerp(_targetColor, t);

    if (this.scene.fog instanceof THREE.FogExp2) {
      _targetColor.setHex(this.targetFogHex);
      this.scene.fog.color.lerp(_targetColor, t);
      this.scene.fog.density = THREE.MathUtils.damp(
        this.scene.fog.density,
        this.targetFogDensity,
        2.4,
        dt,
      );
    }

    _targetColor.setHex(this.targetSunHex);
    this.dirLight.color.lerp(_targetColor, t);
    const goalSun = this.insideTunnel ? 0.72 : this.targetSunIntensity;
    this.dirLight.intensity = THREE.MathUtils.damp(
      this.dirLight.intensity,
      goalSun,
      this.insideTunnel ? 9 : 2.8,
      dt,
    );

    _targetColor.setHex(this.targetHemiSkyHex);
    this.hemiLight.color.lerp(_targetColor, t);
    _targetColor.setHex(this.targetHemiGroundHex);
    this.hemiLight.groundColor.lerp(_targetColor, t);
    const goalHemi = this.insideTunnel ? 0.56 : this.targetHemiIntensity;
    this.hemiLight.intensity = THREE.MathUtils.damp(
      this.hemiLight.intensity,
      goalHemi,
      this.insideTunnel ? 9 : 2.8,
      dt,
    );

    _targetColor.setHex(this.targetRimHex);
    this.rimLight.color.lerp(_targetColor, t);
    this.rimLight.intensity = THREE.MathUtils.damp(
      this.rimLight.intensity,
      this.targetRimIntensity,
      2.4,
      dt,
    );

    const groundMat = this.groundPlane.material as THREE.MeshStandardMaterial;
    _targetColor.setHex(this.targetGroundHex);
    groundMat.color.lerp(_targetColor, t);

    const seaMat = this.seaPlane.material as THREE.MeshStandardMaterial;
    _targetColor.setHex(this.targetSeaHex);
    seaMat.color.lerp(_targetColor, t);
    seaMat.roughness = THREE.MathUtils.damp(
      seaMat.roughness,
      this.targetWaterRoughness,
      2.4,
      dt,
    );
    seaMat.metalness = THREE.MathUtils.damp(
      seaMat.metalness,
      this.targetWaterMetalness,
      2.4,
      dt,
    );

    _targetColor.setHex(this.targetRoadTintHex);
    this.roadMat.color.lerp(_targetColor, t);

    if (this.snowPoints) {
      const snowMat = this.snowPoints.material as THREE.PointsMaterial;
      _targetColor.setHex(this.targetSnowHex);
      snowMat.color.lerp(_targetColor, t);
      snowMat.opacity = THREE.MathUtils.damp(
        snowMat.opacity,
        this.targetSnowOpacity,
        2.4,
        dt,
      );
    }
  }

  public getState(): GameState {
    return this.gameState;
  }

  public setMarketState(next: MarketSaveState): void {
    const charChanged = next.equippedCharacter !== this.marketState.equippedCharacter;
    this.marketState = next;
    for (const rig of this.characterRigs.values()) {
      rig.applyOutfit(next.equippedOutfit);
      rig.applySkateboardSkin(next.equippedSkateboard);
    }
    if (charChanged) {
      this.selectCharacter(next.equippedCharacter);
    }
    if (this.gameState === 'playing') {
      this.emitHud();
    }
  }

  public startRun(): void {
    this.sound.unlock();
    this.resetWorldForRun();

    const shieldRes = consumeStarterShieldForRun(this.marketState);
    if (shieldRes.shieldActivated) {
      this.marketState = shieldRes.nextState;
      this.starterShieldActive = true;
      this.callbacks.onMarketStateChange?.(this.marketState);
      this.emitPickupToast('Koruma Kalkanı Aktif!', '#22d3ee');
    } else {
      this.starterShieldActive = false;
    }

    this.gameState = 'playing';
    this.titleSpinAngle = 0;
    this.clock.getDelta();
    this.sound.startRunMusic();
    this.sound.playPoliceWhistle();
    this.sound.playDogBark();
    this.syncPoliceTransform(0.016);
    this.emitHud();
  }

  public pauseRun(): void {
    if (this.gameState !== 'playing' || this.isDying) return;
    this.gameState = 'paused';
    this.sound.pauseRunMusic();
  }

  public resumeRun(): void {
    if (this.gameState !== 'paused') return;
    this.sound.unlock();
    this.sound.resumeRunMusic();
    this.clock.getDelta();
    this.gameState = 'playing';
  }

  public returnToTitle(): void {
    this.sound.stopRunMusic(0.35);
    this.resetWorldForRun();
    this.gameState = 'title';
    this.titleSpinAngle = 0.14;
    this.triggerTitleCharacterReaction(this.characterId);
    this.policeRig.root.visible = false;
    this.policeDogRig.root.visible = false;
    this.policeShadow.visible = false;
    this.policeDogShadow.visible = false;
    this.emitHud();
  }

  private resetWorldForRun(): void {
    this.targetLane = 1;
    this.playerX = 0;
    this.playerTilt = 0;
    this.camLookX = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.currentFloorY = 0;
    this.isGrounded = true;
    this.slideTimer = 0;
    this.jumpBufferTimer = 0;
    this.trampolineFlipTimer = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.runPhase = 0;
    this.prevStepSign = 1;

    this.chaseState = createInitialChaseState();
    this.policeX = -0.45;
    this.dogX = 0.68;
    this.stumbleWobbleTimer = 0;
    this.stumbleSlowTimer = 0;
    this.stumbleGraceCooldown = 0;
    this.caughtByPolice = false;
    this.chaseStepTimer = 0;
    this.starterShieldActive = false;
    this.currentSkateDuration = getActiveSpecialModifiers(this.marketState).skateboardDuration;
    this.skateboardState = createInitialSkateboardState();
    this.skateTrailCooldown = 0;

    this.distance = 0;
    this.score = 0;
    this.coins = 0;
    this.multiplier = 1.0;
    this.currentSpeed = BASE_RUN_SPEED;
    this.speedBoostTimer = 0;
    this.nextSpawnZ = -26;
    this.spawnPatternIndex = 0;
    this.nextSetpieceZ = -72;
    this.setpieceCursor = 0;
    this.lastStaticObstacleLanes = [];
    this.insideTunnel = false;
    this.nextZoneDistance = SCENE_ZONE_SEGMENT_METERS;
    this.activeZoneBadge = null;
    this.zoneBadgeTimer = 0;

    this.powerTimers = { doner: 0, kunefe_magnet: 0, nar_elixir: 0 };
    this.trauma = 0;
    this.hitstopTimer = 0;
    this.dyingTimer = 0;
    this.isDying = false;
    this.activeNearMiss = null;
    this.nearMissTimer = 0;
    this.activePickupToast = null;
    this.pickupToastTimer = 0;
    this.shownMilestones.clear();
    this.activeCulturalCard = null;
    this.culturalCardTimer = 0;
    this.activeMonumentCard = null;
    this.monumentCardTimer = 0;

    this.finishArchActive = false;
    this.finishArchZ = -100;
    this.finishArchGroup.visible = false;
    this.isLevelCompleting = false;
    this.levelCompleteTimer = 0;
    this.levelConfettiCooldown = 0;
    this.pendingLevelSummary = null;
    this.storyCollectCount = 0;
    this.storyParkourCount = 0;
    this.storyStumblesCount = 0;
    this.storyTimeExpired = false;
    this.countedOverpasses.clear();
    this.countedUnderpasses.clear();
    this.countedBridges.clear();

    if (this.playMode === 'story') {
      this.activeLevelConfig = getLevelConfig(this.storyLevel);
      this.activeTheme = this.activeLevelConfig.theme;
      this.applySceneZone(
        getInitialSceneZoneForLevel(this.storyLevel),
        true,
        true,
      );
      this.storyTimeRemaining =
        this.activeLevelConfig.mode === 'time_trial'
          ? this.activeLevelConfig.timeLimitSeconds
          : 0;
      this.storyIntroBannerTimer = 3.4;
      if (this.activeLevelConfig.mode === 'chase') {
        this.chaseState = { gapMeters: 1.95, alertTimer: 4.0 };
      }
    } else {
      this.applySceneZone(
        getInitialSceneZoneForEndless(this.regionId),
        true,
        true,
      );
      this.storyTimeRemaining = 0;
      this.storyIntroBannerTimer = 0;
    }

    for (let i = 0; i < this.chunks.length; i++) {
      this.chunks[i].z = 12 - i * CHUNK_LENGTH;
      this.chunks[i].group.position.z = this.chunks[i].z;
    }
    for (const mon of this.monumentPool) {
      mon.active = false;
      mon.mesh.visible = false;
      mon.cardShown = false;
    }
    for (const arch of this.archPool) {
      arch.active = false;
      arch.mesh.visible = false;
      arch.cardShown = false;
    }
    for (const ov of this.overpassPool) {
      ov.active = false;
      ov.mesh.visible = false;
    }
    for (const tun of this.underpassPool) {
      tun.active = false;
      tun.mesh.visible = false;
    }
    for (const br of this.bridgePool) {
      br.active = false;
      br.mesh.visible = false;
    }
    this.placeFirstTitleLandmark();

    for (const obs of this.obstaclePool) {
      obs.active = false;
      obs.mesh.visible = false;
      obs.mesh.rotation.set(0, 0, 0);
    }
    for (const coin of this.coinPool) {
      coin.active = false;
      coin.mesh.visible = false;
      coin.magnetized = false;
    }
    for (const p of this.powerUpPool) {
      p.active = false;
      p.mesh.visible = false;
    }
    for (const pad of this.speedPadPool) {
      pad.active = false;
      pad.mesh.visible = false;
      pad.triggered = false;
    }
    for (const tramp of this.trampolinePool) {
      tramp.active = false;
      tramp.rig.group.visible = false;
      tramp.triggered = false;
      tramp.bounceAnim = 0;
      tramp.rig.pad.position.y = 0.36;
      tramp.rig.pad.scale.set(0.96, 0.12, 0.96);
    }
    for (const pt of this.particles) {
      pt.active = false;
    }

    const testSetpiece =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('test_setpiece')
        : null;
    if (testSetpiece === 'trampoline') {
      this.activateTrampoline(1, -9);
      const airX = LANE_X_POSITIONS[1];
      for (let i = 0; i < 5; i++) {
        const t = i / 4;
        const arcY = 3.6 + 4 * t * (1 - t) * 2.75;
        this.spawnSingleCollectibleAt(
          1,
          airX,
          arcY,
          -13 - i * 2.8,
          i === 2 ? 'kunefe_dessert' : 'kebab_meat',
        );
      }
      this.nextSpawnZ = -34;
    } else if (testSetpiece === 'overpass') {
      const ov = this.overpassPool.find((o) => !o.active && o.rampLane === 1) ?? this.overpassPool[0];
      if (ov) {
        const spZ = -21;
        ov.active = true;
        ov.z = spZ;
        ov.mesh.visible = true;
        ov.mesh.position.set(0, 0, spZ);
        const rampX = LANE_X_POSITIONS[ov.rampLane];
        for (let i = 0; i < 4; i++) {
          const t = (i + 0.5) / 4;
          this.spawnSingleCollectibleAt(
            ov.rampLane,
            rampX,
            ov.deckHeight * t + 0.85,
            spZ + 14 - t * 6,
            i % 2 === 0 ? 'kebab_meat' : 'gold_coin',
          );
        }
        const deckLane = ov.deckLanes[1];
        const deckX = LANE_X_POSITIONS[deckLane];
        for (let i = 0; i < 5; i++) {
          this.spawnSingleCollectibleAt(
            deckLane,
            deckX,
            ov.deckHeight + 0.85,
            spZ + 6.5 - i * 3.1,
            i === 2 ? 'kunefe_dessert' : 'kebab_meat',
          );
        }
        this.activateObstacle('wooden_barrier', ov.deckLanes[0], spZ + 1.5, false);
        this.nextSpawnZ = -48;
      }
    } else if (testSetpiece === 'underpass') {
      const tun = this.underpassPool[0];
      if (tun) {
        const spZ = -18;
        tun.active = true;
        tun.z = spZ;
        tun.mesh.visible = true;
        tun.mesh.position.set(0, 0, spZ);
        this.spawnCollectibleLine(1, spZ + 7.5, 5, 3.4, 0.9, 'desserts');
        this.activateObstacle('green_block', 2, spZ - 1.5, false);
        this.syncLeftTreeArchClearance();
        this.nextSpawnZ = -46;
      }
    } else if (testSetpiece === 'bridge') {
      const br = this.bridgePool[0];
      if (br) {
        const spZ = -18;
        br.active = true;
        br.z = spZ;
        br.mesh.visible = true;
        br.mesh.position.set(0, 0, spZ);
        const rx = LANE_X_POSITIONS[br.raisedLane];
        for (let i = 0; i < 5; i++) {
          this.spawnSingleCollectibleAt(
            br.raisedLane,
            rx,
            br.raisedHeight + 0.85,
            spZ + 6.5 - i * 3.2,
            i % 2 === 0 ? 'kebab_meat' : 'kunefe_dessert',
          );
        }
        this.activateObstacle('kunefe_stall', 1, spZ, false, br.deckHeight);
        this.spawnCollectibleLine(2, spZ + 5.5, 4, 3.2, br.deckHeight + 0.85, 'coins');
        this.syncLeftTreeArchClearance();
        this.nextSpawnZ = -46;
      }
    } else if (testSetpiece === 'crash') {
      this.activateObstacle('kunefe_stall', 1, -8, false);
      this.nextSpawnZ = -34;
    } else if (testSetpiece === 'skateboard') {
      this.activateObstacle('kunefe_stall', 1, -8, false);
      this.activateObstacle('wooden_barrier', 1, -24, false);
      this.nextSpawnZ = -42;
    }

    this.camera.fov = BASE_FOV;
    this.camera.updateProjectionMatrix();
    this.syncCharacterTransform();
  }

  public shiftLane(delta: -1 | 1): void {
    if (this.gameState !== 'playing' || this.isDying) return;
    const next = Math.max(0, Math.min(2, this.targetLane + delta));
    if (next !== this.targetLane) {
      this.targetLane = next;
      this.sound.playLaneSwitch();
    }
  }

  public triggerJump(): void {
    if (this.gameState !== 'playing' || this.isDying) return;
    this.jumpBufferTimer = 0.13;
  }

  public triggerSlide(): void {
    if (this.gameState !== 'playing' || this.isDying) return;
    if (!this.isGrounded) {
      this.playerVy = Math.min(this.playerVy, -26);
    }
    if (this.slideTimer <= 0.1) {
      this.sound.playSlide();
    }
    this.slideTimer = 0.85;
    this.squashX = 1.24;
    this.squashY = 0.65;
  }

  public triggerSkateboard(): void {
    if (this.gameState !== 'playing' || this.isDying) return;
    const mods = getActiveSpecialModifiers(this.marketState);
    this.currentSkateDuration = mods.skateboardDuration;
    const { nextState, activated } = activateSkateboard(
      this.skateboardState,
      this.currentSkateDuration,
    );
    if (!activated) return;
    this.skateboardState = nextState;
    if (this.playMode === 'story' && this.activeLevelConfig.mode === 'parkour') {
      this.storyParkourCount++;
    }
    this.slideTimer = 0;
    this.squashX = 1.18;
    this.squashY = 0.84;
    this.sound.playSkateboardDeploy();
    const boardCfg = getEquippedSkateboardConfig(this.marketState.equippedSkateboard);
    this.spawnBurst(
      this.playerX,
      this.playerY + 0.18,
      0,
      12,
      boardCfg.sparkPrimaryHex,
      5.2,
    );
    this.spawnBurst(
      this.playerX,
      this.playerY + 0.14,
      0.2,
      8,
      boardCfg.sparkSecondaryHex,
      4.4,
    );
    this.emitPickupToast(
      `${boardCfg.name}! ${this.currentSkateDuration.toFixed(1)}sn`,
      boardCfg.railColor,
    );
    this.emitHud();
  }

  private performJumpNow(): void {
    const char = getCharacterConfig(this.characterId);
    const baseJumpVy = NORMAL_JUMP_VELOCITY * char.jumpForceMultiplier;
    this.playerVy = baseJumpVy;
    this.isGrounded = false;
    this.slideTimer = 0;
    this.jumpBufferTimer = 0;
    this.trampolineFlipTimer = 0;
    this.squashX = 0.82;
    this.squashY = 1.22;
    this.sound.playJump();
    this.spawnBurst(this.playerX, this.currentFloorY + 0.15, 0, 6, 0xe7d3b5, 2.8);
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    speed = 4.5,
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_COUNT;
      slot.active = true;
      slot.x = x + (Math.random() - 0.5) * 0.35;
      slot.y = y + (Math.random() - 0.5) * 0.25;
      slot.z = z + (Math.random() - 0.5) * 0.35;
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.4 + Math.random() * 0.8) * speed;
      slot.vx = Math.cos(angle) * spd;
      slot.vy = 1.5 + Math.random() * speed * 0.9;
      slot.vz = Math.sin(angle) * spd;
      slot.maxLife = 0.35 + Math.random() * 0.3;
      slot.life = slot.maxLife;
      slot.scale = 0.7 + Math.random() * 0.8;
      slot.color.setHex(colorHex);
    }
  }

  private getProjectedFinishZ(): number | null {
    if (this.finishArchActive) return this.finishArchZ;
    if (
      this.playMode === 'story' &&
      (this.activeLevelConfig.mode === 'chase' ||
        this.activeLevelConfig.mode === 'time_trial')
    ) {
      return -(this.activeLevelConfig.targetDistance - this.distance);
    }
    return null;
  }

  private isNearFinishZone(z: number, frontPad = 16, backPad = 20): boolean {
    const finishZ = this.getProjectedFinishZ();
    if (finishZ === null) return false;
    return z >= finishZ - backPad && z <= finishZ + frontPad;
  }

  private findSafeFinishArchZ(desiredZ: number): number {
    const baseZ = Math.min(-36, desiredZ);
    const offsets = [0, -6, 6, -12, 12, -18, 16, -24, -30, -36, -42, -48, -56, -64];
    for (const off of offsets) {
      const candidate = Math.min(-34, baseZ + off);
      if (
        !this.isInsideSetpieceFootprint(candidate, 12, 12) &&
        !this.isNearActiveArch(candidate, 14, 14)
      ) {
        return candidate;
      }
    }

    // Fallback: ensure no far-ahead setpiece overlaps baseZ
    for (const ov of this.overpassPool) {
      if (ov.active && baseZ >= ov.z - 20 && baseZ <= ov.z + 26 && ov.z < -26) {
        ov.active = false;
        ov.mesh.visible = false;
      }
    }
    for (const tun of this.underpassPool) {
      if (tun.active && baseZ >= tun.z - 24 && baseZ <= tun.z + 24 && tun.z < -26) {
        tun.active = false;
        tun.mesh.visible = false;
      }
    }
    for (const br of this.bridgePool) {
      if (br.active && baseZ >= br.z - 23 && baseZ <= br.z + 23 && br.z < -26) {
        br.active = false;
        br.mesh.visible = false;
      }
    }
    return baseZ;
  }

  private clearFinishArchZone(archZ: number): void {
    for (const obs of this.obstaclePool) {
      if (!obs.active) continue;
      if (obs.z >= archZ - 24 && obs.z <= archZ + 16) {
        obs.active = false;
        obs.mesh.visible = false;
      } else if (obs.z < archZ && obs.speedOffset > 0) {
        obs.speedOffset = 0;
      }
    }
    for (const tramp of this.trampolinePool) {
      if (tramp.active && tramp.z >= archZ - 24 && tramp.z <= archZ + 16) {
        tramp.active = false;
        tramp.rig.group.visible = false;
      }
    }
    for (const pad of this.speedPadPool) {
      if (pad.active && pad.z >= archZ - 16 && pad.z <= archZ + 12) {
        pad.active = false;
        pad.mesh.visible = false;
      }
    }
    for (const arch of this.archPool) {
      if (arch.active && arch.z >= archZ - 16 && arch.z <= archZ + 16) {
        arch.active = false;
        arch.mesh.visible = false;
      }
    }
  }

  private spawnNextMonumentIfNeeded(): void {
    while (this.nextMonumentZ > -145) {
      const kind = MONUMENT_ORDER[this.monumentCursor % MONUMENT_ORDER.length];
      this.monumentCursor++;
      const slot = this.monumentPool.find((m) => !m.active && m.kind === kind);
      if (slot) {
        slot.active = true;
        slot.z = this.nextMonumentZ;
        slot.cardShown = false;
        slot.mesh.visible = true;
        const xOffset = kind === 'ataturk_aniti' ? 12.6 : 13.8;
        slot.mesh.position.set(xOffset, 0, slot.z);
        slot.mesh.rotation.y = 0;
      }
      this.nextMonumentZ -= 68;
    }

    while (this.nextArchZ > -145) {
      let archZ = this.nextArchZ;
      for (let guard = 0; guard < 4; guard++) {
        if (
          this.isInsideSetpieceFootprint(archZ, 10, 10) ||
          this.isNearFinishZone(archZ, 18, 18)
        ) {
          archZ -= 24;
        } else {
          break;
        }
      }
      const slot = this.archPool.find((a) => !a.active);
      if (slot && !this.isInsideSetpieceFootprint(archZ, 10, 10) && !this.isNearFinishZone(archZ, 18, 18)) {
        slot.active = true;
        slot.z = archZ;
        slot.cardShown = false;
        slot.mesh.visible = true;
        slot.mesh.position.set(0, 0, slot.z);
        slot.mesh.rotation.set(0, 0, 0);
      }
      this.nextArchZ =
        archZ -
        (this.activeZoneConfig.preferArchSpawn ? 66 : ARCH_INTERVAL_METERS);
    }
  }

  private isNearActiveArch(z: number, frontPad = 16, backPad = 16): boolean {
    for (const arch of this.archPool) {
      if (arch.active && z >= arch.z - backPad && z <= arch.z + frontPad) {
        return true;
      }
    }
    return false;
  }

  private isInsideSetpieceFootprint(z: number, frontPad = 14, backPad = 14): boolean {
    for (const ov of this.overpassPool) {
      if (ov.active && z >= ov.z - 8 - backPad && z <= ov.z + 14 + frontPad) {
        return true;
      }
    }
    for (const tun of this.underpassPool) {
      if (tun.active && z >= tun.z - 12 - backPad && z <= tun.z + 12 + frontPad) {
        return true;
      }
    }
    for (const br of this.bridgePool) {
      if (br.active && z >= br.z - 11 - backPad && z <= br.z + 11 + frontPad) {
        return true;
      }
    }
    return false;
  }

  private spawnNextSetpieceIfNeeded(): void {
    while (this.nextSetpieceZ > -135) {
      if (this.finishArchActive && this.nextSetpieceZ <= this.finishArchZ + 32) {
        break;
      }

      let spZ = this.nextSetpieceZ;
      for (let guard = 0; guard < 3; guard++) {
        if (this.isNearActiveArch(spZ, 16, 22)) {
          spZ -= 24;
        } else {
          break;
        }
      }

      const parkourZone =
        this.activeZoneConfig.preferParkourSetpiece ||
        (this.playMode === 'story' &&
          (this.activeTheme.extraTrampolines ||
            this.activeTheme.extraOverpasses ||
            this.activeLevelConfig.mode === 'parkour'));
      const interval = parkourZone
        ? 44
        : this.activeZoneConfig.preferBridgeSetpiece
          ? 52
          : SETPIECE_INTERVAL_METERS;

      if (this.isNearFinishZone(spZ, 30, 30)) {
        this.nextSetpieceZ = spZ - interval;
        continue;
      }

      let kindIdx = this.setpieceCursor % 3;
      if (this.activeZoneId === 'tas_kopru') {
        const hasActiveBridge = this.bridgePool.some((b) => b.active);
        kindIdx = !hasActiveBridge ? 2 : [2, 0, 2, 1][this.setpieceCursor % 4];
      } else if (this.activeZoneConfig.preferBridgeSetpiece) {
        kindIdx = [2, 0, 2, 1][this.setpieceCursor % 4];
      } else if (parkourZone) {
        kindIdx = [0, 1, 0, 2][this.setpieceCursor % 4];
      } else if (this.playMode === 'story' && this.activeTheme.extraBridges) {
        kindIdx = this.setpieceCursor % 3 === 1 ? 0 : 2;
      }
      this.setpieceCursor++;

      if (kindIdx === 0) {
        // 1. Overpass + Front Ramp (Üst Geçit)
        const ov = this.overpassPool.find((o) => !o.active);
        if (ov) {
          ov.active = true;
          ov.z = spZ;
          ov.mesh.visible = true;
          ov.mesh.position.set(0, 0, spZ);

          // Collectibles climbing up the front ramp and along the elevated deck
          const rampX = LANE_X_POSITIONS[ov.rampLane];
          for (let i = 0; i < 4; i++) {
            const t = (i + 0.5) / 4;
            const rz = spZ + 14 - t * 6;
            const ry = ov.deckHeight * t + 0.85;
            this.spawnSingleCollectibleAt(
              ov.rampLane,
              rampX,
              ry,
              rz,
              i % 2 === 0 ? 'kebab_meat' : 'gold_coin',
            );
          }
          const deckLane = ov.deckLanes[0] === ov.rampLane ? ov.deckLanes[0] : ov.deckLanes[1];
          const deckX = LANE_X_POSITIONS[deckLane];
          for (let i = 0; i < 5; i++) {
            const dz = spZ + 6.5 - i * 3.1;
            const dy = ov.deckHeight + 0.85;
            this.spawnSingleCollectibleAt(
              deckLane,
              deckX,
              dy,
              dz,
              i === 2 ? 'kunefe_dessert' : 'kebab_meat',
            );
          }

          // Keep ground lanes under the overpass completely clear of jump barriers (avoid ceiling traps)
          const openGroundLane = ov.deckLanes.includes(0) ? 2 : 0;
          this.spawnCollectibleLine(openGroundLane, spZ + 6, 4, 3.0, 0.85, 'coins');
          const underDeckLane = ov.deckLanes[0] === ov.rampLane ? ov.deckLanes[1] : ov.deckLanes[0];
          this.spawnCollectibleLine(underDeckLane, spZ + 4, 3, 3.2, 0.85, 'meat_line');
        }
      } else if (kindIdx === 1) {
        // 2. Underpass Stone Tunnel (Alt Geçit / Tünel)
        const tun = this.underpassPool.find((t) => !t.active);
        if (tun) {
          tun.active = true;
          tun.z = spZ;
          tun.mesh.visible = true;
          tun.mesh.position.set(0, 0, spZ);

          // Bonus collectibles glowing inside the vaulted stone tunnel
          const bonusLane = this.setpieceCursor % 3;
          const obstacleLane = (bonusLane + 1) % 3;
          this.spawnCollectibleLine(bonusLane, spZ + 7.5, 5, 3.4, 0.9, 'desserts');
          this.activateObstacle('green_block', obstacleLane, spZ - 1.5, false);
        }
      } else {
        // 3. Historic Stone River Bridge (Tarihi Taş Köprü)
        const br = this.bridgePool.find((b) => !b.active);
        if (br) {
          br.active = true;
          br.z = spZ;
          br.mesh.visible = true;
          br.mesh.position.set(0, 0, spZ);

          // Raised side promenade collectibles + main bridge lane obstacle
          const rx = LANE_X_POSITIONS[br.raisedLane];
          for (let i = 0; i < 5; i++) {
            const bz = spZ + 6.5 - i * 3.2;
            this.spawnSingleCollectibleAt(
              br.raisedLane,
              rx,
              br.raisedHeight + 0.85,
              bz,
              i % 2 === 0 ? 'kebab_meat' : 'kunefe_dessert',
            );
          }
          const mainObsLane = 1;
          this.activateObstacle('kunefe_stall', mainObsLane, spZ, false, br.deckHeight);
          const altLane = br.raisedLane === 0 ? 2 : 0;
          this.spawnCollectibleLine(altLane, spZ + 5.5, 4, 3.2, br.deckHeight + 0.85, 'coins');
        }
      }

      this.nextSetpieceZ = spZ - interval;
    }
  }

  private spawnSingleCollectibleAt(
    lane: number,
    x: number,
    y: number,
    z: number,
    kind: CollectibleKind,
  ): void {
    const item = this.pickCollectibleSlot(kind);
    if (!item) return;
    item.active = true;
    item.lane = lane;
    item.baseY = y;
    item.x = x;
    item.y = y;
    item.z = z;
    item.magnetized = false;
    item.mesh.visible = true;
    item.mesh.position.set(x, y, z);
  }

  private spawnPattern(): void {
    const cursorZ = this.nextSpawnZ;
    this.spawnPatternIndex++;
    const isIntro = this.spawnPatternIndex <= 1;

    if (isIntro) {
      this.spawnCollectibleLine(1, cursorZ, 5, 2.1, 0.85, 'meat_line');
      this.nextSpawnZ = cursorZ - 14;
      return;
    }

    if (this.finishArchActive && cursorZ <= this.finishArchZ + 18) {
      this.nextSpawnZ = cursorZ - 16;
      return;
    }

    if (this.isNearFinishZone(cursorZ, 18, 22)) {
      this.nextSpawnZ = cursorZ - 16;
      return;
    }

    if (this.isInsideSetpieceFootprint(cursorZ, 8, 8)) {
      this.nextSpawnZ = cursorZ - 16;
      return;
    }

    const plan = planSpawnGroup(
      this.spawnPatternIndex,
      this.lastStaticObstacleLanes,
    );
    const nextStaticLanes: number[] = [];

    for (const obs of plan.obstacles) {
      const oz = cursorZ + obs.zOffset;
      if (this.isInsideSetpieceFootprint(oz, 8, 8)) continue;
      if (this.isNearFinishZone(oz, 16, 22)) continue;
      // Never place an overhead hanging sign directly inside a wide Uzun Çarşı stone arch
      const resolvedKind =
        obs.kind === 'hanging_sign' && this.isNearActiveArch(oz, 6, 6)
          ? 'wooden_barrier'
          : obs.kind;
      this.activateObstacle(resolvedKind, obs.lane, oz, obs.moving);
      if (!obs.moving) {
        nextStaticLanes.push(obs.lane);
      }
    }
    this.lastStaticObstacleLanes = nextStaticLanes;

    const collectTarget =
      this.playMode === 'story' && this.activeLevelConfig.mode === 'collect'
        ? this.activeLevelConfig.collectTarget
        : undefined;

    for (const col of plan.collectibles) {
      const cz = cursorZ + col.zOffset;
      if (this.isInsideSetpieceFootprint(cz, 6, 6)) continue;
      const lineMode =
        collectTarget === 'gold_coin'
          ? 'coins'
          : collectTarget === 'kunefe_dessert'
            ? 'desserts'
            : collectTarget === 'kebab_meat'
              ? 'meat_skewers'
              : col.mode;

      if (col.shape === 'arc') {
        const arcPeakKind: CollectibleKind =
          collectTarget ??
          (col.mode === 'meat_arc' ? 'kebab_meat' : 'kunefe_dessert');
        this.spawnCollectibleArc(
          col.lane,
          cz,
          col.count,
          col.peakHeight,
          arcPeakKind,
          collectTarget !== 'gold_coin' && col.mode === 'meat_arc',
        );
      } else if (col.shape === 'slide_line') {
        this.spawnCollectibleLine(
          col.lane,
          cz,
          col.count,
          2.0,
          col.peakHeight,
          lineMode,
        );
      } else {
        this.spawnCollectibleLine(
          col.lane,
          cz,
          col.count,
          2.1,
          col.peakHeight,
          lineMode,
        );
      }
    }

    const extraTramps =
      this.activeZoneConfig.preferParkourSetpiece ||
      (this.playMode === 'story' &&
        (this.activeTheme.extraTrampolines ||
          this.activeLevelConfig.mode === 'parkour'));
    const extraSpeedPads =
      this.activeZoneId === 'iskenderun_sahil' ||
      (this.playMode === 'story' &&
        this.activeLevelConfig.mode === 'time_trial');

    if (
      (extraTramps ? this.spawnPatternIndex % 2 === 1 : this.spawnPatternIndex % 3 === 2) &&
      !this.isInsideSetpieceFootprint(cursorZ - 14, 14, 14) &&
      !this.isNearFinishZone(cursorZ - 14, 16, 24)
    ) {
      // Spawn a colorful Trampoline in the open lane + high-altitude airborne bonus trail!
      this.activateTrampoline(plan.clearLane, cursorZ - 5.5);
      const airX = LANE_X_POSITIONS[plan.clearLane];
      for (let i = 0; i < 5; i++) {
        const t = i / 4;
        const arcY = 3.6 + 4 * t * (1 - t) * 2.75;
        const az = cursorZ - 9.5 - i * 2.8;
        this.spawnSingleCollectibleAt(
          plan.clearLane,
          airX,
          arcY,
          az,
          i === 2 ? 'kunefe_dessert' : 'kebab_meat',
        );
      }
    } else if (
      this.spawnPatternIndex % 5 === 0 &&
      !this.isInsideSetpieceFootprint(cursorZ - 7.5, 6, 6)
    ) {
      const chosen =
        POWERUP_KINDS[Math.floor(this.spawnPatternIndex / 5) % POWERUP_KINDS.length];
      this.activatePowerUp(chosen, plan.powerUpLane, cursorZ - 7.5);
    } else if (
      (extraSpeedPads ? this.spawnPatternIndex % 2 === 0 : this.spawnPatternIndex % 3 === 0) &&
      !this.isInsideSetpieceFootprint(cursorZ - 6, 6, 6) &&
      !this.isNearFinishZone(cursorZ - 6, 12, 16)
    ) {
      // Spawn a road Speed Strip in the guaranteed clear lane!
      this.activateSpeedPad(plan.clearLane, cursorZ - 6.0);
    }

    const gap = Math.max(18, 25 - (this.currentSpeed - BASE_RUN_SPEED) * 0.28);
    this.nextSpawnZ = cursorZ - gap;
  }

  private activateTrampoline(lane: number, z: number): void {
    const slot = this.trampolinePool.find((t) => !t.active);
    if (!slot) return;
    slot.active = true;
    slot.lane = lane;
    slot.z = z;
    slot.triggered = false;
    slot.bounceAnim = 0;
    slot.rig.group.visible = true;
    slot.rig.group.position.set(LANE_X_POSITIONS[lane], 0, z);
    slot.rig.pad.position.y = 0.36;
    slot.rig.pad.scale.set(0.96, 0.12, 0.96);
  }

  private activateObstacle(
    kind: ObstacleKind,
    lane: number,
    z: number,
    moving = false,
    baseY = 0,
  ): void {
    const slot = this.obstaclePool.find((o) => !o.active && o.kind === kind);
    if (!slot) return;
    slot.active = true;
    slot.lane = lane;
    slot.baseY = baseY;
    slot.z = z;
    slot.nearMissAwarded = false;
    slot.smashed = false;
    slot.speedOffset = kind === 'dolmus' && moving ? 8.5 : 0;
    slot.mesh.visible = true;
    slot.mesh.position.set(LANE_X_POSITIONS[lane], baseY, z);
    slot.mesh.rotation.set(0, 0, 0);
  }

  private activateSpeedPad(lane: number, z: number): void {
    const slot = this.speedPadPool.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.lane = lane;
    slot.z = z;
    slot.triggered = false;
    slot.mesh.visible = true;
    slot.mesh.position.set(LANE_X_POSITIONS[lane], 0, z);
  }

  private pickCollectibleSlot(preferred: CollectibleKind): PooledCollectible | undefined {
    return (
      this.coinPool.find((c) => !c.active && c.kind === preferred) ??
      this.coinPool.find((c) => !c.active)
    );
  }

  private spawnCollectibleLine(
    lane: number,
    startZ: number,
    count: number,
    stepZ: number,
    y: number,
    mode: 'coins' | 'meat_skewers' | 'meat_line' | 'meat_arc' | 'desserts' | 'mixed',
  ): void {
    for (let i = 0; i < count; i++) {
      let desired: CollectibleKind = 'gold_coin';
      if (mode === 'meat_line') {
        desired = i % 3 === 2 ? 'gold_coin' : 'kebab_meat';
      } else if (mode === 'meat_skewers' || mode === 'meat_arc') {
        desired = i % 2 === 0 ? 'kebab_meat' : 'gold_coin';
      } else if (mode === 'desserts') {
        desired = i % 2 === 0 ? 'kunefe_dessert' : 'gold_coin';
      } else if (mode === 'mixed') {
        desired =
          i % 3 === 0
            ? 'kebab_meat'
            : i % 4 === 3
              ? 'kunefe_dessert'
              : 'gold_coin';
      }

      const item = this.pickCollectibleSlot(desired);
      if (!item) return;
      item.active = true;
      item.lane = lane;
      item.baseY = y;
      item.x = LANE_X_POSITIONS[lane];
      item.y = y;
      item.z = startZ - i * stepZ;
      item.magnetized = false;
      item.mesh.visible = true;
      item.mesh.position.set(item.x, item.y, item.z);
    }
  }

  private spawnCollectibleArc(
    lane: number,
    centerZ: number,
    count: number,
    peakHeight: number,
    peakKind: CollectibleKind = 'kebab_meat',
    allMeat = true,
  ): void {
    const span = 5.4;
    const mid = Math.floor(count / 2);
    for (let i = 0; i < count; i++) {
      const desired: CollectibleKind = allMeat
        ? i === mid
          ? peakKind
          : i % 2 === 0
            ? 'kebab_meat'
            : 'gold_coin'
        : i === mid
          ? peakKind
          : 'gold_coin';
      const item = this.pickCollectibleSlot(desired);
      if (!item) return;
      const t = count === 1 ? 0.5 : i / (count - 1);
      const parabola = 4 * t * (1 - t);
      const y = 0.85 + parabola * (peakHeight - 0.55);
      item.active = true;
      item.lane = lane;
      item.baseY = y;
      item.x = LANE_X_POSITIONS[lane];
      item.y = y;
      item.z = centerZ + span * 0.5 - t * span;
      item.magnetized = false;
      item.mesh.visible = true;
      item.mesh.position.set(item.x, item.y, item.z);
    }
  }

  private activatePowerUp(kind: PowerUpKind, lane: number, z: number): void {
    const slot = this.powerUpPool.find((p) => !p.active && p.kind === kind);
    if (!slot) return;
    slot.active = true;
    slot.lane = lane;
    slot.z = z;
    slot.mesh.visible = true;
    slot.mesh.position.set(LANE_X_POSITIONS[lane], 0.2, z);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.isTimerFrame = false;
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    try {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            this.isTimerFrame = true;
            this.frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            this.isTimerFrame = true;
            this.frameId = window.setTimeout(cb, 80);
          }
        };
        this.isTimerFrame = true;
        this.frameId = window.setTimeout(poll, 5);
        return;
      }
    } catch {
      // Fallback below
    }
    this.isTimerFrame = true;
    this.frameId = window.setTimeout(cb, 80);
  }

  private tick(): void {
    if (this.disposed) return;
    const rawDt = this.clock.getDelta();
    const clampedDt = Math.min(Math.max(rawDt, 0.001), 0.05);
    // Smooth dt spikes to completely eliminate frame-pacing jitter
    this.smoothedDt = THREE.MathUtils.lerp(this.smoothedDt, clampedDt, 0.45);
    const dt = this.isSoftwareGl ? clampedDt : this.smoothedDt;

    this.sound.updateMusic(clampedDt);

    if (this.gameState === 'title') {
      this.updateTitleShowcase(dt);
      this.updateSnow(dt, 0);
    } else if (this.gameState === 'playing') {
      this.updatePlaying(dt);
      this.updateSnow(dt, this.isDying ? 0 : this.currentSpeed * dt * 0.45);
    }

    this.lerpSceneAtmosphere(dt);

    // Drift sky clouds gently
    for (let i = 0; i < this.clouds.length; i++) {
      this.clouds[i].position.x += dt * (0.45 + (i % 3) * 0.2);
      if (this.clouds[i].position.x > 70) {
        this.clouds[i].position.x = -70;
      }
    }

    this.updateParticles(dt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private updateSnow(dt: number, forwardTravel: number): void {
    const t = this.runPhase * 0.5;
    for (let i = 0; i < SNOW_COUNT; i++) {
      const idx = i * 3;
      const phase = this.snowDrifts[i];
      let x =
        this.snowPositions[idx] +
        Math.sin(t + phase) * 1.15 * dt;
      let y = this.snowPositions[idx + 1] - this.snowSpeeds[i] * dt;
      let z = this.snowPositions[idx + 2] + forwardTravel;

      if (y < 0.1) {
        y = 23.5 + (i % 5) * 0.2;
        x = (Math.random() - 0.5) * 72;
      }
      if (z > 14) {
        z -= 104;
      }

      this.snowPositions[idx] = x;
      this.snowPositions[idx + 1] = y;
      this.snowPositions[idx + 2] = z;
    }
    const posAttr = this.snowPoints.geometry.getAttribute(
      'position',
    ) as THREE.BufferAttribute;
    posAttr.needsUpdate = true;
  }

  private updateTitleShowcase(dt: number): void {
    const rig = this.activeRig;
    const isPortrait = this.camera.aspect < 0.85;
    const heroX = 0;
    const heroZ = isPortrait ? 1.55 : 1.45;
    const isHamdi = this.characterId === 'hamdi';

    rig.root.position.set(heroX, 0, heroZ);
    rig.root.rotation.set(0, Math.PI, 0);
    rig.visual.visible = true;
    rig.skateboard.visible = false;
    rig.auraMesh.visible = false;
    rig.magnetRing.visible = false;
    rig.shieldMesh.visible = false;

    if (dt <= 0) {
      rig.visual.position.set(0, 0, 0);
      rig.visual.rotation.set(0, 0.12, 0);
      rig.visual.scale.set(1, 1, 1);
      if (rig.externalModel?.active) {
        rig.externalModel.update(0, 'idle', 1);
      } else {
        rig.torso.rotation.set(0, 0, 0);
        rig.head.rotation.set(0, 0, 0);
        rig.leftArm.rotation.set(0, 0, -0.14);
        rig.rightArm.rotation.set(0, 0, 0.14);
        rig.leftElbow.rotation.set(-0.32, 0, 0);
        rig.rightElbow.rotation.set(-0.32, 0, 0);
        rig.leftLeg.rotation.set(0, 0, 0);
        rig.rightLeg.rotation.set(0, 0, 0);
        rig.leftKnee.rotation.set(0.08, 0, 0);
        rig.rightKnee.rotation.set(0.08, 0, 0);
      }
      this.playerShadow.position.set(heroX, 0.02, heroZ);
      this.playerShadow.scale.setScalar(1);
    } else {
      this.runPhase += dt * 2.1;
      this.titleAnimPhase += dt;
      this.titleIdleTimer += dt;
      if (this.titleIdleTimer >= this.titleIdleDuration) {
        this.pickNextTitleIdleAnim();
      }

      const p = Math.min(1, this.titleIdleTimer / Math.max(0.01, this.titleIdleDuration));
      const env = Math.min(1, p * 4.8) * Math.min(1, (1 - p) * 4.8);

      let tVisualX = 0;
      let tVisualY = Math.sin(this.runPhase * 1.4) * 0.014;
      let tVisualRotX = 0;
      let tVisualRotY = Math.sin(this.runPhase * 0.35) * 0.18;
      let tVisualRotZ = 0;
      let tScaleX = 1;
      let tScaleY = 1;

      let tTorsoX = 0.02;
      let tTorsoY = 0;
      let tTorsoZ = 0;
      let tHeadX = 0;
      let tHeadY = Math.sin(this.runPhase * 0.7) * 0.08;
      let tHeadZ = 0;

      let tLArmX = 0.05;
      let tLArmY = 0;
      let tLArmZ = -0.14;
      let tRArmX = 0.05;
      let tRArmY = 0;
      let tRArmZ = 0.14;
      let tLElbowX = -0.34;
      let tRElbowX = -0.34;

      let tLLegX = 0;
      let tRLegX = 0;
      let tLKneeX = 0.08;
      let tRKneeX = 0.08;

      let tLAntX = 0.22 + Math.sin(this.runPhase * 2.1) * 0.16;
      let tRAntX = 0.22 + Math.cos(this.runPhase * 2.1) * 0.16;
      let tLAntZ = 0.28 + Math.cos(this.runPhase * 1.6) * 0.1;
      let tRAntZ = -0.28 - Math.sin(this.runPhase * 1.6) * 0.1;

      if (this.titleIdleKind === 'walk_march') {
        const w = this.titleAnimPhase * 6.4;
        const swing = Math.sin(w) * env;
        tVisualX = Math.sin(w * 0.5) * 0.045 * env;
        tVisualY = Math.abs(Math.sin(w)) * (isHamdi ? 0.08 : 0.065) * env;
        tVisualRotY = Math.sin(this.titleAnimPhase * 1.1) * 0.26;
        tTorsoX = 0.08 * env;
        tTorsoY = swing * 0.16;
        tTorsoZ = -swing * 0.045;
        tHeadY = -swing * 0.09 + Math.sin(this.titleAnimPhase * 1.6) * 0.06;
        tHeadZ = isHamdi ? swing * 0.07 : 0;
        tLLegX = swing * 0.65;
        tRLegX = -swing * 0.65;
        tLKneeX = 0.08 + Math.max(0, -Math.cos(w - 0.5)) * 0.72 * env;
        tRKneeX = 0.08 + Math.max(0, Math.cos(w - 0.5)) * 0.72 * env;
        tLArmX = -swing * 0.72 - 0.06;
        tRArmX = swing * 0.72 - 0.06;
        tLArmZ = -0.14;
        tRArmZ = 0.14;
        tLElbowX = -0.68 - Math.max(0, -swing) * 0.36 * env;
        tRElbowX = -0.68 - Math.max(0, swing) * 0.36 * env;
        tLAntX = 0.28 + Math.sin(w * 1.5) * 0.24;
        tRAntX = 0.28 - Math.sin(w * 1.5) * 0.24;
      } else if (this.titleIdleKind === 'joy_jump') {
        const acrobatSpin = ['hamdi', 'kaan', 'arda', 'elif', 'derya'].includes(
          this.characterId,
        );
        if (p < 0.22) {
          const c = Math.sin((p / 0.22) * Math.PI * 0.5);
          tVisualY = -0.02 * c;
          tScaleX = 1 + 0.065 * c;
          tScaleY = 1 - 0.085 * c;
          tTorsoX = 0.16 * c;
          tLLegX = -0.32 * c;
          tRLegX = -0.32 * c;
          tLKneeX = 0.64 * c + 0.08;
          tRKneeX = 0.64 * c + 0.08;
          tLArmX = 0.42 * c;
          tRArmX = 0.42 * c;
          tLArmZ = -0.22;
          tRArmZ = 0.22;
          tLElbowX = -0.45;
          tRElbowX = -0.45;
        } else if (p <= 0.72) {
          const air = (p - 0.22) / 0.5;
          const arc = Math.sin(air * Math.PI);
          tVisualY = arc * (isHamdi ? 1.02 : 0.9);
          tScaleX = 1 - 0.055 * arc;
          tScaleY = 1 + 0.07 * arc;
          tVisualRotX = -0.08 * arc;
          tVisualRotY = acrobatSpin
            ? air * Math.PI * 2
            : Math.sin(air * Math.PI) * 0.32;
          tTorsoX = -0.08 * arc;
          tHeadX = -0.1 * arc;
          tLArmX = -2.28 * arc;
          tRArmX = -2.28 * arc;
          tLArmZ = -0.14 - 0.44 * arc;
          tRArmZ = 0.14 + 0.44 * arc;
          tLElbowX = -0.35;
          tRElbowX = -0.35;
          tLLegX = -0.32 * arc;
          tRLegX = 0.18 * arc;
          tLKneeX = 0.08 + 0.92 * arc;
          tRKneeX = 0.08 + 0.52 * arc;
          tLAntX = -0.15 + Math.sin(air * Math.PI * 2) * 0.2;
          tRAntX = -0.15 + Math.cos(air * Math.PI * 2) * 0.2;
        } else {
          const land = Math.sin(((p - 0.72) / 0.28) * Math.PI);
          tVisualY = -0.02 * land;
          tScaleX = 1 + 0.06 * land;
          tScaleY = 1 - 0.08 * land;
          tTorsoX = 0.14 * land;
          tLLegX = -0.26 * land;
          tRLegX = -0.26 * land;
          tLKneeX = 0.08 + 0.56 * land;
          tRKneeX = 0.08 + 0.56 * land;
          tLArmX = 0.16 * land;
          tRArmX = 0.16 * land;
        }
      } else if (this.titleIdleKind === 'dance_groove') {
        const g = this.titleAnimPhase * 5.4;
        const bounce = (1 - Math.cos(g * 2)) * 0.5 * env;
        const sway = Math.sin(g) * env;
        tVisualX = sway * 0.085;
        tVisualY = Math.max(0, Math.sin(g * 2)) * 0.065 * env;
        tVisualRotY = Math.sin(g * 0.5) * 0.34;
        tVisualRotZ = -sway * 0.05;
        tTorsoX = 0.05 + bounce * 0.08;
        tTorsoY = sway * 0.26;
        tTorsoZ = -sway * 0.12;
        tHeadX = -bounce * 0.09;
        tHeadY = -sway * 0.12;
        tHeadZ = sway * 0.15;
        tLArmX = (-1.15 + Math.sin(g) * 0.65) * env;
        tRArmX = (-1.15 - Math.sin(g) * 0.65) * env;
        tLArmZ = -0.12 - (0.36 + Math.cos(g) * 0.22) * env;
        tRArmZ = 0.12 + (0.36 - Math.cos(g) * 0.22) * env;
        tLElbowX = -0.38 - (0.62 + Math.sin(g * 2) * 0.32) * env;
        tRElbowX = -0.38 - (0.62 - Math.sin(g * 2) * 0.32) * env;
        tLLegX = -Math.max(0, sway) * 0.38;
        tRLegX = -Math.max(0, -sway) * 0.38;
        tLKneeX = 0.12 + bounce * 0.34 + Math.max(0, sway) * 0.35;
        tRKneeX = 0.12 + bounce * 0.34 + Math.max(0, -sway) * 0.35;
        tLAntX = 0.2 + Math.sin(g * 2) * 0.35;
        tRAntX = 0.2 + Math.cos(g * 2) * 0.35;
        tLAntZ = 0.34 + Math.sin(g) * 0.2;
        tRAntZ = -0.34 + Math.sin(g) * 0.2;
      } else if (this.titleIdleKind === 'wave_greet') {
        const wave = Math.sin(this.titleAnimPhase * 8.4) * env;
        const bob = Math.abs(Math.sin(this.titleAnimPhase * 4.2)) * env;
        tVisualY = bob * 0.05;
        tVisualRotY = Math.sin(this.titleAnimPhase * 1.4) * 0.16;
        tTorsoZ = -0.06 * env;
        tHeadY = Math.sin(this.titleAnimPhase * 2.4) * 0.12 * env;
        tHeadZ = 0.12 * env;
        tRArmX = -2.22 * env;
        tRArmZ = 0.14 + 0.42 * env + wave * 0.24;
        tRElbowX = -0.34 - 0.42 * env + wave * 0.32;
        tLArmX = 0.08 * env;
        tLArmZ = -0.2;
        tLElbowX = -0.38;
        tLKneeX = 0.08 + bob * 0.15;
        tRKneeX = 0.08 + bob * 0.15;
        tLAntX = 0.18 + wave * 0.22;
        tRAntX = 0.18 - wave * 0.22;
      } else {
        // idle_breathe
        const br = Math.sin(this.titleAnimPhase * 2.6);
        tVisualY = (br * 0.5 + 0.5) * 0.022;
        tVisualRotY = Math.sin(this.titleAnimPhase * 1.1) * 0.2;
        tHeadY = Math.sin(this.titleAnimPhase * 1.5) * 0.14;
        tHeadZ = Math.cos(this.titleAnimPhase * 1.2) * 0.05;
        tLArmX = br * 0.08;
        tRArmX = -br * 0.08;
        tLElbowX = -0.32 - br * 0.06;
        tRElbowX = -0.32 + br * 0.06;
      }

      const jLambda = this.titleIdleKind === 'joy_jump' ? 14 : 11;
      const yLambda = this.titleIdleKind === 'joy_jump' ? 18 : 12;

      rig.visual.position.x = THREE.MathUtils.damp(rig.visual.position.x, tVisualX, jLambda, dt);
      rig.visual.position.y = THREE.MathUtils.damp(rig.visual.position.y, tVisualY, yLambda, dt);
      rig.visual.rotation.x = THREE.MathUtils.damp(rig.visual.rotation.x, tVisualRotX, jLambda, dt);
      if (this.titleIdleKind === 'joy_jump' && Math.abs(tVisualRotY) > Math.PI * 0.9) {
        rig.visual.rotation.y = tVisualRotY;
      } else {
        rig.visual.rotation.y = THREE.MathUtils.damp(
          ((rig.visual.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI,
          tVisualRotY,
          9,
          dt,
        );
      }
      rig.visual.rotation.z = THREE.MathUtils.damp(rig.visual.rotation.z, tVisualRotZ, jLambda, dt);
      rig.visual.scale.set(
        THREE.MathUtils.damp(rig.visual.scale.x, tScaleX, 14, dt),
        THREE.MathUtils.damp(rig.visual.scale.y, tScaleY, 14, dt),
        THREE.MathUtils.damp(rig.visual.scale.z, tScaleX, 14, dt),
      );

      if (rig.externalModel?.active) {
        const mappedTitleState =
          this.titleIdleKind === 'walk_march'
            ? 'walk'
            : this.titleIdleKind === 'joy_jump'
              ? 'joy'
              : this.titleIdleKind === 'dance_groove'
                ? 'dance'
                : this.titleIdleKind === 'wave_greet'
                  ? 'wave'
                  : 'idle';
        rig.externalModel.update(dt, mappedTitleState, 1);
      } else {
        rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, tTorsoX, jLambda, dt);
        rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, tTorsoY, jLambda, dt);
        rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, tTorsoZ, jLambda, dt);

        rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, tHeadX, jLambda, dt);
        rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, tHeadY, jLambda, dt);
        rig.head.rotation.z = THREE.MathUtils.damp(rig.head.rotation.z, tHeadZ, jLambda, dt);

        rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, tLArmX, jLambda, dt);
        rig.leftArm.rotation.y = THREE.MathUtils.damp(rig.leftArm.rotation.y, tLArmY, jLambda, dt);
        rig.leftArm.rotation.z = THREE.MathUtils.damp(rig.leftArm.rotation.z, tLArmZ, jLambda, dt);

        rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, tRArmX, jLambda, dt);
        rig.rightArm.rotation.y = THREE.MathUtils.damp(rig.rightArm.rotation.y, tRArmY, jLambda, dt);
        rig.rightArm.rotation.z = THREE.MathUtils.damp(rig.rightArm.rotation.z, tRArmZ, jLambda, dt);

        rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, tLElbowX, jLambda, dt);
        rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, tRElbowX, jLambda, dt);

        rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, tLLegX, jLambda, dt);
        rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, tRLegX, jLambda, dt);
        rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, tLKneeX, jLambda, dt);
        rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, tRKneeX, jLambda, dt);

        if (rig.leftAntenna && rig.rightAntenna) {
          rig.leftAntenna.rotation.x = THREE.MathUtils.damp(rig.leftAntenna.rotation.x, tLAntX, 12, dt);
          rig.rightAntenna.rotation.x = THREE.MathUtils.damp(rig.rightAntenna.rotation.x, tRAntX, 12, dt);
          rig.leftAntenna.rotation.z = THREE.MathUtils.damp(rig.leftAntenna.rotation.z, tLAntZ, 12, dt);
          rig.rightAntenna.rotation.z = THREE.MathUtils.damp(rig.rightAntenna.rotation.z, tRAntZ, 12, dt);
        }
      }

      const shadowScale = Math.max(0.45, 1 - Math.max(0, rig.visual.position.y) * 0.42);
      this.playerShadow.position.set(heroX + rig.visual.position.x, 0.02, heroZ);
      this.playerShadow.scale.setScalar(shadowScale);
      (this.playerShadow.material as THREE.MeshBasicMaterial).opacity = 0.54 * shadowScale;
    }

    this.textures.seaWaterTex.offset.y -= dt * 0.08;
    this.textures.seaWaterBump.offset.y -= dt * 0.08;

    if (isPortrait) {
      this.camera.position.set(0, 1.58, 6.25);
      this.camera.lookAt(0, 1.02, heroZ);
    } else {
      this.camera.position.set(0, 1.52, 4.95);
      this.camera.lookAt(0, 1.06, heroZ);
    }
  }

  private updatePlaying(dt: number): void {
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCamera(dt);
      return;
    }

    if (this.isDying) {
      this.dyingTimer -= dt;
      this.trauma = Math.max(0, this.trauma - dt * 1.4);
      this.activeRig.visual.rotation.x = THREE.MathUtils.damp(
        this.activeRig.visual.rotation.x,
        -1.25,
        10,
        dt,
      );
      this.syncPoliceTransform(dt);
      this.updateCamera(dt);
      if (this.dyingTimer <= 0) {
        this.finishGameOver();
      }
      return;
    }

    if (this.isLevelCompleting) {
      this.levelCompleteTimer -= dt;
      this.levelConfettiCooldown -= dt;
      if (this.levelConfettiCooldown <= 0) {
        this.levelConfettiCooldown = 0.14;
        const confettiColors = [0xfbbf24, 0x34d399, 0xf43f5e, 0x38bdf8, 0xc084fc];
        const c = confettiColors[Math.floor(Math.random() * confettiColors.length)];
        this.spawnBurst(
          this.playerX + (Math.random() - 0.5) * 3.5,
          this.playerY + 2.2,
          -0.6,
          14,
          c,
          6.8,
        );
      }
      this.runPhase += dt * 4;
      this.syncCharacterTransform(0, dt);
      this.updateCamera(dt);
      if (this.levelCompleteTimer <= 0) {
        this.finalizeLevelComplete();
      }
      return;
    }

    const char = getCharacterConfig(this.characterId);

    // 1. Speed & Speed Boost Pad & Stumble Recovery & Distance & Score
    if (this.speedBoostTimer > 0) {
      this.speedBoostTimer = Math.max(0, this.speedBoostTimer - dt);
    }
    if (this.stumbleSlowTimer > 0) {
      this.stumbleSlowTimer = Math.max(0, this.stumbleSlowTimer - dt);
    }
    if (this.stumbleWobbleTimer > 0) {
      this.stumbleWobbleTimer = Math.max(0, this.stumbleWobbleTimer - dt);
    }
    if (this.stumbleGraceCooldown > 0) {
      this.stumbleGraceCooldown = Math.max(0, this.stumbleGraceCooldown - dt);
    }
    if (this.storyIntroBannerTimer > 0) {
      this.storyIntroBannerTimer = Math.max(0, this.storyIntroBannerTimer - dt);
    }

    this.skateboardState = stepSkateboardState(this.skateboardState, dt);
    const isSkateActive = this.skateboardState.activeTimer > 0;
    const boardCfg = getEquippedSkateboardConfig(this.marketState.equippedSkateboard);
    const specialMods = getActiveSpecialModifiers(this.marketState);

    const baseSpeed =
      computeRunSpeed(this.distance) *
      (this.playMode === 'story' ? this.activeLevelConfig.speedMultiplier : 1.0);
    let targetSpeed = baseSpeed;
    if (this.speedBoostTimer > 0) {
      targetSpeed += 10.5;
    } else if (isSkateActive) {
      targetSpeed += 5.5 + boardCfg.speedBonus;
    }
    if (this.stumbleSlowTimer > 0) {
      targetSpeed *= 0.78;
    }
    this.currentSpeed = THREE.MathUtils.damp(
      this.currentSpeed,
      targetSpeed,
      8,
      dt,
    );
    const travel = this.currentSpeed * dt;
    this.distance += travel;

    const isNarActive = this.powerTimers.nar_elixir > 0;
    const effectiveMult = getEffectiveScoreMultiplier(
      this.multiplier,
      isNarActive,
    );
    this.score += travel * 2.5 * effectiveMult;

    // Story Mode Time Trial countdown
    if (
      this.playMode === 'story' &&
      this.activeLevelConfig.mode === 'time_trial'
    ) {
      this.storyTimeRemaining = Math.max(0, this.storyTimeRemaining - dt);
      if (this.storyTimeRemaining <= 0) {
        this.storyTimeExpired = true;
        this.sound.playCrash();
        this.finishGameOver();
        return;
      }
    }

    // Step Police & Dog Chase state (more aggressive in Polis & Köpekten Kaçış mode)
    this.chaseState = stepChaseState(this.chaseState, dt, {
      speedBoostActive: this.speedBoostTimer > 0,
      donerActive: this.powerTimers.doner > 0,
    });
    if (
      this.playMode === 'story' &&
      this.activeLevelConfig.mode === 'chase' &&
      this.speedBoostTimer <= 0 &&
      this.powerTimers.doner <= 0
    ) {
      this.chaseState = {
        ...this.chaseState,
        gapMeters: Math.max(1.35, this.chaseState.gapMeters - 0.36 * dt),
        alertTimer: Math.max(this.chaseState.alertTimer, 1.5),
      };
    }
    if (this.chaseState.gapMeters < 4.5) {
      this.chaseStepTimer -= dt;
      if (this.chaseStepTimer <= 0) {
        this.chaseStepTimer = 0.24;
        this.sound.playChaseStep();
      }
    }

    // 2. Power-Up Countdowns
    for (let i = 0; i < POWERUP_KINDS.length; i++) {
      const k = POWERUP_KINDS[i];
      if (this.powerTimers[k] > 0) {
        this.powerTimers[k] = Math.max(0, this.powerTimers[k] - dt);
      }
    }

    // 3. Transient UI Timers
    if (this.nearMissTimer > 0) {
      this.nearMissTimer -= dt;
      if (this.nearMissTimer <= 0) {
        this.activeNearMiss = null;
      }
    }
    if (this.pickupToastTimer > 0) {
      this.pickupToastTimer -= dt;
      if (this.pickupToastTimer <= 0) {
        this.activePickupToast = null;
      }
    }
    if (this.culturalCardTimer > 0) {
      this.culturalCardTimer -= dt;
      if (this.culturalCardTimer <= 0) {
        this.activeCulturalCard = null;
      }
    }
    if (this.monumentCardTimer > 0) {
      this.monumentCardTimer -= dt;
      if (this.monumentCardTimer <= 0) {
        this.activeMonumentCard = null;
      }
    }
    if (this.zoneBadgeTimer > 0) {
      this.zoneBadgeTimer -= dt;
      if (this.zoneBadgeTimer <= 0) {
        this.activeZoneBadge = null;
      }
    }
    if (
      !this.isLevelCompleting &&
      !this.finishArchActive &&
      this.distance >= this.nextZoneDistance
    ) {
      this.nextZoneDistance += SCENE_ZONE_SEGMENT_METERS;
      const nextZone = getNextSceneZone(
        this.activeZoneId,
        this.playMode,
        this.playMode === 'story' ? this.storyLevel : undefined,
      );
      if (nextZone !== this.activeZoneId) {
        this.applySceneZone(nextZone, false, true);
      }
    }
    const nextCard = getNextCulturalMilestone(
      this.distance,
      this.shownMilestones,
    );
    if (nextCard) {
      this.shownMilestones.add(nextCard.id);
      this.activeCulturalCard = nextCard;
      this.culturalCardTimer = 3.2;
    }

    // 4. Scroll Setpieces (Overpass, Underpass Tunnel, Stone River Bridge) first so floor height is current
    this.nextSetpieceZ += travel;
    this.spawnNextSetpieceIfNeeded();

    this.activeOverpassesBuf.length = 0;
    for (const ov of this.overpassPool) {
      if (!ov.active) continue;
      ov.z += travel;
      ov.mesh.position.z = ov.z;
      if (ov.z > 24) {
        ov.active = false;
        ov.mesh.visible = false;
      } else {
        this.activeOverpassesBuf.push(ov);
      }
    }

    let insideTunnel = false;
    for (const tun of this.underpassPool) {
      if (!tun.active) continue;
      tun.z += travel;
      tun.mesh.position.z = tun.z;
      if (Math.abs(tun.z) < 12.2) {
        insideTunnel = true;
      }
      if (tun.z > 26) {
        tun.active = false;
        tun.mesh.visible = false;
      }
    }
    this.insideTunnel = insideTunnel;

    this.activeBridgesBuf.length = 0;
    for (const br of this.bridgePool) {
      if (!br.active) continue;
      br.z += travel;
      br.mesh.position.z = br.z;
      if (br.z > 26) {
        br.active = false;
        br.mesh.visible = false;
      } else {
        this.activeBridgesBuf.push(br);
      }
    }

    // 5. Player Lane, Surface & Wall Bounds (Overpasses + Ramps + Bridges), Jump Gravity & Flip
    const targetX = LANE_X_POSITIONS[this.targetLane];
    const laneLambda =
      14 * char.laneSwitchSpeedMultiplier * (isSkateActive ? 1.25 : 1);
    this.playerX = THREE.MathUtils.damp(this.playerX, targetX, laneLambda, dt);
    const wobbleOffset =
      this.stumbleWobbleTimer > 0
        ? Math.sin(this.stumbleWobbleTimer * 28) * 0.24
        : 0;
    const desiredTilt = THREE.MathUtils.clamp(
      (this.playerX - targetX) * 0.16 + wobbleOffset,
      -0.38,
      0.38,
    );
    this.playerTilt = THREE.MathUtils.damp(
      this.playerTilt,
      desiredTilt,
      14,
      dt,
    );

    const wallRes = resolveSurfaceAndWallBounds({
      playerX: this.playerX,
      playerY: this.playerY,
      playerVy: this.playerVy,
      playerHeight: this.slideTimer > 0 && this.isGrounded ? 0.68 : 1.72,
      targetLane: this.targetLane,
      overpasses: this.activeOverpassesBuf,
      bridges: this.activeBridgesBuf,
    });
    this.playerX = wallRes.playerX;
    this.playerY = wallRes.playerY;
    this.playerVy = wallRes.playerVy;
    this.targetLane = wallRes.targetLane;
    const floorY = wallRes.floorY;
    this.currentFloorY = floorY;

    // Parkour Mode: count clean overpass top-deck, underpass tunnel, & raised bridge runs
    if (this.playMode === 'story' && this.activeLevelConfig.mode === 'parkour') {
      for (const ov of this.overpassPool) {
        if (
          ov.active &&
          !this.countedOverpasses.has(ov) &&
          this.playerY >= ov.deckHeight - 0.35 &&
          ov.z >= -6.5 &&
          ov.z <= 6.5
        ) {
          this.countedOverpasses.add(ov);
          this.storyParkourCount++;
          this.emitPickupToast('+Üst Geçit Parkuru!', '#34d399');
        }
      }
      for (const tun of this.underpassPool) {
        if (
          tun.active &&
          !this.countedUnderpasses.has(tun) &&
          tun.z >= -6 &&
          tun.z <= 6
        ) {
          this.countedUnderpasses.add(tun);
          this.storyParkourCount++;
          this.emitPickupToast('+Alt Geçit Geçişi!', '#34d399');
        }
      }
      for (const br of this.bridgePool) {
        if (
          br.active &&
          !this.countedBridges.has(br) &&
          this.playerY >= br.raisedHeight - 0.35 &&
          br.z >= -6 &&
          br.z <= 6
        ) {
          this.countedBridges.add(br);
          this.storyParkourCount++;
          this.emitPickupToast('+Taş Köprü Geçişi!', '#34d399');
        }
      }
    }

    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= dt;
      if (this.isGrounded) {
        this.performJumpNow();
      }
    }

    if (this.isGrounded) {
      if (this.playerY > floorY + 0.14) {
        // Stepped off the end of an overpass deck — glide smoothly down with gravity
        this.isGrounded = false;
        this.playerVy = Math.min(0, this.playerVy);
      } else {
        this.playerY = floorY;
      }
    }

    if (!this.isGrounded) {
      this.playerVy -= GRAVITY_ACCEL * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= floorY && this.playerVy <= 0) {
        this.playerY = floorY;
        this.playerVy = 0;
        this.isGrounded = true;
        this.trampolineFlipTimer = 0;
        this.squashX = 1.24;
        this.squashY = 0.76;
        this.spawnBurst(this.playerX, floorY + 0.1, 0, 5, 0xe7d3b5, 2.4);
      }
    }

    if (this.trampolineFlipTimer > 0) {
      this.trampolineFlipTimer = Math.max(0, this.trampolineFlipTimer - dt);
    }

    if (this.slideTimer > 0) {
      this.slideTimer = Math.max(0, this.slideTimer - dt);
    }

    this.squashX = THREE.MathUtils.damp(this.squashX, 1, 14, dt);
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 14, dt);

    // 6. Character Running Gait, Police & Dog Chase Transform, Dust & Sparks
    this.runPhase += travel * 0.72;
    const stepSign = Math.sin(this.runPhase) >= 0 ? 1 : -1;
    if (
      this.isGrounded &&
      this.slideTimer <= 0 &&
      !isSkateActive &&
      stepSign !== this.prevStepSign
    ) {
      this.prevStepSign = stepSign;
      this.spawnBurst(
        this.playerX + stepSign * 0.14,
        this.currentFloorY + 0.08,
        0.12,
        2,
        0xd6bfa3,
        1.5,
      );
    }

    if (this.isGrounded && isSkateActive && this.slideTimer <= 0) {
      this.skateTrailCooldown -= dt;
      if (this.skateTrailCooldown <= 0) {
        this.skateTrailCooldown = 0.045;
        this.spawnBurst(
          this.playerX + (Math.random() - 0.5) * 0.16,
          this.currentFloorY + 0.07,
          0.36,
          1,
          Math.random() < 0.5
            ? boardCfg.sparkPrimaryHex
            : boardCfg.sparkSecondaryHex,
          1.7,
        );
      }
    }

    if (this.isGrounded && this.slideTimer > 0) {
      this.slideParticleCooldown -= dt;
      if (this.slideParticleCooldown <= 0) {
        this.slideParticleCooldown = 0.032;
        this.spawnBurst(this.playerX, this.currentFloorY + 0.1, 0.45, 2, 0xe0f2fe, 2.3);
        this.spawnBurst(this.playerX, this.currentFloorY + 0.08, 0.35, 1, 0xffffff, 1.8);
      }
    }

    this.syncCharacterTransform(this.playerTilt, dt);
    this.syncPoliceTransform(dt);

    if (char.hasSpeedTrail || this.speedBoostTimer > 0) {
      this.trailCooldown -= dt;
      if (this.trailCooldown <= 0) {
        this.trailCooldown = 0.04;
        const trailColor =
          this.speedBoostTimer > 0
            ? 0x38bdf8
            : Math.random() < 0.5
              ? 0xe0f2fe
              : 0xfef08a;
        this.spawnBurst(
          this.playerX,
          this.playerY + 0.7,
          0.35,
          1,
          trailColor,
          1.6,
        );
      }
    }

    // 7. Scroll Track Chunks, Sea & Roadside Monuments
    this.textures.seaWaterTex.offset.y -= dt * 0.25;
    this.textures.seaWaterBump.offset.y -= dt * 0.25;
    for (const chunk of this.chunks) {
      chunk.z += travel;
      if (chunk.z > 24) {
        chunk.z -= CHUNK_COUNT * CHUNK_LENGTH;
        this.applyZoneDecorToChunk(chunk, this.activeZoneConfig);
      }
      chunk.group.position.z = chunk.z;
    }

    this.nextMonumentZ += travel;
    this.nextArchZ += travel;
    this.spawnNextMonumentIfNeeded();

    for (const mon of this.monumentPool) {
      if (!mon.active) continue;
      mon.z += travel;
      mon.mesh.position.z = mon.z;

      if (!mon.cardShown && mon.z >= -16 && mon.z <= 4) {
        mon.cardShown = true;
        this.activeMonumentCard = MONUMENT_META[mon.kind];
        this.monumentCardTimer = 3.0;
      }

      if (mon.z > 26) {
        mon.active = false;
        mon.mesh.visible = false;
      }
    }

    for (const arch of this.archPool) {
      if (!arch.active) continue;
      arch.z += travel;
      arch.mesh.position.z = arch.z;

      if (!arch.cardShown && arch.z >= -14 && arch.z <= 4) {
        arch.cardShown = true;
        this.activeMonumentCard = MONUMENT_META.uzun_carsi;
        this.monumentCardTimer = 2.8;
      }

      if (arch.z > 24) {
        arch.active = false;
        arch.mesh.visible = false;
      }
    }
    this.syncLeftTreeArchClearance();

    // 8. Spawn New Patterns Ahead
    this.nextSpawnZ += travel;
    while (this.nextSpawnZ > -130) {
      this.spawnPattern();
    }

    // 9. Speed Boost Pads & Trampolines
    for (const pad of this.speedPadPool) {
      if (!pad.active) continue;
      pad.z += travel;
      pad.mesh.position.z = pad.z;
      if (pad.z > 12) {
        pad.active = false;
        pad.mesh.visible = false;
        continue;
      }
      if (!pad.triggered && this.playerY < 0.7) {
        const dx = Math.abs(LANE_X_POSITIONS[pad.lane] - this.playerX);
        const dz = Math.abs(pad.z);
        if (dx < 1.0 && dz < 2.2) {
          pad.triggered = true;
          this.speedBoostTimer = 2.4;
          const speedPts = 40 * effectiveMult;
          this.score += speedPts;
          this.sound.playPowerUp();
          this.emitPickupToast(`+Hız Artışı! +${speedPts}`, '#38bdf8');
          this.spawnBurst(this.playerX, 0.3, 0, 10, 0x38bdf8, 5.0);
        }
      }
    }

    for (const tramp of this.trampolinePool) {
      if (!tramp.active) continue;
      tramp.z += travel;
      tramp.rig.group.position.z = tramp.z;

      if (tramp.bounceAnim > 0) {
        tramp.bounceAnim = Math.max(0, tramp.bounceAnim - dt * 4.5);
        const springPhase = Math.sin(tramp.bounceAnim * Math.PI * 3);
        tramp.rig.pad.position.y = 0.36 + springPhase * 0.14 * tramp.bounceAnim;
        tramp.rig.pad.scale.set(
          0.96 + 0.14 * tramp.bounceAnim,
          0.12 - 0.04 * springPhase * tramp.bounceAnim,
          0.96 + 0.14 * tramp.bounceAnim,
        );
      }

      if (tramp.z > 12) {
        tramp.active = false;
        tramp.rig.group.visible = false;
        continue;
      }

      if (!tramp.triggered && this.playerY < 1.4) {
        const dx = Math.abs(LANE_X_POSITIONS[tramp.lane] - this.playerX);
        const dz = Math.abs(tramp.z);
        if (dx < 1.15 && dz < 1.45) {
          tramp.triggered = true;
          tramp.bounceAnim = 1.0;
          this.playerVy = computeTrampolineJumpVelocity(char.jumpForceMultiplier);
          this.isGrounded = false;
          this.slideTimer = 0;
          this.jumpBufferTimer = 0;
          this.trampolineFlipTimer = 1.05;
          this.squashX = 0.78;
          this.squashY = 1.28;
          const trampPts = 60 * effectiveMult;
          this.score += trampPts;
          if (this.playMode === 'story' && this.activeLevelConfig.mode === 'parkour') {
            this.storyParkourCount++;
          }
          this.sound.playTrampolineBounce();
          this.emitPickupToast(`Süper Zıplama! +${trampPts}`, '#22d3ee');
          this.spawnBurst(this.playerX, 0.45, 0, 14, 0x22d3ee, 6.2);
        }
      }
    }

    // 10. Update Obstacles + Collision + Stumble / Police Catch + Near-Miss
    const isSliding = this.slideTimer > 0 && this.isGrounded;
    const isDonerActive = this.powerTimers.doner > 0;
    const playerCollider = {
      x: this.playerX,
      y: this.playerY,
      z: 0,
      halfWidth: 0.34,
      height: isSliding ? 0.68 : 1.72,
      halfDepth: 0.34,
    };

    for (const obs of this.obstaclePool) {
      if (!obs.active) continue;

      if (obs.smashed) {
        obs.mesh.position.x += obs.smashVx * dt;
        obs.mesh.position.y += obs.smashVy * dt;
        obs.mesh.position.z += obs.smashVz * dt;
        obs.smashVy -= 28 * dt;
        obs.mesh.rotation.x += obs.smashRot * dt;
        obs.mesh.rotation.z += obs.smashRot * 0.7 * dt;
        if (obs.mesh.position.y < -4 || obs.mesh.position.z > 18) {
          obs.active = false;
          obs.mesh.visible = false;
        }
        continue;
      }

      if (obs.speedOffset > 0) {
        // Prevent moving dolmuş from driving through overpasses, underpasses, bridges, or finish arch
        let shouldBrake = false;
        for (const ov of this.overpassPool) {
          if (ov.active && obs.z >= ov.z - 22 && obs.z <= ov.z - 6) {
            shouldBrake = true;
            break;
          }
        }
        if (!shouldBrake) {
          for (const tun of this.underpassPool) {
            if (tun.active && obs.z >= tun.z - 24 && obs.z <= tun.z - 10) {
              shouldBrake = true;
              break;
            }
          }
        }
        if (!shouldBrake) {
          for (const br of this.bridgePool) {
            if (br.active && obs.z >= br.z - 23 && obs.z <= br.z - 9) {
              shouldBrake = true;
              break;
            }
          }
        }
        if (!shouldBrake && this.finishArchActive && obs.z >= this.finishArchZ - 26 && obs.z <= this.finishArchZ + 6) {
          shouldBrake = true;
        }
        if (shouldBrake) {
          obs.speedOffset = 0;
        }
      }

      obs.z += travel + obs.speedOffset * dt;
      obs.mesh.position.z = obs.z;

      if (obs.z > 14) {
        obs.active = false;
        obs.mesh.visible = false;
        continue;
      }

      const rawBox = getObstacleBoundingBox(obs.kind, obs.lane, obs.z);
      const box =
        obs.baseY > 0
          ? {
              ...rawBox,
              minY: rawBox.minY + obs.baseY,
              maxY: rawBox.maxY + obs.baseY,
            }
          : rawBox;
      const outcome = evaluateObstacleInteraction(playerCollider, box);

      if (outcome === 'hit') {
        if (isDonerActive) {
          obs.smashed = true;
          obs.smashVx = (obs.lane - 1) * 7 + (Math.random() - 0.5) * 8;
          obs.smashVy = 14;
          obs.smashVz = -24;
          obs.smashRot = 8;
          this.score += 100 * effectiveMult;
          this.trauma = Math.min(1, this.trauma + 0.35);
          this.hitstopTimer = 0.035;
          this.sound.playSmash();
          this.spawnBurst(box.x, 1.0, obs.z, 16, 0xf97316, 7.5);
        } else if (
          this.skateboardState.graceTimer > 0 ||
          this.stumbleGraceCooldown > 0
        ) {
          continue;
        } else if (this.skateboardState.activeTimer > 0) {
          // Skateboard Shield Sacrifice: breaks skateboard cleanly and protects runner!
          const { nextState: skateNext } = consumeSkateboardOnHit(
            this.skateboardState,
          );
          this.skateboardState = skateNext;
          obs.smashed = true;
          obs.smashVx = (obs.lane - 1) * 6 + (Math.random() - 0.5) * 6;
          obs.smashVy = 11;
          obs.smashVz = -20;
          obs.smashRot = 6.5;
          this.trauma = Math.min(1, this.trauma + 0.62);
          this.hitstopTimer = 0.045;
          this.sound.playSkateboardBreak();
          this.spawnBurst(this.playerX, this.playerY + 0.45, 0, 18, boardCfg.sparkPrimaryHex, 6.8);
          this.spawnBurst(this.playerX, this.playerY + 0.35, 0, 12, boardCfg.sparkSecondaryHex, 5.8);
          this.emitPickupToast('Kaykay Kırıldı! Korundun!', '#c084fc');
        } else if (this.starterShieldActive) {
          this.starterShieldActive = false;
          this.stumbleGraceCooldown = 1.25;
          obs.smashed = true;
          obs.smashVx = (obs.lane - 1) * 6 + (Math.random() - 0.5) * 6;
          obs.smashVy = 11.5;
          obs.smashVz = -20;
          obs.smashRot = 6.5;
          this.trauma = Math.min(1, this.trauma + 0.55);
          this.hitstopTimer = 0.045;
          this.sound.playSkateboardBreak();
          this.spawnBurst(this.playerX, this.playerY + 0.85, 0, 20, 0x22d3ee, 6.8);
          this.emitPickupToast('Koruma Kalkanı Seni Kurtardı!', '#22d3ee');
        } else {
          const severity = classifyHitSeverity(playerCollider, box);
          const { nextState, caught } = resolveChaseOnCollision(
            this.chaseState,
            severity,
          );
          this.chaseState = nextState;

          if (caught) {
            this.caughtByPolice = true;
            this.trauma = 1.0;
            this.hitstopTimer = 0.065;
            this.isDying = true;
            this.dyingTimer = 0.55;
            this.sound.stopRunMusic(0.45);
            this.sound.playCrash();
            this.sound.playPoliceWhistle();
            this.sound.playDogBark();
            this.spawnBurst(this.playerX, this.playerY + 1.0, 0, 22, 0xef4444, 8.0);
            break;
          } else {
            obs.nearMissAwarded = true;
            this.storyStumblesCount++;
            this.stumbleGraceCooldown = 0.55;
            this.stumbleWobbleTimer = 0.55;
            this.stumbleSlowTimer = 1.25;
            this.trauma = Math.min(1, this.trauma + 0.45);
            this.hitstopTimer = 0.035;
            this.sound.playCrash();
            this.sound.playPoliceWhistle();
            this.sound.playDogBark();
            this.emitPickupToast('Tökezledin! Zabıta Dibinde!', '#f87171');
            this.spawnBurst(this.playerX, this.playerY + 0.6, 0, 12, 0xfbbf24, 5.2);
          }
        }
      } else if (outcome === 'near_miss' && !obs.nearMissAwarded) {
        obs.nearMissAwarded = true;
        const pts = computeNearMissPoints(char);
        this.score += pts * effectiveMult;
        this.nearMissSeq++;
        this.activeNearMiss = {
          id: this.nearMissSeq,
          points: pts * effectiveMult,
          label: `Kıl Payı! +${pts * effectiveMult}`,
        };
        this.nearMissTimer = 1.1;
        this.sound.playNearMiss();
      }
    }

    // 10. Update Coins + Magnet Pull
    const magnetActive = this.powerTimers.kunefe_magnet > 0;
    const magnetRange =
      9.5 * char.magnetRadiusMultiplier * specialMods.magnetRangeMultiplier;
    const magnetRangeSq = magnetRange * magnetRange;

    for (const coin of this.coinPool) {
      if (!coin.active) continue;
      coin.z += travel;

      if (magnetActive) {
        const dx = this.playerX - coin.x;
        const dy = this.playerY + 0.9 - coin.y;
        const dz = 0 - coin.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq < magnetRangeSq) {
          coin.magnetized = true;
        }
      }

      if (coin.magnetized) {
        coin.x = THREE.MathUtils.damp(coin.x, this.playerX, 16, dt);
        coin.y = THREE.MathUtils.damp(coin.y, this.playerY + 0.9, 16, dt);
        coin.z = THREE.MathUtils.damp(coin.z, 0, 16, dt);
      }

      coin.mesh.position.set(coin.x, coin.y, coin.z);
      coin.mesh.rotation.y += dt * 3.8;

      if (coin.z > 12) {
        coin.active = false;
        coin.mesh.visible = false;
        continue;
      }

      const cdx = Math.abs(coin.x - this.playerX);
      const cdy = Math.abs(coin.y - (this.playerY + (isSliding ? 0.45 : 0.9)));
      const cdz = Math.abs(coin.z);
      if (cdx < 0.95 && cdy < 1.15 && cdz < 0.95) {
        coin.active = false;
        coin.mesh.visible = false;

        const pts = getCollectiblePoints(coin.kind, effectiveMult);
        this.score += pts;
        this.multiplier = advanceMultiplier(this.multiplier, char);

        if (coin.kind === 'gold_coin') {
          const goldGain = 1 + specialMods.extraVaultCoinPerPickup;
          this.coins += goldGain;
          this.marketState = addGoldToVault(this.marketState, goldGain);
          this.callbacks.onMarketStateChange?.(this.marketState);
          this.sound.playCoin();
          this.spawnBurst(coin.x, coin.y, coin.z, 5, 0xfbbf24, 3.2);
          this.emitPickupToast(
            goldGain > 1 ? `+${goldGain} Altın · +${pts}` : `+Altın · +${pts}`,
            '#fcd34d',
          );
        } else if (coin.kind === 'kebab_meat') {
          this.multiplier = advanceMultiplier(this.multiplier, char);
          this.sound.playMeatPickup();
          this.spawnBurst(coin.x, coin.y, coin.z, 8, 0xf97316, 4.2);
          this.emitPickupToast(`+Et Şiş · +${pts}`, '#fb923c');
        } else {
          this.multiplier = advanceMultiplier(this.multiplier, char);
          this.sound.playSweetPickup();
          this.spawnBurst(coin.x, coin.y, coin.z, 8, 0x34d399, 4.2);
          this.emitPickupToast(`+Künefe · +${pts}`, '#6ee7b7');
        }

        if (
          this.playMode === 'story' &&
          this.activeLevelConfig.mode === 'collect' &&
          coin.kind === this.activeLevelConfig.collectTarget
        ) {
          this.storyCollectCount++;
        }
      }
    }

    // 11. Update Power-Ups
    for (const p of this.powerUpPool) {
      if (!p.active) continue;
      p.z += travel;
      p.mesh.position.z = p.z;
      p.mesh.position.y = 0.28 + Math.sin(this.runPhase * 0.45) * 0.16;
      p.mesh.rotation.y += dt * 2.6;

      if (p.z > 12) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      const pdx = Math.abs(LANE_X_POSITIONS[p.lane] - this.playerX);
      const pdz = Math.abs(p.z);
      if (pdx < 1.05 && pdz < 1.1) {
        p.active = false;
        p.mesh.visible = false;
        const dur =
          computePowerUpDuration(p.kind, char) *
          specialMods.powerDurationMultiplier;
        this.powerTimers[p.kind] = dur;
        this.powerTotals[p.kind] = dur;
        this.multiplier = advanceMultiplier(this.multiplier, char);
        this.sound.playPowerUp();
        const burstColor =
          p.kind === 'doner'
            ? 0xf97316
            : p.kind === 'kunefe_magnet'
              ? 0xfacc15
              : 0xf43f5e;
        const toastLabel =
          p.kind === 'doner'
            ? '+Döner · Dokunulmazlık!'
            : p.kind === 'kunefe_magnet'
              ? '+Künefe Mıknatıs!'
              : '+Nar Ekşisi · 2X Skor!';
        const toastColor =
          p.kind === 'doner'
            ? '#fb923c'
            : p.kind === 'kunefe_magnet'
              ? '#facc15'
              : '#fb7185';
        this.emitPickupToast(toastLabel, toastColor);
        this.spawnBurst(this.playerX, this.playerY + 1.0, 0, 14, burstColor, 5.5);
      }
    }

    // 11.5 Story Mode Finish Arch Spawn & Crossing Check
    if (this.playMode === 'story') {
      const cfg = this.activeLevelConfig;
      if (!this.finishArchActive) {
        const readyToSpawnArch =
          (cfg.mode === 'collect' && this.storyCollectCount >= cfg.targetCount) ||
          (cfg.mode === 'parkour' && this.storyParkourCount >= cfg.targetCount) ||
          ((cfg.mode === 'chase' || cfg.mode === 'time_trial') &&
            this.distance >= cfg.targetDistance - 52);

        if (readyToSpawnArch) {
          const desiredZ =
            cfg.mode === 'chase' || cfg.mode === 'time_trial'
              ? Math.min(-36, -(cfg.targetDistance - this.distance))
              : -52;
          this.finishArchZ = this.findSafeFinishArchZ(desiredZ);
          this.finishArchActive = true;
          this.finishArchGroup.visible = true;
          this.finishArchGroup.position.set(0, 0, this.finishArchZ);
          this.clearFinishArchZone(this.finishArchZ);
          this.emitPickupToast('Bitiş Kemeri Göründü! Koş!', '#34d399');
        }
      } else {
        this.finishArchZ += travel;
        this.finishArchGroup.position.z = this.finishArchZ;
        if (this.finishArchZ >= 0) {
          this.startLevelCompleteCelebration();
          return;
        }
      }
    }

    // 12. Camera & Dynamic FOV
    this.trauma = Math.max(0, this.trauma - dt * 2.2);
    this.updateCamera(dt);

    // 13. Throttled HUD update (~12Hz)
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private syncCharacterTransform(lateralTilt = 0, dt = 1 / 60): void {
    applyStandardCharacterMotionPose(this.activeRig, {
      playerX: this.playerX,
      playerY: this.playerY,
      currentFloorY: this.currentFloorY,
      lateralTilt,
      isGrounded: this.isGrounded,
      isSliding: this.slideTimer > 0 && this.isGrounded,
      isSkateActive: this.skateboardState.activeTimer > 0,
      graceTimer: this.skateboardState.graceTimer,
      runPhase: this.runPhase,
      currentSpeed: this.currentSpeed,
      trampolineFlipTimer: this.trampolineFlipTimer,
      squashX: this.squashX,
      squashY: this.squashY,
      isBeetle: this.characterId === 'hamdi',
      donerActive: this.powerTimers.doner > 0,
      starterShieldActive: this.starterShieldActive,
      isPlaying: this.gameState === 'playing',
      magnetActive: this.powerTimers.kunefe_magnet > 0,
      shadowMesh: this.playerShadow,
      dt,
    });
  }

  private syncPoliceTransform(dt: number): void {
    const gap = this.chaseState.gapMeters;
    const isChasingVisible =
      this.gameState === 'playing' &&
      (gap < MAX_CHASE_GAP - 0.25 || this.caughtByPolice);

    this.policeRig.root.visible = isChasingVisible;
    this.policeDogRig.root.visible = isChasingVisible;
    this.policeShadow.visible = isChasingVisible;
    this.policeDogShadow.visible = isChasingVisible;

    if (!isChasingVisible) return;

    const targetPoliceX = THREE.MathUtils.clamp(this.playerX - 0.52, -3.1, 2.2);
    const targetDogX = THREE.MathUtils.clamp(this.playerX + 0.62, -2.2, 3.1);
    this.policeX = THREE.MathUtils.damp(this.policeX, targetPoliceX, 11, dt);
    this.dogX = THREE.MathUtils.damp(this.dogX, targetDogX, 13, dt);

    const visualZ =
      gap <= 2.6 ? 0.42 + gap * 0.62 : 2.03 + (gap - 2.6) * 0.9;
    const dogVisualZ = Math.max(0.55, visualZ - 0.34);

    const chaserFloorY = computeSurfaceHeightAt(
      this.policeX,
      this.currentFloorY,
      this.activeOverpassesBuf,
      this.activeBridgesBuf,
    );
    const dogFloorY = computeSurfaceHeightAt(
      this.dogX,
      this.currentFloorY,
      this.activeOverpassesBuf,
      this.activeBridgesBuf,
    );

    const phase = this.runPhase * 1.12;
    const swing = Math.sin(phase);
    const pr = this.policeRig;
    pr.root.position.set(this.policeX, chaserFloorY, visualZ);
    pr.visual.position.y = Math.abs(swing) * 0.075;
    pr.visual.rotation.x = this.caughtByPolice ? 0.22 : 0.14;
    pr.leftLeg.rotation.x = swing * 0.9;
    pr.rightLeg.rotation.x = -swing * 0.9;
    pr.leftKnee.rotation.x = Math.max(0.08, -swing * 0.85 + 0.35);
    pr.rightKnee.rotation.x = Math.max(0.08, swing * 0.85 + 0.35);
    pr.leftArm.rotation.x = this.caughtByPolice ? -1.45 : -swing * 0.95;
    pr.rightArm.rotation.x = this.caughtByPolice ? -1.45 : swing * 0.95;
    pr.leftElbow.rotation.x = -0.85;
    pr.rightElbow.rotation.x = -0.85;

    this.policeShadow.position.set(this.policeX, chaserFloorY + 0.025, visualZ);
    this.policeShadow.scale.setScalar(0.95);

    const dr = this.policeDogRig;
    const gallop = Math.sin(phase * 1.25);
    dr.root.position.set(this.dogX, dogFloorY, dogVisualZ);
    dr.body.position.y = 0.48 + Math.abs(gallop) * 0.09;
    dr.body.rotation.x = gallop * 0.12;
    dr.head.rotation.x = -gallop * 0.1;
    dr.tail.rotation.y = Math.sin(phase * 2.4) * 0.45;
    dr.frontLeftLeg.rotation.x = gallop * 0.88;
    dr.frontRightLeg.rotation.x = gallop * 0.72;
    dr.backLeftLeg.rotation.x = -gallop * 0.88;
    dr.backRightLeg.rotation.x = -gallop * 0.72;

    this.policeDogShadow.position.set(this.dogX, dogFloorY + 0.025, dogVisualZ);
    this.policeDogShadow.scale.setScalar(0.68);
  }

  private updateCamera(dt: number): void {
    const targetFov =
      computeDynamicFov(this.currentSpeed) +
      (this.speedBoostTimer > 0 ? 4.5 : 0) +
      (this.skateboardState.activeTimer > 0 ? 2.5 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
    this.camera.updateProjectionMatrix();

    const shakeAmt = this.trauma * this.trauma;
    const shakeX = (Math.random() - 0.5) * 0.75 * shakeAmt;
    const shakeY = (Math.random() - 0.5) * 0.55 * shakeAmt;

    // Pull camera gently back when police & dog are right on our heels so both remain in frame
    const chaseCamBack = Math.max(
      0,
      Math.min(1.45, (4.0 - this.chaseState.gapMeters) * 0.52),
    );
    const desiredX = this.playerX * 0.45;
    const desiredY = 4.15 + this.playerY * 0.52;
    const desiredZ = 7.5 + chaseCamBack;

    this.camera.position.x =
      THREE.MathUtils.damp(this.camera.position.x, desiredX, 7, dt) + shakeX;
    this.camera.position.y =
      THREE.MathUtils.damp(this.camera.position.y, desiredY, 7, dt) + shakeY;
    this.camera.position.z = THREE.MathUtils.damp(
      this.camera.position.z,
      desiredZ,
      6,
      dt,
    );

    this.camLookX = THREE.MathUtils.damp(
      this.camLookX,
      this.playerX * 0.28,
      7,
      dt,
    );
    this.camera.lookAt(this.camLookX, 1.4 + this.playerY * 0.42, -14);
  }

  private updateParticles(dt: number): void {
    let anyUpdated = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyUpdated = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const ratio = p.life / p.maxLife;
      const s = p.scale * ratio;
      _vec3.set(p.x, p.y, p.z);
      _quat.identity();
      _scaleVec.set(s, s, s);
      _mat4.compose(_vec3, _quat, _scaleVec);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (anyUpdated) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private startLevelCompleteCelebration(): void {
    const cfg = this.activeLevelConfig;
    this.isLevelCompleting = true;
    this.levelCompleteTimer = 0.9;
    this.levelConfettiCooldown = 0;
    this.sound.stopRunMusic(0.5);
    this.sound.playLevelComplete();

    const confettiColors = [0xfbbf24, 0x34d399, 0xf43f5e, 0x38bdf8, 0xc084fc];
    for (const c of confettiColors) {
      this.spawnBurst(this.playerX, this.playerY + 1.8, -0.5, 16, c, 7.2);
    }

    const stars = computeLevelStars({
      stumbles: this.storyStumblesCount,
      timeRemainingSeconds:
        cfg.mode === 'time_trial' ? this.storyTimeRemaining : null,
      timeTotalSeconds:
        cfg.mode === 'time_trial' ? cfg.timeLimitSeconds : null,
    });

    const bonusAndChest = cfg.completionBonusGold + cfg.milestoneChestGold;
    this.marketState = addGoldToVault(this.marketState, bonusAndChest);
    let milestoneShieldGranted = false;
    if (cfg.level % 10 === 0 && this.marketState.starterShieldCharges < 3) {
      this.marketState = saveMarketState({
        ...this.marketState,
        starterShieldCharges: this.marketState.starterShieldCharges + 1,
      });
      milestoneShieldGranted = true;
    }
    this.callbacks.onMarketStateChange?.(this.marketState);

    const progress = saveStoryLevelResult(cfg.level, stars);
    saveBestScore(Math.round(this.score));

    this.pendingLevelSummary = {
      level: cfg.level,
      themeName: cfg.theme.name,
      modeTitle: cfg.modeTitle,
      stars,
      score: Math.round(this.score),
      distance: Math.round(this.distance),
      coinsCollected: this.coins,
      completionBonusGold: cfg.completionBonusGold,
      milestoneChestGold: cfg.milestoneChestGold,
      milestoneShieldGranted,
      totalGoldEarned: this.coins + bonusAndChest,
      vaultGold: this.marketState.vaultGold,
      nextLevelUnlocked: progress.acikBolum,
      hasNextLevel: cfg.level < TOTAL_STORY_LEVELS,
    };
    this.emitHud();
  }

  private finalizeLevelComplete(): void {
    this.isLevelCompleting = false;
    this.gameState = 'level_complete';
    this.policeRig.root.visible = false;
    this.policeDogRig.root.visible = false;
    this.policeShadow.visible = false;
    this.policeDogShadow.visible = false;
    if (this.pendingLevelSummary) {
      this.callbacks.onLevelComplete?.(this.pendingLevelSummary);
    }
  }

  private finishGameOver(): void {
    this.sound.stopRunMusic(0.4);
    this.gameState = 'gameover';
    const finalScore = Math.round(this.score);
    const { bestScore, isNewBest } = saveBestScore(finalScore);
    this.emitHud();
    this.callbacks.onGameOver({
      playMode: this.playMode,
      level: this.playMode === 'story' ? this.storyLevel : undefined,
      timeExpired: this.storyTimeExpired,
      score: finalScore,
      bestScore,
      isNewBest,
      coins: this.coins,
      vaultGold: this.marketState.vaultGold,
      distance: Math.round(this.distance),
      characterId: this.characterId,
      regionId: this.activeBaseRegion,
      caughtByPolice: this.caughtByPolice,
    });
  }

  private emitPickupToast(label: string, color: string): void {
    this.pickupToastSeq++;
    this.activePickupToast = {
      id: this.pickupToastSeq,
      label,
      color,
    };
    this.pickupToastTimer = 1.4;
    this.hudSyncTimer = 0;
    this.emitHud();
  }

  private buildHudLevelGoal(): HudLevelGoal | null {
    if (this.playMode !== 'story') return null;
    const cfg = this.activeLevelConfig;
    let progressCurrent = 0;
    const progressTarget = cfg.targetCount;
    let goalText = cfg.goalLabel;

    if (cfg.mode === 'collect') {
      progressCurrent = Math.min(cfg.targetCount, this.storyCollectCount);
      const itemLabel =
        cfg.collectTarget === 'gold_coin'
          ? 'Altın'
          : cfg.collectTarget === 'kebab_meat'
            ? 'Et Şiş'
            : 'Künefe';
      goalText = `${progressCurrent} / ${cfg.targetCount} ${itemLabel}`;
    } else if (cfg.mode === 'parkour') {
      progressCurrent = Math.min(cfg.targetCount, this.storyParkourCount);
      goalText = `${progressCurrent} / ${cfg.targetCount} Akrobasi`;
    } else {
      progressCurrent = Math.min(cfg.targetDistance, Math.round(this.distance));
      goalText = `${progressCurrent} / ${cfg.targetDistance} m`;
    }

    return {
      level: cfg.level,
      themeName: cfg.theme.name,
      mode: cfg.mode,
      modeTitle: cfg.modeTitle,
      goalText,
      progressCurrent,
      progressTarget,
      timeRemainingSeconds:
        cfg.mode === 'time_trial'
          ? Number(this.storyTimeRemaining.toFixed(1))
          : null,
      timeTotalSeconds: cfg.mode === 'time_trial' ? cfg.timeLimitSeconds : null,
      finishArchSpawned: this.finishArchActive,
      showIntroBanner: this.storyIntroBannerTimer > 0,
      accentHex: cfg.theme.accentHex,
    };
  }

  private emitHud(): void {
    const activePowerUps: ActivePowerUpStatus[] = [];
    for (let i = 0; i < POWERUP_KINDS.length; i++) {
      const kind = POWERUP_KINDS[i];
      const rem = this.powerTimers[kind];
      if (rem > 0) {
        activePowerUps.push({
          kind,
          label: POWERUP_META[kind].label,
          remainingSeconds: Number(rem.toFixed(1)),
          totalSeconds: this.powerTotals[kind],
          color: POWERUP_META[kind].color,
        });
      }
    }

    const effectiveMult = getEffectiveScoreMultiplier(
      this.multiplier,
      this.powerTimers.nar_elixir > 0,
    );

    const chaseAlert =
      this.chaseState.gapMeters <= 4.8 || this.chaseState.alertTimer > 0;
    const chaseDangerRatio = Math.max(
      0,
      Math.min(
        1,
        1 - (this.chaseState.gapMeters - 0.8) / (CHASE_DANGER_GAP * 2.2),
      ),
    );

    this.callbacks.onHudUpdate({
      playMode: this.playMode,
      levelGoal: this.buildHudLevelGoal(),
      score: Math.round(this.score),
      distance: Math.round(this.distance),
      coins: this.coins,
      vaultGold: this.marketState.vaultGold,
      multiplier: effectiveMult,
      speedKmh: Math.round(this.currentSpeed * 3.2),
      speedBoostActive: this.speedBoostTimer > 0,
      chaseAlert,
      chaseDangerRatio,
      skateboardActive: this.skateboardState.activeTimer > 0,
      skateboardRemaining: Number(this.skateboardState.activeTimer.toFixed(1)),
      skateboardDuration: this.currentSkateDuration,
      skateboardCooldown: Number(this.skateboardState.cooldownTimer.toFixed(1)),
      skateboardCooldownTotal: SKATEBOARD_COOLDOWN,
      starterShieldActive: this.starterShieldActive,
      activePowerUps,
      nearMiss: this.activeNearMiss,
      pickupToast: this.activePickupToast,
      culturalCard: this.activeCulturalCard,
      monumentCard: this.activeMonumentCard,
      musicTrackTitle: this.sound.getCurrentMusicTrack()?.title ?? null,
      musicTrackSeq: this.sound.getMusicChangeSeq(),
      sceneZoneBadge: this.activeZoneBadge,
    });
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (code === 'KeyM') {
      this.callbacks.onMuteToggleRequest();
      return;
    }

    if (this.gameState === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.callbacks.onStartFromTitleRequest();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      e.preventDefault();
      this.callbacks.onPauseRequest();
      return;
    }

    if (this.gameState !== 'playing') return;
    this.sound.unlock();

    if (code === 'KeyN') {
      this.sound.skipMusicTrack();
      this.emitHud();
      return;
    }

    if (code === 'ArrowLeft' || code === 'KeyA') {
      e.preventDefault();
      this.shiftLane(-1);
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      e.preventDefault();
      this.shiftLane(1);
    } else if (code === 'ArrowUp' || code === 'KeyW') {
      e.preventDefault();
      this.triggerJump();
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      e.preventDefault();
      this.triggerSlide();
    } else if (
      code === 'Space' ||
      code === 'ShiftLeft' ||
      code === 'ShiftRight'
    ) {
      e.preventDefault();
      this.triggerSkateboard();
    }
  };

  private handleTouchStart = (e: TouchEvent): void => {
    if (e.touches.length === 0) return;
    if (this.gameState === 'playing') {
      this.sound.unlock();
    }
    this.touchStartX = e.touches[0].clientX;
    this.touchStartY = e.touches[0].clientY;
    this.touchHandled = false;
  };

  private handleTouchMove = (e: TouchEvent): void => {
    if (
      this.gameState !== 'playing' ||
      this.touchHandled ||
      e.touches.length === 0
    ) {
      return;
    }
    const dx = e.touches[0].clientX - this.touchStartX;
    const dy = e.touches[0].clientY - this.touchStartY;
    const threshold = 26;
    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    this.touchHandled = true;
    if (Math.abs(dx) > Math.abs(dy)) {
      this.shiftLane(dx < 0 ? -1 : 1);
    } else {
      if (dy < 0) this.triggerJump();
      else this.triggerSlide();
    }
  };

  private handleTouchEnd = (e: TouchEvent): void => {
    if (
      this.gameState !== 'playing' ||
      this.touchHandled ||
      e.changedTouches.length === 0
    ) {
      return;
    }
    const now = performance.now();
    const x = e.changedTouches[0].clientX;
    const y = e.changedTouches[0].clientY;
    const dist = Math.hypot(x - this.lastTapX, y - this.lastTapY);
    if (now - this.lastTapTime < 340 && dist < 38) {
      this.lastTapTime = 0;
      this.triggerSkateboard();
    } else {
      this.lastTapTime = now;
      this.lastTapX = x;
      this.lastTapY = y;
    }
  };

  private handleDblClick = (): void => {
    if (this.gameState !== 'playing') return;
    this.triggerSkateboard();
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('resize', this.handleResize);
    const canvas = this.renderer.domElement;
    canvas.addEventListener('touchstart', this.handleTouchStart, { passive: true });
    canvas.addEventListener('touchmove', this.handleTouchMove, { passive: true });
    canvas.addEventListener('touchend', this.handleTouchEnd, { passive: true });
    canvas.addEventListener('dblclick', this.handleDblClick);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
  }

  public dispose(): void {
    this.disposed = true;
    if (this.isTimerFrame) {
      clearTimeout(this.frameId);
    } else {
      cancelAnimationFrame(this.frameId);
    }
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('resize', this.handleResize);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('touchstart', this.handleTouchStart);
    canvas.removeEventListener('touchmove', this.handleTouchMove);
    canvas.removeEventListener('touchend', this.handleTouchEnd);
    canvas.removeEventListener('dblclick', this.handleDblClick);
    this.resizeObserver?.disconnect();

    this.sound.setOnMusicTrackChange(undefined);
    this.sound.dispose();
    for (const rig of this.characterRigs.values()) {
      rig.externalModel?.dispose();
    }
    this.textures.dispose();
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
        const renderable = obj as THREE.Mesh | THREE.Points;
        renderable.geometry?.dispose();
        if (Array.isArray(renderable.material)) {
          renderable.material.forEach((m) => m.dispose());
        } else {
          renderable.material?.dispose();
        }
      }
    });
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
