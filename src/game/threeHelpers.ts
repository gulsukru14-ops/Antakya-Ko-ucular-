import * as THREE from 'three';
import type { OutfitId, SkateboardSkinId } from './types';
import type { ProceduralTexturePack } from './textures';

export type CharacterAnimationState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'slide'
  | 'skate'
  | 'joy'
  | 'dance'
  | 'wave';

export interface ExternalCharacterController {
  readonly active: boolean;
  readonly sourceUrl: string;
  readonly clipCount: number;
  readonly mountGroup: THREE.Group;
  update: (
    dt: number,
    state: CharacterAnimationState,
    timeScale?: number,
  ) => void;
  dispose: () => void;
}

export interface CharacterRig {
  root: THREE.Group;
  visual: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  leftAntenna?: THREE.Group;
  rightAntenna?: THREE.Group;
  auraMesh: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  magnetRing: THREE.Mesh;
  skateboard: THREE.Group;
  skateboardWheels: THREE.Mesh[];
  externalModel?: ExternalCharacterController;
  applyOutfit: (outfitId: OutfitId) => void;
  applySkateboardSkin: (skinId: SkateboardSkinId) => void;
}

export function normalizeBoxUVs(
  geo: THREE.BufferGeometry,
  mapTopToUpperColor = false,
): void {
  geo.computeBoundingBox();
  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }
  const box = geo.boundingBox;
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  let uv = geo.attributes.uv;
  if (!box || !pos || !norm) return;
  if (!uv) {
    uv = new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2);
    geo.setAttribute('uv', uv);
  }
  const sx = Math.max(0.0001, box.max.x - box.min.x);
  const sy = Math.max(0.0001, box.max.y - box.min.y);
  const sz = Math.max(0.0001, box.max.z - box.min.z);

  for (let i = 0; i < pos.count; i++) {
    const x = (pos.getX(i) - box.min.x) / sx;
    const y = (pos.getY(i) - box.min.y) / sy;
    const z = (pos.getZ(i) - box.min.z) / sz;
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);
    const ax = Math.abs(nx);
    const ay = Math.abs(ny);
    const az = Math.abs(nz);

    let u = x;
    let v = y;
    if (ax >= ay && ax >= az) {
      u = nx >= 0 ? 1 - z : z;
      v = y;
    } else if (ay >= ax && ay >= az) {
      u = x;
      v = mapTopToUpperColor ? (ny >= 0 ? 0.88 : 0.12) : z;
    } else {
      u = nz >= 0 ? x : 1 - x;
      v = y;
    }
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
}

export function createBeveledBoxGeo(bevel = 0.07): THREE.ExtrudeGeometry {
  const s = 0.5 - bevel;
  const shape = new THREE.Shape();
  shape.moveTo(-s, -s);
  shape.lineTo(s, -s);
  shape.lineTo(s, s);
  shape.lineTo(-s, s);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1 - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geo.center();
  normalizeBoxUVs(geo, false);
  return geo;
}

export function createDolmusHullGeo(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-2.12, 0.28);
  shape.lineTo(2.1, 0.28);
  shape.quadraticCurveTo(2.24, 0.3, 2.24, 0.62);
  shape.lineTo(2.14, 1.15);
  shape.quadraticCurveTo(2.02, 1.88, 1.48, 2.08);
  shape.quadraticCurveTo(0.2, 2.16, -1.78, 2.08);
  shape.quadraticCurveTo(-2.14, 2.04, -2.16, 1.52);
  shape.lineTo(-2.18, 0.45);
  shape.quadraticCurveTo(-2.18, 0.28, -2.12, 0.28);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.1,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.center();
  geo.rotateY(-Math.PI / 2);
  normalizeBoxUVs(geo, true);
  return geo;
}

export const SHARED_GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  roundedBox: createBeveledBoxGeo(0.07),
  dolmusHull: createDolmusHullGeo(),
  cylinder: new THREE.CylinderGeometry(1, 1, 1, 18),
  octaCylinder: new THREE.CylinderGeometry(1, 1, 1, 8),
  capsule: new THREE.CapsuleGeometry(0.5, 1.0, 6, 14),
  sphere: new THREE.SphereGeometry(1, 20, 14),
  icosahedron: new THREE.IcosahedronGeometry(1, 1),
  hemiSphere: new THREE.SphereGeometry(
    1,
    18,
    12,
    0,
    Math.PI * 2,
    0,
    Math.PI / 2,
  ),
  facePatch: new THREE.SphereGeometry(
    1.022,
    18,
    14,
    1.5 * Math.PI - 0.52,
    1.04,
    0.96,
    1.48,
  ),
  torus: new THREE.TorusGeometry(1, 0.14, 10, 24),
  cone: new THREE.ConeGeometry(1, 1, 16),
  pyramidRoof: new THREE.ConeGeometry(1, 1, 4),
  circle: new THREE.CircleGeometry(1, 24),
  plane: new THREE.PlaneGeometry(1, 1),
};

const SHARED_COLOR_MATS = new Map<string, THREE.MeshStandardMaterial>();
const SHARED_BASIC_MATS = new Map<string, THREE.MeshBasicMaterial>();
const SHARED_TEX_MATS = new WeakMap<
  ProceduralTexturePack,
  Map<string, THREE.MeshStandardMaterial>
>();

export function makeMat(
  color: number,
  roughness = 0.6,
  metalness = 0.1,
  extra?: Partial<THREE.MeshStandardMaterialParameters>,
): THREE.MeshStandardMaterial {
  const key = `${color}|${roughness}|${metalness}|${extra?.emissive ?? ''}|${extra?.emissiveIntensity ?? ''}|${extra?.transparent ?? ''}|${extra?.opacity ?? ''}|${extra?.side ?? ''}|${extra?.depthWrite ?? ''}`;
  let cached = SHARED_COLOR_MATS.get(key);
  if (!cached) {
    cached = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      ...extra,
    });
    SHARED_COLOR_MATS.set(key, cached);
  }
  return cached;
}

export function getBasicMat(
  color: number,
  transparent = false,
  opacity = 1,
): THREE.MeshBasicMaterial {
  const key = `${color}|${transparent}|${opacity}`;
  let cached = SHARED_BASIC_MATS.get(key);
  if (!cached) {
    cached = new THREE.MeshBasicMaterial({ color, transparent, opacity });
    SHARED_BASIC_MATS.set(key, cached);
  }
  return cached;
}

export function getTexMat(
  textures: ProceduralTexturePack,
  key: string,
  factory: () => THREE.MeshStandardMaterial,
): THREE.MeshStandardMaterial {
  let map = SHARED_TEX_MATS.get(textures);
  if (!map) {
    map = new Map();
    SHARED_TEX_MATS.set(textures, map);
  }
  let cached = map.get(key);
  if (!cached) {
    cached = factory();
    map.set(key, cached);
  }
  return cached;
}

