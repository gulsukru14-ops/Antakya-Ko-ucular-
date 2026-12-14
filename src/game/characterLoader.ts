import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { buildCharacterById } from './characterFactory';
import {
  createProceduralTexturePack,
  type ProceduralTexturePack,
} from './textures';
import type {
  CharacterAnimationState,
  CharacterRig,
  ExternalCharacterController,
} from './threeHelpers';
import { CHARACTERS, type CharacterId } from './types';

export const CHARACTER_VARLIKLAR_DIR = 'varlıklar/';
export const CHARACTER_VARLIKLAR_ASCII_DIR = 'varliklar/';
export const CHARACTER_MODELS_DIR = 'models/characters/';
export const CHARACTER_MANIFEST_URL = './varlıklar/manifest.json';
export const CHARACTER_MODELS_MANIFEST_URL = './models/characters/manifest.json';

/**
 * 22 karakter için varlıklar/ klasöründeki standart numaralı .glb dosya adları
 * (01_hakan.glb ... 22_esra.glb).
 */
export const CHARACTER_GLB_FILENAMES: Record<CharacterId, string> = {
  hakan: '01_hakan.glb',
  furkan: '02_furkan.glb',
  hamdi: '03_avci_bocek_faruk.glb',
  busra: '04_busra.glb',
  mustafa: '05_mustafa.glb',
  rumeysa: '06_rumeysa.glb',
  zeynep: '07_zeynep.glb',
  hatice: '08_hatice.glb',
  mehmet: '09_mehmet.glb',
  emre: '10_emre.glb',
  elif: '11_elif.glb',
  burak: '12_burak.glb',
  melis: '13_melis.glb',
  kerem: '14_kerem.glb',
  cemre: '15_cemre.glb',
  can: '16_can.glb',
  ece: '17_ece.glb',
  oguz: '18_oguz.glb',
  derya: '19_derya.glb',
  kaan: '20_kaan.glb',
  arda: '21_arda.glb',
  esra: '22_esra.glb',
};

export interface GlbNormalizationConfig {
  /** Standart koşucu yüksekliği (metre) */
  targetHeight: number;
  /** Ayak tabanı zemin yüksekliği */
  groundY: number;
  /** Standart +Z bakan .glb modellerini -Z koşu yönüne çeviren Y rotasyonu */
  forwardRotationY: number;
  castShadow: boolean;
  receiveShadow: boolean;
}

export const STANDARD_CHARACTER_GLB_CONFIG: GlbNormalizationConfig = {
  targetHeight: 1.84,
  groundY: 0,
  forwardRotationY: Math.PI,
  castShadow: true,
  receiveShadow: false,
};

export interface CharacterManifestEntryObject {
  file?: string;
  url?: string;
  targetHeight?: number;
  forwardRotationY?: number;
}

export type CharacterManifestEntry = string | CharacterManifestEntryObject;

export interface CharacterModelsManifest {
  characters?: Partial<Record<string, CharacterManifestEntry>>;
  files?: string[];
}

export interface GltfLoaderLike {
  loadAsync?: (url: string) => Promise<GLTF>;
  parseAsync: (data: ArrayBuffer | string, path: string) => Promise<GLTF>;
}

export interface LoadCharacterOptions {
  /** Mevcut motor dokularını paylaşmak için (gereksiz canvas dokusu üretmez) */
  textures?: ProceduralTexturePack;
  /** Sahne üzerinde zaten hazırlanmış yedek rig varsa direkt bunun üzerine bağlar */
  targetRig?: CharacterRig;
  /** Ortak scale, zemin hizası ve koşu yönü ayarlarını özelleştirmek için */
  normalization?: Partial<GlbNormalizationConfig>;
  /** İsteğe bağlı özel GLTFLoader örneği (ör. test veya Draco/KTX2 desteği) */
  gltfLoader?: GltfLoaderLike;
  /** İsteğe bağlı özel fetch fonksiyonu */
  fetchFn?: typeof fetch;
  /** Manifest dosyası boşken de ./varlıklar/<dosya>.glb doğrudan denensin mi (varsayılan: false) */
  probeWithoutManifest?: boolean;
  /** Doğrudan bilinen bir manifest haritası enjekte etmek için */
  manifestOverride?: CharacterModelsManifest | null;
  /** Asenkron yükleme bittiğinde motor dispose edildiyse bağlantıyı iptal eder */
  shouldAbort?: () => boolean;
}

