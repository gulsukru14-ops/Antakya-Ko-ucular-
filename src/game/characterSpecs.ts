import { CHARACTERS, type CharacterGender, type CharacterId } from './types';

export type CharacterTorsoStyle =
  | 'scarf'
  | 'coat_fur'
  | 'hoodie'
  | 'zip_sweater'
  | 'vest'
  | 'royal_trim';

export type CharacterHeadStyle =
  | 'none'
  | 'santa_cap'
  | 'mini_santa_cap'
  | 'beanie'
  | 'fur_band'
  | 'sailor_driver_cap'
  | 'visor_neon'
  | 'hood'
  | 'royal_crown'
  | 'ribbon_band';

export type CharacterHairStyle =
  | 'short'
  | 'styled_quiff'
  | 'ponytail'
  | 'long_hair'
  | 'wavy_bob'
  | 'antennae';

export type CharacterFacialHairStyle =
  | 'none'
  | 'stubble'
  | 'mustache'
  | 'goatee'
  | 'full_beard';

export type CharacterEyewearStyle = 'none' | 'round_glasses' | 'aviators';

export type CharacterExtraAccessory =
  | 'none'
  | 'beetle_shell'
  | 'wristbands'
  | 'lightning_badge'
  | 'hair_bow'
  | 'fur_cuffs'
  | 'earmuffs'
  | 'silver_pendant'
  | 'heart_pendant'
  | 'brass_belt'
  | 'inventor_pack'
  | 'sport_whistle'
  | 'epaulets'
  | 'gold_medallion'
  | 'mountaineer_pack'
  | 'headphones'
  | 'neon_cuffs'
  | 'shoulder_pack'
  | 'parkour_sash'
  | 'royal_cape';

export interface CharacterAppearanceSpec {
  id: CharacterId;
  name: string;
  gender: CharacterGender;
  price: number;
  isBeetle?: boolean;
  isFemale: boolean;
  shoulderScale: number;
  shirtHex: number;
  accentColor: number;
  pantsHex: number;
  shoeHex: number;
  hairColor: number;
  eyeIrisHex: number;
  torsoStyle: CharacterTorsoStyle;
  headStyle: CharacterHeadStyle;
  capHex?: number;
  capTrimHex?: number;
  hairStyle: CharacterHairStyle;
  facialHair: CharacterFacialHairStyle;
  eyewear: CharacterEyewearStyle;
  extraAccessory: CharacterExtraAccessory;
  mittColor?: number;
}

