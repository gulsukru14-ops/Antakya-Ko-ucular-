import * as THREE from 'three';
import {
  CHARACTER_APPEARANCES,
  type CharacterAppearanceSpec,
} from './characterSpecs';
import {
  OUTFIT_ACCENT_STYLES,
  SHARED_GEO,
  buildSkateboardModel,
  enableShadows,
  getSculptedCharGeo,
  makeMat,
  type CharacterRig,
} from './threeHelpers';
import type { ProceduralTexturePack } from './textures';
import type { CharacterId, OutfitId } from './types';

export {
  CHARACTER_APPEARANCES,
  type CharacterAppearanceSpec,
  type CharacterRig,
};

/**
 * İleride harici .glb karakter modelleri bağlamak için opsiyonel kanca (hook).
 * Şu an tüm 22 karakter %100 kod ile (procedural Three.js) oluşturulur;
 * harici .glb dosyası aranmaz ve ağ isteği yapılmaz.
 */
export interface ExternalGlbHookConfig {
  /** Örneğin: { furkan: '/models/furkan.glb', hakan: '/models/hakan.glb' } */
  modelUrlMap?: Partial<Record<CharacterId, string>>;
  /**
   * Dışarıdan yüklenmiş bir sahne objesini (ör. GLTF.scene) ortak iskelete
   * bağlamak için opsiyonel geri çağırma fonksiyonu.
   */
  resolveExternalModel?: (
    charId: CharacterId,
    defaultRig: CharacterRig,
  ) => THREE.Object3D | null | void;
}

export interface CharacterMotionPoseParams {
  playerX: number;
  playerY: number;
  currentFloorY: number;
  lateralTilt: number;
  isGrounded: boolean;
  isSliding: boolean;
  isSkateActive: boolean;
  graceTimer: number;
  runPhase: number;
  currentSpeed: number;
  trampolineFlipTimer: number;
  squashX: number;
  squashY: number;
  isBeetle: boolean;
  donerActive: boolean;
  starterShieldActive: boolean;
  isPlaying: boolean;
  magnetActive: boolean;
  shadowMesh: THREE.Mesh;
  dt?: number;
}

function attachSharedRuntimeEffects(
  root: THREE.Group,
  textures: ProceduralTexturePack,
  isBeetle: boolean,
) {
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.34,
    wireframe: true,
    depthWrite: false,
  });
  const auraMesh = new THREE.Mesh(SHARED_GEO.sphere, auraMat);
  auraMesh.scale.set(isBeetle ? 0.95 : 0.92, 1.15, isBeetle ? 0.95 : 0.92);
  auraMesh.position.set(0, 1.0, 0);
  auraMesh.visible = false;
  root.add(auraMesh);

  const magnetMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const magnetRing = new THREE.Mesh(SHARED_GEO.torus, magnetMat);
  magnetRing.rotation.x = Math.PI / 2;
  magnetRing.scale.set(0.95, 0.95, 0.95);
  magnetRing.position.set(0, 0.15, 0);
  magnetRing.visible = false;
  root.add(magnetRing);

  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.28,
    wireframe: true,
    depthWrite: false,
  });
  const shieldMesh = new THREE.Mesh(SHARED_GEO.sphere, shieldMat);
  shieldMesh.scale.set(isBeetle ? 1.02 : 0.98, 1.22, isBeetle ? 1.02 : 0.98);
  shieldMesh.position.set(0, 1.0, 0);
  shieldMesh.visible = false;
  root.add(shieldMesh);

  const skate = buildSkateboardModel(textures);
  skate.group.visible = false;
  root.add(skate.group);

  return { auraMesh, shieldMesh, magnetRing, skate };
}