export interface CharacterLoadResult {
  charId: CharacterId;
  source: 'glb' | 'procedural_fallback';
  rig: CharacterRig;
  modelUrl: string | null;
  clipCount: number;
}

let cachedFallbackTextures: ProceduralTexturePack | null = null;
let sharedGltfLoader: GLTFLoader | null = null;
let cachedManifestPromise: Promise<CharacterModelsManifest | null> | null = null;

/**
 * Vite derleme zamanı /varlıklar/*.glb, /varliklar/*.glb ve /models/characters/*.glb taraması.
 * Klasörlerde .glb yoksa boş nesne döner; Node test ortamında güvenle {} döner.
 */
function getBundledCharacterGlbLoaders(): Record<string, () => Promise<string>> {
  const merged: Record<string, () => Promise<string>> = {};
  try {
    Object.assign(
      merged,
      import.meta.glob('/varlıklar/*.glb', {
        query: '?url',
        import: 'default',
      }) as Record<string, () => Promise<string>>,
    );
  } catch {
    // Node/tsx ortamında yoksay
  }
  try {
    Object.assign(
      merged,
      import.meta.glob('/varliklar/*.glb', {
        query: '?url',
        import: 'default',
      }) as Record<string, () => Promise<string>>,
    );
  } catch {
    // Node/tsx ortamında yoksay
  }
  try {
    Object.assign(
      merged,
      import.meta.glob('/models/characters/*.glb', {
        query: '?url',
        import: 'default',
      }) as Record<string, () => Promise<string>>,
    );
  } catch {
    // Node/tsx ortamında yoksay
  }
  return merged;
}

export function normalizeTurkishSlug(value: string, separator: '_' | '-' = '_'): string {
  return value
    .replace(/Ç/g, 'c')
    .replace(/ç/g, 'c')
    .replace(/Ğ/g, 'g')
    .replace(/ğ/g, 'g')
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .replace(/ı/g, 'i')
    .replace(/Ö/g, 'o')
    .replace(/ö/g, 'o')
    .replace(/Ş/g, 's')
    .replace(/ş/g, 's')
    .replace(/Ü/g, 'u')
    .replace(/ü/g, 'u')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, separator)
    .replace(new RegExp(`^${separator}+|${separator}+$`, 'g'), '');
}

/**
 * Karakter ID ve görünen adına göre varlıklar/ içinde aranacak olası kök isimleri.
 * Örn: 'hamdi' (Avcı Böcek Faruk) -> ['hamdi', 'avci_bocek_faruk', 'avci-bocek-faruk', 'faruk']
 */
export function getCharacterGlbCandidateNames(charId: CharacterId): string[] {
  const char = CHARACTERS.find((c) => c.id === charId);
  const candidates: string[] = [charId];

  if (char) {
    const underscoreSlug = normalizeTurkishSlug(char.name, '_');
    const hyphenSlug = normalizeTurkishSlug(char.name, '-');
    if (underscoreSlug && !candidates.includes(underscoreSlug)) {
      candidates.push(underscoreSlug);
    }
    if (hyphenSlug && !candidates.includes(hyphenSlug)) {
      candidates.push(hyphenSlug);
    }
    const parts = underscoreSlug.split('_').filter(Boolean);
    const lastWord = parts[parts.length - 1];
    if (lastWord && !candidates.includes(lastWord)) {
      candidates.push(lastWord);
    }
  }

  return candidates;
}

/**
 * Karakter için varlıklar/ klasöründe aranacak olası .glb dosya adları
 * (örn: ['01_hakan.glb', 'hakan.glb']).
 */
export function getCharacterGlbCandidateFiles(charId: CharacterId): string[] {
  const files: string[] = [];
  const numbered = CHARACTER_GLB_FILENAMES[charId];
  if (numbered) {
    files.push(numbered);
  }
  for (const name of getCharacterGlbCandidateNames(charId)) {
    const plain = `${name}.glb`;
    if (!files.includes(plain)) {
      files.push(plain);
    }
  }
  return files;
}

