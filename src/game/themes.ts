import { PieceType, ThemeId } from './types';

export interface PieceMaterialSpec {
  color: string;
  emissive: string;
  accent: string;
}

export interface ThemePalette {
  id: ThemeId;
  label: string;
  backgroundHex: string;
  fogHex: string;
  fogDensity: number;
  tableColor: string;
  tableRoughness: number;
  tableMetalness: number;
  frameWoodColor: string;
  frameWoodRoughness: number;
  frameTrimColor: string;
  frameTrimMetalness: number;
  frameTrimRoughness: number;
  backplateBg: string;
  backplateLine: string;
  backplateMajorLine: string;
  keyLightColor: string;
  keyLightIntensity: number;
  hemiSkyColor: string;
  hemiGroundColor: string;
  hemiIntensity: number;
  rimLightColor: string;
  rimLightIntensity: number;
  blockRoughness: number;
  blockMetalness: number;
  blockClearcoat: number;
  blockClearcoatRoughness: number;
  isCrystal: boolean;
  isKeycap: boolean;
  inlayColor: string;
  inlayRoughness: number;
  inlayMetalness: number;
  accentColor: string;
  hudSurface: string;
  hudBorder: string;
  hudText: string;
  hudMuted: string;
  pieces: Record<PieceType, PieceMaterialSpec>;
}

