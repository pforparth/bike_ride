export type GamePhase = 'title' | 'playing' | 'paused' | 'crashed';

export type TimeOfDay = 'golden' | 'day' | 'night';

export type TrafficMode = 'two-way' | 'one-way';

export type CameraMode = 'chase' | 'low' | 'cockpit';

export interface BikePaint {
  id: string;
  label: string;
  hex: number;
  css: string;
  metalness: number;
  roughness: number;
  clearcoat: number;
}

export const BIKE_PAINTS: BikePaint[] = [
  {
    id: 'taxi-amber',
    label: 'Taxi Amber',
    hex: 0xf59e0b,
    css: '#f59e0b',
    metalness: 0.45,
    roughness: 0.24,
    clearcoat: 1.0,
  },
  {
    id: 'signal-red',
    label: 'Racing Red',
    hex: 0xdc2626,
    css: '#dc2626',
    metalness: 0.5,
    roughness: 0.22,
    clearcoat: 1.0,
  },
  {
    id: 'hudson-cobalt',
    label: 'Hudson Blue',
    hex: 0x2563eb,
    css: '#2563eb',
    metalness: 0.65,
    roughness: 0.2,
    clearcoat: 1.0,
  },
  {
    id: 'graphite-matte',
    label: 'Stealth Graphite',
    hex: 0x334155,
    css: '#334155',
    metalness: 0.35,
    roughness: 0.58,
    clearcoat: 0.15,
  },
];

export interface CalloutEvent {
  id: number;
  text: string;
  sub?: string;
  tone: 'amber' | 'red' | 'cyan' | 'white';
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  speedMph: number;
  gear: number;
  rpmRatio: number;
  distanceMiles: number;
  nitro: number; // 0..100
  armor: number; // 0..maxArmor
  maxArmor: number;
  isBoosting: boolean;
  isOncoming: boolean;
  combo: number;
  nearMisses: number;
  tokensCollected: number;
  topSpeedMph: number;
  streetName: string;
  districtName: string;
  crashReason: string;
  callout: CalloutEvent | null;
  hitFlashId: number;
  isNewBest: boolean;
  muted: boolean;
  cameraMode: CameraMode;
  timeOfDay: TimeOfDay;
  trafficMode: TrafficMode;
  paintId: string;
}

export interface GameConfig {
  timeOfDay: TimeOfDay;
  trafficMode: TrafficMode;
  paintId: string;
  cameraMode: CameraMode;
  muted: boolean;
}

// Road geometry constants (meters)
export const ROAD_WIDTH = 16.4;
export const LANE_WIDTH = 3.7;
export const LANE_CENTERS = [-5.55, -1.85, 1.85, 5.55] as const;
export const BIKE_HALF_BOUND = ROAD_WIDTH * 0.5 - 1.15;
export const SIDEWALK_WIDTH = 6.2;
export const CHUNK_LENGTH = 56;
export const CHUNK_COUNT = 8;

// Speed bounds (m/s)
export const BASE_CRUISE_SPEED = 27; // ~60 mph
export const MIN_SPEED = 12; // ~27 mph
export const MAX_NORMAL_SPEED = 64; // ~143 mph
export const MAX_BOOST_SPEED = 86; // ~192 mph
export const MPS_TO_MPH = 2.23694;
export const METERS_TO_MILES = 0.000621371;

export interface TimePalette {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  windowGlow: number;
  lampIntensity: number;
  billboardGlow: number;
  exposure: number;
  asphaltTint: number;
  asphaltRoughness: number;
}

export const TIME_PALETTES: Record<TimeOfDay, TimePalette> = {
  golden: {
    skyTop: '#243b6b',
    skyMid: '#7c5368',
    skyHorizon: '#e99e63',
    fogColor: 0xdfa072,
    fogDensity: 0.0044,
    sunColor: 0xffc07a,
    sunIntensity: 2.35,
    sunPos: [18, 28, -95],
    hemiSky: 0x89a9d6,
    hemiGround: 0x5c4338,
    hemiIntensity: 0.85,
    rimColor: 0x8ab4ff,
    rimIntensity: 0.7,
    windowGlow: 0.85,
    lampIntensity: 1.0,
    billboardGlow: 0.75,
    exposure: 1.08,
    asphaltTint: 0x3b3f47,
    asphaltRoughness: 0.72,
  },
  day: {
    skyTop: '#2d68b8',
    skyMid: '#6ea5df',
    skyHorizon: '#cfe2f3',
    fogColor: 0xc2d7ea,
    fogDensity: 0.0034,
    sunColor: 0xfff5e0,
    sunIntensity: 2.5,
    sunPos: [48, 82, -32],
    hemiSky: 0x99ccff,
    hemiGround: 0x62666e,
    hemiIntensity: 0.95,
    rimColor: 0xffffff,
    rimIntensity: 0.45,
    windowGlow: 0.12,
    lampIntensity: 0.0,
    billboardGlow: 0.25,
    exposure: 1.04,
    asphaltTint: 0x454a52,
    asphaltRoughness: 0.82,
  },
  night: {
    skyTop: '#050812',
    skyMid: '#0d152b',
    skyHorizon: '#232746',
    fogColor: 0x161b33,
    fogDensity: 0.0052,
    sunColor: 0x8ca8e8,
    sunIntensity: 0.95,
    sunPos: [-32, 58, -50],
    hemiSky: 0x2d4375,
    hemiGround: 0x1c1824,
    hemiIntensity: 0.65,
    rimColor: 0xffb36b,
    rimIntensity: 0.6,
    windowGlow: 1.55,
    lampIntensity: 2.2,
    billboardGlow: 1.25,
    exposure: 1.15,
    asphaltTint: 0x292d38,
    asphaltRoughness: 0.48,
  },
};

export interface DistrictInfo {
  id: 'midtown' | 'park' | 'soho';
  name: string;
}

export function getDistrictAtDistance(meters: number): DistrictInfo {
  const cycle = meters % 1680; // Cycles smoothly every ~1 mile
  if (cycle < 672) {
    return { id: 'midtown', name: 'Midtown' };
  }
  if (cycle < 1176) {
    return { id: 'park', name: 'Central Park' };
  }
  return { id: 'soho', name: 'SoHo' };
}

export function getCrossStreetLabel(meters: number): string {
  const streetNum = 14 + (Math.floor(meters / 110) % 97);
  const suffix =
    streetNum % 10 === 1 && streetNum !== 11
      ? 'st'
      : streetNum % 10 === 2 && streetNum !== 12
        ? 'nd'
        : streetNum % 10 === 3 && streetNum !== 13
          ? 'rd'
          : 'th';
  return `${streetNum}${suffix} St`;
}
