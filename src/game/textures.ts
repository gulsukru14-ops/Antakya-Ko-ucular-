import * as THREE from 'three';
import {
  CHARACTERS,
  type CharacterId,
  type MonumentKind,
  type OutfitId,
  type RegionId,
  type SkateboardSkinId,
} from './types';

export interface CharacterTextureSet {
  fabricTex: THREE.CanvasTexture;
  pantsTex: THREE.CanvasTexture;
  shoeTex: THREE.CanvasTexture;
  faceTex: THREE.CanvasTexture;
}

export interface OutfitTexturePair {
  fabricTex: THREE.CanvasTexture;
  pantsTex: THREE.CanvasTexture;
}

export interface ProceduralTexturePack {
  // Roads, Sidewalks & Water
  stoneRoadTex: THREE.CanvasTexture;
  stoneRoadBump: THREE.CanvasTexture;
  coastalTileTex: THREE.CanvasTexture;
  coastalTileBump: THREE.CanvasTexture;
  sidewalkTex: THREE.CanvasTexture;
  sidewalkBump: THREE.CanvasTexture;
  seaWaterTex: THREE.CanvasTexture;
  seaWaterBump: THREE.CanvasTexture;

  // Architecture & Landmarks
  habibiStoneTex: THREE.CanvasTexture;
  stoneWallBump: THREE.CanvasTexture;
  brickOvenTex: THREE.CanvasTexture;
  clockDialTex: THREE.CanvasTexture;
  leadDomeTex: THREE.CanvasTexture;
  antakyaHouseTex: THREE.CanvasTexture;
  iskenderunFacadeTex: THREE.CanvasTexture;
  roofTileTex: THREE.CanvasTexture;
  roofTileBump: THREE.CanvasTexture;
  marbleTex: THREE.CanvasTexture;
  turkishFlagTex: THREE.CanvasTexture;

  // Nature
  palmBarkTex: THREE.CanvasTexture;
  palmBarkBump: THREE.CanvasTexture;
  palmLeafTex: THREE.CanvasTexture;
  oliveBarkTex: THREE.CanvasTexture;

  // Obstacles & Collectibles
  woodBarrierTex: THREE.CanvasTexture;
  woodBarrierBump: THREE.CanvasTexture;
  stripedAwningTex: THREE.CanvasTexture;
  greenBlockTex: THREE.CanvasTexture;
  greenBlockBump: THREE.CanvasTexture;
  ovenFireTex: THREE.CanvasTexture;
  kunefeTex: THREE.CanvasTexture;
  copperTex: THREE.CanvasTexture;
  steelTex: THREE.CanvasTexture;
  dolmusBodyAntakyaTex: THREE.CanvasTexture;
  dolmusBodyIskenderunTex: THREE.CanvasTexture;
  dolmusGrilleTex: THREE.CanvasTexture;
  dolmusPlateTex: THREE.CanvasTexture;
  signAntakyaTex: THREE.CanvasTexture;
  signIskenderunTex: THREE.CanvasTexture;
  bazaarSignTex: THREE.CanvasTexture;
  coinTex: THREE.CanvasTexture;
  coinBump: THREE.CanvasTexture;
  meatTex: THREE.CanvasTexture;
  meatBump: THREE.CanvasTexture;
  snowFlakeTex: THREE.CanvasTexture;
  speedPadTex: THREE.CanvasTexture;
  contactShadowTex: THREE.CanvasTexture;

  // Shared Fabric Bump & Per-Character Textures
  fabricBump: THREE.CanvasTexture;
  scarfStripeTex: THREE.CanvasTexture;
  beetleShellTex: THREE.CanvasTexture;
  skateboardDeckTex: THREE.CanvasTexture;
  skateboardDeckTextures: Record<SkateboardSkinId, THREE.CanvasTexture>;
  outfitTextures: Record<Exclude<OutfitId, 'holiday_knit'>, OutfitTexturePair>;
  producerPurpleTex: THREE.CanvasTexture;
  characterTextures: Record<CharacterId, CharacterTextureSet>;

  // 3D Monument Nameplate Textures
  monumentSigns: Record<MonumentKind, THREE.CanvasTexture>;

  dispose: () => void;
}