export function enableShadows(obj: THREE.Object3D, cast = true, receive = true): void {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

export const OUTFIT_ACCENT_STYLES: Record<
  Exclude<OutfitId, 'holiday_knit'>,
  { accent: number; scarf: number }
> = {
  winter_parka: { accent: 0x38bdf8, scarf: 0xbae6fd },
  street_track: { accent: 0x2dd4bf, scarf: 0x06b6d4 },
  royal_gold: { accent: 0xfacc15, scarf: 0xf59e0b },
  antakya_velvet: { accent: 0xfb7185, scarf: 0xfef3c7 },
  harbiye_emerald: { accent: 0x34d399, scarf: 0xa7f3d0 },
  iskenderun_navy: { accent: 0x0ea5e9, scarf: 0xf8fafc },
  kunefe_amber: { accent: 0xfb923c, scarf: 0xfde047 },
  amanos_carbon: { accent: 0xef4444, scarf: 0xf87171 },
  snow_crystal: { accent: 0x7dd3fc, scarf: 0xf0f9ff },
  asi_sunset: { accent: 0xf43f5e, scarf: 0xfcd34d },
  midnight_neon: { accent: 0xc084fc, scarf: 0xfacc15 },
};

export function buildSkateboardModel(textures: ProceduralTexturePack): {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  applySkin: (skinId: SkateboardSkinId) => void;
} {
  const group = new THREE.Group();
  const deckMat = new THREE.MeshStandardMaterial({
    map: textures.skateboardDeckTextures.classic,
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.14,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x9b30ff,
    roughness: 0.25,
    metalness: 0.35,
    emissive: 0x7e22ce,
    emissiveIntensity: 0.65,
  });
  const truckMat = makeMat(0xcbd5e1, 0.24, 0.86);
  const wheelMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.26,
    metalness: 0.18,
    emissive: 0x0284c7,
    emissiveIntensity: 0.48,
  });
  const hubMat = makeMat(0x1e1b4b, 0.35, 0.5);

  const deckCenter = new THREE.Mesh(SHARED_GEO.roundedBox, deckMat);
  deckCenter.scale.set(0.42, 0.036, 0.94);
  deckCenter.position.set(0, 0.105, 0);
  group.add(deckCenter);

  const nose = new THREE.Mesh(SHARED_GEO.roundedBox, deckMat);
  nose.scale.set(0.4, 0.034, 0.24);
  nose.position.set(0, 0.138, -0.54);
  nose.rotation.x = 0.32;
  group.add(nose);

  const tail = new THREE.Mesh(SHARED_GEO.roundedBox, deckMat);
  tail.scale.set(0.4, 0.034, 0.24);
  tail.position.set(0, 0.138, 0.54);
  tail.rotation.x = -0.32;
  group.add(tail);

  for (const sx of [-0.195, 0.195]) {
    const rail = new THREE.Mesh(SHARED_GEO.box, railMat);
    rail.scale.set(0.028, 0.022, 0.9);
    rail.position.set(sx, 0.092, 0);
    group.add(rail);
  }

  const wheels: THREE.Mesh[] = [];
  for (const tz of [-0.34, 0.34]) {
    const baseplate = new THREE.Mesh(SHARED_GEO.box, truckMat);
    baseplate.scale.set(0.16, 0.024, 0.12);
    baseplate.position.set(0, 0.078, tz);
    group.add(baseplate);

    const axle = new THREE.Mesh(SHARED_GEO.cylinder, truckMat);
    axle.rotation.z = Math.PI / 2;
    axle.scale.set(0.022, 0.42, 0.022);
    axle.position.set(0, 0.056, tz);
    group.add(axle);

    for (const wx of [-0.19, 0.19]) {
      const wheel = new THREE.Mesh(SHARED_GEO.cylinder, wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.scale.set(0.054, 0.052, 0.054);
      wheel.position.set(wx, 0.056, tz);
      group.add(wheel);

      const hub = new THREE.Mesh(SHARED_GEO.cylinder, hubMat);
      hub.rotation.z = Math.PI / 2;
      hub.scale.set(0.028, 0.056, 0.028);
      hub.position.set(wx, 0.056, tz);
      group.add(hub);

      wheels.push(wheel);
    }
  }

  enableShadows(group, true, false);

  const SKATEBOARD_VISUALS: Record<
    SkateboardSkinId,
    { rail: number; railEmissive: number; wheel: number; wheelEmissive: number }
  > = {
    classic: { rail: 0x9b30ff, railEmissive: 0x7e22ce, wheel: 0x38bdf8, wheelEmissive: 0x0284c7 },
    flame: { rail: 0xf97316, railEmissive: 0xea580c, wheel: 0xfacc15, wheelEmissive: 0xd97706 },
    frost: { rail: 0x38bdf8, railEmissive: 0x0284c7, wheel: 0xe0f2fe, wheelEmissive: 0x38bdf8 },
    royal: { rail: 0xfacc15, railEmissive: 0xca8a04, wheel: 0xa855f7, wheelEmissive: 0x7e22ce },
    emerald_dash: { rail: 0x34d399, railEmissive: 0x059669, wheel: 0xa7f3d0, wheelEmissive: 0x10b981 },
    sunset_wave: { rail: 0xfb7185, railEmissive: 0xe11d48, wheel: 0xfde047, wheelEmissive: 0xf59e0b },
    neon_cyber: { rail: 0xe879f9, railEmissive: 0xc026d3, wheel: 0x22d3ee, wheelEmissive: 0x0891b2 },
    copper_kunefe: { rail: 0xfbbf24, railEmissive: 0xd97706, wheel: 0xf97316, wheelEmissive: 0xc2410c },
    marine_turbo: { rail: 0x0ea5e9, railEmissive: 0x0369a1, wheel: 0xf8fafc, wheelEmissive: 0x38bdf8 },
    crimson_hawk: { rail: 0xef4444, railEmissive: 0xb91c1c, wheel: 0xfca5a5, wheelEmissive: 0xdc2626 },
    obsidian_pro: { rail: 0xe2e8f0, railEmissive: 0x64748b, wheel: 0x94a3b8, wheelEmissive: 0x475569 },
    hatay_legend: { rail: 0xfde047, railEmissive: 0xeab308, wheel: 0xc084fc, wheelEmissive: 0x9333ea },
  };

  const applySkin = (skinId: SkateboardSkinId) => {
    deckMat.map = textures.skateboardDeckTextures[skinId] ?? textures.skateboardDeckTex;
    deckMat.needsUpdate = true;

    const vis = SKATEBOARD_VISUALS[skinId] ?? SKATEBOARD_VISUALS.classic;
    railMat.color.setHex(vis.rail);
    railMat.emissive.setHex(vis.railEmissive);
    wheelMat.color.setHex(vis.wheel);
    wheelMat.emissive.setHex(vis.wheelEmissive);
  };

  return { group, wheels, applySkin };
}