function getOrCreateSharedTextures(): ProceduralTexturePack {
  if (!cachedFallbackTextures) {
    cachedFallbackTextures = createProceduralTexturePack(1);
  }
  return cachedFallbackTextures;
}

function getOrCreateGltfLoader(custom?: GltfLoaderLike): GltfLoaderLike {
  if (custom) return custom;
  if (!sharedGltfLoader) {
    sharedGltfLoader = new GLTFLoader();
  }
  return sharedGltfLoader;
}

async function fetchManifestAt(
  activeFetch: typeof fetch,
  url: string,
): Promise<CharacterModelsManifest | null> {
  try {
    const res = await activeFetch(url, { cache: 'no-cache' });
    if (!res.ok) return null;
    const ct = (res.headers?.get('content-type') ?? '').toLowerCase();
    if (ct.includes('text/html')) return null;
    const data = (await res.json()) as CharacterModelsManifest;
    if (!data || typeof data !== 'object') return null;
    return data;
  } catch {
    return null;
  }
}

async function loadCharacterManifest(
  fetchFn?: typeof fetch,
  manifestOverride?: CharacterModelsManifest | null,
): Promise<{ manifest: CharacterModelsManifest; baseDir: string } | null> {
  if (manifestOverride !== undefined) {
    return manifestOverride
      ? { manifest: manifestOverride, baseDir: CHARACTER_VARLIKLAR_DIR }
      : null;
  }
  const activeFetch =
    fetchFn ??
    (typeof globalThis.fetch === 'function' ? globalThis.fetch : undefined);
  if (!activeFetch || typeof window === 'undefined') {
    return null;
  }
  if (!cachedManifestPromise) {
    cachedManifestPromise = (async () => {
      const primary = await fetchManifestAt(activeFetch, CHARACTER_MANIFEST_URL);
      if (
        primary &&
        ((primary.characters && Object.keys(primary.characters).length > 0) ||
          (Array.isArray(primary.files) && primary.files.length > 0))
      ) {
        return primary;
      }
      const fallback = await fetchManifestAt(
        activeFetch,
        CHARACTER_MODELS_MANIFEST_URL,
      );
      return fallback ?? primary;
    })();
  }
  const resolved = await cachedManifestPromise;
  if (!resolved) return null;
  return { manifest: resolved, baseDir: CHARACTER_VARLIKLAR_DIR };
}

function resolveCandidateFromUrlList(
  charId: CharacterId,
  entries: Array<{ key: string; url: string }>,
): string | null {
  const candidates = getCharacterGlbCandidateNames(charId);
  const exactNumbered = CHARACTER_GLB_FILENAMES[charId]?.toLowerCase();

  // 1. Tam numaralı dosya eşleşmesi (ör. 01_hakan.glb ... 22_esra.glb)
  if (exactNumbered) {
    const exactMatch = entries.find((entry) => {
      const baseName =
        (entry.key.replace(/\\/g, '/').split('/').pop() ?? entry.key).toLowerCase();
      return baseName === exactNumbered;
    });
    if (exactMatch) return exactMatch.url;
  }

  // 2. Herhangi bir 2 haneli sıra ön ekiyle (ör. 01_hakan.glb, 15_mustafa.glb) veya ön eksiz eşleşme
  for (const cand of candidates) {
    const match = entries.find((entry) => {
      const rawBase =
        (entry.key.replace(/\\/g, '/').split('/').pop() ?? entry.key).toLowerCase();
      const stemWithExt = normalizeTurkishSlug(rawBase.replace(/\.(glb|gltf)$/i, ''), '_');
      const stemWithoutPrefix = stemWithExt.replace(/^\d+[_-]?/, '');
      const candSlug = normalizeTurkishSlug(cand, '_');
      return (
        stemWithExt === candSlug ||
        stemWithoutPrefix === candSlug ||
        rawBase === `${cand}.glb` ||
        rawBase === `${cand}.gltf`
      );
    });
    if (match) return match.url;
  }
  return null;
}

interface ResolvedCharacterSource {
  url: string;
  configOverrides?: Partial<GlbNormalizationConfig>;
}