function attachHumanAccessories(
  spec: CharacterAppearanceSpec,
  head: THREE.Group,
  torso: THREE.Group,
  leftElbow: THREE.Group,
  rightElbow: THREE.Group,
  accentMat: THREE.MeshPhysicalMaterial,
  furMat: THREE.MeshPhysicalMaterial,
  hairMat: THREE.MeshPhysicalMaterial,
) {
  const geo = getSculptedCharGeo();
  const isFemale = spec.isFemale;

  // Eyewear (round_glasses veya aviators)
  if (spec.eyewear !== 'none') {
    const isAviator = spec.eyewear === 'aviators';
    const frameMat = makeMat(isAviator ? 0xd97706 : 0x111827, 0.2, 0.8);
    const lensMat = makeMat(isAviator ? 0x0f172a : 0xbae6fd, 0.12, 0.25, {
      transparent: true,
      opacity: isAviator ? 0.72 : 0.22,
    });
    const glassesFrame = new THREE.Mesh(geo.glassesFrame, frameMat);
    head.add(glassesFrame);

    for (const side of [-1, 1] as const) {
      const lensRim = new THREE.Mesh(SHARED_GEO.torus, frameMat);
      lensRim.scale.set(
        isAviator ? 0.05 : 0.046,
        isAviator ? 0.042 : 0.04,
        0.038,
      );
      lensRim.position.set(side * 0.07, 0.216, -0.204);
      head.add(lensRim);

      const lens = new THREE.Mesh(SHARED_GEO.circle, lensMat);
      lens.scale.set(
        isAviator ? 0.046 : 0.043,
        isAviator ? 0.038 : 0.037,
        1,
      );
      lens.position.set(side * 0.07, 0.216, -0.205);
      lens.rotation.y = Math.PI;
      head.add(lens);
    }
  }

  // Facial hair (full_beard | goatee | mustache | stubble)
  if (spec.facialHair === 'full_beard') {
    const beard = new THREE.Mesh(geo.beardShell, hairMat);
    beard.position.set(0, 0.198, 0);
    const stache = new THREE.Mesh(geo.mustache, hairMat);
    head.add(beard, stache);
  } else if (spec.facialHair === 'goatee') {
    const goatee = new THREE.Mesh(geo.goateeShell, hairMat);
    goatee.position.set(0, 0.198, 0);
    const stache = new THREE.Mesh(geo.mustache, hairMat);
    head.add(goatee, stache);
  } else if (spec.facialHair === 'mustache') {
    const stache = new THREE.Mesh(geo.mustache, hairMat);
    stache.scale.set(1.12, 1.12, 1.05);
    head.add(stache);
  } else if (spec.facialHair === 'stubble') {
    const stubbleShade = new THREE.Color(0xf2c39d).lerp(
      new THREE.Color(spec.hairColor),
      0.34,
    );
    const stubbleMat = new THREE.MeshPhysicalMaterial({
      color: stubbleShade,
      roughness: 0.72,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const stubble = new THREE.Mesh(geo.beardShell, stubbleMat);
    stubble.position.set(0, 0.198, 0);
    stubble.scale.set(0.992, 0.994, 0.994);
    head.add(stubble);
  }

  // Per-character extra distinctive accessories
  const goldMat = makeMat(0xfacc15, 0.22, 0.85);
  const silverMat = makeMat(0xe2e8f0, 0.2, 0.88);
  const roseMat = makeMat(0xf43f5e, 0.3, 0.3);

  switch (spec.extraAccessory) {
    case 'earmuffs': {
      for (const side of [-1, 1] as const) {
        const muff = new THREE.Mesh(SHARED_GEO.sphere, furMat);
        muff.scale.set(0.048, 0.068, 0.056);
        muff.position.set(side * 0.214, 0.2, 0.008);
        head.add(muff);
      }
      break;
    }
    case 'headphones': {
      const band = new THREE.Mesh(geo.headphonesBand, accentMat);
      head.add(band);
      for (const side of [-1, 1] as const) {
        const cup = new THREE.Mesh(SHARED_GEO.cylinder, accentMat);
        cup.rotation.z = Math.PI / 2;
        cup.scale.set(0.058, 0.044, 0.058);
        cup.position.set(side * 0.214, 0.2, 0.008);
        head.add(cup);
      }
      break;
    }
    case 'hair_bow': {
      const bowGroup = new THREE.Group();
      bowGroup.position.set(0.14, 0.31, 0.04);
      bowGroup.rotation.z = -0.35;
      for (const s of [-1, 1] as const) {
        const wing = new THREE.Mesh(SHARED_GEO.sphere, roseMat);
        wing.scale.set(0.036, 0.022, 0.016);
        wing.position.set(s * 0.026, 0, 0);
        bowGroup.add(wing);
      }
      const knot = new THREE.Mesh(SHARED_GEO.sphere, furMat);
      knot.scale.setScalar(0.014);
      bowGroup.add(knot);
      head.add(bowGroup);
      break;
    }
    case 'lightning_badge': {
      const badge = new THREE.Mesh(SHARED_GEO.icosahedron, silverMat);
      badge.scale.set(0.038, 0.052, 0.016);
      badge.position.set(0.088, 0.425, -0.172);
      torso.add(badge);
      break;
    }
    case 'brass_belt': {
      const belt = new THREE.Mesh(SHARED_GEO.torus, makeMat(0x451a03, 0.55, 0.15));
      belt.rotation.x = Math.PI / 2;
      belt.scale.set(0.198 * spec.shoulderScale, 0.145, 0.18);
      belt.position.set(0, 0.06, 0);
      torso.add(belt);
      const buckle = new THREE.Mesh(SHARED_GEO.roundedBox, goldMat);
      buckle.scale.set(0.065, 0.048, 0.026);
      buckle.position.set(0, 0.06, -0.155);
      torso.add(buckle);
      break;
    }
    case 'inventor_pack':
    case 'mountaineer_pack':
    case 'shoulder_pack': {
      const packColor =
        spec.extraAccessory === 'inventor_pack'
          ? 0x15803d
          : spec.extraAccessory === 'mountaineer_pack'
            ? 0xef4444
            : 0x92400e;
      const packMat = makeMat(packColor, 0.55, 0.12);
      const pack = new THREE.Mesh(SHARED_GEO.roundedBox, packMat);
      pack.scale.set(0.24, 0.3, 0.14);
      pack.position.set(0, 0.32, 0.195);
      torso.add(pack);
      const flap = new THREE.Mesh(SHARED_GEO.roundedBox, accentMat);
      flap.scale.set(0.22, 0.08, 0.15);
      flap.position.set(0, 0.43, 0.2);
      torso.add(flap);
      break;
    }
    case 'sport_whistle': {
      const whistle = new THREE.Mesh(SHARED_GEO.cylinder, goldMat);
      whistle.rotation.z = Math.PI / 2;
      whistle.scale.set(0.016, 0.042, 0.016);
      whistle.position.set(0, 0.45, -0.18);
      torso.add(whistle);
      break;
    }
    case 'epaulets': {
      for (const side of [-1, 1] as const) {
        const pad = new THREE.Mesh(SHARED_GEO.roundedBox, goldMat);
        pad.scale.set(0.085, 0.022, 0.055);
        pad.position.set(side * 0.195 * spec.shoulderScale, 0.555, 0);
        pad.rotation.z = side * -0.18;
        torso.add(pad);
      }
      break;
    }
    case 'silver_pendant':
    case 'heart_pendant':
    case 'gold_medallion': {
      const mat =
        spec.extraAccessory === 'silver_pendant'
          ? silverMat
          : spec.extraAccessory === 'heart_pendant'
            ? roseMat
            : goldMat;
      const jewel = new THREE.Mesh(SHARED_GEO.octaCylinder, mat);
      jewel.rotation.x = Math.PI / 2;
      jewel.scale.set(0.032, 0.016, 0.032);
      jewel.position.set(0, 0.48, isFemale ? -0.165 : -0.18);
      torso.add(jewel);
      break;
    }
    case 'neon_cuffs': {
      const neonMat = makeMat(0xe879f9, 0.2, 0.4, {
        emissive: 0xc026d3,
        emissiveIntensity: 0.75,
      });
      for (const elb of [leftElbow, rightElbow]) {
        const ring = new THREE.Mesh(SHARED_GEO.torus, neonMat);
        ring.rotation.x = Math.PI / 2;
        ring.scale.set(0.06, 0.06, 0.08);
        ring.position.set(0, -0.175, 0);
        elb.add(ring);
      }
      break;
    }
    case 'parkour_sash': {
      const sashBelt = new THREE.Mesh(SHARED_GEO.torus, accentMat);
      sashBelt.rotation.x = Math.PI / 2 + 0.14;
      sashBelt.scale.set(0.205 * spec.shoulderScale, 0.15, 0.19);
      sashBelt.position.set(0, 0.05, 0);
      torso.add(sashBelt);
      break;
    }
    case 'royal_cape': {
      const cape = new THREE.Mesh(geo.royalCape, accentMat);
      cape.position.set(0, 0, 0.032);
      torso.add(cape);
      break;
    }
    default:
      break;
  }
}

function buildProceduralHumanRig(
  spec: CharacterAppearanceSpec,
  textures: ProceduralTexturePack,
): CharacterRig {
  const root = new THREE.Group();
  const visual = new THREE.Group();
  root.add(visual);

  const isFemale = spec.isFemale;
  const charTex = textures.characterTextures[spec.id] ?? textures.characterTextures.furkan;
  const geo = getSculptedCharGeo();

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2c39d,
    roughness: 0.54,
    metalness: 0.02,
    sheen: 0.25,
    sheenColor: new THREE.Color(0xffdfd0),
    sheenRoughness: 0.75,
  });
  const eyelidMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2ab83,
    roughness: 0.58,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshPhysicalMaterial({
    color: spec.hairColor,
    roughness: 0.52,
    metalness: 0.06,
    sheen: 0.35,
    sheenColor: new THREE.Color(spec.hairColor).lerp(new THREE.Color(0xffffff), 0.28),
  });
  const soleMat = makeMat(0xf8fafc, 0.44, 0.06);
  const midsoleMat = makeMat(0xe2e8f0, 0.4, 0.1);
  const furMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.88,
    metalness: 0.02,
    sheen: 0.75,
    sheenColor: new THREE.Color(0xffffff),
  });
  const scarfMat = new THREE.MeshPhysicalMaterial({
    map: textures.scarfStripeTex,
    color: 0xffffff,
    roughness: 0.74,
    metalness: 0.04,
    sheen: 0.65,
    sheenColor: new THREE.Color(0xffffff),
  });

  const accentColor = spec.accentColor;
  const shoulderScale = spec.shoulderScale;

  const topMat = new THREE.MeshPhysicalMaterial({
    map: charTex.fabricTex,
    bumpMap: textures.fabricBump,
    bumpScale: 0.022,
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0.06,
    sheen: 0.55,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0xffffff),
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: accentColor,
    roughness: 0.38,
    metalness: 0.14,
    clearcoat: 0.18,
  });
  const pantsMat = new THREE.MeshPhysicalMaterial({
    map: charTex.pantsTex,
    bumpMap: textures.fabricBump,
    bumpScale: 0.02,
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.04,
    sheen: 0.3,
  });
  const shoeMat = new THREE.MeshPhysicalMaterial({
    map: charTex.shoeTex,
    color: 0xffffff,
    roughness: 0.34,
    metalness: 0.14,
    clearcoat: 0.48,
    clearcoatRoughness: 0.26,
  });

  // 1. Pelvis (standardized hip baseline y = 0.85)
  const pelvis = new THREE.Mesh(
    isFemale ? geo.pelvisFemale : geo.pelvisMale,
    pantsMat,
  );
  pelvis.scale.set(isFemale ? 1.06 : shoulderScale * 0.9, 1, 1);
  pelvis.position.set(0, 0.85, 0);
  visual.add(pelvis);

  // 2. Torso (standardized pivot y = 0.86)
  const torso = new THREE.Group();
  torso.position.set(0, 0.86, 0);
  visual.add(torso);

  const torsoMesh = new THREE.Mesh(
    isFemale ? geo.torsoFemale : geo.torsoMale,
    topMat,
  );
  torsoMesh.scale.set(isFemale ? 0.98 : shoulderScale, 1, 1);
  torso.add(torsoMesh);

  const waistHem = new THREE.Mesh(SHARED_GEO.torus, accentMat);
  waistHem.rotation.x = Math.PI / 2;
  waistHem.scale.set(
    isFemale ? 0.172 : 0.194 * shoulderScale,
    0.138,
    0.16,
  );
  waistHem.position.set(0, 0.02, 0);
  torso.add(waistHem);

  if (spec.torsoStyle === 'coat_fur' || spec.torsoStyle === 'vest') {
    const vestOverlay = new THREE.Mesh(
      isFemale ? geo.torsoFemale : geo.torsoMale,
      accentMat,
    );
    vestOverlay.scale.set(
      isFemale ? 1.01 : shoulderScale * 1.02,
      0.86,
      1.05,
    );
    vestOverlay.position.set(0, 0.05, 0);
    torso.add(vestOverlay);

    const collarMat = spec.torsoStyle === 'coat_fur' ? furMat : accentMat;
    const furCollar = new THREE.Mesh(SHARED_GEO.torus, collarMat);
    furCollar.rotation.x = Math.PI / 2 + 0.12;
    furCollar.scale.set(isFemale ? 0.118 : 0.14, isFemale ? 0.11 : 0.128, 0.16);
    furCollar.position.set(0, 0.59, 0.005);
    torso.add(furCollar);
  } else if (spec.torsoStyle === 'hoodie') {
    const hoodCollar = new THREE.Mesh(SHARED_GEO.torus, accentMat);
    hoodCollar.rotation.x = Math.PI / 2 + 0.22;
    hoodCollar.scale.set(isFemale ? 0.125 : 0.146, isFemale ? 0.12 : 0.136, 0.175);
    hoodCollar.position.set(0, 0.585, 0.015);
    torso.add(hoodCollar);

    const pocket = new THREE.Mesh(geo.hoodiePocket, accentMat);
    pocket.position.set(0, 0.13, -0.146);
    torso.add(pocket);
  } else if (spec.torsoStyle === 'zip_sweater') {
    const chestBand = new THREE.Mesh(SHARED_GEO.torus, accentMat);
    chestBand.rotation.x = Math.PI / 2;
    chestBand.scale.set(
      isFemale ? 0.188 : 0.228 * shoulderScale,
      isFemale ? 0.148 : 0.174,
      0.14,
    );
    chestBand.position.set(0, 0.365, -0.01);
    torso.add(chestBand);

    const zipTrack = new THREE.Mesh(SHARED_GEO.cylinder, accentMat);
    zipTrack.scale.set(0.012, 0.47, 0.012);
    zipTrack.position.set(0, 0.315, -0.152);
    torso.add(zipTrack);
  } else if (spec.torsoStyle === 'royal_trim') {
    const sash = new THREE.Mesh(SHARED_GEO.torus, accentMat);
    sash.rotation.x = Math.PI / 2 + 0.1;
    sash.scale.set(isFemale ? 0.128 : 0.148, isFemale ? 0.12 : 0.136, 0.16);
    sash.position.set(0, 0.582, 0.005);
    torso.add(sash);
  } else {
    const scarfRing = new THREE.Mesh(SHARED_GEO.torus, scarfMat);
    scarfRing.rotation.x = Math.PI / 2 + 0.08;
    scarfRing.scale.set(isFemale ? 0.124 : 0.145, isFemale ? 0.118 : 0.136, 0.185);
    scarfRing.position.set(0, 0.59, 0);
    torso.add(scarfRing);

    const scarfTail = new THREE.Mesh(geo.scarfTail, scarfMat);
    if (spec.hairStyle === 'ponytail') {
      scarfTail.rotation.y = 0.28;
    }
    torso.add(scarfTail);
  }

  // 3. Neck & Head (standardized pivot y = 0.675)
  const neck = new THREE.Mesh(
    isFemale ? geo.neckFemale : geo.neckMale,
    skinMat,
  );
  neck.position.set(0, 0.635, -0.004);
  torso.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.675, 0);
  torso.add(head);

  const cranium = new THREE.Mesh(
    isFemale ? geo.headFemale : geo.headMale,
    skinMat,
  );
  cranium.position.set(0, 0.198, 0);
  head.add(cranium);

  const scleraMat = makeMat(0xffffff, 0.16, 0.04);
  const irisMat = new THREE.MeshPhysicalMaterial({
    color: spec.eyeIrisHex,
    roughness: 0.18,
    metalness: 0.1,
    clearcoat: 0.85,
  });
  const pupilMat = makeMat(0x0f172a, 0.1, 0.25);
  const lashMat = makeMat(0x18181b, 0.45, 0.08);
  const blushMat = makeMat(0xf472b6, 0.72, 0.02, {
    transparent: true,
    opacity: 0.32,
  });
  const lipMat = makeMat(isFemale ? 0xc44569 : 0xc08a6b, 0.46, 0.04);
  const mouthShadowMat = makeMat(0x6b2d26, 0.6, 0.02);
  const innerEarMat = makeMat(0xdc9e78, 0.7, 0.02);

  for (const side of [-1, 1] as const) {
    const eyeX = side * (isFemale ? 0.07 : 0.072);
    const eyeY = 0.214;
    const eyeZ = -0.166;

    const sclera = new THREE.Mesh(SHARED_GEO.sphere, scleraMat);
    sclera.scale.set(
      isFemale ? 0.033 : 0.031,
      isFemale ? 0.026 : 0.0195,
      0.0155,
    );
    sclera.position.set(eyeX, eyeY, eyeZ);
    sclera.rotation.y = side * -0.22;
    head.add(sclera);

    const iris = new THREE.Mesh(SHARED_GEO.sphere, irisMat);
    iris.scale.set(
      isFemale ? 0.018 : 0.0155,
      isFemale ? 0.0195 : 0.016,
      0.01,
    );
    iris.position.set(eyeX * 0.985, eyeY - 0.001, eyeZ - 0.011);
    iris.rotation.y = side * -0.18;
    head.add(iris);

    const pupil = new THREE.Mesh(SHARED_GEO.sphere, pupilMat);
    pupil.scale.set(
      isFemale ? 0.0098 : 0.0086,
      isFemale ? 0.0108 : 0.0092,
      0.006,
    );
    pupil.position.set(eyeX * 0.985, eyeY - 0.001, eyeZ - 0.016);
    head.add(pupil);

    const catchlight = new THREE.Mesh(SHARED_GEO.sphere, scleraMat);
    catchlight.scale.setScalar(isFemale ? 0.0046 : 0.0038);
    catchlight.position.set(eyeX + side * 0.005, eyeY + 0.006, eyeZ - 0.019);
    head.add(catchlight);

    const eyelid = new THREE.Mesh(geo.eyelidUpper, eyelidMat);
    eyelid.position.set(eyeX, eyeY + (isFemale ? 0.008 : 0.006), eyeZ - 0.006);
    eyelid.scale.set(isFemale ? 1.0 : 0.96, isFemale ? 1.0 : 0.85, 1);
    eyelid.rotation.y = side * -0.2;
    head.add(eyelid);

    if (isFemale) {
      const lash = new THREE.Mesh(geo.lashArc, lashMat);
      lash.position.set(eyeX, eyeY + 0.006, eyeZ - 0.011);
      lash.scale.set(1.08, 1.25, 1);
      lash.rotation.y = side * -0.2;
      head.add(lash);

      const cheek = new THREE.Mesh(SHARED_GEO.sphere, blushMat);
      cheek.scale.set(0.028, 0.016, 0.008);
      cheek.position.set(side * 0.1, 0.16, -0.158);
      cheek.rotation.y = side * -0.46;
      head.add(cheek);
    }

    const brow = new THREE.Mesh(geo.eyebrowArc, hairMat);
    brow.position.set(eyeX, eyeY + (isFemale ? 0.038 : 0.031), eyeZ - 0.008);
    brow.scale.set(isFemale ? 0.95 : 1.15, isFemale ? 0.78 : 1.32, 1);
    brow.rotation.y = side * -0.2;
    brow.rotation.z = side * (isFemale ? -0.1 : 0.035);
    head.add(brow);

    const ear = new THREE.Mesh(
      side === -1 ? geo.earLeft : geo.earRight,
      skinMat,
    );
    ear.position.set(side * (isFemale ? 0.184 : 0.2), 0.196, 0.01);
    ear.rotation.y = side * 0.18;
    head.add(ear);

    const earInner = new THREE.Mesh(SHARED_GEO.sphere, innerEarMat);
    earInner.scale.set(0.01, 0.022, 0.014);
    earInner.position.set(side * (isFemale ? 0.187 : 0.203), 0.196, 0.003);
    head.add(earInner);
  }

  const nose = new THREE.Mesh(
    isFemale ? geo.noseFemale : geo.noseMale,
    skinMat,
  );
  nose.position.set(0, 0.178, -0.192);
  head.add(nose);

  if (isFemale) {
    const upperLip = new THREE.Mesh(geo.upperLipFemale, lipMat);
    const lowLip = new THREE.Mesh(geo.lowerLip, lipMat);
    const mouthPart = new THREE.Mesh(geo.mouthLine, mouthShadowMat);
    head.add(upperLip, lowLip, mouthPart);
  } else {
    const lowLipMale = new THREE.Mesh(geo.lowerLip, lipMat);
    lowLipMale.scale.set(0.84, 0.72, 0.88);
    lowLipMale.position.set(0, 0.032, -0.022);
    const mouthPart = new THREE.Mesh(geo.mouthLine, mouthShadowMat);
    head.add(lowLipMale, mouthPart);
  }

  // Hair Crown & Hairstyle
  const hairCap = new THREE.Mesh(geo.hairCrown, hairMat);
  hairCap.position.set(0, 0.204, 0.004);
  head.add(hairCap);

  const hasFullCap =
    spec.headStyle === 'santa_cap' ||
    spec.headStyle === 'beanie' ||
    spec.headStyle === 'sailor_driver_cap';

  if (spec.hairStyle === 'styled_quiff') {
    const quiff = new THREE.Mesh(geo.hairQuiffMale, hairMat);
    if (hasFullCap) {
      quiff.scale.set(0.92, 0.74, 0.94);
      quiff.position.set(0, 0.025, 0.004);
    }
    const sbL = new THREE.Mesh(geo.hairSideburnL, hairMat);
    const sbR = new THREE.Mesh(geo.hairSideburnR, hairMat);
    head.add(quiff, sbL, sbR);
  } else if (spec.hairStyle === 'short') {
    const sbL = new THREE.Mesh(geo.hairSideburnL, hairMat);
    const sbR = new THREE.Mesh(geo.hairSideburnR, hairMat);
    const frontFringe = new THREE.Mesh(geo.hairQuiffMale, hairMat);
    if (hasFullCap) {
      frontFringe.scale.set(0.92, 0.74, 0.94);
      frontFringe.position.set(0, 0.022, 0.005);
    } else {
      frontFringe.scale.set(0.96, 0.86, 0.94);
      frontFringe.position.set(0, 0.006, 0.004);
    }
    head.add(sbL, sbR, frontFringe);
  } else if (spec.hairStyle === 'ponytail') {
    const bangs = new THREE.Mesh(geo.hairBangsFemale, hairMat);
    const tie = new THREE.Mesh(SHARED_GEO.torus, accentMat);
    tie.rotation.x = Math.PI / 2 - 0.55;
    tie.scale.set(0.048, 0.048, 0.056);
    tie.position.set(0, 0.27, 0.195);
    const ponytail = new THREE.Mesh(geo.ponytail, hairMat);
    head.add(bangs, tie, ponytail);
  } else if (spec.hairStyle === 'wavy_bob') {
    const bangs = new THREE.Mesh(geo.hairBangsFemale, hairMat);
    const lockL = new THREE.Mesh(geo.wavyBobLockL, hairMat);
    const lockR = new THREE.Mesh(geo.wavyBobLockR, hairMat);
    const backFlow = new THREE.Mesh(geo.wavyBobBack, hairMat);
    head.add(bangs, lockL, lockR, backFlow);
  } else if (spec.hairStyle === 'long_hair') {
    const bangs = new THREE.Mesh(geo.hairBangsFemale, hairMat);
    const lockL = new THREE.Mesh(geo.longHairLockL, hairMat);
    const lockR = new THREE.Mesh(geo.longHairLockR, hairMat);
    const backFlow = new THREE.Mesh(geo.longHairBack, hairMat);
    head.add(bangs, lockL, lockR, backFlow);
  }

  // Headwear
  if (spec.headStyle === 'santa_cap') {
    const trimMat = spec.capTrimHex ? makeMat(spec.capTrimHex, 0.25, 0.8) : furMat;
    const capMat = new THREE.MeshPhysicalMaterial({
      color: spec.capHex ?? 0xdc2626,
      roughness: 0.62,
      metalness: 0.04,
      sheen: 0.55,
    });
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0, 0.312, 0.01);
    hatGroup.rotation.z = spec.hairStyle === 'ponytail' ? 0.14 : -0.12;
    hatGroup.rotation.x = 0.08;

    const brim = new THREE.Mesh(SHARED_GEO.torus, trimMat);
    brim.rotation.x = Math.PI / 2;
    brim.scale.set(0.208, 0.208, 0.2);
    hatGroup.add(brim);

    const cone = new THREE.Mesh(geo.santaCone, capMat);
    hatGroup.add(cone);

    const pom = new THREE.Mesh(SHARED_GEO.sphere, trimMat);
    pom.scale.setScalar(0.055);
    pom.position.set(0.15, 0.268, 0.092);
    hatGroup.add(pom);
    head.add(hatGroup);
  } else if (spec.headStyle === 'beanie') {
    const beanieMat = new THREE.MeshPhysicalMaterial({
      color: spec.capHex ?? 0x15803d,
      roughness: 0.72,
      sheen: 0.6,
    });
    const cuffMat = makeMat(spec.capTrimHex ?? 0xdc2626, 0.52, 0.08);
    const dome = new THREE.Mesh(geo.beanieDome, beanieMat);
    dome.position.set(0, 0.258, 0.008);
    head.add(dome);

    const cuff = new THREE.Mesh(SHARED_GEO.torus, cuffMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.scale.set(0.208, 0.208, 0.2);
    cuff.position.set(0, 0.275, 0.008);
    head.add(cuff);

    const pom = new THREE.Mesh(SHARED_GEO.sphere, furMat);
    pom.scale.setScalar(0.058);
    pom.position.set(0, 0.478, 0.008);
    head.add(pom);
  } else if (spec.headStyle === 'fur_band') {
    const band = new THREE.Mesh(SHARED_GEO.torus, accentMat);
    band.rotation.x = Math.PI / 2;
    band.scale.set(0.208, 0.208, 0.165);
    band.position.set(0, 0.282, 0.008);
    head.add(band);
  } else if (spec.headStyle === 'sailor_driver_cap') {
    const capMat = makeMat(spec.capHex ?? 0x1e3a8a, 0.52, 0.15);
    const trimMat = makeMat(spec.capTrimHex ?? 0xf8fafc, 0.35, 0.25);
    const crown = new THREE.Mesh(geo.beanieDome, capMat);
    crown.scale.set(1.03, 0.56, 1.03);
    crown.position.set(0, 0.295, 0.008);
    head.add(crown);

    const capBand = new THREE.Mesh(SHARED_GEO.torus, trimMat);
    capBand.rotation.x = Math.PI / 2;
    capBand.scale.set(0.212, 0.212, 0.145);
    capBand.position.set(0, 0.3, 0.008);
    head.add(capBand);

    const visor = new THREE.Mesh(geo.driverBrim, makeMat(0x0f172a, 0.26, 0.45));
    visor.position.set(0, 0.288, -0.155);
    head.add(visor);
  } else if (spec.headStyle === 'visor_neon') {
    const visorMat = new THREE.MeshPhysicalMaterial({
      color: spec.capTrimHex ?? 0xe879f9,
      roughness: 0.16,
      metalness: 0.42,
      clearcoat: 0.85,
      emissive: 0xa855f7,
      emissiveIntensity: 0.65,
    });
    const visor = new THREE.Mesh(geo.neonVisor, visorMat);
    head.add(visor);
  } else if (spec.headStyle === 'hood') {
    const hoodMat = new THREE.MeshPhysicalMaterial({
      color: spec.capHex ?? 0x27272a,
      roughness: 0.68,
      sheen: 0.55,
      side: THREE.DoubleSide,
    });
    const cowl = new THREE.Mesh(geo.hoodCowl, hoodMat);
    cowl.position.set(0, 0.21, 0.015);
    head.add(cowl);
  } else if (spec.headStyle === 'royal_crown') {
    const crownMat = new THREE.MeshPhysicalMaterial({
      color: 0xfacc15,
      roughness: 0.2,
      metalness: 0.86,
      clearcoat: 0.55,
      emissive: 0xca8a04,
      emissiveIntensity: 0.3,
    });
    const crownRing = new THREE.Mesh(SHARED_GEO.torus, crownMat);
    crownRing.rotation.x = Math.PI / 2;
    crownRing.scale.set(0.198, 0.198, 0.16);
    crownRing.position.set(0, 0.325, 0.008);
    head.add(crownRing);

    const jewelMat = makeMat(0xe11d48, 0.16, 0.25, {
      emissive: 0xbe123c,
      emissiveIntensity: 0.45,
    });
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const px = Math.sin(ang) * 0.18;
      const pz = Math.cos(ang) * 0.18 + 0.008;
      const spike = new THREE.Mesh(SHARED_GEO.cone, crownMat);
      spike.scale.set(0.034, 0.084, 0.034);
      spike.position.set(px, 0.368, pz);
      head.add(spike);

      const jewel = new THREE.Mesh(SHARED_GEO.sphere, jewelMat);
      jewel.scale.setScalar(0.015);
      jewel.position.set(px, 0.412, pz);
      head.add(jewel);
    }
  } else if (spec.headStyle === 'ribbon_band') {
    const bandMat = makeMat(spec.capTrimHex ?? 0xfacc15, 0.32, 0.38);
    const band = new THREE.Mesh(SHARED_GEO.torus, bandMat);
    band.rotation.x = Math.PI / 2;
    band.scale.set(0.208, 0.208, 0.145);
    band.position.set(0, 0.286, 0.008);
    head.add(band);
  }

  // 4. Standardized Arms + Elbows + 5-Finger Hands
  const wristBandMat = spec.mittColor
    ? makeMat(spec.mittColor, 0.45, 0.12)
    : furMat;

  const buildArm = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const shoulder = new THREE.Group();
    shoulder.position.set(
      side * (isFemale ? 0.194 : 0.246 * shoulderScale),
      0.492,
      0,
    );
    torso.add(shoulder);

    const upper = new THREE.Mesh(
      isFemale ? geo.upperArmFemale : geo.upperArmMale,
      topMat,
    );
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.256, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(
      isFemale ? geo.forearmFemale : geo.forearmMale,
      topMat,
    );
    elbow.add(forearm);

    const cuff = new THREE.Mesh(SHARED_GEO.torus, wristBandMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.scale.set(isFemale ? 0.056 : 0.065, isFemale ? 0.054 : 0.063, 0.095);
    cuff.position.set(0, -0.204, 0);
    elbow.add(cuff);

    const handGeo = isFemale
      ? side === -1
        ? geo.handLeftFemale
        : geo.handRightFemale
      : side === -1
        ? geo.handLeftMale
        : geo.handRightMale;
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(0, -0.222, -0.002);
    elbow.add(hand);

    if (spec.torsoStyle === 'coat_fur' || spec.torsoStyle === 'royal_trim') {
      const band = new THREE.Mesh(SHARED_GEO.torus, accentMat);
      band.rotation.x = Math.PI / 2;
      band.scale.set(isFemale ? 0.06 : 0.07, isFemale ? 0.058 : 0.068, 0.08);
      band.position.set(0, -0.172, 0);
      elbow.add(band);
    }

    return [shoulder, elbow];
  };

  const [leftArm, leftElbow] = buildArm(-1);
  const [rightArm, rightElbow] = buildArm(1);

  attachHumanAccessories(
    spec,
    head,
    torso,
    leftElbow,
    rightElbow,
    accentMat,
    furMat,
    hairMat,
  );

  // 5. Standardized Legs + Knees + Sneakers
  const buildLeg = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const hip = new THREE.Group();
    hip.position.set(side * (isFemale ? 0.114 : 0.122), 0.848, 0);
    visual.add(hip);

    const thigh = new THREE.Mesh(
      isFemale ? geo.thighFemale : geo.thighMale,
      pantsMat,
    );
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.386, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(
      isFemale ? geo.shinFemale : geo.shinMale,
      pantsMat,
    );
    knee.add(shin);

    const shoeUpper = new THREE.Mesh(geo.sneakerUpper, shoeMat);
    knee.add(shoeUpper);

    const sole = new THREE.Mesh(geo.sneakerSole, soleMat);
    knee.add(sole);

    const soleBand = new THREE.Mesh(SHARED_GEO.torus, midsoleMat);
    soleBand.rotation.x = Math.PI / 2;
    soleBand.scale.set(0.078, 0.146, 0.048);
    soleBand.position.set(0, -0.415, -0.052);
    knee.add(soleBand);

    return [hip, knee];
  };

  const [leftLeg, leftKnee] = buildLeg(-1);
  const [rightLeg, rightKnee] = buildLeg(1);

  const { auraMesh, shieldMesh, magnetRing, skate } = attachSharedRuntimeEffects(
    root,
    textures,
    false,
  );

  const applyOutfit = (outfitId: OutfitId) => {
    if (outfitId === 'holiday_knit') {
      topMat.map = charTex.fabricTex;
      pantsMat.map = charTex.pantsTex;
      accentMat.color.setHex(accentColor);
      scarfMat.map = textures.scarfStripeTex;
      scarfMat.color.setHex(0xffffff);
    } else {
      const pair = textures.outfitTextures[outfitId];
      topMat.map = pair.fabricTex;
      pantsMat.map = pair.pantsTex;
      scarfMat.map = null;
      const st = OUTFIT_ACCENT_STYLES[outfitId] ?? OUTFIT_ACCENT_STYLES.winter_parka;
      accentMat.color.setHex(st.accent);
      scarfMat.color.setHex(st.scarf);
    }
    topMat.needsUpdate = true;
    pantsMat.needsUpdate = true;
    scarfMat.needsUpdate = true;
  };

  enableShadows(visual, true, false);
  return {
    root,
    visual,
    torso,
    head,
    leftArm,
    rightArm,
    leftElbow,
    rightElbow,
    leftLeg,
    rightLeg,
    leftKnee,
    rightKnee,
    auraMesh,
    shieldMesh,
    magnetRing,
    skateboard: skate.group,
    skateboardWheels: skate.wheels,
    applyOutfit,
    applySkateboardSkin: skate.applySkin,
  };
}

