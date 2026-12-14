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
export const CHARACTER_MODELLER_DIR = 'modeller/karakterler/';
export const CHARACTER_MODELS_DIR = 'models/characters/';

/** Standart manifest arama sırası (web/APK köküne göre göreli yollar; 'www/' öneki kullanılmaz) */
export const MANIFEST_SEARCH_CANDIDATES: ReadonlyArray<{
  manifestUrl: string;
  modelBaseDirs: readonly string[];
}> = [
  {
    manifestUrl: './models/characters/manifest.json',
    modelBaseDirs: ['./models/characters/', './modeller/karakterler/', './varlıklar/'],
  },
  {
    manifestUrl: './modeller/karakter/manifest.json',
    modelBaseDirs: ['./modeller/karakterler/', './modeller/karakter/', './models/characters/'],
  },
  {
    manifestUrl: './modeller/karakterler/manifest.json',
    modelBaseDirs: ['./modeller/karakterler/', './models/characters/'],
  },
  {
    manifestUrl: './varlıklar/manifest.json',
    modelBaseDirs: ['./varlıklar/', './models/characters/', './modeller/karakterler/'],
  },
];

export const CHARACTER_MANIFEST_URL = MANIFEST_SEARCH_CANDIDATES[0].manifestUrl;

/**
 * 22 karakter için standart numaralı .glb dosya adları (01_hakan.glb ... 22_esra.glb).
 */
export const CHARACTER_GLB_FILENAMES: Record<CharacterId, string> = {
  hakan: '01_hakan.glb',
  furkan: '02_furkan.glb',
  hamdi: '03_avci_bocek_faruk.glb',
  busra: '10_busra.glb',
  mustafa: '09_mustafa.glb',
  rumeysa: '11_rumeysa.glb',
  zeynep: '12_zeynep.glb',
  hatice: '13_hatice.glb',
  mehmet: '05_mehmet.glb',
  emre: '07_emre.glb',
  elif: '18_elif.glb',
  burak: '17_burak.glb',
  melis: '13_melis.glb',
  kerem: '21_kerem.glb',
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
  dosya?: string;
  url?: string;
  targetHeight?: number;
  forwardRotationY?: number;
}

export type CharacterManifestEntry = string | CharacterManifestEntryObject;

export interface CharacterModelsManifest {
  characters?: Partial<Record<string, CharacterManifestEntry>>;
  karakterler?: Partial<Record<string, CharacterManifestEntry>>;
  files?: string[];
  dosyalar?: string[];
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
  /** Manifest dosyası boş/yoksa da doğrudan aday .glb yollarını dene */
  probeWithoutManifest?: boolean;
  /** Doğrudan bilinen bir manifest haritası enjekte etmek için */
  manifestOverride?: CharacterModelsManifest | null;
  /** Asenkron yükleme bittiğinde motor dispose edildiyse bağlantıyı iptal eder */
  shouldAbort?: () => boolean;
}

export interface CharacterLoadStatus {
  charId: CharacterId;
  charName: string;
  source: 'glb' | 'procedural_fallback';
  modelUrl: string | null;
  manifestUrl: string | null;
  clipCount: number;
  reason: string;
  attemptedUrls: string[];
}

export interface CharacterLoadResult extends CharacterLoadStatus {
  rig: CharacterRig;
}

let cachedFallbackTextures: ProceduralTexturePack | null = null;
let sharedGltfLoader: GLTFLoader | null = null;
let cachedManifestLookupPromise: Promise<ManifestLookupResult> | null = null;

interface ManifestLookupResult {
  manifest: CharacterModelsManifest | null;
  manifestUrl: string | null;
  modelBaseDirs: readonly string[];
  diagnostic: string;
}

/**
 * Vite derleme zamanı .glb taraması (/models/characters, /modeller/karakterler, /varlıklar).
 * Node test ortamında güvenle {} döner.
 */