function buildPublicAssetUrl(rawFile: string, defaultBaseDir: string): string {
  if (
    rawFile.startsWith('./') ||
    rawFile.startsWith('/') ||
    rawFile.startsWith('http://') ||
    rawFile.startsWith('https://') ||
    rawFile.startsWith('data:')
  ) {
    return rawFile;
  }
  const hasExt = rawFile.endsWith('.glb') || rawFile.endsWith('.gltf');
  const fileName = hasExt ? rawFile : `${rawFile}.glb`;
  return `./${defaultBaseDir}${fileName}`;
}

async function resolveCharacterGlbSource(
  charId: CharacterId,
  options?: LoadCharacterOptions,
): Promise<ResolvedCharacterSource | null> {
  const candidates = getCharacterGlbCandidateNames(charId);

  // 1. Önce proje kökündeki /varlıklar/*.glb, /varliklar/*.glb (ve /models/characters/*.glb) Vite taramasına bak
  const bundledLoaders = getBundledCharacterGlbLoaders();
  const bundledKeys = Object.keys(bundledLoaders);
  if (bundledKeys.length > 0) {
    const matchedKey = resolveCandidateFromUrlList(
      charId,
      bundledKeys.map((key) => ({ key, url: key })),
    );
    if (matchedKey) {
      try {
        const resolvedUrl = await bundledLoaders[matchedKey]();
        if (resolvedUrl) {
          return { url: resolvedUrl };
        }
      } catch {
        // Vite glob öğesi çözülemezse diğer kaynaklara düş
      }
    }
  }

  // 2. public/varlıklar/manifest.json (veya enjekte edilmiş manifest) içinde ara
  const manifestData = await loadCharacterManifest(
    options?.fetchFn,
    options?.manifestOverride,
  );
  if (manifestData) {
    const { manifest, baseDir } = manifestData;
    if (manifest.characters) {
      for (const cand of candidates) {
        const entry = manifest.characters[cand];
        if (!entry) continue;
        if (typeof entry === 'string') {
          return { url: buildPublicAssetUrl(entry, baseDir) };
        }
        const rawFile = entry.url ?? entry.file;
        if (rawFile) {
          return {
            url: buildPublicAssetUrl(rawFile, baseDir),
            configOverrides: {
              ...(typeof entry.targetHeight === 'number'
                ? { targetHeight: entry.targetHeight }
                : {}),
              ...(typeof entry.forwardRotationY === 'number'
                ? { forwardRotationY: entry.forwardRotationY }
                : {}),
            },
          };
        }
      }
    }

    if (Array.isArray(manifest.files) && manifest.files.length > 0) {
      const matchedFile = resolveCandidateFromUrlList(
        charId,
        manifest.files.map((f) => ({ key: f, url: f })),
      );
      if (matchedFile) {
        return { url: buildPublicAssetUrl(matchedFile, baseDir) };
      }
    }
  }

  // 3. İsteğe bağlı doğrudan ./varlıklar/<nn_karakter>.glb yoklaması
  if (options?.probeWithoutManifest) {
    const primaryFile =
      CHARACTER_GLB_FILENAMES[charId] ?? `${candidates[0]}.glb`;
    return {
      url: `./${CHARACTER_VARLIKLAR_DIR}${primaryFile}`,
    };
  }

  return null;
}

function isValidGlbOrGltfBuffer(
  buffer: ArrayBuffer,
  contentType: string,
): boolean {
  const ct = contentType.toLowerCase();
  if (ct.includes('text/html') || ct.includes('application/xhtml')) {
    return false;
  }
  if (buffer.byteLength < 12) {
    return false;
  }
  const view = new Uint8Array(buffer, 0, 4);
  // Binary glTF magic header: 'glTF' (0x67, 0x6c, 0x54, 0x46)
  const isBinaryGlb =
    view[0] === 0x67 &&
    view[1] === 0x6c &&
    view[2] === 0x54 &&
    view[3] === 0x46;
  if (isBinaryGlb) return true;

  // Embedded JSON .gltf starts with '{' after optional whitespace
  const headText = new TextDecoder()
    .decode(new Uint8Array(buffer, 0, Math.min(32, buffer.byteLength)))
    .trimStart();
  return headText.startsWith('{');
}

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of mats) {
        if (!mat) continue;
        const stdMat = mat as THREE.MeshStandardMaterial;
        stdMat.map?.dispose();
        stdMat.normalMap?.dispose();
        stdMat.roughnessMap?.dispose();
        stdMat.metalnessMap?.dispose();
        stdMat.emissiveMap?.dispose();
        mat.dispose();
      }
    }
  });
}