export function smoothLatheSeamNormals(
  geo: THREE.BufferGeometry,
  radialSegments: number,
  heightSegments: number,
): void {
  geo.computeVertexNormals();
  const norm = geo.attributes.normal;
  if (!norm) return;
  const stride = heightSegments + 1;
  for (let iy = 0; iy < stride; iy++) {
    const i0 = iy;
    const i1 = radialSegments * stride + iy;
    if (i1 >= norm.count) continue;
    const nx = norm.getX(i0) + norm.getX(i1);
    const ny = norm.getY(i0) + norm.getY(i1);
    const nz = norm.getZ(i0) + norm.getZ(i1);
    const len = Math.hypot(nx, ny, nz) || 1;
    norm.setXYZ(i0, nx / len, ny / len, nz / len);
    norm.setXYZ(i1, nx / len, ny / len, nz / len);
  }
  norm.needsUpdate = true;
}

export function createVariableTubeGeo(
  curve: THREE.Curve<THREE.Vector3>,
  tubularSegments: number,
  radialSegments: number,
  radiusAt: (t: number, theta: number) => number,
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radialSegments; j++) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const r = Math.max(0.001, radiusAt(t, theta));
      const sin = Math.sin(theta);
      const cos = -Math.cos(theta);
      const vx = p.x + r * (cos * N.x + sin * B.x);
      const vy = p.y + r * (cos * N.y + sin * B.y);
      const vz = p.z + r * (cos * N.z + sin * B.z);
      positions.push(vx, vy, vz);
      uvs.push(u, t);
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * (radialSegments + 1) + j;
      const b = (i + 1) * (radialSegments + 1) + j;
      const c = (i + 1) * (radialSegments + 1) + (j + 1);
      const d = i * (radialSegments + 1) + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function mergeBufferGeos(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map((p) => {
    const g = p.index ? p.toNonIndexed() : p.clone();
    if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    const count = g.attributes.position.count;
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
    }
    return g;
  });

  let totalVerts = 0;
  for (const g of normalized) {
    totalVerts += g.attributes.position.count;
  }

  const posArr = new Float32Array(totalVerts * 3);
  const normArr = new Float32Array(totalVerts * 3);
  const uvArr = new Float32Array(totalVerts * 2);

  let vOffset = 0;
  for (const g of normalized) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    const count = pos.count;
    for (let i = 0; i < count; i++) {
      const vi = (vOffset + i) * 3;
      const ui = (vOffset + i) * 2;
      posArr[vi] = pos.getX(i);
      posArr[vi + 1] = pos.getY(i);
      posArr[vi + 2] = pos.getZ(i);
      normArr[vi] = norm.getX(i);
      normArr[vi + 1] = norm.getY(i);
      normArr[vi + 2] = norm.getZ(i);
      uvArr[ui] = uv.getX(i);
      uvArr[ui + 1] = uv.getY(i);
    }
    vOffset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
  return merged;
}

function createSculptedTorsoGeo(female: boolean): THREE.BufferGeometry {
  const profile: [number, number][] = female
    ? [
        [0.015, -0.028],
        [0.168, -0.018],
        [0.184, 0.025],
        [0.146, 0.105],
        [0.138, 0.175],
        [0.162, 0.27],
        [0.194, 0.365],
        [0.198, 0.448],
        [0.176, 0.515],
        [0.118, 0.564],
        [0.084, 0.592],
        [0.015, 0.596],
      ]
    : [
        [0.015, -0.028],
        [0.174, -0.018],
        [0.184, 0.025],
        [0.194, 0.115],
        [0.214, 0.235],
        [0.24, 0.355],
        [0.252, 0.452],
        [0.222, 0.52],
        [0.148, 0.57],
        [0.102, 0.594],
        [0.015, 0.598],
      ];

  const radialSegments = 28;
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);

    const t = THREE.MathUtils.clamp(y / 0.59, 0, 1);
    const widthScale = female
      ? THREE.MathUtils.lerp(1.06, 0.99, t)
      : THREE.MathUtils.lerp(1.0, 1.12, t);
    const depthScale = female ? 0.78 : 0.79;

    x *= widthScale;
    z *= depthScale;

    if (z < 0) {
      const frontAmt = Math.min(1, Math.abs(z) / 0.14);
      if (female) {
        const bustY = Math.exp(-Math.pow((t - 0.54) / 0.15, 2));
        const twinBust = Math.exp(-Math.pow((Math.abs(x) - 0.068) / 0.062, 2));
        const chestBase = Math.exp(-Math.pow((t - 0.58) / 0.24, 2));
        z -= (chestBase * 0.022 + bustY * twinBust * 0.042) * frontAmt;
      } else {
        const upperChestPlate =
          Math.exp(-Math.pow((t - 0.66) / 0.22, 2)) *
          Math.exp(-Math.pow(x / 0.19, 4));
        z -= upperChestPlate * 0.02 * frontAmt;
      }
    } else {
      const backCurve = Math.exp(-Math.pow((t - 0.64) / 0.24, 2));
      const backAmt = Math.min(1, z / 0.14);
      z += backCurve * (female ? 0.018 : 0.022) * backAmt;
      const lumbar = Math.exp(-Math.pow((t - 0.26) / 0.14, 2)) * (female ? 0.022 : 0.004);
      z -= lumbar * backAmt;
    }

    const waistCincher =
      Math.exp(-Math.pow((t - 0.24) / 0.14, 2)) * (female ? 0.14 : 0.012);
    x *= 1 - waistCincher;

    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  smoothLatheSeamNormals(geo, radialSegments, profile.length - 1);
  return geo;
}