function buildProceduralBeetleRig(
  spec: CharacterAppearanceSpec,
  textures: ProceduralTexturePack,
): CharacterRig {
  const root = new THREE.Group();
  const visual = new THREE.Group();
  root.add(visual);

  const charTex = textures.characterTextures[spec.id] ?? textures.characterTextures.hamdi;
  const geo = getSculptedCharGeo();

  const shellMat = new THREE.MeshPhysicalMaterial({
    map: textures.beetleShellTex,
    color: 0xffffff,
    roughness: 0.22,
    metalness: 0.26,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
  });
  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: charTex.fabricTex,
    color: 0xffffff,
    roughness: 0.34,
    metalness: 0.16,
    sheen: 0.35,
  });
  const limbMat = makeMat(spec.hairColor, 0.34, 0.16);
  const pawMat = makeMat(spec.mittColor ?? 0xfde68a, 0.45, 0.08);
  const shoeMat = new THREE.MeshPhysicalMaterial({
    map: charTex.shoeTex,
    color: 0xffffff,
    roughness: 0.36,
    metalness: 0.14,
    clearcoat: 0.45,
  });
  const soleMat = makeMat(0xf8fafc, 0.48, 0.05);
  const furMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.86,
    sheen: 0.72,
  });
  const scarfMat = new THREE.MeshPhysicalMaterial({
    map: textures.scarfStripeTex,
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.04,
    sheen: 0.65,
  });
  const scleraMat = makeMat(0xffffff, 0.14, 0.05);
  const irisMat = new THREE.MeshPhysicalMaterial({
    color: spec.eyeIrisHex,
    roughness: 0.18,
    clearcoat: 0.85,
  });
  const pupilMat = makeMat(0x0f172a, 0.1, 0.25);

  const torso = new THREE.Group();
  torso.position.set(0, 0.88, 0);
  visual.add(torso);

  const thorax = new THREE.Mesh(geo.beetleBody, bodyMat);
  torso.add(thorax);

  const shellDome = new THREE.Mesh(geo.beetleShell, shellMat);
  shellDome.position.set(0, 0.29, 0.02);
  shellDome.rotation.x = 0.14;
  torso.add(shellDome);

  const bellyMat = new THREE.MeshPhysicalMaterial({
    color: 0x9a5832,
    roughness: 0.42,
    metalness: 0.1,
    sheen: 0.3,
  });
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Mesh(SHARED_GEO.sphere, bellyMat);
    seg.scale.set(0.18 - i * 0.014, 0.095, 0.078);
    seg.position.set(0, 0.16 + i * 0.125, -0.155 - (i === 1 ? 0.01 : 0));
    torso.add(seg);
  }

  const scarfRing = new THREE.Mesh(SHARED_GEO.torus, scarfMat);
  scarfRing.rotation.x = Math.PI / 2 + 0.08;
  scarfRing.scale.set(0.168, 0.16, 0.2);
  scarfRing.position.set(0, 0.59, 0.01);
  torso.add(scarfRing);

  const scarfTail = new THREE.Mesh(geo.scarfTail, scarfMat);
  scarfTail.position.set(0.055, 0.02, -0.045);
  torso.add(scarfTail);

  const head = new THREE.Group();
  head.position.set(0, 0.67, -0.02);
  torso.add(head);

  const cranium = new THREE.Mesh(geo.headMale, shellMat);
  cranium.scale.set(1.24, 1.04, 1.18);
  cranium.position.set(0, 0.188, 0);
  head.add(cranium);

  const cheekBlushMat = makeMat(0xf87171, 0.68, 0.02, {
    transparent: true,
    opacity: 0.36,
  });
  for (const side of [-1, 1] as const) {
    const eyeball = new THREE.Mesh(SHARED_GEO.sphere, scleraMat);
    eyeball.scale.set(0.064, 0.072, 0.045);
    eyeball.position.set(side * 0.084, 0.224, -0.188);
    eyeball.rotation.y = side * -0.18;
    head.add(eyeball);

    const iris = new THREE.Mesh(SHARED_GEO.sphere, irisMat);
    iris.scale.set(0.044, 0.05, 0.028);
    iris.position.set(side * 0.082, 0.222, -0.215);
    head.add(iris);

    const pupil = new THREE.Mesh(SHARED_GEO.sphere, pupilMat);
    pupil.scale.set(0.028, 0.034, 0.018);
    pupil.position.set(side * 0.081, 0.222, -0.23);
    head.add(pupil);

    const glint = new THREE.Mesh(SHARED_GEO.sphere, scleraMat);
    glint.scale.setScalar(0.013);
    glint.position.set(side * 0.074, 0.242, -0.244);
    head.add(glint);

    const cheek = new THREE.Mesh(SHARED_GEO.sphere, cheekBlushMat);
    cheek.scale.set(0.036, 0.02, 0.012);
    cheek.position.set(side * 0.118, 0.155, -0.182);
    cheek.rotation.y = side * -0.45;
    head.add(cheek);
  }

  const smile = new THREE.Mesh(geo.smileArc, pawMat);
  smile.position.set(0, 0.022, -0.04);
  smile.scale.set(1.25, 1, 1);
  head.add(smile);

  const hatGroup = new THREE.Group();
  hatGroup.position.set(0, 0.345, 0.03);
  hatGroup.rotation.z = -0.14;
  hatGroup.rotation.x = 0.1;
  const brim = new THREE.Mesh(SHARED_GEO.torus, furMat);
  brim.rotation.x = Math.PI / 2;
  brim.scale.set(0.135, 0.135, 0.14);
  hatGroup.add(brim);
  const cone = new THREE.Mesh(
    geo.santaCone,
    new THREE.MeshPhysicalMaterial({
      color: spec.capHex ?? 0xdc2626,
      roughness: 0.58,
      sheen: 0.5,
    }),
  );
  cone.scale.setScalar(0.72);
  hatGroup.add(cone);
  const pom = new THREE.Mesh(SHARED_GEO.sphere, furMat);
  pom.scale.setScalar(0.042);
  pom.position.set(0.102, 0.188, 0.062);
  hatGroup.add(pom);
  head.add(hatGroup);

  const bulbMat = makeMat(0xfbbf24, 0.24, 0.22, {
    emissive: 0xd97706,
    emissiveIntensity: 0.4,
  });
  const buildAntenna = (side: -1 | 1): THREE.Group => {
    const antPivot = new THREE.Group();
    antPivot.position.set(side * 0.105, 0.365, -0.05);
    const stalk = new THREE.Mesh(
      side === -1 ? geo.beetleAntennaL : geo.beetleAntennaR,
      limbMat,
    );
    antPivot.add(stalk);

    const tipBulb = new THREE.Mesh(SHARED_GEO.sphere, bulbMat);
    tipBulb.scale.setScalar(0.032);
    tipBulb.position.set(side * 0.112, 0.382, -0.086);
    antPivot.add(tipBulb);

    head.add(antPivot);
    return antPivot;
  };
  const leftAntenna = buildAntenna(-1);
  const rightAntenna = buildAntenna(1);

  const buildArm = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.235, 0.495, -0.015);
    torso.add(shoulder);

    const upper = new THREE.Mesh(geo.beetleUpperArm, limbMat);
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.252, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(geo.beetleForearm, limbMat);
    elbow.add(forearm);

    const hand = new THREE.Mesh(
      side === -1 ? geo.handLeft : geo.handRight,
      pawMat,
    );
    hand.position.set(0, -0.224, -0.004);
    elbow.add(hand);

    return [shoulder, elbow];
  };
  const [leftArm, leftElbow] = buildArm(-1);
  const [rightArm, rightElbow] = buildArm(1);

  const buildLeg = (side: -1 | 1): [THREE.Group, THREE.Group] => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.132, 0.84, 0);
    visual.add(hip);

    const thigh = new THREE.Mesh(geo.beetleThigh, limbMat);
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.386, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(geo.beetleShin, limbMat);
    knee.add(shin);

    const shoeUpper = new THREE.Mesh(geo.sneakerUpper, shoeMat);
    shoeUpper.scale.set(1.06, 1, 1.02);
    knee.add(shoeUpper);

    const sole = new THREE.Mesh(geo.sneakerSole, soleMat);
    sole.scale.set(1.06, 1, 1.02);
    knee.add(sole);

    return [hip, knee];
  };
  const [leftLeg, leftKnee] = buildLeg(-1);
  const [rightLeg, rightKnee] = buildLeg(1);

  const { auraMesh, shieldMesh, magnetRing, skate } = attachSharedRuntimeEffects(
    root,
    textures,
    true,
  );

  const applyOutfit = (outfitId: OutfitId) => {
    if (outfitId === 'holiday_knit') {
      bodyMat.map = charTex.fabricTex;
      shellMat.map = textures.beetleShellTex;
      bellyMat.color.setHex(0x9a5832);
      scarfMat.map = textures.scarfStripeTex;
      scarfMat.color.setHex(0xffffff);
    } else {
      const pair = textures.outfitTextures[outfitId];
      bodyMat.map = pair.fabricTex;
      shellMat.map = pair.fabricTex;
      scarfMat.map = null;
      const st = OUTFIT_ACCENT_STYLES[outfitId] ?? OUTFIT_ACCENT_STYLES.winter_parka;
      bellyMat.color.setHex(st.accent);
      scarfMat.color.setHex(st.scarf);
    }
    bodyMat.needsUpdate = true;
    shellMat.needsUpdate = true;
    scarfMat.needsUpdate = true;
  };

  enableShadows(visual, true, false);
  return {
    root,
    visual,
    torso,
    head,
    leftArm,
    rightArm,
    leftElbow,
    rightElbow,
    leftLeg,
    rightLeg,
    leftKnee,
    rightKnee,
    leftAntenna,
    rightAntenna,
    auraMesh,
    shieldMesh,
    magnetRing,
    skateboard: skate.group,
    skateboardWheels: skate.wheels,
    applyOutfit,
    applySkateboardSkin: skate.applySkin,
  };
}