/**
 * Yüklenen her .glb karakter modeline ortak ölçek (scale),
 * ayak tabanı zemin hizası (y = 0) ve koşu yönü (-Z) uygular.
 */
export function normalizeAndOrientGlbModel(
  modelRoot: THREE.Object3D,
  overrides?: Partial<GlbNormalizationConfig>,
): THREE.Group {
  const cfg: GlbNormalizationConfig = {
    ...STANDARD_CHARACTER_GLB_CONFIG,
    ...overrides,
  };

  modelRoot.position.set(0, 0, 0);
  modelRoot.rotation.set(0, 0, 0);
  modelRoot.scale.set(1, 1, 1);

  const mountGroup = new THREE.Group();
  mountGroup.name = 'glbNormalizedRoot';
  mountGroup.rotation.y = cfg.forwardRotationY;
  mountGroup.add(modelRoot);

  mountGroup.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = cfg.castShadow;
      mesh.receiveShadow = cfg.receiveShadow;
      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        mesh.frustumCulled = false;
      }
    }
  });

  mountGroup.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(mountGroup);
  const rawSize = rawBox.getSize(new THREE.Vector3());
  if (
    rawBox.isEmpty() ||
    !Number.isFinite(rawSize.y) ||
    rawSize.y <= 0.001
  ) {
    throw new Error('Geçersiz veya boş .glb karakter geometrisi');
  }

  const uniformScale = cfg.targetHeight / rawSize.y;
  mountGroup.scale.setScalar(uniformScale);
  mountGroup.updateMatrixWorld(true);

  const alignedBox = new THREE.Box3().setFromObject(mountGroup);
  const alignedCenter = alignedBox.getCenter(new THREE.Vector3());
  mountGroup.position.set(
    -alignedCenter.x,
    cfg.groundY - alignedBox.min.y,
    -alignedCenter.z,
  );
  mountGroup.updateMatrixWorld(true);

  return mountGroup;
}

const CLIP_PATTERN_BY_STATE: Record<CharacterAnimationState, RegExp[]> = {
  run: [/run|sprint|jog|dash|kos/i, /walk|march|yuru/i],
  walk: [/walk|march|yuru/i, /run|sprint|jog/i],
  idle: [/idle|stand|breath|dur|bekle/i, /walk/i],
  jump: [/jump|leap|air|zipla/i, /run|idle/i],
  slide: [/slide|crouch|roll|duck|kay/i, /run|idle/i],
  skate: [/skate|board|surf|kaykay/i, /idle|run/i],
  joy: [/jump|cheer|joy|celebrate|sevin/i, /dance|idle/i],
  dance: [/dance|groove|dans/i, /idle/i],
  wave: [/wave|greet|hello|selam/i, /idle/i],
};

/**
 * Yüklenen .glb içindeki animasyon kliplerini (varsa) tek merkezden oynatır;
 * klip yoksa modele koşu/zıplama/kaykay hareketine uyumlu prosedürel gövde salınımı uygular.
 */