export const THEMES: Record<ThemeId, ThemePalette> = {
  [ThemeId.ATELIER]: {
    id: ThemeId.ATELIER,
    label: 'Atelier',
    backgroundHex: '#181a20',
    fogHex: '#181a20',
    fogDensity: 0.015,
    tableColor: '#25211e',
    tableRoughness: 0.86,
    tableMetalness: 0.04,
    frameWoodColor: '#3f2e24',
    frameWoodRoughness: 0.72,
    frameTrimColor: '#c9a467',
    frameTrimMetalness: 0.9,
    frameTrimRoughness: 0.24,
    backplateBg: '#1c1e24',
    backplateLine: '#2b2e37',
    backplateMajorLine: '#3c404c',
    keyLightColor: '#ffe7c7',
    keyLightIntensity: 2.35,
    hemiSkyColor: '#a8bdd8',
    hemiGroundColor: '#46372d',
    hemiIntensity: 1.05,
    rimLightColor: '#90c2e7',
    rimLightIntensity: 1.15,
    blockRoughness: 0.28,
    blockMetalness: 0.06,
    blockClearcoat: 0.82,
    blockClearcoatRoughness: 0.16,
    isCrystal: false,
    isKeycap: false,
    inlayColor: '#d9c5a0',
    inlayRoughness: 0.38,
    inlayMetalness: 0.45,
    accentColor: '#e5a454',
    hudSurface: 'rgba(24, 26, 32, 0.86)',
    hudBorder: 'rgba(229, 194, 138, 0.22)',
    hudText: '#f4efe6',
    hudMuted: '#a6a095',
    pieces: {
      [PieceType.I]: { color: '#4ea8a6', emissive: '#103536', accent: '#99dbd9' }, // Celadon Teal
      [PieceType.O]: { color: '#e3b34c', emissive: '#422c07', accent: '#f7db8e' }, // Sunlit Ochre
      [PieceType.T]: { color: '#9c71b8', emissive: '#2c173a', accent: '#cfb3e3' }, // Plum Glaze
      [PieceType.S]: { color: '#6ba870', emissive: '#163319', accent: '#a8d6ac' }, // Sage Jade
      [PieceType.Z]: { color: '#d46355', emissive: '#3e1510', accent: '#f09e93' }, // Terracotta Coral
      [PieceType.J]: { color: '#4d7cb8', emissive: '#12243e', accent: '#96b9e6' }, // Cobalt Slip
      [PieceType.L]: { color: '#df8549', emissive: '#401d07', accent: '#f5be93' }, // Burnt Amber
    },
  },
  [ThemeId.GEODE]: {
    id: ThemeId.GEODE,
    label: 'Geode',
    backgroundHex: '#101622',
    fogHex: '#101622',
    fogDensity: 0.017,
    tableColor: '#151c29',
    tableRoughness: 0.58,
    tableMetalness: 0.18,
    frameWoodColor: '#202838',
    frameWoodRoughness: 0.42,
    frameTrimColor: '#b7c7dc',
    frameTrimMetalness: 0.94,
    frameTrimRoughness: 0.18,
    backplateBg: '#0e1420',
    backplateLine: '#1d293e',
    backplateMajorLine: '#2d3f5e',
    keyLightColor: '#eef5ff',
    keyLightIntensity: 2.6,
    hemiSkyColor: '#7eb2f0',
    hemiGroundColor: '#1b2033',
    hemiIntensity: 1.0,
    rimLightColor: '#c7b8ff',
    rimLightIntensity: 1.5,
    blockRoughness: 0.12,
    blockMetalness: 0.12,
    blockClearcoat: 1.0,
    blockClearcoatRoughness: 0.05,
    isCrystal: true,
    isKeycap: false,
    inlayColor: '#d9e6ff',
    inlayRoughness: 0.18,
    inlayMetalness: 0.85,
    accentColor: '#7fd6df',
    hudSurface: 'rgba(14, 20, 32, 0.86)',
    hudBorder: 'rgba(127, 214, 223, 0.25)',
    hudText: '#edf3fc',
    hudMuted: '#8ca1bd',
    pieces: {
      [PieceType.I]: { color: '#3cd0dc', emissive: '#0a4850', accent: '#a8f2f7' }, // Aquamarine
      [PieceType.O]: { color: '#f3cb4e', emissive: '#4d3a08', accent: '#fff0ad' }, // Citrine
      [PieceType.T]: { color: '#b47bf0', emissive: '#381959', accent: '#e3c7ff' }, // Amethyst
      [PieceType.S]: { color: '#45cc84', emissive: '#0d4227', accent: '#a3f0c6' }, // Emerald
      [PieceType.Z]: { color: '#ea5f7a', emissive: '#4b111e', accent: '#ffb0bf' }, // Tourmaline
      [PieceType.J]: { color: '#4c8bf5', emissive: '#112a57', accent: '#a6c7ff' }, // Sapphire
      [PieceType.L]: { color: '#f49546', emissive: '#4e2508', accent: '#ffd0a6' }, // Imperial Topaz
    },
  },
  [ThemeId.TERMINAL]: {
    id: ThemeId.TERMINAL,
    label: 'Keycap',
    backgroundHex: '#1b1b1d',
    fogHex: '#1b1b1d',
    fogDensity: 0.015,
    tableColor: '#29292c',
    tableRoughness: 0.84,
    tableMetalness: 0.05,
    frameWoodColor: '#3a3a3f',
    frameWoodRoughness: 0.55,
    frameTrimColor: '#8d8f96',
    frameTrimMetalness: 0.82,
    frameTrimRoughness: 0.3,
    backplateBg: '#19191b',
    backplateLine: '#2d2d32',
    backplateMajorLine: '#424249',
    keyLightColor: '#fff5e6',
    keyLightIntensity: 2.25,
    hemiSkyColor: '#c9d1dc',
    hemiGroundColor: '#312f2b',
    hemiIntensity: 1.05,
    rimLightColor: '#f3d7b3',
    rimLightIntensity: 0.95,
    blockRoughness: 0.62,
    blockMetalness: 0.02,
    blockClearcoat: 0.14,
    blockClearcoatRoughness: 0.55,
    isCrystal: false,
    isKeycap: true,
    inlayColor: '#202124',
    inlayRoughness: 0.72,
    inlayMetalness: 0.08,
    accentColor: '#ea5c36',
    hudSurface: 'rgba(27, 27, 29, 0.88)',
    hudBorder: 'rgba(220, 214, 200, 0.2)',
    hudText: '#f0ece1',
    hudMuted: '#9e9a91',
    pieces: {
      [PieceType.I]: { color: '#61a5b0', emissive: '#102427', accent: '#c9e2e6' }, // Slate Cyan PBT
      [PieceType.O]: { color: '#e2bd4b', emissive: '#382a08', accent: '#f7e5ab' }, // Mustard GMK
      [PieceType.T]: { color: '#8f7aa6', emissive: '#221a2a', accent: '#d2c8de' }, // Heather Violet
      [PieceType.S]: { color: '#6e9c72', emissive: '#162618', accent: '#c2dac4' }, // Olive Matcha
      [PieceType.Z]: { color: '#df5536', emissive: '#3c130a', accent: '#f4b0a0' }, // Retro Vermilion
      [PieceType.J]: { color: '#4d6ea8', emissive: '#121d33', accent: '#aebfdf' }, // Denim Blue
      [PieceType.L]: { color: '#e3833e', emissive: '#3a1c08', accent: '#f4caa9' }, // Tangerine PBT
    },
  },
};

export const THEME_ORDER: readonly ThemeId[] = [
  ThemeId.ATELIER,
  ThemeId.GEODE,
  ThemeId.TERMINAL,
];
