export type GamePhase = 'title' | 'playing' | 'paused' | 'finished' | 'crashed';

export type GameMode = 'race' | 'explore';

export type TimeOfDay = 'golden' | 'day' | 'night';

export type CameraMode = 'chase' | 'low' | 'cockpit';

export type BikeVariantId = 'splendor' | 'passion' | 'cbz';

export interface BikeVariantSpec {
  id: BikeVariantId;
  name: string;
  tagline: string;
  price: number;
  speedMult: number;
  accelMult: number;
  turnMult: number;
  nitroRegenMult: number;
  maxArmor: number;
}

export const BIKE_VARIANTS: BikeVariantSpec[] = [
  {
    id: 'splendor',
    name: 'Splendor+',
    tagline: 'Classic 100cc legend',
    price: 0,
    speedMult: 1.0,
    accelMult: 1.0,
    turnMult: 1.0,
    nitroRegenMult: 1.0,
    maxArmor: 3,
  },
  {
    id: 'passion',
    name: 'Passion Plus',
    tagline: 'Sporty cowl · Quick pick',
    price: 250,
    speedMult: 1.1,
    accelMult: 1.18,
    turnMult: 1.08,
    nitroRegenMult: 1.15,
    maxArmor: 3,
  },
  {
    id: 'cbz',
    name: 'CBZ Xtreme',
    tagline: 'Muscle tank · Tough 150cc',
    price: 600,
    speedMult: 1.22,
    accelMult: 1.28,
    turnMult: 1.12,
    nitroRegenMult: 1.38,
    maxArmor: 4,
  },
];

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
    id: 'jet-black',
    label: 'Classic Black',
    hex: 0x1c2026,
    css: '#1c2026',
    metalness: 0.45,
    roughness: 0.24,
    clearcoat: 1.0,
  },
  {
    id: 'candy-red',
    label: 'Candy Red',
    hex: 0xb91c1c,
    css: '#b91c1c',
    metalness: 0.52,
    roughness: 0.22,
    clearcoat: 1.0,
  },
  {
    id: 'royal-blue',
    label: 'Hero Blue',
    hex: 0x1d4ed8,
    css: '#1d4ed8',
    metalness: 0.58,
    roughness: 0.22,
    clearcoat: 1.0,
  },
  {
    id: 'classic-silver',
    label: 'Force Silver',
    hex: 0xcbd5e1,
    css: '#cbd5e1',
    metalness: 0.72,
    roughness: 0.24,
    clearcoat: 0.9,
  },
];

export interface CalloutEvent {
  id: number;
  text: string;
  sub?: string;
  tone: 'amber' | 'red' | 'cyan' | 'green' | 'white';
}

export interface MinimapPoint {
  x: number;
  z: number;
}

export interface MinimapMarker {
  id: string;
  x: number;
  z: number;
  kind: 'player' | 'rival' | 'shop' | 'landmark' | 'discovered' | 'target-pickup' | 'target-drop';
  heading?: number;
  label?: string;
}

export interface DeliveryOrder {
  stage: 'pickup' | 'dropoff';
  item: string;
  pickupName: string;
  dropName: string;
  targetX: number;
  targetZ: number;
  timeLeftSec: number;
  timeLimitSec: number;
  rewardCoins: number;
  distanceMeters: number;
}

export interface LandmarkDef {
  id: string;
  name: string;
  tagline: string;
  x: number;
  z: number;
  radius: number;
  kind: 'shop' | 'landmark';
}

export interface ShopBrand {
  id: string;
  title: string;
  sub: string;
  bg: string;
  accent: string;
  awningA: string;
  awningB: string;
}