export function createGlbAnimationController(
  mountGroup: THREE.Group,
  modelRoot: THREE.Object3D,
  clips: readonly THREE.AnimationClip[],
  sourceUrl: string,
): ExternalCharacterController {
  const validClips = clips.filter(
    (clip) => clip && clip.tracks && clip.tracks.length > 0,
  );
  const baseMountY = mountGroup.position.y;
  const baseForwardRotY = mountGroup.rotation.y;

  if (validClips.length === 0) {
    let phase = 0;
    return {
      active: true,
      sourceUrl,
      clipCount: 0,
      mountGroup,
      update: (dt, state, timeScale = 1) => {
        const safeDt = Math.min(Math.max(dt, 0), 0.1);
        const pace =
          state === 'run'
            ? 12.5
            : state === 'walk'
              ? 7.2
              : state === 'dance'
                ? 6.4
                : 3.6;
        phase += safeDt * Math.max(0.45, timeScale) * pace;

        if (state === 'run' || state === 'walk') {
          const amp = state === 'run' ? 0.075 : 0.045;
          mountGroup.position.y = baseMountY + Math.abs(Math.sin(phase)) * amp;
          mountGroup.rotation.z = Math.sin(phase) * (state === 'run' ? 0.055 : 0.035);
          mountGroup.rotation.y = baseForwardRotY + Math.sin(phase) * 0.04;
        } else if (state === 'jump' || state === 'joy') {
          mountGroup.position.y =
            baseMountY + (state === 'joy' ? Math.max(0, Math.sin(phase)) * 0.12 : 0);
          mountGroup.rotation.z = 0;
          mountGroup.rotation.y = baseForwardRotY;
        } else if (state === 'skate') {
          mountGroup.position.y = baseMountY + Math.sin(phase * 0.7) * 0.024;
          mountGroup.rotation.z = Math.sin(phase * 0.6) * 0.035;
          mountGroup.rotation.y = baseForwardRotY;
        } else if (state === 'slide') {
          mountGroup.position.y = baseMountY;
          mountGroup.rotation.z = 0;
          mountGroup.rotation.y = baseForwardRotY;
        } else if (state === 'dance' || state === 'wave') {
          mountGroup.position.y = baseMountY + Math.abs(Math.sin(phase)) * 0.04;
          mountGroup.rotation.z = Math.sin(phase * 0.5) * 0.07;
          mountGroup.rotation.y = baseForwardRotY + Math.sin(phase * 0.5) * 0.12;
        } else {
          mountGroup.position.y = baseMountY + (Math.sin(phase * 0.8) * 0.5 + 0.5) * 0.016;
          mountGroup.rotation.z = 0;
          mountGroup.rotation.y = baseForwardRotY + Math.sin(phase * 0.4) * 0.05;
        }
      },
      dispose: () => {
        disposeObjectTree(mountGroup);
      },
    };
  }

  const mixer = new THREE.AnimationMixer(modelRoot);
  const actionByState = new Map<CharacterAnimationState, THREE.AnimationAction>();

  const findClipForState = (state: CharacterAnimationState): THREE.AnimationClip => {
    const patterns = CLIP_PATTERN_BY_STATE[state];
    for (const pattern of patterns) {
      const matched = validClips.find((clip) => pattern.test(clip.name));
      if (matched) return matched;
    }
    return validClips[0];
  };

  const getActionForState = (state: CharacterAnimationState): THREE.AnimationAction => {
    let cached = actionByState.get(state);
    if (!cached) {
      const clip = findClipForState(state);
      cached = mixer.clipAction(clip);
      cached.enabled = true;
      cached.setLoop(
        state === 'jump' ? THREE.LoopOnce : THREE.LoopRepeat,
        Infinity,
      );
      if (state === 'jump') {
        cached.clampWhenFinished = true;
      }
      actionByState.set(state, cached);
    }
    return cached;
  };

  let currentState: CharacterAnimationState = 'idle';
  let currentAction = getActionForState('idle');
  currentAction.play();

  return {
    active: true,
    sourceUrl,
    clipCount: validClips.length,
    mountGroup,
    update: (dt, state, timeScale = 1) => {
      const safeDt = Math.min(Math.max(dt, 0), 0.1);
      if (state !== currentState) {
        const nextAction = getActionForState(state);
        if (nextAction !== currentAction) {
          nextAction.reset();
          nextAction.setEffectiveTimeScale(1);
          nextAction.setEffectiveWeight(1);
          nextAction.play();
          currentAction.crossFadeTo(nextAction, 0.14, true);
          currentAction = nextAction;
        }
        currentState = state;
      }
      const effectiveScale = state === 'run' ? Math.max(0.65, timeScale) : 1;
      mixer.update(safeDt * effectiveScale);
    },
    dispose: () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(modelRoot);
      disposeObjectTree(mountGroup);
    },
  };
}

/**
 * Yüklenen GLTF sahnesini normalize edip mevcut CharacterRig üzerine bağlar;
 * böylece kaykay, mıknatıs halkası, kalkan, aura ve gölge çalışmaya devam eder.
 */