function parseHexColor(cssHex: string, fallback: number): number {
  const clean = cssHex.trim().replace(/^#/, '');
  const parsed = Number.parseInt(clean, 16);
  return Number.isFinite(parsed) ? parsed : fallback;
}

interface AppearanceOverride {
  shoulderScale: number;
  accentColor: number;
  eyeIrisHex: number;
  torsoStyle: CharacterTorsoStyle;
  headStyle: CharacterHeadStyle;
  capHex?: number;
  capTrimHex?: number;
  hairStyle: CharacterHairStyle;
  facialHair: CharacterFacialHairStyle;
  eyewear: CharacterEyewearStyle;
  extraAccessory: CharacterExtraAccessory;
  mittColor?: number;
}

const APPEARANCE_OVERRIDES: Record<CharacterId, AppearanceOverride> = {
  furkan: {
    shoulderScale: 1.08,
    accentColor: 0xf8fafc,
    eyeIrisHex: 0x3b2316,
    torsoStyle: 'scarf',
    headStyle: 'santa_cap',
    capHex: 0xdc2626,
    hairStyle: 'styled_quiff',
    facialHair: 'full_beard',
    eyewear: 'none',
    extraAccessory: 'wristbands',
  },
  hamdi: {
    shoulderScale: 1.06,
    accentColor: 0xdc2626,
    eyeIrisHex: 0x7c2d12,
    torsoStyle: 'scarf',
    headStyle: 'mini_santa_cap',
    capHex: 0xdc2626,
    hairStyle: 'antennae',
    facialHair: 'none',
    eyewear: 'none',
    extraAccessory: 'beetle_shell',
    mittColor: 0xfde68a,
  },
  hakan: {
    shoulderScale: 1.12,
    accentColor: 0xf8fafc,
    eyeIrisHex: 0x3b2316,
    torsoStyle: 'zip_sweater',
    headStyle: 'none',
    capHex: 0x6d28d9,
    capTrimHex: 0xc4b5fd,
    hairStyle: 'styled_quiff',
    facialHair: 'stubble',
    eyewear: 'none',
    extraAccessory: 'lightning_badge',
    mittColor: 0x6d28d9,
  },
  busra: {
    shoulderScale: 0.92,
    accentColor: 0xfff1f2,
    eyeIrisHex: 0x4c1d95,
    torsoStyle: 'scarf',
    headStyle: 'santa_cap',
    capHex: 0xe11d48,
    hairStyle: 'ponytail',
    facialHair: 'none',
    eyewear: 'none',
    extraAccessory: 'hair_bow',
  },
  mustafa: {
    shoulderScale: 1.14,
    accentColor: 0x9f1239,
    eyeIrisHex: 0x3b2316,
    torsoStyle: 'coat_fur',
    headStyle: 'fur_band',
    hairStyle: 'short',
    facialHair: 'goatee',
    eyewear: 'none',
    extraAccessory: 'fur_cuffs',
  },
  rumeysa: {
    shoulderScale: 0.92,
    accentColor: 0x2dd4bf,
    eyeIrisHex: 0x0f766e,
    torsoStyle: 'coat_fur',
    headStyle: 'fur_band',
    hairStyle: 'wavy_bob',
    facialHair: 'none',
    eyewear: 'none',
    extraAccessory: 'earmuffs',
    mittColor: 0xf0fdfa,
  },
  zeynep: {
    shoulderScale: 0.92,
    accentColor: 0xe2e8f0,
    eyeIrisHex: 0x6b21a8,
    torsoStyle: 'royal_trim',
    headStyle: 'ribbon_band',
    capHex: 0x7e22ce,
    capTrimHex: 0xe2e8f0,
    hairStyle: 'long_hair',
    facialHair: 'none',
    eyewear: 'round_glasses',
    extraAccessory: 'silver_pendant',
    mittColor: 0xe2e8f0,
  },
  hatice: {
    shoulderScale: 0.92,
    accentColor: 0xfdf2f8,
    eyeIrisHex: 0x9d174d,
    torsoStyle: 'royal_trim',
    headStyle: 'santa_cap',
    capHex: 0xec4899,
    hairStyle: 'ponytail',
    facialHair: 'none',
    eyewear: 'none',
    extraAccessory: 'heart_pendant',
    mittColor: 0xf9a8d4,
  },
  mehmet: {
    shoulderScale: 1.12,
    accentColor: 0xfef3c7,
    eyeIrisHex: 0x3b2316,
    torsoStyle: 'vest',
    headStyle: 'none',
    capHex: 0xb45309,
    capTrimHex: 0xfef3c7,
    hairStyle: 'short',
    facialHair: 'full_beard',
    eyewear: 'none',
    extraAccessory: 'brass_belt',
    mittColor: 0xb45309,
  },
  emre: {
    shoulderScale: 1.07,
    accentColor: 0xfacc15,
    eyeIrisHex: 0x3b2316,
    torsoStyle: 'zip_sweater',
    headStyle: 'santa_cap',
    capHex: 0x15803d,
    capTrimHex: 0xfacc15,
    hairStyle: 'short',
    facialHair: 'none',
    eyewear: 'round_glasses',
    extraAccessory: 'inventor_pack',
    mittColor: 0x15803d,
  },
  elif: {
    shoulderScale: 0.92,
    accentColor: 0xfacc15,
    eyeIrisHex: 0x1e3a8a,
    torsoStyle: 'zip_sweater',
    headStyle: 'beanie',
    capHex: 0x1e3a8a,
    capTrimHex: 0xfacc15,
    hairStyle: 'ponytail',
    facialHair: 'none',
    eyewear: 'none',
    extraAccessory: 'sport_whistle',
    mittColor: 0xfacc15,
  },
  burak: {
    shoulderScale: 1.09,
    accentColor: 0xf8fafc,
    eyeIrisHex: 0x3b2316,
    torsoStyle: 'vest',
    headStyle: 'sailor_driver_cap',
    capHex: 0x1e3a8a,
    capTrimHex: 0xf8fafc,
    hairStyle: 'short',
    facialHair: 'stubble',
    eyewear: 'none',
    extraAccessory: 'epaulets',
    mittColor: 0x1d4ed8,
  },
  melis: {
    shoulderScale: 0.92,
    accentColor: 0xfde047,
    eyeIrisHex: 0xb45309,
    torsoStyle: 'royal_trim',
    headStyle: 'ribbon_band',
    capHex: 0xea580c,
    capTrimHex: 0xfde047,
    hairStyle: 'long_hair',
    facialHair: 'none',
    eyewear: 'none',
    extraAccessory: 'gold_medallion',
    mittColor: 0xfde047,
  },
  kerem: {
    shoulderScale: 1.1,
    accentColor: 0xef4444,
    eyeIrisHex: 0x3b2316,
    torsoStyle: 'hoodie',
    headStyle: 'beanie',
    capHex: 0x18181b,
    capTrimHex: 0xef4444,
    hairStyle: 'styled_quiff',
    facialHair: 'stubble',
    eyewear: 'none',
    extraAccessory: 'mountaineer_pack',
    mittColor: 0xef4444,
  },
  esra: {
    shoulderScale: 0.92,
    accentColor: 0xbae6fd,
    eyeIrisHex: 0x0369a1,
    torsoStyle: 'coat_fur',
    headStyle: 'fur_band',
    hairStyle: 'long_hair',
    facialHair: 'none',
    eyewear: 'none',
    extraAccessory: 'earmuffs',
    mittColor: 0xe0f2fe,
  },
  cemre: {
    shoulderScale: 0.92,
    accentColor: 0xfef08a,
    eyeIrisHex: 0x059669,
    torsoStyle: 'zip_sweater',
    headStyle: 'ribbon_band',
    capHex: 0x059669,
    capTrimHex: 0xfef08a,
    hairStyle: 'long_hair',
    facialHair: 'none',
    eyewear: 'none',
    extraAccessory: 'headphones',
    mittColor: 0x10b981,
  },
  can: {
    shoulderScale: 1.07,
    accentColor: 0xf8fafc,
    eyeIrisHex: 0x3b2316,
    torsoStyle: 'vest',
    headStyle: 'sailor_driver_cap',
    capHex: 0x0369a1,
    capTrimHex: 0xe2e8f0,
    hairStyle: 'short',
    facialHair: 'mustache',
    eyewear: 'aviators',
    mittColor: 0x0284c7,
    extraAccessory: 'none',
  },
  ece: {
    shoulderScale: 0.92,
    accentColor: 0xc084fc,
    eyeIrisHex: 0x7e22ce,
    torsoStyle: 'zip_sweater',
    headStyle: 'visor_neon',
    capHex: 0x9333ea,
    capTrimHex: 0xe879f9,
    hairStyle: 'wavy_bob',
    facialHair: 'none',
    eyewear: 'none',
    extraAccessory: 'neon_cuffs',
    mittColor: 0xa855f7,
  },
  oguz: {
    shoulderScale: 1.11,
    accentColor: 0xfef3c7,
    eyeIrisHex: 0x3b2316,
    torsoStyle: 'scarf',
    headStyle: 'beanie',
    capHex: 0x78350f,
    capTrimHex: 0xfef3c7,
    hairStyle: 'short',
    facialHair: 'stubble',
    eyewear: 'none',
    extraAccessory: 'shoulder_pack',
    mittColor: 0x92400e,
  },
  derya: {
    shoulderScale: 0.92,
    accentColor: 0xfcd34d,
    eyeIrisHex: 0xbe123c,
    torsoStyle: 'zip_sweater',
    headStyle: 'ribbon_band',
    capHex: 0xf43f5e,
    capTrimHex: 0xfcd34d,
    hairStyle: 'ponytail',
    facialHair: 'none',
    eyewear: 'aviators',
    extraAccessory: 'wristbands',
    mittColor: 0xfb7185,
  },
  kaan: {
    shoulderScale: 1.09,
    accentColor: 0xdc2626,
    eyeIrisHex: 0x3b2316,
    torsoStyle: 'hoodie',
    headStyle: 'hood',
    capHex: 0x27272a,
    capTrimHex: 0xdc2626,
    hairStyle: 'styled_quiff',
    facialHair: 'stubble',
    eyewear: 'none',
    extraAccessory: 'parkour_sash',
    mittColor: 0x27272a,
  },
  arda: {
    shoulderScale: 1.13,
    accentColor: 0xfacc15,
    eyeIrisHex: 0x3b2316,
    torsoStyle: 'royal_trim',
    headStyle: 'royal_crown',
    capHex: 0x581c87,
    capTrimHex: 0xfacc15,
    hairStyle: 'styled_quiff',
    facialHair: 'stubble',
    eyewear: 'none',
    extraAccessory: 'royal_cape',
    mittColor: 0xfacc15,
  },
};

export const CHARACTER_APPEARANCES: Record<CharacterId, CharacterAppearanceSpec> =
  CHARACTERS.reduce(
    (acc, char) => {
      const ov = APPEARANCE_OVERRIDES[char.id];
      acc[char.id] = {
        id: char.id,
        name: char.name,
        gender: char.gender,
        price: char.price,
        isBeetle: char.id === 'hamdi',
        isFemale: char.gender === 'female',
        shoulderScale: ov.shoulderScale,
        shirtHex: parseHexColor(char.accentColor, 0xb91c1c),
        accentColor: ov.accentColor,
        pantsHex: parseHexColor(char.pantsColor, 0x1e293b),
        shoeHex: parseHexColor(char.shoeColor, 0xdc2626),
        hairColor: parseHexColor(char.hairColor, 0x1f1916),
        eyeIrisHex: ov.eyeIrisHex,
        torsoStyle: ov.torsoStyle,
        headStyle: ov.headStyle,
        capHex: ov.capHex,
        capTrimHex: ov.capTrimHex,
        hairStyle: ov.hairStyle,
        facialHair: ov.facialHair,
        eyewear: ov.eyewear,
        extraAccessory: ov.extraAccessory,
        mittColor: ov.mittColor,
      };
      return acc;
    },
    {} as Record<CharacterId, CharacterAppearanceSpec>,
  );