function makeCanvas(
  w: number,
  h: number,
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  // Linear NoColorSpace for bump/roughness maps
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTexturePack(
  maxAnisotropy: number,
): ProceduralTexturePack {
  const anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  const allTextures: THREE.CanvasTexture[] = [];
  const track = <T extends THREE.CanvasTexture>(t: T): T => {
    allTextures.push(t);
    return t;
  };

  // 1. Antakya Multi-Tone Cut Cobblestone Road with Crisp Dark Mortar Joints
  const [aRoadC, aRoadCtx] = makeCanvas(512, 512);
  const [aRoadBC, aRoadBCtx] = makeCanvas(512, 512);
  aRoadCtx.fillStyle = '#3b2e24'; // deep crisp mortar joints
  aRoadCtx.fillRect(0, 0, 512, 512);
  aRoadBCtx.fillStyle = '#181818';
  aRoadBCtx.fillRect(0, 0, 512, 512);

  const rows = 14;
  const cols = 10;
  const cellW = 512 / cols;
  const cellH = 512 / rows;
  const stonePalette = [
    [224, 194, 154],
    [206, 173, 134],
    [188, 155, 118],
    [142, 132, 124],
    [232, 208, 172],
  ];
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cellW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const hash = ((r * 41 + c * 67 + r * c * 7) & 255);
      const pal = stonePalette[hash % stonePalette.length];
      const jitter = ((hash >> 3) % 18) - 9;
      const sx = c * cellW + offset + 3;
      const sy = r * cellH + 3;
      const sw = cellW - 6;
      const sh = cellH - 6;

      aRoadCtx.fillStyle = `rgb(${pal[0] + jitter}, ${pal[1] + jitter}, ${pal[2] + jitter})`;
      aRoadCtx.fillRect(sx, sy, sw, sh);
      // Top bevel highlight & lower shadow lip for crisp 3D depth
      aRoadCtx.fillStyle = 'rgba(255, 248, 232, 0.24)';
      aRoadCtx.fillRect(sx + 1, sy + 1, sw - 2, 4);
      aRoadCtx.fillStyle = 'rgba(42, 28, 18, 0.22)';
      aRoadCtx.fillRect(sx + 1, sy + sh - 4, sw - 2, 3);
      // Subtle stone grain speckles
      aRoadCtx.fillStyle = 'rgba(60, 44, 30, 0.14)';
      aRoadCtx.fillRect(sx + (hash % 24) + 4, sy + ((hash >> 2) % 16) + 5, 6, 4);

      const bVal = 190 + (hash % 50);
      aRoadBCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      aRoadBCtx.fillRect(sx, sy, sw, sh);
      aRoadBCtx.fillStyle = 'rgb(245,245,245)';
      aRoadBCtx.fillRect(sx + 2, sy + 2, sw - 4, 4);
    }
  }
  // Cut sandstone curbs & crisp dashed lane lines
  aRoadCtx.fillStyle = '#7c5333';
  aRoadCtx.fillRect(0, 0, 26, 512);
  aRoadCtx.fillRect(486, 0, 26, 512);
  aRoadCtx.fillStyle = '#a4754b';
  aRoadCtx.fillRect(2, 0, 20, 512);
  aRoadCtx.fillRect(490, 0, 20, 512);
  aRoadCtx.fillStyle = 'rgba(255, 246, 224, 0.86)';
  for (let y = 14; y < 512; y += 64) {
    aRoadCtx.fillRect(168, y, 8, 36);
    aRoadCtx.fillRect(336, y, 8, 36);
  }
  const stoneRoadTex = track(finalizeColorTex(aRoadC, anisotropy, 1, 2));
  const stoneRoadBump = track(finalizeDataTex(aRoadBC, anisotropy, 1, 2));

  // 2. İskenderun Crisp Interlocking Coastal Stone & Terracotta Paving
  const [iRoadC, iRoadCtx] = makeCanvas(512, 512);
  const [iRoadBC, iRoadBCtx] = makeCanvas(512, 512);
  iRoadCtx.fillStyle = '#334155';
  iRoadCtx.fillRect(0, 0, 512, 512);
  iRoadBCtx.fillStyle = '#202020';
  iRoadBCtx.fillRect(0, 0, 512, 512);

  for (let r = 0; r < 16; r++) {
    const off = (r % 2) * 24;
    for (let c = -1; c < 12; c++) {
      const hash = (r * 31 + c * 47) & 255;
      const isTerracotta = (r + c) % 4 === 0;
      const v = 104 + (hash % 28);
      const px = c * 48 + off + 2.5;
      const py = r * 32 + 2.5;
      iRoadCtx.fillStyle = isTerracotta
        ? `rgb(${178 + (hash % 24)}, ${82 + (hash % 18)}, ${66 + (hash % 14)})`
        : `rgb(${v + 16}, ${v + 24}, ${v + 34})`;
      iRoadCtx.fillRect(px, py, 43, 27);
      iRoadCtx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      iRoadCtx.fillRect(px + 1, py + 1, 41, 3);
      iRoadBCtx.fillStyle = `rgb(${198 + (hash % 40)},${198 + (hash % 40)},${198 + (hash % 40)})`;
      iRoadBCtx.fillRect(px, py, 43, 27);
    }
  }
  iRoadCtx.fillStyle = '#e2d4b7';
  iRoadCtx.fillRect(0, 0, 24, 512);
  iRoadCtx.fillRect(488, 0, 24, 512);
  iRoadCtx.fillStyle = '#0ea5e9';
  iRoadCtx.fillRect(24, 0, 6, 512);
  iRoadCtx.fillRect(482, 0, 6, 512);
  iRoadCtx.fillStyle = 'rgba(248, 250, 252, 0.9)';
  for (let y = 12; y < 512; y += 64) {
    iRoadCtx.fillRect(168, y, 8, 36);
    iRoadCtx.fillRect(336, y, 8, 36);
  }
  const coastalTileTex = track(finalizeColorTex(iRoadC, anisotropy, 1, 2));
  const coastalTileBump = track(finalizeDataTex(iRoadBC, anisotropy, 1, 2));

  // 2b. Sidewalk Grooved Stone Paving Texture (prevents flat sidewalk boxes)
  const [swC, swCtx] = makeCanvas(256, 512);
  const [swBC, swBCtx] = makeCanvas(256, 512);
  swCtx.fillStyle = '#6f5b48';
  swCtx.fillRect(0, 0, 256, 512);
  swBCtx.fillStyle = '#252525';
  swBCtx.fillRect(0, 0, 256, 512);
  for (let r = 0; r < 16; r++) {
    for (let c = 0; c < 4; c++) {
      const hash = (r * 19 + c * 37) & 63;
      const tone = 210 + (hash % 24) - 12;
      swCtx.fillStyle = `rgb(${tone + 14}, ${tone}, ${tone - 22})`;
      swCtx.fillRect(c * 64 + 3, r * 32 + 3, 58, 26);
      swCtx.fillStyle = 'rgba(255,250,240,0.22)';
      swCtx.fillRect(c * 64 + 4, r * 32 + 4, 56, 3);
      swBCtx.fillStyle = `rgb(${190 + (hash % 35)},${190 + (hash % 35)},${190 + (hash % 35)})`;
      swBCtx.fillRect(c * 64 + 3, r * 32 + 3, 58, 26);
    }
  }
  const sidewalkTex = track(finalizeColorTex(swC, anisotropy, 1, 4));
  const sidewalkBump = track(finalizeDataTex(swBC, anisotropy, 1, 4));

  // 3. Shimmering Wavy Mediterranean & Asi River Water (seaWaterTex + seaWaterBump)
  const [seaC, seaCtx] = makeCanvas(256, 256);
  const [seaBC, seaBCtx] = makeCanvas(256, 256);
  const seaGrad = seaCtx.createLinearGradient(0, 0, 256, 256);
  seaGrad.addColorStop(0, '#0369a1');
  seaGrad.addColorStop(0.5, '#0ea5e9');
  seaGrad.addColorStop(1, '#0284c7');
  seaCtx.fillStyle = seaGrad;
  seaCtx.fillRect(0, 0, 256, 256);
  seaBCtx.fillStyle = '#707070';
  seaBCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 95; i++) {
    const x = (i * 47) % 236;
    const y = (i * 73) % 248;
    const w = 22 + (i % 22);
    seaCtx.fillStyle =
      i % 3 === 0 ? 'rgba(255,255,255,0.36)' : 'rgba(186,230,253,0.24)';
    seaCtx.fillRect(x, y, w, 3);
    seaBCtx.fillStyle = i % 2 === 0 ? '#dcdcdc' : '#383838';
    seaBCtx.fillRect(x, y, w, 4);
  }
  const seaWaterTex = track(finalizeColorTex(seaC, anisotropy, 6, 12));
  const seaWaterBump = track(finalizeDataTex(seaBC, anisotropy, 6, 12));

  // 4. Antique Cut Stone Blocks with Deep Mortar Joints (habibiStoneTex + stoneWallBump)
  const [hsC, hsCtx] = makeCanvas(256, 256);
  const [hsBC, hsBCtx] = makeCanvas(256, 256);
  hsCtx.fillStyle = '#5c4630';
  hsCtx.fillRect(0, 0, 256, 256);
  hsBCtx.fillStyle = '#181818';
  hsBCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    const off = (r % 2) * 32;
    for (let c = -1; c < 5; c++) {
      const hash = (r * 23 + c * 19) & 63;
      const base = 210 + (hash % 26) - 13;
      const bx = c * 64 + off + 2.5;
      const by = r * 32 + 2.5;
      hsCtx.fillStyle = `rgb(${base + 20}, ${base - 4}, ${base - 46})`;
      hsCtx.fillRect(bx, by, 59, 27);
      hsCtx.fillStyle = 'rgba(255,250,235,0.24)';
      hsCtx.fillRect(bx + 1, by + 1, 57, 4);
      hsCtx.fillStyle = 'rgba(65, 42, 22, 0.2)';
      hsCtx.fillRect(bx + 1, by + 23, 57, 3);

      const bv = 192 + (hash % 48);
      hsBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      hsBCtx.fillRect(bx, by, 59, 27);
    }
  }
  const habibiStoneTex = track(finalizeColorTex(hsC, anisotropy));
  const stoneWallBump = track(finalizeDataTex(hsBC, anisotropy));

  // 4b. Warm Fired Brick Masonry (brickOvenTex) & Clock Dial (clockDialTex)
  const [bkC, bkCtx] = makeCanvas(256, 256);
  bkCtx.fillStyle = '#574538';
  bkCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 12; r++) {
    const off = (r % 2) * 24;
    for (let c = -1; c < 7; c++) {
      const h = (r * 29 + c * 17) & 31;
      bkCtx.fillStyle =
        h % 3 === 0 ? '#9a3412' : h % 3 === 1 ? '#b45309' : '#c2410c';
      bkCtx.fillRect(c * 48 + off + 2, r * 21.3 + 2, 44, 17);
      bkCtx.fillStyle = 'rgba(255, 225, 185, 0.16)';
      bkCtx.fillRect(c * 48 + off + 3, r * 21.3 + 3, 42, 3);
    }
  }
  const brickOvenTex = track(finalizeColorTex(bkC, anisotropy));

  const [ckC, ckCtx] = makeCanvas(256, 256);
  ckCtx.fillStyle = '#fffbeb';
  ckCtx.fillRect(0, 0, 256, 256);
  ckCtx.strokeStyle = '#92400e';
  ckCtx.lineWidth = 14;
  ckCtx.beginPath();
  ckCtx.arc(128, 128, 114, 0, Math.PI * 2);
  ckCtx.stroke();
  ckCtx.strokeStyle = '#1e293b';
  ckCtx.lineWidth = 4;
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2;
    ckCtx.beginPath();
    ckCtx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
    ckCtx.lineTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102);
    ckCtx.stroke();
  }
  ckCtx.lineCap = 'round';
  ckCtx.lineWidth = 8;
  ckCtx.beginPath();
  ckCtx.moveTo(128, 128);
  ckCtx.lineTo(128, 64);
  ckCtx.moveTo(128, 128);
  ckCtx.lineTo(176, 148);
  ckCtx.stroke();
  ckCtx.fillStyle = '#b45309';
  ckCtx.beginPath();
  ckCtx.arc(128, 128, 10, 0, Math.PI * 2);
  ckCtx.fill();
  const clockDialTex = track(finalizeColorTex(ckC, anisotropy));
  clockDialTex.wrapS = THREE.ClampToEdgeWrapping;
  clockDialTex.wrapT = THREE.ClampToEdgeWrapping;

  // 5. Lead-Plated Dome Texture (leadDomeTex)
  const [domeC, domeCtx] = makeCanvas(256, 256);
  domeCtx.fillStyle = '#64748b';
  domeCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    domeCtx.fillStyle = x % 32 === 0 ? '#475569' : '#94a3b8';
    domeCtx.fillRect(x, 0, 3, 256);
    domeCtx.fillStyle = 'rgba(226, 232, 240, 0.18)';
    domeCtx.fillRect(x + 3, 0, 4, 256);
  }
  for (let y = 0; y < 256; y += 32) {
    domeCtx.fillStyle = 'rgba(30, 41, 59, 0.28)';
    domeCtx.fillRect(0, y, 256, 2);
  }
  const leadDomeTex = track(finalizeColorTex(domeC, anisotropy));

  // 6. Traditional Antakya House Texture (Stone Lower Floor + Wooden Cumba Upper Floor)
  const [ahC, ahCtx] = makeCanvas(256, 256);
  // Lower half: cut stone
  ahCtx.fillStyle = '#d9b382';
  ahCtx.fillRect(0, 128, 256, 128);
  for (let r = 4; r < 8; r++) {
    const off = (r % 2) * 32;
    for (let c = -1; c < 5; c++) {
      const b = 205 + ((r * 29 + c * 17) % 24) - 12;
      ahCtx.fillStyle = `rgb(${b + 16}, ${b - 6}, ${b - 42})`;
      ahCtx.fillRect(c * 64 + off + 2, r * 32 + 2, 60, 28);
    }
  }
  // Upper half: traditional plastered & timber-framed cumba
  ahCtx.fillStyle = '#f5e6d3';
  ahCtx.fillRect(0, 0, 256, 128);
  ahCtx.fillStyle = '#5c3a21'; // Timber horizontal & vertical framing
  ahCtx.fillRect(0, 120, 256, 12);
  ahCtx.fillRect(0, 0, 256, 10);
  ahCtx.fillRect(10, 0, 10, 128);
  ahCtx.fillRect(236, 0, 10, 128);
  // Shuttered upper windows + lower arched door
  for (const wx of [44, 156]) {
    ahCtx.fillStyle = '#5c3a21';
    ahCtx.fillRect(wx, 28, 56, 76);
    ahCtx.fillStyle = '#8b5a2b';
    ahCtx.fillRect(wx + 5, 33, 21, 66);
    ahCtx.fillRect(wx + 30, 33, 21, 66);
  }
  ahCtx.fillStyle = '#4a2e16';
  ahCtx.fillRect(100, 160, 56, 96);
  const antakyaHouseTex = track(finalizeColorTex(ahC, anisotropy));

  // 7. İskenderun Facade
  const [ifC, ifCtx] = makeCanvas(256, 256);
  ifCtx.fillStyle = '#f1f5f9';
  ifCtx.fillRect(0, 0, 256, 256);
  ifCtx.fillStyle = '#0284c7';
  ifCtx.fillRect(0, 0, 256, 22);
  ifCtx.fillRect(0, 234, 256, 22);
  for (const wy of [44, 140]) {
    for (const wx of [34, 106, 178]) {
      ifCtx.fillStyle = '#1e3a5f';
      ifCtx.fillRect(wx, wy, 44, 62);
      ifCtx.fillStyle = '#7dd3fc';
      ifCtx.fillRect(wx + 4, wy + 4, 36, 54);
    }
  }
  const iskenderunFacadeTex = track(finalizeColorTex(ifC, anisotropy));

  // 8. Terracotta Roof Tiles (roofTileTex + roofTileBump)
  const [rtC, rtCtx] = makeCanvas(256, 256);
  const [rtBC, rtBCtx] = makeCanvas(256, 256);
  rtCtx.fillStyle = '#9a3412';
  rtCtx.fillRect(0, 0, 256, 256);
  rtBCtx.fillStyle = '#454545';
  rtBCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      rtCtx.fillStyle = (x + y) % 64 === 0 ? '#c2410c' : '#b45309';
      rtCtx.fillRect(x + 2, y + 2, 28, 28);
      rtCtx.fillStyle = 'rgba(255, 220, 180, 0.2)';
      rtCtx.fillRect(x + 2, y + 2, 28, 6);
      rtBCtx.fillStyle = '#d4d4d4';
      rtBCtx.fillRect(x + 2, y + 2, 28, 26);
    }
  }
  const roofTileTex = track(finalizeColorTex(rtC, anisotropy, 2, 2));
  const roofTileBump = track(finalizeDataTex(rtBC, anisotropy, 2, 2));

  // 9. Marble & Turkish Flag
  const [mbC, mbCtx] = makeCanvas(256, 256);
  mbCtx.fillStyle = '#f8f4ee';
  mbCtx.fillRect(0, 0, 256, 256);
  mbCtx.strokeStyle = 'rgba(168, 152, 134, 0.42)';
  mbCtx.lineWidth = 3;
  for (let i = 0; i < 14; i++) {
    mbCtx.beginPath();
    mbCtx.moveTo(0, i * 20);
    mbCtx.bezierCurveTo(85, i * 20 + 14, 170, i * 20 - 14, 256, i * 20 + 6);
    mbCtx.stroke();
  }
  const marbleTex = track(finalizeColorTex(mbC, anisotropy));

  const [flC, flCtx] = makeCanvas(256, 160);
  flCtx.fillStyle = '#dc2626';
  flCtx.fillRect(0, 0, 256, 160);
  flCtx.fillStyle = '#ffffff';
  flCtx.beginPath();
  flCtx.arc(96, 80, 36, 0, Math.PI * 2);
  flCtx.fill();
  flCtx.fillStyle = '#dc2626';
  flCtx.beginPath();
  flCtx.arc(105, 80, 29, 0, Math.PI * 2);
  flCtx.fill();
  flCtx.fillStyle = '#ffffff';
  flCtx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a1 = -Math.PI / 2 + (i * 2 * Math.PI) / 5 - Math.PI / 10;
    const a2 = a1 + Math.PI / 5;
    const cx = 148;
    const cy = 80;
    if (i === 0) flCtx.moveTo(cx + Math.cos(a1) * 15, cy + Math.sin(a1) * 15);
    else flCtx.lineTo(cx + Math.cos(a1) * 15, cy + Math.sin(a1) * 15);
    flCtx.lineTo(cx + Math.cos(a2) * 6, cy + Math.sin(a2) * 6);
  }
  flCtx.closePath();
  flCtx.fill();
  const turkishFlagTex = track(finalizeColorTex(flC, anisotropy));

  // 10. Nature: Palm Bark (palmBarkTex + palmBarkBump), Palm Leaf, Olive Bark
  const [pbC, pbCtx] = makeCanvas(128, 256);
  const [pbBC, pbBCtx] = makeCanvas(128, 256);
  pbCtx.fillStyle = '#8b5a2b';
  pbCtx.fillRect(0, 0, 128, 256);
  pbBCtx.fillStyle = '#707070';
  pbBCtx.fillRect(0, 0, 128, 256);
  for (let y = 0; y < 256; y += 16) {
    pbCtx.fillStyle = '#5c3a21';
    pbCtx.fillRect(0, y, 128, 4);
    pbCtx.fillStyle = '#a47141';
    pbCtx.fillRect(0, y + 4, 128, 6);
    pbBCtx.fillStyle = '#252525';
    pbBCtx.fillRect(0, y, 128, 4);
    pbBCtx.fillStyle = '#dcdcdc';
    pbBCtx.fillRect(0, y + 4, 128, 8);
  }
  const palmBarkTex = track(finalizeColorTex(pbC, anisotropy));
  const palmBarkBump = track(finalizeDataTex(pbBC, anisotropy));

  const [plC, plCtx] = makeCanvas(128, 128);
  plCtx.fillStyle = '#2e7d32';
  plCtx.fillRect(0, 0, 128, 128);
  plCtx.fillStyle = '#4caf50';
  plCtx.fillRect(60, 0, 8, 128);
  for (let y = 8; y < 128; y += 12) {
    plCtx.strokeStyle = '#1b5e20';
    plCtx.lineWidth = 2;
    plCtx.beginPath();
    plCtx.moveTo(64, y);
    plCtx.lineTo(4, y + 10);
    plCtx.moveTo(64, y);
    plCtx.lineTo(124, y + 10);
    plCtx.stroke();
  }
  const palmLeafTex = track(finalizeColorTex(plC, anisotropy));

  const [obC, obCtx] = makeCanvas(128, 256);
  obCtx.fillStyle = '#6f5e4d';
  obCtx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 40; i++) {
    obCtx.fillStyle = i % 2 === 0 ? '#4e4135' : '#8b7b6a';
    obCtx.fillRect((i * 19) % 116, (i * 31) % 230, 8, 26);
  }
  const oliveBarkTex = track(finalizeColorTex(obC, anisotropy));

  // 11. Obstacles & Collectibles: Wood Barrier + Knots + Hazard Stripes
  const [wbC, wbCtx] = makeCanvas(256, 128);
  const [wbBC, wbBCtx] = makeCanvas(256, 128);
  wbCtx.fillStyle = '#925d2d';
  wbCtx.fillRect(0, 0, 256, 128);
  wbBCtx.fillStyle = '#909090';
  wbBCtx.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 6) {
    wbCtx.fillStyle = y % 12 === 0 ? 'rgba(60,34,14,0.35)' : 'rgba(180,120,60,0.25)';
    wbCtx.fillRect(0, y, 256, 3);
    wbBCtx.fillStyle = y % 12 === 0 ? '#505050' : '#c0c0c0';
    wbBCtx.fillRect(0, y, 256, 3);
  }
  // Yellow-black warning diagonal stripe band across center
  wbCtx.save();
  wbCtx.beginPath();
  wbCtx.rect(0, 44, 256, 40);
  wbCtx.clip();
  wbCtx.fillStyle = '#f59e0b';
  wbCtx.fillRect(0, 44, 256, 40);
  wbCtx.fillStyle = '#18181b';
  for (let x = -40; x < 300; x += 32) {
    wbCtx.beginPath();
    wbCtx.moveTo(x, 44);
    wbCtx.lineTo(x + 16, 44);
    wbCtx.lineTo(x + 36, 84);
    wbCtx.lineTo(x + 20, 84);
    wbCtx.closePath();
    wbCtx.fill();
  }
  wbCtx.restore();
  const woodBarrierTex = track(finalizeColorTex(wbC, anisotropy));
  const woodBarrierBump = track(finalizeDataTex(wbBC, anisotropy));

  // 11b. Crisp Red-White Striped Bazaar Awning & Barrier Cloth (stripedAwningTex)
  const [awC, awCtx] = makeCanvas(256, 128);
  for (let x = 0; x < 256; x += 32) {
    awCtx.fillStyle = (x / 32) % 2 === 0 ? '#dc2626' : '#fff8ed';
    awCtx.fillRect(x, 0, 32, 128);
    awCtx.fillStyle = 'rgba(0,0,0,0.08)';
    awCtx.fillRect(x + 29, 0, 3, 128);
  }
  awCtx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  awCtx.fillRect(0, 0, 256, 14);
  awCtx.fillStyle = 'rgba(60, 12, 12, 0.28)';
  awCtx.fillRect(0, 114, 256, 14);
  const stripedAwningTex = track(finalizeColorTex(awC, anisotropy, 2, 1));

  // 11c. Green Stacked Market Block / Crate Texture (greenBlockTex + greenBlockBump)
  const [gbC, gbCtx] = makeCanvas(256, 256);
  const [gbBC, gbBCtx] = makeCanvas(256, 256);
  gbCtx.fillStyle = '#15803d';
  gbCtx.fillRect(0, 0, 256, 256);
  gbBCtx.fillStyle = '#757575';
  gbBCtx.fillRect(0, 0, 256, 256);
  // Crisp crate planks & recessed inner slats
  gbCtx.fillStyle = '#166534';
  gbCtx.fillRect(14, 14, 228, 228);
  gbBCtx.fillStyle = '#484848';
  gbBCtx.fillRect(14, 14, 228, 228);
  for (let row = 0; row < 4; row++) {
    const sy = 22 + row * 54;
    gbCtx.fillStyle = row % 2 === 0 ? '#22c55e' : '#16a34a';
    gbCtx.fillRect(22, sy, 212, 44);
    gbCtx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    gbCtx.fillRect(22, sy, 212, 5);
    gbCtx.fillStyle = 'rgba(5, 46, 22, 0.32)';
    gbCtx.fillRect(22, sy + 39, 212, 5);
    gbBCtx.fillStyle = '#d4d4d4';
    gbBCtx.fillRect(22, sy, 212, 44);
  }
  // Outer bevel frame & corner reinforcement ribs
  gbCtx.strokeStyle = '#14532d';
  gbCtx.lineWidth = 14;
  gbCtx.strokeRect(7, 7, 242, 242);
  gbCtx.fillStyle = '#86efac';
  gbCtx.fillRect(18, 118, 220, 20);
  gbCtx.fillStyle = '#15803d';
  gbCtx.fillRect(22, 122, 212, 12);
  const greenBlockTex = track(finalizeColorTex(gbC, anisotropy));
  const greenBlockBump = track(finalizeDataTex(gbBC, anisotropy));

  // 11d. Künefe Oven Front Ember & Fire Glow Texture (ovenFireTex)
  const [ofC, ofCtx] = makeCanvas(256, 160);
  const fireGrad = ofCtx.createRadialGradient(128, 108, 12, 128, 96, 128);
  fireGrad.addColorStop(0, '#fef08a');
  fireGrad.addColorStop(0.32, '#fb923c');
  fireGrad.addColorStop(0.68, '#ea580c');
  fireGrad.addColorStop(1, '#7f1d1d');
  ofCtx.fillStyle = fireGrad;
  ofCtx.fillRect(0, 0, 256, 160);
  // Stylized glowing flame tongues & bright embers
  for (let i = 0; i < 7; i++) {
    const fx = 28 + i * 33;
    const fh = 58 + (i % 3) * 24;
    ofCtx.fillStyle = i % 2 === 0 ? '#fde047' : '#fb923c';
    ofCtx.beginPath();
    ofCtx.moveTo(fx - 16, 148);
    ofCtx.quadraticCurveTo(fx - 6, 148 - fh * 0.7, fx, 148 - fh);
    ofCtx.quadraticCurveTo(fx + 6, 148 - fh * 0.7, fx + 16, 148);
    ofCtx.closePath();
    ofCtx.fill();
  }
  // Dark iron grate bars across lower oven opening
  ofCtx.fillStyle = 'rgba(24, 12, 8, 0.85)';
  ofCtx.fillRect(0, 134, 256, 26);
  for (let gx = 28; gx <= 228; gx += 40) {
    ofCtx.fillRect(gx, 24, 8, 136);
  }
  const ovenFireTex = track(finalizeColorTex(ofC, anisotropy));
  ovenFireTex.wrapS = THREE.ClampToEdgeWrapping;
  ovenFireTex.wrapT = THREE.ClampToEdgeWrapping;

  // Künefe Golden Shredded Kadayıf + Pistachio + Copper
  const [kfC, kfCtx] = makeCanvas(128, 128);
  kfCtx.fillStyle = '#d97706';
  kfCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 180; i++) {
    kfCtx.strokeStyle = i % 2 === 0 ? '#fbbf24' : '#b45309';
    kfCtx.lineWidth = 2;
    const x = (i * 23) % 128;
    const y = (i * 41) % 128;
    kfCtx.beginPath();
    kfCtx.moveTo(x, y);
    kfCtx.lineTo(x + 14, y + ((i % 5) - 2) * 4);
    kfCtx.stroke();
  }
  const kunefeTex = track(finalizeColorTex(kfC, anisotropy));

  const [cpC, cpCtx] = makeCanvas(128, 128);
  const cpG = cpCtx.createLinearGradient(0, 0, 128, 128);
  cpG.addColorStop(0, '#f59e0b');
  cpG.addColorStop(0.5, '#b45309');
  cpG.addColorStop(1, '#fbbf24');
  cpCtx.fillStyle = cpG;
  cpCtx.fillRect(0, 0, 128, 128);
  const copperTex = track(finalizeColorTex(cpC, anisotropy));

  const [stC, stCtx] = makeCanvas(128, 128);
  const stG = stCtx.createLinearGradient(0, 0, 128, 0);
  stG.addColorStop(0, '#cbd5e1');
  stG.addColorStop(0.5, '#f8fafc');
  stG.addColorStop(1, '#94a3b8');
  stCtx.fillStyle = stG;
  stCtx.fillRect(0, 0, 128, 128);
  const steelTex = track(finalizeColorTex(stC, anisotropy));

  // Dolmuş Livery Body, Radiator Grille, License Plate & Destination Signboards
  const makeDolmusBody = (
    upperHex: string,
    lowerHex: string,
    stripeHex: string,
    badgeBg: string,
    badgeFg: string,
    label: string,
  ) => {
    const [dc, dCtx] = makeCanvas(512, 256);
    // Top cabin & roof: warm cream or cool coastal tint (never pure white so ACES never clips)
    dCtx.fillStyle = upperHex;
    dCtx.fillRect(0, 0, 512, 114);
    dCtx.fillStyle = 'rgba(30, 41, 59, 0.14)';
    dCtx.fillRect(0, 0, 512, 16);

    // Beltline & painted stripe band
    dCtx.fillStyle = '#1e293b';
    dCtx.fillRect(0, 108, 512, 10);
    dCtx.fillStyle = stripeHex;
    dCtx.fillRect(0, 118, 512, 42);

    // Lower painted body skirt
    const lg = dCtx.createLinearGradient(0, 160, 0, 256);
    lg.addColorStop(0, lowerHex);
    lg.addColorStop(1, '#1e293b');
    dCtx.fillStyle = lg;
    dCtx.fillRect(0, 160, 512, 96);

    // Subtle vertical door & panel seams
    dCtx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    for (const sx of [108, 256, 404]) {
      dCtx.fillRect(sx, 22, 4, 214);
    }

    // Crisp side route nameplate
    dCtx.fillStyle = badgeBg;
    dCtx.fillRect(116, 121, 280, 36);
    dCtx.strokeStyle = badgeFg;
    dCtx.lineWidth = 2.5;
    dCtx.strokeRect(119, 124, 274, 30);
    dCtx.fillStyle = badgeFg;
    dCtx.font = 'bold 21px sans-serif';
    dCtx.textAlign = 'center';
    dCtx.textBaseline = 'middle';
    dCtx.fillText(label, 256, 139);

    const tex = track(finalizeColorTex(dc, anisotropy));
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  };

  const dolmusBodyAntakyaTex = makeDolmusBody(
    '#e8dcc6',
    '#b45309',
    '#dc2626',
    '#1c1917',
    '#fde047',
    'ANTAKYA - ÇARŞI',
  );
  const dolmusBodyIskenderunTex = makeDolmusBody(
    '#d8e6f2',
    '#075985',
    '#0284c7',
    '#0f172a',
    '#38bdf8',
    'İSKENDERUN - SAHİL',
  );

  // Dolmuş Front Radiator Grille Texture
  const [grC, grCtx] = makeCanvas(256, 128);
  grCtx.fillStyle = '#1e293b';
  grCtx.fillRect(0, 0, 256, 128);
  grCtx.strokeStyle = '#64748b';
  grCtx.lineWidth = 8;
  grCtx.strokeRect(4, 4, 248, 120);
  for (let y = 20; y <= 104; y += 20) {
    grCtx.fillStyle = '#0f172a';
    grCtx.fillRect(18, y - 5, 220, 12);
    grCtx.fillStyle = '#94a3b8';
    grCtx.fillRect(20, y - 2, 216, 4);
  }
  grCtx.fillStyle = '#f59e0b';
  grCtx.beginPath();
  grCtx.arc(128, 64, 18, 0, Math.PI * 2);
  grCtx.fill();
  grCtx.fillStyle = '#1e293b';
  grCtx.beginPath();
  grCtx.arc(128, 64, 10, 0, Math.PI * 2);
  grCtx.fill();
  const dolmusGrilleTex = track(finalizeColorTex(grC, anisotropy));
  dolmusGrilleTex.wrapS = THREE.ClampToEdgeWrapping;
  dolmusGrilleTex.wrapT = THREE.ClampToEdgeWrapping;
  dolmusGrilleTex.needsUpdate = true;

  // Turkish License Plate Texture (31 HTY 01)
  const [plC2, plCtx2] = makeCanvas(256, 64);
  plCtx2.fillStyle = '#cfd6df';
  plCtx2.fillRect(0, 0, 256, 64);
  plCtx2.strokeStyle = '#1f2937';
  plCtx2.lineWidth = 5;
  plCtx2.strokeRect(3, 3, 250, 58);
  plCtx2.fillStyle = '#1d4ed8';
  plCtx2.fillRect(6, 6, 36, 52);
  plCtx2.fillStyle = '#ffffff';
  plCtx2.font = 'bold 17px sans-serif';
  plCtx2.textAlign = 'center';
  plCtx2.textBaseline = 'middle';
  plCtx2.fillText('TR', 24, 34);
  plCtx2.fillStyle = '#111827';
  plCtx2.font = 'bold 31px sans-serif';
  plCtx2.fillText('31 HTY 01', 148, 34);
  const dolmusPlateTex = track(finalizeColorTex(plC2, anisotropy));
  dolmusPlateTex.wrapS = THREE.ClampToEdgeWrapping;
  dolmusPlateTex.wrapT = THREE.ClampToEdgeWrapping;
  dolmusPlateTex.needsUpdate = true;

  const makeDestSign = (label: string, bg: string, fg: string) => {
    const [c, ctx] = makeCanvas(320, 72);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 320, 72);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 312, 64);
    ctx.fillStyle = fg;
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 160, 37);
    const tex = track(finalizeColorTex(c, anisotropy));
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    return tex;
  };

  const signAntakyaTex = makeDestSign('ANTAKYA - ÇARŞI', '#1e293b', '#fbbf24');
  const signIskenderunTex = makeDestSign(
    'İSKENDERUN - SAHİL',
    '#0f172a',
    '#38bdf8',
  );
  const bazaarSignTex = makeDestSign('UZUN ÇARŞI', '#5c2d16', '#fde68a');

  // Coin Texture + Relief Bump Map
  const [cnC, cnCtx] = makeCanvas(128, 128);
  const [cnBC, cnBCtx] = makeCanvas(128, 128);
  cnCtx.fillStyle = '#f59e0b';
  cnCtx.fillRect(0, 0, 128, 128);
  cnCtx.beginPath();
  cnCtx.arc(64, 64, 54, 0, Math.PI * 2);
  cnCtx.fillStyle = '#fbbf24';
  cnCtx.fill();
  cnCtx.lineWidth = 6;
  cnCtx.strokeStyle = '#fef08a';
  cnCtx.stroke();
  // Star emblem in center
  cnCtx.fillStyle = '#fef08a';
  cnCtx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? 30 : 12;
    if (i === 0) cnCtx.moveTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
    else cnCtx.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
  }
  cnCtx.closePath();
  cnCtx.fill();

  cnBCtx.fillStyle = '#505050';
  cnBCtx.fillRect(0, 0, 128, 128);
  cnBCtx.strokeStyle = '#ffffff';
  cnBCtx.lineWidth = 8;
  cnBCtx.beginPath();
  cnBCtx.arc(64, 64, 52, 0, Math.PI * 2);
  cnBCtx.stroke();
  cnBCtx.fillStyle = '#ffffff';
  cnBCtx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? 30 : 12;
    if (i === 0) cnBCtx.moveTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
    else cnBCtx.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
  }
  cnBCtx.closePath();
  cnBCtx.fill();
  const coinTex = track(finalizeColorTex(cnC, anisotropy));
  const coinBump = track(finalizeDataTex(cnBC, anisotropy));

  // Grilled Kebab / Meat Skewer Texture + Bump Relief
  const [mtC, mtCtx] = makeCanvas(128, 128);
  const [mtBC, mtBCtx] = makeCanvas(128, 128);
  mtCtx.fillStyle = '#8c2f16';
  mtCtx.fillRect(0, 0, 128, 128);
  mtBCtx.fillStyle = '#686868';
  mtBCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 64; i++) {
    const rx = (i * 19) % 116;
    const ry = (i * 29) % 116;
    mtCtx.fillStyle = i % 3 === 0 ? '#c2410c' : i % 3 === 1 ? '#7c2d12' : '#431407';
    mtCtx.fillRect(rx, ry, 18, 10);
    mtBCtx.fillStyle = i % 2 === 0 ? '#dcdcdc' : '#303030';
    mtBCtx.fillRect(rx, ry, 18, 10);
  }
  mtCtx.fillStyle = 'rgba(251, 191, 36, 0.42)';
  for (let i = 0; i < 28; i++) {
    mtCtx.fillRect((i * 31) % 120, (i * 43) % 120, 4, 4);
  }
  const meatTex = track(finalizeColorTex(mtC, anisotropy));
  const meatBump = track(finalizeDataTex(mtBC, anisotropy));

  // Soft Radial Snowflake Particle Sprite Texture
  const [snC, snCtx] = makeCanvas(64, 64);
  const snGrad = snCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  snGrad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  snGrad.addColorStop(0.45, 'rgba(240, 249, 255, 0.85)');
  snGrad.addColorStop(1, 'rgba(240, 249, 255, 0.0)');
  snCtx.fillStyle = snGrad;
  snCtx.fillRect(0, 0, 64, 64);
  const snowFlakeTex = track(finalizeColorTex(snC, 1));
  snowFlakeTex.wrapS = THREE.ClampToEdgeWrapping;
  snowFlakeTex.wrapT = THREE.ClampToEdgeWrapping;

  // Speed Pad & Contact Shadow
  const [padC, pCtx] = makeCanvas(128, 256);
  pCtx.fillStyle = '#0f172a';
  pCtx.fillRect(0, 0, 128, 256);
  pCtx.strokeStyle = '#38bdf8';
  pCtx.lineWidth = 6;
  pCtx.strokeRect(4, 4, 120, 248);
  for (let y = 50; y <= 210; y += 64) {
    pCtx.strokeStyle = y === 114 ? '#fbbf24' : '#38bdf8';
    pCtx.lineWidth = 14;
    pCtx.lineCap = 'round';
    pCtx.lineJoin = 'round';
    pCtx.beginPath();
    pCtx.moveTo(26, y + 26);
    pCtx.lineTo(64, y - 16);
    pCtx.lineTo(102, y + 26);
    pCtx.stroke();
  }
  const speedPadTex = track(finalizeColorTex(padC, anisotropy));

  const [shC, shCtx] = makeCanvas(128, 128);
  const shGrad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  shGrad.addColorStop(0, 'rgba(15, 10, 5, 0.62)');
  shGrad.addColorStop(0.55, 'rgba(15, 10, 5, 0.28)');
  shGrad.addColorStop(1, 'rgba(15, 10, 5, 0.0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadowTex = track(finalizeColorTex(shC, 1));
  contactShadowTex.wrapS = THREE.ClampToEdgeWrapping;
  contactShadowTex.wrapT = THREE.ClampToEdgeWrapping;

  // 12. Shared Woven Fabric Bump Map & Per-Character Fabric / Pants / Shoe / Face Textures
  const [fbC, fbCtx] = makeCanvas(128, 128);
  fbCtx.fillStyle = '#808080';
  fbCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 4) {
    for (let x = 0; x < 128; x += 4) {
      fbCtx.fillStyle = (x + y) % 8 === 0 ? '#a8a8a8' : '#585858';
      fbCtx.fillRect(x, y, 2, 2);
    }
  }
  const fabricBump = track(finalizeDataTex(fbC, anisotropy, 2, 2));

  // Festive Red-White Striped Scarf & Glossy Chestnut Beetle Shell Textures
  const [sfC, sfCtx] = makeCanvas(128, 128);
  for (let y = 0; y < 128; y += 32) {
    sfCtx.fillStyle = y % 64 === 0 ? '#dc2626' : '#f8fafc';
    sfCtx.fillRect(0, y, 128, 32);
    sfCtx.fillStyle = 'rgba(0,0,0,0.06)';
    sfCtx.fillRect(0, y + 28, 128, 4);
  }
  sfCtx.fillStyle = '#fbbf24';
  sfCtx.fillRect(0, 62, 128, 4);
  const scarfStripeTex = track(finalizeColorTex(sfC, anisotropy, 2, 2));

  const [btC, btCtx] = makeCanvas(256, 256);
  const btGrad = btCtx.createRadialGradient(110, 90, 14, 128, 128, 150);
  btGrad.addColorStop(0, '#7c3f1d');
  btGrad.addColorStop(0.55, '#4a210c');
  btGrad.addColorStop(1, '#261005');
  btCtx.fillStyle = btGrad;
  btCtx.fillRect(0, 0, 256, 256);
  // Subtle wing-case center seam & curved carapace segment lines
  btCtx.fillStyle = 'rgba(20, 8, 2, 0.55)';
  btCtx.fillRect(125, 0, 6, 256);
  btCtx.strokeStyle = 'rgba(255, 210, 170, 0.16)';
  btCtx.lineWidth = 3;
  for (const sy of [64, 128, 192]) {
    btCtx.beginPath();
    btCtx.moveTo(12, sy);
    btCtx.quadraticCurveTo(128, sy + 18, 244, sy);
    btCtx.stroke();
  }
  const beetleShellTex = track(finalizeColorTex(btC, anisotropy));

  const makeCharacterTextures = (
    id: CharacterId,
    baseHex: string,
    accentHex: string,
    pantsHex: string,
    shoeHex: string,
    hasBeard = false,
    isFemale = false,
    irisHex = '#3f2a1d',
  ): CharacterTextureSet => {
    // Festive Winter Sweater / Coat Fabric + Snowflake & Holiday Knit Pattern
    const [fc, fctx] = makeCanvas(256, 256);
    fctx.fillStyle = baseHex;
    fctx.fillRect(0, 0, 256, 256);
    fctx.fillStyle = 'rgba(255,255,255,0.07)';
    for (let y = 0; y < 256; y += 4) {
      fctx.fillRect(0, y, 256, 1);
    }
    fctx.fillStyle = 'rgba(0,0,0,0.09)';
    for (let x = 0; x < 256; x += 6) {
      fctx.fillRect(x, 0, 1, 256);
    }

    if (id === 'hamdi') {
      // Glossy caramel-chestnut front thorax & cozy winter stripe
      const g = fctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, '#6b3417');
      g.addColorStop(0.55, '#52250e');
      g.addColorStop(1, '#361607');
      fctx.fillStyle = g;
      fctx.fillRect(0, 0, 256, 256);
      fctx.strokeStyle = 'rgba(255, 224, 190, 0.22)';
      fctx.lineWidth = 4;
      for (const y of [76, 132, 188]) {
        fctx.beginPath();
        fctx.moveTo(20, y);
        fctx.quadraticCurveTo(128, y + 16, 236, y);
        fctx.stroke();
      }
    } else {
      // Natural wool/fleece sweater knit gradient without harsh seam bars on limbs
      const torsoGrad = fctx.createLinearGradient(0, 0, 0, 256);
      torsoGrad.addColorStop(0, 'rgba(255,255,255,0.14)');
      torsoGrad.addColorStop(0.5, 'rgba(0,0,0,0)');
      torsoGrad.addColorStop(1, 'rgba(0,0,0,0.2)');
      fctx.fillStyle = torsoGrad;
      fctx.fillRect(0, 0, 256, 256);

      // Fine vertical knit ribs & soft heather weave
      for (let rx = 0; rx < 256; rx += 6) {
        fctx.fillStyle =
          rx % 12 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
        fctx.fillRect(rx, 0, 2, 256);
      }
      // Subtle winter diamond flecks (soft opacity so they enrich knit without puppet stripes)
      fctx.fillStyle =
        id === 'emre' ? 'rgba(250, 204, 21, 0.25)' : 'rgba(255, 255, 255, 0.16)';
      for (let sy = 44; sy <= 200; sy += 78) {
        for (let sx = 24; sx < 246; sx += 44) {
          fctx.beginPath();
          fctx.moveTo(sx, sy - 6);
          fctx.lineTo(sx + 5, sy);
          fctx.lineTo(sx, sy + 6);
          fctx.lineTo(sx - 5, sy);
          fctx.closePath();
          fctx.fill();
        }
      }
    }
    const fabricTex = track(finalizeColorTex(fc, anisotropy));

    // Clean woven denim / athletic jogger texture without joint-ring borders
    const [pc, pctx] = makeCanvas(128, 128);
    pctx.fillStyle = pantsHex;
    pctx.fillRect(0, 0, 128, 128);
    const pantsGrad = pctx.createLinearGradient(0, 0, 128, 0);
    pantsGrad.addColorStop(0, 'rgba(0,0,0,0.14)');
    pantsGrad.addColorStop(0.5, 'rgba(255,255,255,0.06)');
    pantsGrad.addColorStop(1, 'rgba(0,0,0,0.14)');
    pctx.fillStyle = pantsGrad;
    pctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 128; i += 4) {
      pctx.fillStyle =
        i % 8 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.045)';
      pctx.fillRect(i, 0, 1, 128);
    }
    const pantsTex = track(finalizeColorTex(pc, anisotropy));

    // Sneaker / Winter Boot texture with toe guard, laces, heel counter & sole stripe
    const [sc, sctx] = makeCanvas(128, 128);
    sctx.fillStyle = shoeHex;
    sctx.fillRect(0, 0, 128, 128);
    sctx.fillStyle = 'rgba(0,0,0,0.18)';
    sctx.fillRect(0, 0, 128, 22);
    sctx.fillStyle = '#f8fafc';
    sctx.fillRect(0, 96, 128, 32); // crisp white sole band
    sctx.fillStyle = 'rgba(255,255,255,0.22)';
    sctx.fillRect(10, 68, 108, 24);
    sctx.strokeStyle = '#ffffff';
    sctx.lineWidth = 4;
    for (let ly = 32; ly <= 72; ly += 13) {
      sctx.beginPath();
      sctx.moveTo(34, ly);
      sctx.lineTo(94, ly);
      sctx.stroke();
    }
    const shoeTex = track(finalizeColorTex(sc, anisotropy));

    // Expressive Natural Face Texture (mapped cleanly to front facePatch)
    const [fac, factx] = makeCanvas(256, 256);
    factx.fillStyle = id === 'hamdi' ? '#633015' : '#f1c29b';
    factx.fillRect(0, 0, 256, 256);
    if (id !== 'hamdi') {
      const faceShade = factx.createRadialGradient(128, 118, 24, 128, 128, 145);
      faceShade.addColorStop(0, 'rgba(255, 240, 224, 0.24)');
      faceShade.addColorStop(1, 'rgba(180, 110, 74, 0.18)');
      factx.fillStyle = faceShade;
      factx.fillRect(0, 0, 256, 256);
    }
    // Warm rosy cheeks
    factx.fillStyle =
      id === 'hamdi' ? 'rgba(248, 113, 113, 0.35)' : 'rgba(239, 108, 108, 0.24)';
    factx.beginPath();
    factx.arc(54, 146, 22, 0, Math.PI * 2);
    factx.arc(202, 146, 22, 0, Math.PI * 2);
    factx.fill();

    if (id !== 'hamdi') {
      // Natural tapered eyebrows
      factx.strokeStyle = '#1f1916';
      factx.lineWidth = 9;
      factx.lineCap = 'round';
      factx.beginPath();
      factx.moveTo(56, 66);
      factx.quadraticCurveTo(78, 56, 102, 64);
      factx.moveTo(154, 64);
      factx.quadraticCurveTo(178, 56, 200, 66);
      factx.stroke();
      // Natural Eyes (almond sclera + warm iris + pupil + glint + lash line)
      for (const ex of [78, 178]) {
        factx.fillStyle = '#ffffff';
        factx.beginPath();
        factx.ellipse(ex, 98, 22, 17, 0, 0, Math.PI * 2);
        factx.fill();
        factx.fillStyle = isFemale ? irisHex : '#3f2a1d';
        factx.beginPath();
        factx.arc(ex, 98, 11, 0, Math.PI * 2);
        factx.fill();
        factx.fillStyle = '#0f172a';
        factx.beginPath();
        factx.arc(ex, 98, 5.5, 0, Math.PI * 2);
        factx.fill();
        factx.fillStyle = '#ffffff';
        factx.beginPath();
        factx.arc(ex + 3.5, 93, 3.2, 0, Math.PI * 2);
        factx.fill();
        factx.strokeStyle = '#1c1917';
        factx.lineWidth = isFemale ? 4.5 : 3.5;
        factx.beginPath();
        factx.arc(ex, 98, 20, Math.PI * 1.15, Math.PI * 1.85);
        factx.stroke();
      }
      // Subtle nose bridge shadow
      factx.fillStyle = 'rgba(165, 96, 60, 0.25)';
      factx.beginPath();
      factx.ellipse(128, 134, 8, 10, 0, 0, Math.PI * 2);
      factx.fill();
    }

    // Beard for Furkan or confident warm smile
    if (hasBeard) {
      factx.fillStyle = '#241b17';
      factx.beginPath();
      factx.arc(128, 176, 74, 0, Math.PI);
      factx.fill();
    }
    factx.strokeStyle =
      hasBeard || id === 'hamdi'
        ? '#fff7ed'
        : isFemale
          ? '#be185d'
          : '#9a3412';
    factx.lineWidth = isFemale ? 6 : 7;
    factx.lineCap = 'round';
    factx.beginPath();
    factx.arc(128, id === 'hamdi' ? 156 : 162, 26, 0.22, Math.PI - 0.22);
    factx.stroke();

    const faceTex = track(finalizeColorTex(fac, anisotropy));
    faceTex.wrapS = THREE.ClampToEdgeWrapping;
    faceTex.wrapT = THREE.ClampToEdgeWrapping;

    return { fabricTex, pantsTex, shoeTex, faceTex };
  };

  const femaleIrisPalette: Partial<Record<CharacterId, string>> = {
    busra: '#4c1d95',
    rumeysa: '#0f766e',
    zeynep: '#6b21a8',
    hatice: '#9d174d',
    elif: '#1e3a8a',
    melis: '#b45309',
    esra: '#0369a1',
    ece: '#7e22ce',
    derya: '#be123c',
    cemre: '#059669',
  };

  const characterTextures = Object.fromEntries(
    CHARACTERS.map((char) => [
      char.id,
      makeCharacterTextures(
        char.id,
        char.id === 'hamdi' ? '#52250e' : char.accentColor,
        char.secondaryColor,
        char.pantsColor,
        char.shoeColor,
        char.id === 'furkan' || char.id === 'mehmet',
        char.gender === 'female',
        femaleIrisPalette[char.id] ?? '#3f2a1d',
      ),
    ]),
  ) as Record<CharacterId, CharacterTextureSet>;

  // 13. High-Contrast Crisp 3D Monument Nameplate Signboards
  const makeMonumentSign = (title: string, bg: string, border: string) => {
    const [c, ctx] = makeCanvas(640, 144);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 640, 144);
    ctx.strokeStyle = border;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 628, 132);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, 608, 112);

    let fontSize = 44;
    ctx.font = `900 ${fontSize}px sans-serif`;
    while (ctx.measureText(title).width > 568 && fontSize > 26) {
      fontSize -= 2;
      ctx.font = `900 ${fontSize}px sans-serif`;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillText(title, 322, 75);
    ctx.fillStyle = '#fffbeb';
    ctx.fillText(title, 320, 72);
    const tex = track(finalizeColorTex(c, anisotropy));
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };

  const monumentSigns: Record<MonumentKind, THREE.CanvasTexture> = {
    habibi_neccar: makeMonumentSign('HABİBİ NECCAR CAMİİ', '#1c120c', '#fbbf24'),
    ulu_camii: makeMonumentSign('ANTAKYA ULU CAMİİ', '#1c120c', '#f59e0b'),
    kaptan_pasa: makeMonumentSign('KAPTAN MEHMET PAŞA CAMİİ', '#082f49', '#38bdf8'),
    uzun_carsi: makeMonumentSign('UZUN ÇARŞI', '#3a1608', '#fde047'),
    meclis_binasi: makeMonumentSign('HATAY MECLİS BİNASI', '#291009', '#fde68a'),
    ataturk_aniti: makeMonumentSign('ATATÜRK ANITI', '#5a1111', '#fef08a'),
  };

  // 14. Sporty Skateboard Deck Texture (skateboardDeckTex)
  const [skC, skCtx] = makeCanvas(128, 256);
  skCtx.fillStyle = '#1e1b4b';
  skCtx.fillRect(0, 0, 128, 256);
  // Grip tape grain
  for (let i = 0; i < 420; i++) {
    skCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.22)';
    skCtx.fillRect((i * 37) % 126, (i * 59) % 254, 2, 2);
  }
  // Neon purple & cyan racing stripes down center + star emblem
  skCtx.fillStyle = '#9b30ff';
  skCtx.fillRect(14, 0, 10, 256);
  skCtx.fillRect(104, 0, 10, 256);
  skCtx.fillStyle = '#38bdf8';
  skCtx.fillRect(56, 20, 16, 216);
  skCtx.fillStyle = '#facc15';
  skCtx.beginPath();
  skCtx.arc(64, 128, 18, 0, Math.PI * 2);
  skCtx.fill();
  const skateboardDeckTex = track(finalizeColorTex(skC, anisotropy));
  skateboardDeckTex.wrapS = THREE.ClampToEdgeWrapping;
  skateboardDeckTex.wrapT = THREE.ClampToEdgeWrapping;

  // 14b. Additional Market Skateboard Deck Skins (flame, frost, royal)
  const makeSkateDeckTex = (
    bgHex: string,
    stripeA: string,
    stripeB: string,
    emblemHex: string,
    mode: 'flame' | 'frost' | 'royal',
  ) => {
    const [c, ctx] = makeCanvas(128, 256);
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 360; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.22)';
      ctx.fillRect((i * 41) % 126, (i * 63) % 254, 2, 2);
    }
    ctx.fillStyle = stripeA;
    ctx.fillRect(10, 0, 12, 256);
    ctx.fillRect(106, 0, 12, 256);
    ctx.fillStyle = stripeB;
    ctx.fillRect(54, 14, 20, 228);

    if (mode === 'flame') {
      for (let y = 24; y < 235; y += 36) {
        ctx.fillStyle = emblemHex;
        ctx.beginPath();
        ctx.moveTo(64, y - 16);
        ctx.lineTo(84, y + 10);
        ctx.lineTo(64, y + 4);
        ctx.lineTo(44, y + 10);
        ctx.closePath();
        ctx.fill();
      }
    } else if (mode === 'frost') {
      ctx.strokeStyle = emblemHex;
      ctx.lineWidth = 4;
      for (const cy of [64, 128, 192]) {
        ctx.beginPath();
        ctx.moveTo(40, cy);
        ctx.lineTo(88, cy);
        ctx.moveTo(64, cy - 22);
        ctx.lineTo(64, cy + 22);
        ctx.moveTo(48, cy - 16);
        ctx.lineTo(80, cy + 16);
        ctx.moveTo(80, cy - 16);
        ctx.lineTo(48, cy + 16);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = emblemHex;
      ctx.lineWidth = 4;
      ctx.strokeRect(26, 20, 76, 216);
      ctx.fillStyle = emblemHex;
      ctx.beginPath();
      ctx.moveTo(64, 96);
      ctx.lineTo(86, 128);
      ctx.lineTo(64, 160);
      ctx.lineTo(42, 128);
      ctx.closePath();
      ctx.fill();
    }
    const tex = track(finalizeColorTex(c, anisotropy));
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };

  const skateboardDeckTextures: Record<SkateboardSkinId, THREE.CanvasTexture> = {
    classic: skateboardDeckTex,
    flame: makeSkateDeckTex('#451a03', '#f97316', '#ef4444', '#fde047', 'flame'),
    frost: makeSkateDeckTex('#082f49', '#38bdf8', '#e0f2fe', '#ffffff', 'frost'),
    royal: makeSkateDeckTex('#2e1065', '#facc15', '#9b30ff', '#fde047', 'royal'),
    emerald_dash: makeSkateDeckTex('#064e3b', '#34d399', '#a7f3d0', '#ffffff', 'frost'),
    sunset_wave: makeSkateDeckTex('#881337', '#fb7185', '#f97316', '#fde047', 'flame'),
    neon_cyber: makeSkateDeckTex('#1e1b4b', '#e879f9', '#22d3ee', '#ffffff', 'royal'),
    copper_kunefe: makeSkateDeckTex('#7c2d12', '#fbbf24', '#d97706', '#fef08a', 'royal'),
    marine_turbo: makeSkateDeckTex('#0f172a', '#0ea5e9', '#f8fafc', '#38bdf8', 'frost'),
    crimson_hawk: makeSkateDeckTex('#18181b', '#ef4444', '#991b1b', '#fca5a5', 'flame'),
    obsidian_pro: makeSkateDeckTex('#09090b', '#e2e8f0', '#475569', '#ffffff', 'royal'),
    hatay_legend: makeSkateDeckTex('#3b0764', '#fde047', '#c084fc', '#fef08a', 'royal'),
  };

  // 14c. Market Outfit Fabric & Pants Texture Sets
  const makeOutfitPair = (
    topHex: string,
    stripeHex: string,
    pantsHex: string,
    pantsStripeHex: string,
    pattern: 'parka' | 'track' | 'royal',
  ): OutfitTexturePair => {
    const [tc, tctx] = makeCanvas(256, 256);
    tctx.fillStyle = topHex;
    tctx.fillRect(0, 0, 256, 256);
    const tGrad = tctx.createLinearGradient(0, 0, 0, 256);
    tGrad.addColorStop(0, 'rgba(255,255,255,0.16)');
    tGrad.addColorStop(0.55, 'rgba(0,0,0,0)');
    tGrad.addColorStop(1, 'rgba(0,0,0,0.25)');
    tctx.fillStyle = tGrad;
    tctx.fillRect(0, 0, 256, 256);

    if (pattern === 'parka') {
      // Quilted horizontal puffer baffles + frost trim
      tctx.strokeStyle = 'rgba(15, 23, 42, 0.38)';
      tctx.lineWidth = 4;
      for (let y = 32; y < 256; y += 36) {
        tctx.beginPath();
        tctx.moveTo(0, y);
        tctx.lineTo(256, y);
        tctx.stroke();
      }
      tctx.fillStyle = stripeHex;
      tctx.fillRect(120, 0, 16, 256);
    } else if (pattern === 'track') {
      // Sporty racing bands down sleeves/torso
      tctx.fillStyle = stripeHex;
      tctx.fillRect(18, 0, 18, 256);
      tctx.fillRect(220, 0, 18, 256);
      tctx.fillStyle = 'rgba(255,255,255,0.22)';
      tctx.fillRect(42, 0, 6, 256);
      tctx.fillRect(208, 0, 6, 256);
    } else {
      // Royal Hatay gold diamond brocade weave
      tctx.strokeStyle = stripeHex;
      tctx.lineWidth = 3;
      for (let y = 36; y <= 220; y += 52) {
        for (let x = 32; x < 240; x += 52) {
          tctx.beginPath();
          tctx.moveTo(x, y - 12);
          tctx.lineTo(x + 12, y);
          tctx.lineTo(x, y + 12);
          tctx.lineTo(x - 12, y);
          tctx.closePath();
          tctx.stroke();
        }
      }
      tctx.fillStyle = stripeHex;
      tctx.fillRect(0, 114, 256, 12);
    }
    const fabricTex = track(finalizeColorTex(tc, anisotropy));

    const [pc, pctx] = makeCanvas(128, 128);
    pctx.fillStyle = pantsHex;
    pctx.fillRect(0, 0, 128, 128);
    pctx.fillStyle = pantsStripeHex;
    pctx.fillRect(10, 0, 10, 128);
    pctx.fillRect(108, 0, 10, 128);
    const pantsTex = track(finalizeColorTex(pc, anisotropy));
    return { fabricTex, pantsTex };
  };

  const outfitTextures: Record<
    Exclude<OutfitId, 'holiday_knit'>,
    OutfitTexturePair
  > = {
    winter_parka: makeOutfitPair('#1e3a8a', '#bae6fd', '#0f172a', '#38bdf8', 'parka'),
    street_track: makeOutfitPair('#18181b', '#2dd4bf', '#27272a', '#2dd4bf', 'track'),
    royal_gold: makeOutfitPair('#581c87', '#fde047', '#1e102e', '#f59e0b', 'royal'),
    antakya_velvet: makeOutfitPair('#9f1239', '#fef3c7', '#3f0c1d', '#fb7185', 'royal'),
    harbiye_emerald: makeOutfitPair('#065f46', '#a7f3d0', '#064e3b', '#34d399', 'parka'),
    iskenderun_navy: makeOutfitPair('#0c4a6e', '#f8fafc', '#0f172a', '#0ea5e9', 'parka'),
    kunefe_amber: makeOutfitPair('#9a3412', '#fde047', '#431407', '#fb923c', 'royal'),
    amanos_carbon: makeOutfitPair('#111827', '#ef4444', '#09090b', '#f87171', 'track'),
    snow_crystal: makeOutfitPair('#0369a1', '#f0f9ff', '#0c4a6e', '#7dd3fc', 'parka'),
    asi_sunset: makeOutfitPair('#be185d', '#fcd34d', '#500724', '#f43f5e', 'track'),
    midnight_neon: makeOutfitPair('#1e1b4b', '#c084fc', '#09090b', '#facc15', 'royal'),
  };

  // 15. High-Contrast Purple "Yapımcı HAKAN GÜL" Wall Mural Texture
  const [prC, prCtx] = makeCanvas(1024, 256);
  prCtx.fillStyle = '#f7efe3'; // light warm stone-plaster wall plaque backing
  prCtx.fillRect(0, 0, 1024, 256);
  // Subtle stucco grain so it feels painted on stone wall
  for (let i = 0; i < 240; i++) {
    prCtx.fillStyle =
      i % 2 === 0 ? 'rgba(180, 155, 125, 0.14)' : 'rgba(255, 255, 255, 0.25)';
    prCtx.fillRect((i * 73) % 1010, (i * 47) % 244, 14, 10);
  }
  // Crisp outer & inner purple trim frame
  prCtx.strokeStyle = '#6b21a8';
  prCtx.lineWidth = 14;
  prCtx.strokeRect(10, 10, 1004, 236);
  prCtx.strokeStyle = '#9b30ff';
  prCtx.lineWidth = 4;
  prCtx.strokeRect(24, 24, 976, 208);

  const producerTitle = 'Yapımcı HAKAN GÜL';
  let pFont = 88;
  prCtx.font = `900 ${pFont}px "Outfit", "Plus Jakarta Sans", sans-serif`;
  while (prCtx.measureText(producerTitle).width > 910 && pFont > 48) {
    pFont -= 2;
    prCtx.font = `900 ${pFont}px "Outfit", "Plus Jakarta Sans", sans-serif`;
  }
  prCtx.textAlign = 'center';
  prCtx.textBaseline = 'middle';
  // Deep shadow & crisp edge outline + vibrant #9b30ff purple fill
  prCtx.fillStyle = 'rgba(36, 10, 62, 0.35)';
  prCtx.fillText(producerTitle, 517, 134);
  prCtx.lineJoin = 'round';
  prCtx.strokeStyle = '#3b0764';
  prCtx.lineWidth = 10;
  prCtx.strokeText(producerTitle, 512, 128);
  prCtx.fillStyle = '#9b30ff';
  prCtx.fillText(producerTitle, 512, 128);
  const producerPurpleTex = track(finalizeColorTex(prC, anisotropy));
  producerPurpleTex.wrapS = THREE.ClampToEdgeWrapping;
  producerPurpleTex.wrapT = THREE.ClampToEdgeWrapping;

  return {
    stoneRoadTex,
    stoneRoadBump,
    coastalTileTex,
    coastalTileBump,
    sidewalkTex,
    sidewalkBump,
    seaWaterTex,
    seaWaterBump,
    habibiStoneTex,
    stoneWallBump,
    brickOvenTex,
    clockDialTex,
    leadDomeTex,
    antakyaHouseTex,
    iskenderunFacadeTex,
    roofTileTex,
    roofTileBump,
    marbleTex,
    turkishFlagTex,
    palmBarkTex,
    palmBarkBump,
    palmLeafTex,
    oliveBarkTex,
    woodBarrierTex,
    woodBarrierBump,
    stripedAwningTex,
    greenBlockTex,
    greenBlockBump,
    ovenFireTex,
    kunefeTex,
    copperTex,
    steelTex,
    dolmusBodyAntakyaTex,
    dolmusBodyIskenderunTex,
    dolmusGrilleTex,
    dolmusPlateTex,
    signAntakyaTex,
    signIskenderunTex,
    bazaarSignTex,
    coinTex,
    coinBump,
    meatTex,
    meatBump,
    snowFlakeTex,
    speedPadTex,
    contactShadowTex,
    fabricBump,
    scarfStripeTex,
    beetleShellTex,
    skateboardDeckTex,
    skateboardDeckTextures,
    outfitTextures,
    producerPurpleTex,
    characterTextures,
    monumentSigns,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}

export function getRegionSignTexture(
  pack: ProceduralTexturePack,
  region: RegionId,
): THREE.CanvasTexture {
  return region === 'antakya' ? pack.signAntakyaTex : pack.signIskenderunTex;
}