export function attachGlbToCharacterRig(
  rig: CharacterRig,
  gltfScene: THREE.Object3D,
  clips: readonly THREE.AnimationClip[],
  sourceUrl: string,
  normalizationOverrides?: Partial<GlbNormalizationConfig>,
): ExternalCharacterController {
  const mountGroup = normalizeAndOrientGlbModel(gltfScene, normalizationOverrides);
  const controller = createGlbAnimationController(
    mountGroup,
    gltfScene,
    clips,
    sourceUrl,
  );

  rig.externalModel?.dispose();
  rig.visual.clear();
  rig.visual.add(mountGroup);
  rig.externalModel = controller;

  return controller;
}

/**
 * Merkezi Karakter Yükleyicisi:
 * 1) varlıklar/ (ve ./varlıklar/) klasöründen 01_hakan.glb ... 22_esra.glb dosyalarını GLTFLoader ile arar.
 * 2) Dosya bulunamazsa veya yüklenemezse hata verip oyunu durdurmaz;
 *    mevcut kod içi (procedural) karakter rig'ini yedek (fallback) olarak döndürür.
 * 3) Yüklenen .glb modeline ortak scale, zemin hizası, koşu yönü ve koşu/zıplama hareketlerini uygular.
 */
export async function loadCharacter(
  charId: CharacterId,
  options?: LoadCharacterOptions,
): Promise<CharacterLoadResult> {
  const textures = options?.textures ?? getOrCreateSharedTextures();
  const fallbackRig =
    options?.targetRig ?? buildCharacterById(charId, textures);

  try {
    const resolved = await resolveCharacterGlbSource(charId, options);
    if (!resolved || options?.shouldAbort?.()) {
      return {
        charId,
        source: 'procedural_fallback',
        rig: fallbackRig,
        modelUrl: null,
        clipCount: 0,
      };
    }

    const loader = getOrCreateGltfLoader(options?.gltfLoader);
    let gltf: GLTF | null = null;

    if (options?.gltfLoader?.loadAsync && !options?.fetchFn) {
      gltf = await loader.loadAsync!(resolved.url);
    } else {
      const activeFetch =
        options?.fetchFn ??
        (typeof globalThis.fetch === 'function' ? globalThis.fetch : undefined);
      if (!activeFetch) {
        return {
          charId,
          source: 'procedural_fallback',
          rig: fallbackRig,
          modelUrl: null,
          clipCount: 0,
        };
      }

      const response = await activeFetch(resolved.url);
      if (!response.ok) {
        return {
          charId,
          source: 'procedural_fallback',
          rig: fallbackRig,
          modelUrl: null,
          clipCount: 0,
        };
      }

      const contentType = response.headers?.get('content-type') ?? '';
      const buffer = await response.arrayBuffer();
      if (!isValidGlbOrGltfBuffer(buffer, contentType)) {
        return {
          charId,
          source: 'procedural_fallback',
          rig: fallbackRig,
          modelUrl: null,
          clipCount: 0,
        };
      }

      const basePath = resolved.url.slice(0, resolved.url.lastIndexOf('/') + 1);
      gltf = await loader.parseAsync(buffer, basePath);
    }

    if (!gltf || !gltf.scene || options?.shouldAbort?.()) {
      if (gltf?.scene) disposeObjectTree(gltf.scene);
      return {
        charId,
        source: 'procedural_fallback',
        rig: fallbackRig,
        modelUrl: null,
        clipCount: 0,
      };
    }

    const controller = attachGlbToCharacterRig(
      fallbackRig,
      gltf.scene,
      gltf.animations ?? [],
      resolved.url,
      {
        ...resolved.configOverrides,
        ...options?.normalization,
      },
    );

    return {
      charId,
      source: 'glb',
      rig: fallbackRig,
      modelUrl: resolved.url,
      clipCount: controller.clipCount,
    };
  } catch {
    // .glb dosyası yoksa, 404 dönerse veya yüklenemezse sessizce kod içi karakteri kullan
    return {
      charId,
      source: 'procedural_fallback',
      rig: fallbackRig,
      modelUrl: null,
      clipCount: 0,
    };
  }
}

export function clearCharacterLoaderCaches(): void {
  cachedManifestPromise = null;
}