/**
 * Ortak Karakter Fabrikası: Tüm 22 karakteri tek bir CharacterRig iskeleti
 * standardında procedural Three.js geometrileriyle üretir.
 * Harici .glb dosyası gerektirmez ve eksiksiz geri düşüş garantisi sunar.
 */
export function buildCharacterById(
  charId: CharacterId,
  textures: ProceduralTexturePack,
  externalHook?: ExternalGlbHookConfig,
): CharacterRig {
  const spec = CHARACTER_APPEARANCES[charId] ?? CHARACTER_APPEARANCES.furkan;
  const proceduralRig = spec.isBeetle
    ? buildProceduralBeetleRig(spec, textures)
    : buildProceduralHumanRig(spec, textures);

  /*
   * -------------------------------------------------------------------------
   * OPSİYONEL HARİCİ .GLB MODEL KANCASI (İLERDE KULLANIM İÇİN HAZIR)
   * -------------------------------------------------------------------------
   * Şu an projede harici .glb dosyası bulunmadığından doğrudan yukarıdaki
   * procedural Three.js iskeleti kullanılır ve ağ isteği/hata oluşmaz.
   *
   * İleride `public/models/<charId>.glb` dosyalarını eklediğinizde:
   *   1) `import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';`
   *   2) `const url = externalHook?.modelUrlMap?.[charId];`
   *   3) `if (url) { new GLTFLoader().load(url, (gltf) => { ... }); }`
   * şeklinde iskeletin `visual` grubunu dinamik olarak değiştirebilirsiniz.
   * -------------------------------------------------------------------------
   */
  if (externalHook?.resolveExternalModel) {
    try {
      const replacement = externalHook.resolveExternalModel(charId, proceduralRig);
      if (replacement) {
        proceduralRig.visual.clear();
        proceduralRig.visual.add(replacement);
        enableShadows(proceduralRig.visual, true, false);
      }
    } catch {
      // Harici model yüklenemezse sessizce procedural rig ile devam et
    }
  }

  return proceduralRig;
}