function createSculptedPelvisGeo(female: boolean): THREE.BufferGeometry {
  const profile: [number, number][] = female
    ? [
        [0.015, -0.105],
        [0.168, -0.082],
        [0.204, -0.022],
        [0.188, 0.038],
        [0.15, 0.082],
        [0.015, 0.09],
      ]
    : [
        [0.015, -0.102],
        [0.156, -0.08],
        [0.17, -0.022],
        [0.172, 0.038],
        [0.168, 0.082],
        [0.015, 0.09],
      ];
  const radialSegments = 24;
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * (female ? 1.12 : 0.96);
    const y = pos.getY(i);
    let z = pos.getZ(i) * (female ? 0.84 : 0.78);
    if (z > 0) {
      const gluteEnv = Math.exp(-Math.pow((y + 0.025) / 0.06, 2));
      z += gluteEnv * (female ? 0.026 : 0.008) * Math.min(1, z / 0.12);
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  smoothLatheSeamNormals(geo, radialSegments, profile.length - 1);
  return geo;
}

export function createSculptedLimbSegmentGeo(
  profile: [number, number][],
  radialSegments = 20,
  scaleX = 1,
  scaleZ = 1,
  calfBulgeZ = 0,
): THREE.BufferGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * scaleX;
    const y = pos.getY(i);
    let z = pos.getZ(i) * scaleZ;
    if (calfBulgeZ !== 0 && z > 0) {
      const calfEnv = Math.exp(-Math.pow((y + 0.145) / 0.09, 2));
      z += calfEnv * calfBulgeZ;
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  smoothLatheSeamNormals(geo, radialSegments, profile.length - 1);
  return geo;
}

function createSculptedHandGeo(side: -1 | 1, female = false): THREE.BufferGeometry {
  const s = female ? 0.9 : 1.02;
  const parts: THREE.BufferGeometry[] = [];

  const addPart = (
    geo: THREE.BufferGeometry,
    sx: number,
    sy: number,
    sz: number,
    rx: number,
    ry: number,
    rz: number,
    px: number,
    py: number,
    pz: number,
  ) => {
    geo.scale(sx * s, sy * s, sz * s);
    if (rx) geo.rotateX(rx);
    if (ry) geo.rotateY(ry);
    if (rz) geo.rotateZ(rz);
    geo.translate(px * s, py * s, pz * s);
    parts.push(geo);
  };

  addPart(new THREE.SphereGeometry(0.036, 14, 12), 0.68, 1.08, 1.02, 0, 0, 0, 0, -0.036, -0.002);
  addPart(
    new THREE.CapsuleGeometry(0.017, 0.042, 6, 10),
    0.72,
    0.95,
    1.0,
    Math.PI / 2,
    0,
    0,
    0,
    -0.066,
    -0.004,
  );
  addPart(
    new THREE.SphereGeometry(0.019, 10, 8),
    0.78,
    1.15,
    1.05,
    0.45,
    0,
    side * 0.25,
    -side * 0.012,
    -0.036,
    -0.024,
  );
  addPart(
    new THREE.CapsuleGeometry(0.0115, 0.026, 6, 8),
    1,
    1,
    1,
    0.72,
    0,
    side * 0.35,
    -side * 0.018,
    -0.056,
    -0.042,
  );

  const fingers = [
    { z: -0.027, len: 0.036, rad: 0.0098, yOff: -0.088 },
    { z: -0.009, len: 0.041, rad: 0.0102, yOff: -0.091 },
    { z: 0.009, len: 0.037, rad: 0.0095, yOff: -0.089 },
    { z: 0.026, len: 0.028, rad: 0.0085, yOff: -0.083 },
  ];
  for (const f of fingers) {
    addPart(
      new THREE.CapsuleGeometry(f.rad, f.len * 0.56, 5, 8),
      1,
      1,
      1,
      0,
      0,
      -side * 0.18,
      -side * 0.004,
      f.yOff + 0.011,
      f.z,
    );
    addPart(
      new THREE.CapsuleGeometry(f.rad * 0.9, f.len * 0.44, 5, 8),
      1,
      1,
      1,
      0,
      0,
      -side * 0.58,
      -side * 0.015,
      f.yOff - 0.012,
      f.z,
    );
  }

  const merged = mergeBufferGeos(parts);
  merged.computeVertexNormals();
  return merged;
}

function createSculptedNoseGeo(female: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const bridge = new THREE.CapsuleGeometry(female ? 0.0105 : 0.0125, 0.028, 6, 10);
  bridge.scale(0.88, 1.0, 1.05);
  bridge.rotateX(-0.28);
  bridge.translate(0, 0.008, -0.005);
  parts.push(bridge);

  const tip = new THREE.SphereGeometry(female ? 0.0145 : 0.0165, 12, 10);
  tip.scale(1.02, 0.88, 1.12);
  tip.translate(0, -0.008, -0.015);
  parts.push(tip);

  for (const s of [-1, 1] as const) {
    const nostril = new THREE.SphereGeometry(female ? 0.0092 : 0.0108, 10, 8);
    nostril.scale(0.95, 0.78, 0.92);
    nostril.translate(s * (female ? 0.0115 : 0.013), -0.011, -0.007);
    parts.push(nostril);
  }
  const merged = mergeBufferGeos(parts);
  merged.computeVertexNormals();
  return merged;
}

function createSculptedEarGeo(side: -1 | 1): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const lobe = new THREE.SphereGeometry(0.025, 12, 10);
  lobe.scale(0.54, 1.38, 0.85);
  parts.push(lobe);

  const helix = new THREE.TorusGeometry(0.022, 0.007, 8, 14, Math.PI * 1.35);
  helix.rotateY(Math.PI / 2);
  helix.rotateX(-0.35);
  helix.scale(0.85, 1.28, 0.9);
  helix.translate(side * 0.003, 0.003, 0.002);
  parts.push(helix);

  const merged = mergeBufferGeos(parts);
  merged.computeVertexNormals();
  return merged;
}

function createSculptedSneakerGeo(isSole: boolean): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  if (isSole) {
    shape.moveTo(-0.188, -0.444);
    shape.quadraticCurveTo(-0.194, -0.464, -0.15, -0.465);
    shape.lineTo(0.074, -0.465);
    shape.quadraticCurveTo(0.095, -0.462, 0.092, -0.436);
    shape.lineTo(0.082, -0.415);
    shape.lineTo(-0.178, -0.415);
    shape.quadraticCurveTo(-0.188, -0.422, -0.188, -0.444);
  } else {
    shape.moveTo(-0.18, -0.418);
    shape.quadraticCurveTo(-0.184, -0.372, -0.126, -0.362);
    shape.quadraticCurveTo(-0.075, -0.348, -0.032, -0.3);
    shape.quadraticCurveTo(-0.008, -0.28, 0.022, -0.288);
    shape.lineTo(0.072, -0.308);
    shape.quadraticCurveTo(0.092, -0.362, 0.082, -0.418);
    shape.closePath();
  }

  const width = isSole ? 0.136 : 0.122;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: isSole ? 0.016 : 0.02,
    bevelSize: isSole ? 0.012 : 0.014,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
  normalizeBoxUVs(geo, false);
  return geo;
}