export const AHMEDABAD_SHOPS: ShopBrand[] = [
  {
    id: 'jalebi-fafda-house',
    title: 'JALEBI FAFDA HOUSE',
    sub: 'FRESH GARAM JALEBI · FAFDA · KADHI',
    bg: '#b45309',
    accent: '#fef08a',
    awningA: '#ea580c',
    awningB: '#fff7ed',
  },
  {
    id: 'manek-chowk',
    title: 'MANEK CHOWK NASHTA',
    sub: 'KHAMAN · FAFDA · DHOKLA · CHAI',
    bg: '#9a3412',
    accent: '#fde68a',
    awningA: '#dc2626',
    awningB: '#fef9c3',
  },
  {
    id: 'ambica-farsan',
    title: 'AMBICA FARSAN MART',
    sub: 'JALEBI · GATHIYA · CHORAFALI',
    bg: '#166534',
    accent: '#fef08a',
    awningA: '#15803d',
    awningB: '#ffffff',
  },
  {
    id: 'sabarmati-chai',
    title: 'SABARMATI CHAI STOP',
    sub: 'MASALA CHAI · MASKA BUN · FAFDA',
    bg: '#7c2d12',
    accent: '#fed7aa',
    awningA: '#f59e0b',
    awningB: '#fffbeb',
  },
  {
    id: 'pol-sweets',
    title: 'OLD POL JALEBIWALA',
    sub: 'DESI GHEE JALEBI · KHAKHRA · FARSAN',
    bg: '#881337',
    accent: '#fde047',
    awningA: '#be123c',
    awningB: '#fff1f2',
  },
];

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  speedMph: number;
  gear: number;
  rpmRatio: number;
  nitro: number; // 0..100
  armor: number; // 0..maxArmor
  maxArmor: number;
  isBoosting: boolean;
  topSpeedMph: number;
  zoneName: string;
  // Race fields
  lap: number;
  totalLaps: number;
  position: number;
  totalRacers: number;
  raceTimeSec: number;
  bestLapSec: number | null;
  bestRaceSec: number | null;
  isNewBest: boolean;
  // Explore & Chai/Nashta Delivery fields
  discoveredCount: number;
  totalLandmarks: number;
  distanceKm: number;
  coins: number;
  deliveriesDone: number;
  deliveryStreak: number;
  bestDeliveries: number;
  activeOrder: DeliveryOrder | null;
  unlockedVariants: BikeVariantId[];
  variantId: BikeVariantId;
  // Shared
  crashReason: string;
  callout: CalloutEvent | null;
  hitFlashId: number;
  muted: boolean;
  cameraMode: CameraMode;
  timeOfDay: TimeOfDay;
  paintId: string;
  // Minimap
  mapBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  mapPath: MinimapPoint[];
  mapMarkers: MinimapMarker[];
  riverRects: { x: number; z: number; w: number; l: number }[];
  exploreRoads: { x1: number; z1: number; x2: number; z2: number }[];
}

export interface GameConfig {
  mode: GameMode;
  timeOfDay: TimeOfDay;
  paintId: string;
  variantId: BikeVariantId;
  cameraMode: CameraMode;
  muted: boolean;
}

// Speed bounds (m/s)
export const BASE_CRUISE_SPEED = 0;
export const MAX_NORMAL_SPEED = 56; // ~125 mph
export const MAX_BOOST_SPEED = 74; // ~165 mph
export const MPS_TO_MPH = 2.23694;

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
  shopGlow: number;
  waterColor: number;
  waterEmissive: number;
  exposure: number;
  asphaltTint: number;
  asphaltRoughness: number;
}

export const TIME_PALETTES: Record<TimeOfDay, TimePalette> = {
  golden: {
    skyTop: '#244070',
    skyMid: '#9a5f64',
    skyHorizon: '#f4a964',
    fogColor: 0xe6a874,
    fogDensity: 0.0022,
    sunColor: 0xffc780,
    sunIntensity: 2.35,
    sunPos: [140, 62, -90],
    hemiSky: 0x9abbe8,
    hemiGround: 0x70513c,
    hemiIntensity: 0.9,
    rimColor: 0xffd09a,
    rimIntensity: 0.55,
    windowGlow: 0.72,
    lampIntensity: 1.2,
    shopGlow: 0.95,
    waterColor: 0x0ea5e9,
    waterEmissive: 0x0c4a6e,
    exposure: 1.08,
    asphaltTint: 0x454952,
    asphaltRoughness: 0.76,
  },
  day: {
    skyTop: '#1d6ec2',
    skyMid: '#68b0eb',
    skyHorizon: '#d9ecfa',
    fogColor: 0xcbe2f5,
    fogDensity: 0.0017,
    sunColor: 0xfff6e0,
    sunIntensity: 2.55,
    sunPos: [95, 130, -45],
    hemiSky: 0xaad6ff,
    hemiGround: 0x7a6d5d,
    hemiIntensity: 0.95,
    rimColor: 0xffffff,
    rimIntensity: 0.4,
    windowGlow: 0.08,
    lampIntensity: 0.0,
    shopGlow: 0.35,
    waterColor: 0x0284c7,
    waterEmissive: 0x075985,
    exposure: 1.04,
    asphaltTint: 0x4d5159,
    asphaltRoughness: 0.84,
  },
  night: {
    skyTop: '#060a18',
    skyMid: '#121a36',
    skyHorizon: '#2a2848',
    fogColor: 0x1a1d36,
    fogDensity: 0.0032,
    sunColor: 0x95b2f0,
    sunIntensity: 0.95,
    sunPos: [-60, 80, -70],
    hemiSky: 0x344a82,
    hemiGround: 0x221b20,
    hemiIntensity: 0.7,
    rimColor: 0xffb36b,
    rimIntensity: 0.55,
    windowGlow: 1.5,
    lampIntensity: 2.2,
    shopGlow: 1.45,
    waterColor: 0x1d4ed8,
    waterEmissive: 0x0c2d6b,
    exposure: 1.15,
    asphaltTint: 0x2d323e,
    asphaltRoughness: 0.52,
  },
};

export const RACE_TOTAL_LAPS = 3;