export const buildCharacterRig = buildCharacterById;

/**
 * Ortak Koşma / Zıplama / Kayma / Kaykay Animasyon Standardı:
 * Bütün 22 karakterin baş, gövde, kol, dirsek, bacak, diz ve anten eklemleri
 * tek standart üzerinden sürülür.
 */
export function applyStandardCharacterMotionPose(
  rig: CharacterRig,
  params: CharacterMotionPoseParams,
): void {
  const {
    playerX,
    playerY,
    currentFloorY,
    lateralTilt,
    isGrounded,
    isSliding,
    isSkateActive,
    graceTimer,
    runPhase,
    currentSpeed,
    trampolineFlipTimer,
    squashX,
    squashY,
    isBeetle,
    donerActive,
    starterShieldActive,
    isPlaying,
    magnetActive,
    shadowMesh,
  } = params;

  rig.root.position.set(playerX, playerY, 0);
  rig.root.rotation.set(0, 0, lateralTilt);

  rig.skateboard.visible = false;
  rig.visual.rotation.y = 0;
  rig.visual.rotation.z = 0;
  rig.head.rotation.y = 0;
  rig.visual.visible =
    graceTimer > 0 ? Math.floor(graceTimer * 18) % 2 === 0 : true;

  const usesExternalGlb = Boolean(rig.externalModel?.active);

  if (isSliding) {
    rig.visual.scale.set(1.1, 0.8, 1.1);
    rig.visual.rotation.x = usesExternalGlb ? -0.95 : -1.32;
    rig.visual.position.y = 0.08;
    if (usesExternalGlb) {
      rig.externalModel!.update(params.dt ?? 1 / 60, 'slide', 1);
    } else {
      rig.torso.rotation.set(0.14, 0, 0);
      rig.head.rotation.z = 0;
      if (rig.leftAntenna && rig.rightAntenna) {
        rig.leftAntenna.rotation.set(0.65, 0, 0.55);
        rig.rightAntenna.rotation.set(0.65, 0, -0.55);
      }
      rig.leftArm.rotation.set(0.45, 0, -1.05);
      rig.rightArm.rotation.set(0.45, 0, 1.05);
      rig.leftElbow.rotation.x = -0.35;
      rig.rightElbow.rotation.x = -0.35;
      rig.leftLeg.rotation.x = 0.85;
      rig.leftKnee.rotation.x = 0.25;
      rig.rightLeg.rotation.x = -0.25;
      rig.rightKnee.rotation.x = 1.55;
    }
  } else if (isSkateActive) {
    rig.skateboard.visible = true;
    rig.skateboard.position.set(0, 0, 0);
    rig.skateboard.rotation.set(0, 0, lateralTilt * 0.45);
    for (const wheel of rig.skateboardWheels) {
      wheel.rotation.x -= currentSpeed * 0.045;
    }

    rig.visual.scale.set(squashX, squashY, squashX);
    if (!isGrounded && trampolineFlipTimer > 0) {
      const flipProgress = 1 - trampolineFlipTimer / 1.05;
      rig.visual.rotation.x = -0.08 - flipProgress * Math.PI * 2;
    } else {
      rig.visual.rotation.x = isGrounded ? 0.04 : -0.14;
    }
    rig.visual.rotation.y = 0.68;
    rig.visual.rotation.z = lateralTilt * 0.85;
    rig.visual.position.y = 0.14 + Math.sin(runPhase * 0.6) * 0.015;

    if (usesExternalGlb) {
      rig.externalModel!.update(params.dt ?? 1 / 60, 'skate', 1);
    } else {
      rig.torso.rotation.set(0.22, -0.18, 0);
      rig.head.rotation.y = -0.52;
      rig.head.rotation.z = isBeetle ? Math.sin(runPhase) * 0.04 : 0;

      if (rig.leftAntenna && rig.rightAntenna) {
        rig.leftAntenna.rotation.set(0.32, 0, 0.35);
        rig.rightAntenna.rotation.set(0.32, 0, -0.35);
      }

      rig.leftLeg.rotation.set(-0.22, 0, -0.18);
      rig.rightLeg.rotation.set(0.18, 0, 0.2);
      rig.leftKnee.rotation.x = 0.44;
      rig.rightKnee.rotation.x = 0.48;

      rig.leftArm.rotation.set(0.16, 0, -0.78);
      rig.rightArm.rotation.set(-0.22, 0, 0.8);
      rig.leftElbow.rotation.x = -0.58;
      rig.rightElbow.rotation.x = -0.58;
    }
  } else {
    rig.visual.scale.set(squashX, squashY, squashX);
    const swing = isGrounded ? Math.sin(runPhase) : 0.65;

    if (!isGrounded && trampolineFlipTimer > 0) {
      const flipProgress = 1 - trampolineFlipTimer / 1.05;
      rig.visual.rotation.x = -0.14 - flipProgress * Math.PI * 2;
    } else {
      rig.visual.rotation.x = isGrounded ? (usesExternalGlb ? 0.04 : 0.08) : -0.12;
    }
    rig.visual.position.y = isGrounded
      ? usesExternalGlb
        ? 0
        : Math.abs(Math.sin(runPhase)) * (isBeetle ? 0.085 : 0.065)
      : 0;

    if (usesExternalGlb) {
      rig.externalModel!.update(
        params.dt ?? 1 / 60,
        isGrounded ? 'run' : 'jump',
        Math.max(0.75, currentSpeed / 14),
      );
    } else {
      rig.torso.rotation.set(
        isGrounded ? 0.14 : -0.05,
        isGrounded ? swing * 0.16 : 0,
        isGrounded ? -swing * 0.035 : 0,
      );
      rig.head.rotation.y = isGrounded ? -swing * 0.1 : 0;
      rig.head.rotation.z =
        isBeetle && isGrounded ? Math.sin(runPhase) * 0.06 : 0;

      if (rig.leftAntenna && rig.rightAntenna) {
        if (!isGrounded) {
          rig.leftAntenna.rotation.set(
            -0.18 + Math.sin(runPhase) * 0.1,
            0,
            0.42,
          );
          rig.rightAntenna.rotation.set(
            -0.18 + Math.cos(runPhase) * 0.1,
            0,
            -0.42,
          );
        } else {
          rig.leftAntenna.rotation.set(
            0.25 + Math.sin(runPhase * 1.6) * 0.24,
            0,
            0.28 + Math.cos(runPhase * 1.2) * 0.14,
          );
          rig.rightAntenna.rotation.set(
            0.25 - Math.sin(runPhase * 1.6) * 0.24,
            0,
            -0.28 - Math.cos(runPhase * 1.2) * 0.14,
          );
        }
      }

      rig.leftLeg.rotation.set(swing * 0.88 + 0.06, 0, 0);
      rig.rightLeg.rotation.set(-swing * 0.88 + 0.06, 0, 0);
      rig.leftKnee.rotation.x = isGrounded
        ? Math.max(0.08, (1 - Math.cos(runPhase - 0.55)) * 0.64)
        : 1.15;
      rig.rightKnee.rotation.x = isGrounded
        ? Math.max(0.08, (1 + Math.cos(runPhase - 0.55)) * 0.64)
        : 0.75;

      const armAmp = isBeetle ? 0.96 : 0.86;
      rig.leftArm.rotation.set(
        isGrounded ? -swing * armAmp : -2.05,
        isGrounded ? -swing * 0.14 : 0,
        isGrounded ? -0.1 : -0.22,
      );
      rig.rightArm.rotation.set(
        isGrounded ? swing * armAmp : -2.05,
        isGrounded ? -swing * 0.14 : 0,
        isGrounded ? 0.1 : 0.22,
      );
      rig.leftElbow.rotation.x = isGrounded
        ? -0.95 - Math.max(0, -swing) * 0.4
        : -0.65;
      rig.rightElbow.rotation.x = isGrounded
        ? -0.95 - Math.max(0, swing) * 0.4
        : -0.65;
    }
  }

  rig.auraMesh.visible = donerActive;
  if (rig.auraMesh.visible) {
    rig.auraMesh.rotation.y += 0.08;
  }
  rig.shieldMesh.visible = starterShieldActive && isPlaying;
  if (rig.shieldMesh.visible) {
    rig.shieldMesh.rotation.y -= 0.06;
  }
  rig.magnetRing.visible = magnetActive;
  if (rig.magnetRing.visible) {
    rig.magnetRing.rotation.z += 0.1;
  }

  const heightAboveFloor = Math.max(0, playerY - currentFloorY);
  const shadowScale = Math.max(0.45, 1 - heightAboveFloor * 0.14);
  shadowMesh.position.set(playerX, currentFloorY + 0.025, 0);
  shadowMesh.scale.setScalar(shadowScale);
  (shadowMesh.material as THREE.MeshBasicMaterial).opacity = 0.54 * shadowScale;
}