function createSculptedHeadGeo(female: boolean): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.194, 30, 24);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const ny = y / 0.194;
    const nx = x / 0.194;
    const nz = z / 0.194;

    y *= female ? 1.13 : 1.12;
    x *= female ? 0.95 : 1.04;

    if (ny < 0.08) {
      const jawFactor = Math.min(1, (0.08 - ny) / 1.08);
      x *= 1 - jawFactor * (female ? 0.32 : 0.085);
      if (!female && ny < -0.18 && ny > -0.82) {
        const jawAngle = Math.exp(-Math.pow((ny + 0.48) / 0.24, 2));
        x *= 1 + jawAngle * 0.09;
      }
      if (nz < 0) {
        z -= Math.pow(jawFactor, 1.45) * (female ? 0.011 : 0.022);
      } else {
        z *= 1 - jawFactor * 0.28;
      }
    }

    if (nz < -0.2) {
      const cheekMask =
        Math.exp(-Math.pow((Math.abs(nx) - 0.48) / 0.26, 2)) *
        Math.exp(-Math.pow((ny + 0.15) / 0.24, 2));
      z -= cheekMask * (female ? 0.016 : 0.003);

      const eyeSocketMask =
        Math.exp(-Math.pow((Math.abs(nx) - 0.36) / 0.22, 2)) *
        Math.exp(-Math.pow((ny - 0.1) / 0.18, 2));
      z += eyeSocketMask * 0.015;

      const browMask =
        Math.exp(-Math.pow((ny - 0.32) / 0.14, 2)) *
        Math.exp(-Math.pow(nx / 0.65, 2));
      z -= browMask * (female ? 0.005 : 0.018);
    }

    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createSculptedBeardGeo(goateeOnly = false): THREE.BufferGeometry {
  const geo = createSculptedHeadGeo(false);
  const pos = geo.attributes.position;
  const idx = geo.index;
  const keepIndices: number[] = [];

  const isBeardVertex = (i: number) => {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const inJawBand = goateeOnly
      ? Math.abs(x) < 0.09 && y < -0.055 && y > -0.225 && z < -0.04
      : y < -0.012 && y > -0.225 && z < 0.055;
    const inMouthWindow =
      Math.abs(x) < 0.052 && y > -0.095 && y < -0.025 && z < -0.14;
    const aboveCheekLine =
      !goateeOnly && y > -0.038 + Math.abs(x) * 0.22 && z < -0.06;
    return inJawBand && !inMouthWindow && !aboveCheekLine;
  };

  for (let i = 0; i < pos.count; i++) {
    const nx = pos.getX(i);
    const ny = pos.getY(i);
    const nz = pos.getZ(i);
    const len = Math.hypot(nx, ny, nz) || 1;
    pos.setXYZ(i, nx + (nx / len) * 0.0065, ny + (ny / len) * 0.0045, nz + (nz / len) * 0.0065);
  }

  if (idx) {
    for (let t = 0; t < idx.count; t += 3) {
      const a = idx.getX(t);
      const b = idx.getX(t + 1);
      const c = idx.getX(t + 2);
      if (isBeardVertex(a) && isBeardVertex(b) && isBeardVertex(c)) {
        keepIndices.push(a, b, c);
      }
    }
    geo.setIndex(keepIndices);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createSculptedHairCrownGeo(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.207, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.74);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    y *= 1.11;
    x *= 1.01;

    if (z < 0.02) {
      const frontWeight = THREE.MathUtils.clamp((-z + 0.02) / 0.21, 0, 1);
      const sidePartDip = Math.exp(-Math.pow((x - 0.055) / 0.075, 2)) * 0.026;
      const minFrontY = THREE.MathUtils.lerp(0.015, 0.088 - sidePartDip, frontWeight);
      if (y < minFrontY) {
        y = minFrontY;
      }
      z -= frontWeight * 0.006;
    } else {
      z += 0.013;
    }

    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createSculptedCapeGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.14, 0.56);
  shape.lineTo(0.14, 0.56);
  shape.quadraticCurveTo(0.24, 0.34, 0.29, 0.04);
  shape.quadraticCurveTo(0, -0.01, -0.29, 0.04);
  shape.quadraticCurveTo(-0.24, 0.34, -0.14, 0.56);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 8,
  });
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    const drop = 1 - THREE.MathUtils.clamp(y / 0.56, 0, 1);
    z += 0.125 + drop * 0.085 + Math.cos(x * 11) * drop * 0.018;
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createSculptedVestOrHoodiePocketGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.085, 0.052);
  shape.lineTo(0.085, 0.052);
  shape.quadraticCurveTo(0.125, -0.01, 0.105, -0.055);
  shape.lineTo(-0.105, -0.055);
  shape.quadraticCurveTo(-0.125, -0.01, -0.085, 0.052);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i) + x * x * 1.4;
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createSculptedBeetleShellGeo(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.32, 26, 20, 0, Math.PI, 0, Math.PI);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * 1.04;
    const y = pos.getY(i) * 1.28;
    let z = pos.getZ(i) * 0.86;
    const seamPinch = Math.exp(-Math.pow(x / 0.022, 2)) * 0.016;
    z = Math.max(0, z - seamPinch);
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createSculptedBeetleBodyGeo(): THREE.BufferGeometry {
  const profile: [number, number][] = [
    [0.02, -0.085],
    [0.195, -0.06],
    [0.255, 0.04],
    [0.245, 0.22],
    [0.23, 0.4],
    [0.185, 0.54],
    [0.125, 0.6],
    [0.02, 0.605],
  ];
  const radialSegments = 22;
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) * 1.05;
    const y = pos.getY(i);
    const z = pos.getZ(i) * 0.84;
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  smoothLatheSeamNormals(geo, radialSegments, profile.length - 1);
  return geo;
}

let SCULPTED_CHAR_GEO: {
  torsoMale: THREE.BufferGeometry;
  torsoFemale: THREE.BufferGeometry;
  pelvisMale: THREE.BufferGeometry;
  pelvisFemale: THREE.BufferGeometry;
  upperArmMale: THREE.BufferGeometry;
  upperArmFemale: THREE.BufferGeometry;
  forearmMale: THREE.BufferGeometry;
  forearmFemale: THREE.BufferGeometry;
  handLeft: THREE.BufferGeometry;
  handRight: THREE.BufferGeometry;
  handLeftMale: THREE.BufferGeometry;
  handRightMale: THREE.BufferGeometry;
  handLeftFemale: THREE.BufferGeometry;
  handRightFemale: THREE.BufferGeometry;
  thighMale: THREE.BufferGeometry;
  thighFemale: THREE.BufferGeometry;
  shinMale: THREE.BufferGeometry;
  shinFemale: THREE.BufferGeometry;
  sneakerUpper: THREE.BufferGeometry;
  sneakerSole: THREE.BufferGeometry;
  headMale: THREE.BufferGeometry;
  headFemale: THREE.BufferGeometry;
  neckMale: THREE.BufferGeometry;
  neckFemale: THREE.BufferGeometry;
  noseMale: THREE.BufferGeometry;
  noseFemale: THREE.BufferGeometry;
  earLeft: THREE.BufferGeometry;
  earRight: THREE.BufferGeometry;
  smileArc: THREE.BufferGeometry;
  upperLipMale: THREE.BufferGeometry;
  upperLipFemale: THREE.BufferGeometry;
  lowerLip: THREE.BufferGeometry;
  mouthLine: THREE.BufferGeometry;
  eyelidUpper: THREE.BufferGeometry;
  eyebrowArc: THREE.BufferGeometry;
  lashArc: THREE.BufferGeometry;
  hairCrown: THREE.BufferGeometry;
  hairQuiffMale: THREE.BufferGeometry;
  hairSideburnL: THREE.BufferGeometry;
  hairSideburnR: THREE.BufferGeometry;
  hairBangsFemale: THREE.BufferGeometry;
  ponytail: THREE.BufferGeometry;
  longHairLockL: THREE.BufferGeometry;
  longHairLockR: THREE.BufferGeometry;
  longHairBack: THREE.BufferGeometry;
  wavyBobLockL: THREE.BufferGeometry;
  wavyBobLockR: THREE.BufferGeometry;
  wavyBobBack: THREE.BufferGeometry;
  santaCone: THREE.BufferGeometry;
  beanieDome: THREE.BufferGeometry;
  driverBrim: THREE.BufferGeometry;
  neonVisor: THREE.BufferGeometry;
  hoodCowl: THREE.BufferGeometry;
  scarfTail: THREE.BufferGeometry;
  hoodiePocket: THREE.BufferGeometry;
  royalCape: THREE.BufferGeometry;
  beardShell: THREE.BufferGeometry;
  goateeShell: THREE.BufferGeometry;
  mustache: THREE.BufferGeometry;
  glassesFrame: THREE.BufferGeometry;
  headphonesBand: THREE.BufferGeometry;
  beetleBody: THREE.BufferGeometry;
  beetleShell: THREE.BufferGeometry;
  beetleAntennaL: THREE.BufferGeometry;
  beetleAntennaR: THREE.BufferGeometry;
  beetleUpperArm: THREE.BufferGeometry;
  beetleForearm: THREE.BufferGeometry;
  beetleThigh: THREE.BufferGeometry;
  beetleShin: THREE.BufferGeometry;
} | null = null;