function getBundledCharacterGlbLoaders(): Record<string, () => Promise<string>> {
  const merged: Record<string, () => Promise<string>> = {};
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
  try {
    Object.assign(
      merged,
      import.meta.glob('/modeller/karakterler/*.glb', {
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
 * Karakter ID ve görünen adına göre aranacak olası kök isimleri.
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
 * Karakter için olası .glb dosya adları (örn: ['01_hakan.glb', 'hakan.glb']).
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

function manifestHasEntries(manifest: CharacterModelsManifest | null): boolean {
  if (!manifest) return false;
  const charCount =
    Object.keys(manifest.characters ?? {}).length +
    Object.keys(manifest.karakterler ?? {}).length;
  const fileCount =
    (Array.isArray(manifest.files) ? manifest.files.length : 0) +
    (Array.isArray(manifest.dosyalar) ? manifest.dosyalar.length : 0);
  return charCount > 0 || fileCount > 0;
}

async function fetchManifestAt(
  activeFetch: typeof fetch,
  url: string,
): Promise<{ manifest: CharacterModelsManifest | null; error?: string }> {
  try {
    const res = await activeFetch(url, { cache: 'no-cache' });
    if (!res.ok) {
      return { manifest: null, error: `${url}: HTTP ${res.status}` };
    }
    const ct = (res.headers?.get('content-type') ?? '').toLowerCase();
    if (ct.includes('text/html')) {
      return { manifest: null, error: `${url}: HTML döndü (404 yedeği)` };
    }
    const data = (await res.json()) as CharacterModelsManifest;
    if (!data || typeof data !== 'object') {
      return { manifest: null, error: `${url}: Geçersiz JSON` };
    }
    return { manifest: data };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { manifest: null, error: `${url}: ${msg}` };
  }
}

async function loadCharacterManifest(
  fetchFn?: typeof fetch,
  manifestOverride?: CharacterModelsManifest | null,
): Promise<ManifestLookupResult> {
  if (manifestOverride !== undefined) {
    if (!manifestOverride) {
      return {
        manifest: null,
        manifestUrl: null,
        modelBaseDirs: MANIFEST_SEARCH_CANDIDATES[0].modelBaseDirs,
        diagnostic: 'Manifest devre dışı (manifestOverride: null)',
      };
    }
    return {
      manifest: manifestOverride,
      manifestUrl: 'manifestOverride',
      modelBaseDirs: MANIFEST_SEARCH_CANDIDATES[0].modelBaseDirs,
      diagnostic: 'Manifest bellekten okundu',
    };
  }

  const activeFetch =
    fetchFn ??
    (typeof globalThis.fetch === 'function' ? globalThis.fetch : undefined);
  if (!activeFetch || typeof window === 'undefined') {
    return {
      manifest: null,
      manifestUrl: null,
      modelBaseDirs: MANIFEST_SEARCH_CANDIDATES[0].modelBaseDirs,
      diagnostic: 'Tarayıcı fetch ortamı yok (Node/headless)',
    };
  }

  if (!cachedManifestLookupPromise) {
    cachedManifestLookupPromise = (async () => {
      const errors: string[] = [];
      let emptyManifestResult: ManifestLookupResult | null = null;

      for (const candidate of MANIFEST_SEARCH_CANDIDATES) {
        const res = await fetchManifestAt(activeFetch, candidate.manifestUrl);
        if (res.manifest) {
          if (manifestHasEntries(res.manifest)) {
            return {
              manifest: res.manifest,
              manifestUrl: candidate.manifestUrl,
              modelBaseDirs: candidate.modelBaseDirs,
              diagnostic: `Manifest okundu: ${candidate.manifestUrl}`,
            };
          }
          if (!emptyManifestResult) {
            emptyManifestResult = {
              manifest: res.manifest,
              manifestUrl: candidate.manifestUrl,
              modelBaseDirs: candidate.modelBaseDirs,
              diagnostic: `Manifest boş (${candidate.manifestUrl})`,
            };
          }
        } else if (res.error) {
          errors.push(res.error);
        }
      }

      if (emptyManifestResult) {
        return emptyManifestResult;
      }
      return {
        manifest: null,
        manifestUrl: null,
        modelBaseDirs: MANIFEST_SEARCH_CANDIDATES[0].modelBaseDirs,
        diagnostic: `manifest.json bulunamadı (${errors.join(' | ')})`,
      };
    })();
  }

  return cachedManifestLookupPromise;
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

  // 2. Herhangi bir sıra ön ekiyle (ör. 01_hakan.glb, 15_mustafa.glb) veya ön eksiz eşleşme
  for (const cand of candidates) {
    const candSlug = normalizeTurkishSlug(cand, '_');
    const match = entries.find((entry) => {
      const rawBase =
        (entry.key.replace(/\\/g, '/').split('/').pop() ?? entry.key).toLowerCase();
      const stemWithExt = normalizeTurkishSlug(
        rawBase.replace(/\.(glb|gltf)$/i, ''),
        '_',
      );
      const stemWithoutPrefix = stemWithExt.replace(/^\d+[_-]?/, '');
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
  urls: string[];
  manifestUrl: string | null;
  configOverrides?: Partial<GlbNormalizationConfig>;
}

function buildPublicAssetUrls(
  rawFile: string,
  baseDirs: readonly string[],
): string[] {
  if (
    rawFile.startsWith('./') ||
    rawFile.startsWith('/') ||
    rawFile.startsWith('http://') ||
    rawFile.startsWith('https://') ||
    rawFile.startsWith('data:')
  ) {
    return [rawFile];
  }
  const hasExt = rawFile.endsWith('.glb') || rawFile.endsWith('.gltf');
  const fileName = hasExt ? rawFile : `${rawFile}.glb`;
  return Array.from(new Set(baseDirs.map((dir) => `${dir}${fileName}`)));
}

async function resolveCharacterGlbSource(
  charId: CharacterId,
  options?: LoadCharacterOptions,
): Promise<{
  resolved: ResolvedCharacterSource | null;
  manifestUrl: string | null;
  diagnostic: string;
}> {
  const candidates = getCharacterGlbCandidateNames(charId);

  // 1. Vite build-time glob taraması (/models/characters, /modeller/karakterler, /varlıklar)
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
          return {
            resolved: { urls: [resolvedUrl], manifestUrl: 'vite-glob' },
            manifestUrl: 'vite-glob',
            diagnostic: `Vite glob eşleşmesi: ${matchedKey}`,
          };
        }
      } catch {
        // Diğer kaynaklara devam et
      }
    }
  }

  // 2. manifest.json içinde ara ("characters", "karakterler", "files", "dosyalar")
  const manifestLookup = await loadCharacterManifest(
    options?.fetchFn,
    options?.manifestOverride,
  );
  const { manifest, manifestUrl, modelBaseDirs, diagnostic } = manifestLookup;

  if (manifest) {
    const charMap: Record<string, CharacterManifestEntry | undefined> = {
      ...(manifest.karakterler ?? {}),
      ...(manifest.characters ?? {}),
    };

    for (const cand of candidates) {
      const entry = charMap[cand];
      if (!entry) continue;
      if (typeof entry === 'string') {
        return {
          resolved: {
            urls: buildPublicAssetUrls(entry, modelBaseDirs),
            manifestUrl,
          },
          manifestUrl,
          diagnostic: `Manifest kaydı bulundu (${cand} -> ${entry})`,
        };
      }
      const rawFile = entry.url ?? entry.file ?? entry.dosya;
      if (rawFile) {
        return {
          resolved: {
            urls: buildPublicAssetUrls(rawFile, modelBaseDirs),
            manifestUrl,
            configOverrides: {
              ...(typeof entry.targetHeight === 'number'
                ? { targetHeight: entry.targetHeight }
                : {}),
              ...(typeof entry.forwardRotationY === 'number'
                ? { forwardRotationY: entry.forwardRotationY }
                : {}),
            },
          },
          manifestUrl,
          diagnostic: `Manifest nesne kaydı bulundu (${cand} -> ${rawFile})`,
        };
      }
    }

    const fileList = [
      ...(Array.isArray(manifest.files) ? manifest.files : []),
      ...(Array.isArray(manifest.dosyalar) ? manifest.dosyalar : []),
    ];
    if (fileList.length > 0) {
      const matchedFile = resolveCandidateFromUrlList(
        charId,
        fileList.map((f) => ({ key: f, url: f })),
      );
      if (matchedFile) {
        return {
          resolved: {
            urls: buildPublicAssetUrls(matchedFile, modelBaseDirs),
            manifestUrl,
          },
          manifestUrl,
          diagnostic: `Manifest dosya listesi eşleşti (${matchedFile})`,
        };
      }
    }

    if (!options?.probeWithoutManifest) {
      return {
        resolved: null,
        manifestUrl,
        diagnostic: `${manifestUrl ?? 'manifest.json'} içinde "${charId}" için .glb tanımı yok`,
      };
    }
  }

  // 3. İsteğe bağlı doğrudan .glb URL yoklaması
  if (options?.probeWithoutManifest) {
    const primaryFile =
      CHARACTER_GLB_FILENAMES[charId] ?? `${candidates[0]}.glb`;
    const urls = Array.from(
      new Set([
        ...MANIFEST_SEARCH_CANDIDATES[0].modelBaseDirs.map(
          (dir) => `${dir}${primaryFile}`,
        ),
        ...MANIFEST_SEARCH_CANDIDATES[1].modelBaseDirs.map(
          (dir) => `${dir}${primaryFile}`,
        ),
      ]),
    );
    return {
      resolved: { urls, manifestUrl },
      manifestUrl,
      diagnostic: `Doğrudan yol deneniyor: ${urls[0]}`,
    };
  }

  return {
    resolved: null,
    manifestUrl,
    diagnostic,
  };
}

function isValidGlbOrGltfBuffer(
  buffer: ArrayBuffer,
  contentType: string,
): { ok: boolean; error?: string } {
  const ct = contentType.toLowerCase();
  if (ct.includes('text/html') || ct.includes('application/xhtml')) {
    return { ok: false, error: 'HTML döndü (dosya sunucuda/APK içinde bulunamadı)' };
  }
  if (buffer.byteLength < 12) {
    return { ok: false, error: `Dosya çok kısa (${buffer.byteLength} bayt)` };
  }
  const view = new Uint8Array(buffer, 0, 4);
  const isBinaryGlb =
    view[0] === 0x67 &&
    view[1] === 0x6c &&
    view[2] === 0x54 &&
    view[3] === 0x46;
  if (isBinaryGlb) return { ok: true };

  const headText = new TextDecoder()
    .decode(new Uint8Array(buffer, 0, Math.min(32, buffer.byteLength)))
    .trimStart();
  if (headText.startsWith('{')) return { ok: true };

  return { ok: false, error: 'Geçersiz GLB/GLTF dosya başlığı' };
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
 * Modelin içindeki yüz/ayakkabı/arka saç düğümlerine bakarak modelin zaten -Z'ye mi
 * yoksa +Z'ye mi baktığını tespit eder.
 */
function detectModelForwardRotationY(
  modelRoot: THREE.Object3D,
  fallbackRotationY: number,
): number {
  const frontCues = ['Beard', 'HairAcc', 'HatBrim', 'Glasses', 'Shoe_L', 'Shoe_R'];
  for (const name of frontCues) {
    const obj = modelRoot.getObjectByName(name);
    if (obj) {
      if (obj.position.z < -0.005) return 0;
      if (obj.position.z > 0.005) return Math.PI;
    }
  }
  const backCues = ['HairBack', 'Backpack', 'Cape'];
  for (const name of backCues) {
    const obj = modelRoot.getObjectByName(name);
    if (obj) {
      if (obj.position.z > 0.005) return 0;
      if (obj.position.z < -0.005) return Math.PI;
    }
  }
  return fallbackRotationY;
}

/**
 * Yüklenen her .glb karakter modeline ortak ölçek (scale),
 * ayak tabanı zemin hizası (y = 0) ve koşu yönü (-Z) uygular.
 */
export function normalizeAndOrientGlbModel(
  modelRoot: THREE.Object3D,
  overrides?: Partial<GlbNormalizationConfig>,
): THREE.Group {
  const forwardRotationY =
    overrides?.forwardRotationY !== undefined
      ? overrides.forwardRotationY
      : detectModelForwardRotationY(
          modelRoot,
          STANDARD_CHARACTER_GLB_CONFIG.forwardRotationY,
        );

  const cfg: GlbNormalizationConfig = {
    ...STANDARD_CHARACTER_GLB_CONFIG,
    ...overrides,
    forwardRotationY,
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

interface ArticulatedLimbNode {
  obj: THREE.Object3D;
  restPos: THREE.Vector3;
  restRot: THREE.Euler;
}

function captureLimb(
  root: THREE.Object3D,
  name: string,
): ArticulatedLimbNode | null {
  const obj = root.getObjectByName(name);
  if (!obj) return null;
  return {
    obj,
    restPos: obj.position.clone(),
    restRot: obj.rotation.clone(),
  };
}

function swingAroundPivot(
  limb: ArticulatedLimbNode | null,
  pivotOffsetY: number,
  angleX: number,
  angleZ = 0,
): void {
  if (!limb) return;
  const pivotY = limb.restPos.y + pivotOffsetY;
  limb.obj.position.y = pivotY - pivotOffsetY * Math.cos(angleX);
  limb.obj.position.z = limb.restPos.z - pivotOffsetY * Math.sin(angleX);
  limb.obj.rotation.set(limb.restRot.x + angleX, limb.restRot.y, limb.restRot.z + angleZ);
}

function swingShoeWithLeg(
  shoe: ArticulatedLimbNode | null,
  leg: ArticulatedLimbNode | null,
  legPivotOffsetY: number,
  angleX: number,
): void {
  if (!shoe) return;
  if (!leg) {
    shoe.obj.rotation.set(shoe.restRot.x + angleX, shoe.restRot.y, shoe.restRot.z);
    return;
  }
  const pivotY = leg.restPos.y + legPivotOffsetY;
  const dy = shoe.restPos.y - pivotY;
  const dz = shoe.restPos.z - leg.restPos.z;
  const cosA = Math.cos(angleX);
  const sinA = Math.sin(angleX);
  shoe.obj.position.y = pivotY + dy * cosA - dz * sinA;
  shoe.obj.position.z = leg.restPos.z + dy * sinA + dz * cosA;
  shoe.obj.rotation.set(shoe.restRot.x + angleX, shoe.restRot.y, shoe.restRot.z);
}

/**
 * Yüklenen .glb içindeki animasyon kliplerini (varsa) tek merkezden oynatır;
 * klip yoksa varsa Arm_L/Arm_R/Leg_L/Leg_R/Shoe_L/Shoe_R eklemlerini ve gövdeyi hareketlendirir.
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
    const body = captureLimb(modelRoot, 'Body');
    const head = captureLimb(modelRoot, 'Head');
    const armL = captureLimb(modelRoot, 'Arm_L');
    const armR = captureLimb(modelRoot, 'Arm_R');
    const legL = captureLimb(modelRoot, 'Leg_L');
    const legR = captureLimb(modelRoot, 'Leg_R');
    const shoeL = captureLimb(modelRoot, 'Shoe_L');
    const shoeR = captureLimb(modelRoot, 'Shoe_R');
    const antL = captureLimb(modelRoot, 'Ant_L');
    const antR = captureLimb(modelRoot, 'Ant_R');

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
            ? 13.5
            : state === 'walk'
              ? 7.5
              : state === 'dance'
                ? 6.4
                : 3.8;
        phase += safeDt * Math.max(0.45, timeScale) * pace;
        const swing = Math.sin(phase);

        if (state === 'run' || state === 'walk') {
          const amp = state === 'run' ? 0.075 : 0.045;
          const limbAmp = state === 'run' ? 0.78 : 0.52;
          mountGroup.position.y = baseMountY + Math.abs(swing) * amp;
          mountGroup.rotation.z = swing * (state === 'run' ? 0.045 : 0.03);
          mountGroup.rotation.y = baseForwardRotY + swing * 0.04;

          swingAroundPivot(armL, 0.3, -swing * limbAmp, -0.08);
          swingAroundPivot(armR, 0.3, swing * limbAmp, 0.08);
          swingAroundPivot(legL, 0.3, swing * limbAmp);
          swingAroundPivot(legR, 0.3, -swing * limbAmp);
          swingShoeWithLeg(shoeL, legL, 0.3, swing * limbAmp);
          swingShoeWithLeg(shoeR, legR, 0.3, -swing * limbAmp);

          if (head) {
            head.obj.rotation.set(head.restRot.x, head.restRot.y - swing * 0.08, head.restRot.z);
          }
          if (body) {
            body.obj.rotation.set(body.restRot.x, body.restRot.y + swing * 0.1, body.restRot.z);
          }
          if (antL && antR) {
            antL.obj.rotation.x = antL.restRot.x + Math.sin(phase * 1.4) * 0.2;
            antR.obj.rotation.x = antR.restRot.x - Math.sin(phase * 1.4) * 0.2;
          }
        } else if (state === 'jump' || state === 'joy') {
          mountGroup.position.y =
            baseMountY + (state === 'joy' ? Math.max(0, swing) * 0.12 : 0);
          mountGroup.rotation.z = 0;
          mountGroup.rotation.y = baseForwardRotY;

          swingAroundPivot(armL, 0.3, -1.65, -0.25);
          swingAroundPivot(armR, 0.3, -1.65, 0.25);
          swingAroundPivot(legL, 0.3, -0.45);
          swingAroundPivot(legR, 0.3, 0.35);
          swingShoeWithLeg(shoeL, legL, 0.3, -0.45);
          swingShoeWithLeg(shoeR, legR, 0.3, 0.35);
        } else if (state === 'skate') {
          mountGroup.position.y = baseMountY + Math.sin(phase * 0.7) * 0.024;
          mountGroup.rotation.z = Math.sin(phase * 0.6) * 0.035;
          mountGroup.rotation.y = baseForwardRotY;

          swingAroundPivot(armL, 0.3, 0.2, -0.65);
          swingAroundPivot(armR, 0.3, -0.2, 0.65);
          swingAroundPivot(legL, 0.3, -0.18);
          swingAroundPivot(legR, 0.3, 0.18);
          swingShoeWithLeg(shoeL, legL, 0.3, -0.18);
          swingShoeWithLeg(shoeR, legR, 0.3, 0.18);
        } else if (state === 'slide') {
          mountGroup.position.y = baseMountY;
          mountGroup.rotation.z = 0;
          mountGroup.rotation.y = baseForwardRotY;

          swingAroundPivot(armL, 0.3, 0.4, -0.75);
          swingAroundPivot(armR, 0.3, 0.4, 0.75);
          swingAroundPivot(legL, 0.3, 0.65);
          swingAroundPivot(legR, 0.3, -0.2);
          swingShoeWithLeg(shoeL, legL, 0.3, 0.65);
          swingShoeWithLeg(shoeR, legR, 0.3, -0.2);
        } else if (state === 'wave') {
          mountGroup.position.y = baseMountY + Math.abs(swing) * 0.03;
          mountGroup.rotation.z = 0;
          mountGroup.rotation.y = baseForwardRotY + Math.sin(phase * 0.5) * 0.12;

          swingAroundPivot(armL, 0.3, 0.06, -0.12);
          swingAroundPivot(armR, 0.3, -2.15, 0.35 + Math.sin(phase * 2.2) * 0.25);
          swingAroundPivot(legL, 0.3, 0);
          swingAroundPivot(legR, 0.3, 0);
          swingShoeWithLeg(shoeL, legL, 0.3, 0);
          swingShoeWithLeg(shoeR, legR, 0.3, 0);
        } else if (state === 'dance') {
          mountGroup.position.y = baseMountY + Math.abs(swing) * 0.05;
          mountGroup.rotation.z = Math.sin(phase * 0.5) * 0.07;
          mountGroup.rotation.y = baseForwardRotY + Math.sin(phase * 0.5) * 0.14;

          swingAroundPivot(armL, 0.3, -1.0 + swing * 0.5, -0.35);
          swingAroundPivot(armR, 0.3, -1.0 - swing * 0.5, 0.35);
          swingAroundPivot(legL, 0.3, swing * 0.25);
          swingAroundPivot(legR, 0.3, -swing * 0.25);
          swingShoeWithLeg(shoeL, legL, 0.3, swing * 0.25);
          swingShoeWithLeg(shoeR, legR, 0.3, -swing * 0.25);
        } else {
          // idle
          mountGroup.position.y = baseMountY + (Math.sin(phase * 0.8) * 0.5 + 0.5) * 0.016;
          mountGroup.rotation.z = 0;
          mountGroup.rotation.y = baseForwardRotY + Math.sin(phase * 0.4) * 0.06;

          swingAroundPivot(armL, 0.3, Math.sin(phase * 0.8) * 0.06, -0.1);
          swingAroundPivot(armR, 0.3, -Math.sin(phase * 0.8) * 0.06, 0.1);
          swingAroundPivot(legL, 0.3, 0);
          swingAroundPivot(legR, 0.3, 0);
          swingShoeWithLeg(shoeL, legL, 0.3, 0);
          swingShoeWithLeg(shoeR, legR, 0.3, 0);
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
 * 1) ./models/characters/manifest.json ve ./modeller/karakter/manifest.json yollarından
 *    ("characters", "karakterler", "files", "dosyalar") anahtarlarını okur.
 * 2) .glb dosyasını GLTFLoader ile yükler; bulunamazsa veya hata verirse oyunu durdurmaz,
 *    mevcut kod içi karakteri yedek (fallback) olarak döndürür ve başarısızlık nedenini raporlar.
 */
export async function loadCharacter(
  charId: CharacterId,
  options?: LoadCharacterOptions,
): Promise<CharacterLoadResult> {
  const charMeta = CHARACTERS.find((c) => c.id === charId);
  const charName = charMeta?.name ?? charId;
  const textures = options?.textures ?? getOrCreateSharedTextures();
  const fallbackRig =
    options?.targetRig ?? buildCharacterById(charId, textures);

  const attemptedUrls: string[] = [];

  try {
    const resolution = await resolveCharacterGlbSource(charId, options);
    const { resolved, manifestUrl, diagnostic } = resolution;

    if (!resolved || options?.shouldAbort?.()) {
      return {
        charId,
        charName,
        source: 'procedural_fallback',
        rig: fallbackRig,
        modelUrl: null,
        manifestUrl,
        clipCount: 0,
        reason: diagnostic,
        attemptedUrls,
      };
    }

    const loader = getOrCreateGltfLoader(options?.gltfLoader);
    const activeFetch =
      options?.fetchFn ??
      (typeof globalThis.fetch === 'function' ? globalThis.fetch : undefined);

    const failureReasons: string[] = [];

    for (const candidateUrl of resolved.urls) {
      if (options?.shouldAbort?.()) break;
      attemptedUrls.push(candidateUrl);

      let gltf: GLTF | null = null;
      try {
        if (options?.gltfLoader?.loadAsync && !options?.fetchFn) {
          gltf = await loader.loadAsync!(candidateUrl);
        } else if (activeFetch) {
          const response = await activeFetch(candidateUrl);
          if (!response.ok) {
            failureReasons.push(`HTTP ${response.status} (${candidateUrl})`);
            continue;
          }

          const contentType = response.headers?.get('content-type') ?? '';
          const buffer = await response.arrayBuffer();
          const check = isValidGlbOrGltfBuffer(buffer, contentType);
          if (!check.ok) {
            failureReasons.push(`${check.error} (${candidateUrl})`);
            continue;
          }

          const basePath = candidateUrl.slice(0, candidateUrl.lastIndexOf('/') + 1);
          gltf = await loader.parseAsync(buffer, basePath);
        } else {
          failureReasons.push(`Fetch mevcut değil (${candidateUrl})`);
          continue;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        failureReasons.push(`GLTFLoader hatası (${candidateUrl}): ${msg}`);
        continue;
      }

      if (!gltf || !gltf.scene || options?.shouldAbort?.()) {
        if (gltf?.scene) disposeObjectTree(gltf.scene);
        failureReasons.push(`Boş GLTF sahnesi (${candidateUrl})`);
        continue;
      }

      try {
        const controller = attachGlbToCharacterRig(
          fallbackRig,
          gltf.scene,
          gltf.animations ?? [],
          candidateUrl,
          {
            ...resolved.configOverrides,
            ...options?.normalization,
          },
        );

        return {
          charId,
          charName,
          source: 'glb',
          rig: fallbackRig,
          modelUrl: candidateUrl,
          manifestUrl,
          clipCount: controller.clipCount,
          reason: `${charName}: ${candidateUrl} yüklendi`,
          attemptedUrls,
        };
      } catch (err) {
        disposeObjectTree(gltf.scene);
        const msg = err instanceof Error ? err.message : String(err);
        failureReasons.push(`Normalize hatası (${candidateUrl}): ${msg}`);
      }
    }

    return {
      charId,
      charName,
      source: 'procedural_fallback',
      rig: fallbackRig,
      modelUrl: null,
      manifestUrl,
      clipCount: 0,
      reason:
        failureReasons.length > 0
          ? failureReasons.join(' | ')
          : diagnostic,
      attemptedUrls,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      charId,
      charName,
      source: 'procedural_fallback',
      rig: fallbackRig,
      modelUrl: null,
      manifestUrl: null,
      clipCount: 0,
      reason: `Beklenmeyen yükleme hatası: ${msg}`,
      attemptedUrls,
    };
  }
}

export function clearCharacterLoaderCaches(): void {
  cachedManifestLookupPromise = null;
}