export function getSculptedCharGeo() {
  if (SCULPTED_CHAR_GEO) return SCULPTED_CHAR_GEO;

  const ponytailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.27, 0.18),
    new THREE.Vector3(0, 0.25, 0.285),
    new THREE.Vector3(0.012, 0.12, 0.335),
    new THREE.Vector3(0.025, -0.06, 0.305),
    new THREE.Vector3(0.032, -0.2, 0.265),
  ]);
  const ponytail = createVariableTubeGeo(ponytailCurve, 18, 14, (t, theta) => {
    const profile = Math.sin(t * Math.PI) * 0.064 + (1 - t) * 0.036;
    return profile * (1 + 0.18 * Math.cos(theta * 2));
  });

  const makeSideLock = (side: -1 | 1, shortBob = false) =>
    createVariableTubeGeo(
      new THREE.CatmullRomCurve3(
        shortBob
          ? [
              new THREE.Vector3(side * 0.17, 0.29, 0.01),
              new THREE.Vector3(side * 0.205, 0.16, 0.01),
              new THREE.Vector3(side * 0.19, 0.04, -0.018),
              new THREE.Vector3(side * 0.155, -0.035, -0.045),
            ]
          : [
              new THREE.Vector3(side * 0.172, 0.29, 0.015),
              new THREE.Vector3(side * 0.205, 0.15, 0.018),
              new THREE.Vector3(side * 0.192, -0.01, 0.008),
              new THREE.Vector3(side * 0.162, -0.17, -0.028),
            ],
      ),
      16,
      12,
      (t, theta) => {
        const w = (shortBob ? 0.048 : 0.052) * Math.sin((1 - t * 0.65) * Math.PI * 0.5) + 0.016;
        return w * (1 + 0.22 * Math.abs(Math.sin(theta)));
      },
    );

  const longHairBack = createVariableTubeGeo(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.26, 0.145),
      new THREE.Vector3(0, 0.11, 0.215),
      new THREE.Vector3(0, -0.07, 0.215),
      new THREE.Vector3(0, -0.22, 0.195),
    ]),
    16,
    16,
    (t, theta) => {
      const base = THREE.MathUtils.lerp(0.16, 0.132, t);
      return base * (1 + 0.38 * Math.abs(Math.cos(theta)));
    },
  );

  const wavyBobBack = createVariableTubeGeo(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.26, 0.145),
      new THREE.Vector3(0, 0.13, 0.21),
      new THREE.Vector3(0, 0.0, 0.185),
    ]),
    12,
    16,
    (t, theta) => {
      const base = THREE.MathUtils.lerp(0.158, 0.142, t);
      return base * (1 + 0.36 * Math.abs(Math.cos(theta)));
    },
  );

  const hairQuiffParts: THREE.BufferGeometry[] = [];
  const quiffCenter = createVariableTubeGeo(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.0, 0.348, -0.148),
      new THREE.Vector3(0.012, 0.398, -0.11),
      new THREE.Vector3(0.018, 0.422, -0.02),
      new THREE.Vector3(0.01, 0.415, 0.075),
    ]),
    12,
    10,
    (t) => 0.03 + Math.sin(t * Math.PI) * 0.028,
  );
  const quiffLeft = createVariableTubeGeo(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.075, 0.34, -0.132),
      new THREE.Vector3(-0.068, 0.388, -0.09),
      new THREE.Vector3(-0.062, 0.408, 0.005),
      new THREE.Vector3(-0.055, 0.398, 0.085),
    ]),
    10,
    10,
    (t) => 0.026 + Math.sin(t * Math.PI) * 0.022,
  );
  const quiffRight = createVariableTubeGeo(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.082, 0.342, -0.128),
      new THREE.Vector3(0.075, 0.392, -0.085),
      new THREE.Vector3(0.068, 0.41, 0.01),
      new THREE.Vector3(0.06, 0.4, 0.085),
    ]),
    10,
    10,
    (t) => 0.026 + Math.sin(t * Math.PI) * 0.022,
  );
  hairQuiffParts.push(quiffCenter, quiffLeft, quiffRight);
  const hairQuiffMale = mergeBufferGeos(hairQuiffParts);

  const makeSideburn = (side: -1 | 1) =>
    createVariableTubeGeo(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.175, 0.285, -0.045),
        new THREE.Vector3(side * 0.188, 0.225, -0.032),
        new THREE.Vector3(side * 0.182, 0.165, -0.024),
      ]),
      8,
      8,
      (t) => THREE.MathUtils.lerp(0.024, 0.011, t),
    );

  const femaleBangParts: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1] as const) {
    const bangCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.015, 0.345, -0.152),
      new THREE.Vector3(s * 0.085, 0.32, -0.155),
      new THREE.Vector3(s * 0.155, 0.265, -0.105),
      new THREE.Vector3(s * 0.182, 0.185, -0.045),
    ]);
    femaleBangParts.push(
      createVariableTubeGeo(bangCurve, 12, 10, (t, theta) => {
        const w = 0.022 + Math.sin(t * Math.PI) * 0.018;
        return w * (1 + 0.25 * Math.abs(Math.cos(theta)));
      }),
    );
  }
  const hairBangsFemale = mergeBufferGeos(femaleBangParts);

  const santaCone = createVariableTubeGeo(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.0, 0),
      new THREE.Vector3(0.01, 0.13, 0.01),
      new THREE.Vector3(0.068, 0.235, 0.048),
      new THREE.Vector3(0.145, 0.265, 0.088),
    ]),
    14,
    16,
    (t) => THREE.MathUtils.lerp(0.198, 0.038, Math.pow(t, 0.82)),
  );

  const beanieDome = createSculptedLimbSegmentGeo(
    [
      [0.015, 0.0],
      [0.215, 0.01],
      [0.212, 0.085],
      [0.172, 0.16],
      [0.095, 0.21],
      [0.015, 0.222],
    ],
    24,
  );

  const driverBrimShape = new THREE.Shape();
  driverBrimShape.moveTo(-0.155, 0);
  driverBrimShape.quadraticCurveTo(0, -0.165, 0.155, 0);
  driverBrimShape.quadraticCurveTo(0, -0.035, -0.155, 0);
  const driverBrim = new THREE.ExtrudeGeometry(driverBrimShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  driverBrim.rotateX(Math.PI / 2 + 0.16);
  driverBrim.computeVertexNormals();

  const neonVisorCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.185, 0.215, -0.045),
    new THREE.Vector3(-0.122, 0.218, -0.178),
    new THREE.Vector3(0, 0.216, -0.208),
    new THREE.Vector3(0.122, 0.218, -0.178),
    new THREE.Vector3(0.185, 0.215, -0.045),
  ]);
  const neonVisor = createVariableTubeGeo(neonVisorCurve, 18, 10, (_t, theta) =>
    0.017 * (1 + 1.5 * Math.abs(Math.sin(theta))),
  );

  const hoodCowl = new THREE.SphereGeometry(
    0.232,
    24,
    20,
    -Math.PI * 0.28,
    Math.PI * 1.56,
    0.08,
    Math.PI * 0.72,
  );
  hoodCowl.computeVertexNormals();

  const scarfTail = createVariableTubeGeo(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.035, 0.56, -0.138),
      new THREE.Vector3(0.09, 0.48, -0.172),
      new THREE.Vector3(0.105, 0.37, -0.178),
      new THREE.Vector3(0.08, 0.29, -0.168),
    ]),
    12,
    10,
    (t, theta) => {
      const w = THREE.MathUtils.lerp(0.044, 0.052, t);
      return w * (1 - 0.42 * Math.abs(Math.sin(theta)));
    },
  );

  const glassesCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.192, 0.222, 0.01),
    new THREE.Vector3(-0.158, 0.222, -0.16),
    new THREE.Vector3(-0.048, 0.222, -0.205),
    new THREE.Vector3(0, 0.228, -0.208),
    new THREE.Vector3(0.048, 0.222, -0.205),
    new THREE.Vector3(0.158, 0.222, -0.16),
    new THREE.Vector3(0.192, 0.222, 0.01),
  ]);
  const glassesFrame = createVariableTubeGeo(glassesCurve, 22, 8, () => 0.0085);

  const headphonesCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.206, 0.2, 0.01),
    new THREE.Vector3(-0.21, 0.34, 0.015),
    new THREE.Vector3(0, 0.44, 0.022),
    new THREE.Vector3(0.21, 0.34, 0.015),
    new THREE.Vector3(0.206, 0.2, 0.01),
  ]);
  const headphonesBand = createVariableTubeGeo(headphonesCurve, 20, 8, () => 0.014);

  const smileArc = createVariableTubeGeo(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.044, 0.118, -0.172),
      new THREE.Vector3(0, 0.104, -0.184),
      new THREE.Vector3(0.044, 0.118, -0.172),
    ]),
    10,
    6,
    (t) => 0.006 + Math.sin(t * Math.PI) * 0.0032,
  );

  const upperLipMale = createVariableTubeGeo(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.036, 0.125, -0.174),
      new THREE.Vector3(-0.014, 0.131, -0.185),
      new THREE.Vector3(0, 0.127, -0.187),
      new THREE.Vector3(0.014, 0.131, -0.185),
      new THREE.Vector3(0.036, 0.125, -0.174),
    ]),
    12,
    8,
    (t) => 0.0042 + Math.sin(t * Math.PI) * 0.0038,
  );
  const upperLipFemale = createVariableTubeGeo(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.034, 0.126, -0.171),
      new THREE.Vector3(-0.013, 0.134, -0.183),
      new THREE.Vector3(0, 0.129, -0.186),
      new THREE.Vector3(0.013, 0.134, -0.183),
      new THREE.Vector3(0.034, 0.126, -0.171),
    ]),
    12,
    8,
    (t) => 0.0045 + Math.sin(t * Math.PI) * 0.0046,
  );
  const lowerLip = createVariableTubeGeo(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.032, 0.123, -0.172),
      new THREE.Vector3(0, 0.113, -0.186),
      new THREE.Vector3(0.032, 0.123, -0.172),
    ]),
    12,
    8,
    (t) => 0.0045 + Math.sin(t * Math.PI) * 0.0056,
  );
  const mouthLine = createVariableTubeGeo(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.036, 0.125, -0.173),
      new THREE.Vector3(0, 0.12, -0.187),
      new THREE.Vector3(0.036, 0.125, -0.173),
    ]),
    10,
    6,
    () => 0.0022,
  );

  const eyelidUpper = createVariableTubeGeo(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.033, -0.002, 0.01),
      new THREE.Vector3(-0.014, 0.016, -0.004),
      new THREE.Vector3(0.014, 0.016, -0.004),
      new THREE.Vector3(0.033, -0.002, 0.01),
    ]),
    10,
    6,
    (t) => 0.0042 + Math.sin(t * Math.PI) * 0.0038,
  );

  const eyebrowArc = createVariableTubeGeo(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.036, 0.002, 0.005),
      new THREE.Vector3(0, 0.013, -0.006),
      new THREE.Vector3(0.036, 0.001, 0.005),
    ]),
    10,
    8,
    (t) => 0.0052 + Math.sin(t * Math.PI) * 0.005,
  );

  const lashArc = createVariableTubeGeo(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.034, 0.0, 0.008),
      new THREE.Vector3(-0.012, 0.016, -0.005),
      new THREE.Vector3(0.014, 0.015, -0.005),
      new THREE.Vector3(0.035, 0.003, 0.008),
    ]),
    10,
    6,
    (t) => 0.0042 + Math.sin(t * Math.PI) * 0.003,
  );

  const mustache = createVariableTubeGeo(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.052, 0.132, -0.172),
      new THREE.Vector3(-0.018, 0.145, -0.19),
      new THREE.Vector3(0, 0.142, -0.192),
      new THREE.Vector3(0.018, 0.145, -0.19),
      new THREE.Vector3(0.052, 0.132, -0.172),
    ]),
    12,
    8,
    (t) => 0.0055 + Math.sin(t * Math.PI) * 0.005,
  );

  const makeAntennaGeo = (side: -1 | 1) =>
    createVariableTubeGeo(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * 0.022, 0.13, -0.01),
        new THREE.Vector3(side * 0.068, 0.27, -0.045),
        new THREE.Vector3(side * 0.11, 0.38, -0.085),
      ]),
      14,
      8,
      (t) => THREE.MathUtils.lerp(0.018, 0.01, t),
    );

  SCULPTED_CHAR_GEO = {
    torsoMale: createSculptedTorsoGeo(false),
    torsoFemale: createSculptedTorsoGeo(true),
    pelvisMale: createSculptedPelvisGeo(false),
    pelvisFemale: createSculptedPelvisGeo(true),
    upperArmMale: createSculptedLimbSegmentGeo(
      [
        [0.008, -0.268],
        [0.07, -0.256],
        [0.08, -0.165],
        [0.092, -0.072],
        [0.088, 0.008],
        [0.068, 0.048],
        [0.008, 0.058],
      ],
      20,
      1.06,
      1.04,
    ),
    upperArmFemale: createSculptedLimbSegmentGeo(
      [
        [0.008, -0.265],
        [0.058, -0.254],
        [0.065, -0.165],
        [0.074, -0.072],
        [0.072, 0.008],
        [0.056, 0.045],
        [0.008, 0.055],
      ],
      20,
      1.02,
      0.98,
    ),
    forearmMale: createSculptedLimbSegmentGeo(
      [
        [0.008, -0.228],
        [0.054, -0.224],
        [0.068, -0.2],
        [0.066, -0.175],
        [0.078, -0.088],
        [0.076, -0.01],
        [0.068, 0.028],
        [0.008, 0.04],
      ],
      20,
      1.04,
      1.0,
    ),
    forearmFemale: createSculptedLimbSegmentGeo(
      [
        [0.008, -0.228],
        [0.046, -0.224],
        [0.058, -0.2],
        [0.056, -0.175],
        [0.065, -0.09],
        [0.064, -0.01],
        [0.058, 0.028],
        [0.008, 0.04],
      ],
      20,
      1.0,
      0.98,
    ),
    handLeft: createSculptedHandGeo(-1, false),
    handRight: createSculptedHandGeo(1, false),
    handLeftMale: createSculptedHandGeo(-1, false),
    handRightMale: createSculptedHandGeo(1, false),
    handLeftFemale: createSculptedHandGeo(-1, true),
    handRightFemale: createSculptedHandGeo(1, true),
    thighMale: createSculptedLimbSegmentGeo(
      [
        [0.008, -0.398],
        [0.092, -0.386],
        [0.114, -0.24],
        [0.126, -0.09],
        [0.122, 0.018],
        [0.096, 0.06],
        [0.008, 0.072],
      ],
      20,
      1.02,
      1.06,
    ),
    thighFemale: createSculptedLimbSegmentGeo(
      [
        [0.008, -0.398],
        [0.082, -0.386],
        [0.105, -0.24],
        [0.12, -0.085],
        [0.122, 0.018],
        [0.094, 0.06],
        [0.008, 0.072],
      ],
      20,
      1.04,
      1.08,
    ),
    shinMale: createSculptedLimbSegmentGeo(
      [
        [0.008, -0.355],
        [0.072, -0.348],
        [0.084, -0.33],
        [0.078, -0.295],
        [0.098, -0.15],
        [0.094, -0.015],
        [0.088, 0.028],
        [0.008, 0.042],
      ],
      20,
      1.0,
      1.04,
      0.022,
    ),
    shinFemale: createSculptedLimbSegmentGeo(
      [
        [0.008, -0.355],
        [0.062, -0.348],
        [0.072, -0.33],
        [0.066, -0.295],
        [0.086, -0.15],
        [0.084, -0.015],
        [0.078, 0.028],
        [0.008, 0.042],
      ],
      20,
      0.98,
      1.04,
      0.02,
    ),
    sneakerUpper: createSculptedSneakerGeo(false),
    sneakerSole: createSculptedSneakerGeo(true),
    headMale: createSculptedHeadGeo(false),
    headFemale: createSculptedHeadGeo(true),
    neckMale: createSculptedLimbSegmentGeo(
      [
        [0.01, -0.072],
        [0.094, -0.062],
        [0.084, 0.0],
        [0.078, 0.062],
        [0.01, 0.07],
      ],
      18,
      1.02,
      0.98,
    ),
    neckFemale: createSculptedLimbSegmentGeo(
      [
        [0.01, -0.072],
        [0.076, -0.062],
        [0.066, 0.0],
        [0.062, 0.062],
        [0.01, 0.07],
      ],
      18,
      0.98,
      0.96,
    ),
    noseMale: createSculptedNoseGeo(false),
    noseFemale: createSculptedNoseGeo(true),
    earLeft: createSculptedEarGeo(-1),
    earRight: createSculptedEarGeo(1),
    smileArc,
    upperLipMale,
    upperLipFemale,
    lowerLip,
    mouthLine,
    eyelidUpper,
    eyebrowArc,
    lashArc,
    hairCrown: createSculptedHairCrownGeo(),
    hairQuiffMale,
    hairSideburnL: makeSideburn(-1),
    hairSideburnR: makeSideburn(1),
    hairBangsFemale,
    ponytail,
    longHairLockL: makeSideLock(-1, false),
    longHairLockR: makeSideLock(1, false),
    longHairBack,
    wavyBobLockL: makeSideLock(-1, true),
    wavyBobLockR: makeSideLock(1, true),
    wavyBobBack,
    santaCone,
    beanieDome,
    driverBrim,
    neonVisor,
    hoodCowl,
    scarfTail,
    hoodiePocket: createSculptedVestOrHoodiePocketGeo(),
    royalCape: createSculptedCapeGeo(),
    beardShell: createSculptedBeardGeo(false),
    goateeShell: createSculptedBeardGeo(true),
    mustache,
    glassesFrame,
    headphonesBand,
    beetleBody: createSculptedBeetleBodyGeo(),
    beetleShell: createSculptedBeetleShellGeo(),
    beetleAntennaL: makeAntennaGeo(-1),
    beetleAntennaR: makeAntennaGeo(1),
    beetleUpperArm: createSculptedLimbSegmentGeo(
      [
        [0.008, -0.262],
        [0.056, -0.252],
        [0.066, -0.14],
        [0.068, 0.0],
        [0.052, 0.042],
        [0.008, 0.05],
      ],
      16,
    ),
    beetleForearm: createSculptedLimbSegmentGeo(
      [
        [0.008, -0.228],
        [0.05, -0.222],
        [0.06, -0.12],
        [0.06, -0.005],
        [0.05, 0.025],
        [0.008, 0.036],
      ],
      16,
    ),
    beetleThigh: createSculptedLimbSegmentGeo(
      [
        [0.008, -0.398],
        [0.078, -0.386],
        [0.094, -0.21],
        [0.098, -0.05],
        [0.082, 0.048],
        [0.008, 0.06],
      ],
      16,
    ),
    beetleShin: createSculptedLimbSegmentGeo(
      [
        [0.008, -0.355],
        [0.068, -0.348],
        [0.082, -0.17],
        [0.082, -0.01],
        [0.072, 0.028],
        [0.008, 0.04],
      ],
      16,
      0.98,
      1.02,
      0.012,
    ),
  };

  return SCULPTED_CHAR_GEO;
}
