import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  buildAutoRickshaw,
  buildBrtsBus,
  buildCityCar,
  buildDeliveryBeacon,
  buildGuideArrow,
  buildPlayerBike,
  type PlayerBikeRig,
} from './models';
import {
  createProceduralTextureLibrary,
  createSkyTexture,
  type ProceduralTextureLibrary,
} from './textures';
import {
  AHMEDABAD_SHOPS,
  BIKE_PAINTS,
  BIKE_VARIANTS,
  MAX_BOOST_SPEED,
  MAX_NORMAL_SPEED,
  MPS_TO_MPH,
  RACE_TOTAL_LAPS,
  TIME_PALETTES,
  type BikeVariantId,
  type BikeVariantSpec,
  type CalloutEvent,
  type CameraMode,
  type DeliveryOrder,
  type GameConfig,
  type GameMode,
  type GamePhase,
  type HudSnapshot,
  type MinimapMarker,
  type TimeOfDay,
} from './types';
import {
  buildExploreWorld,
  buildRaceWorld,
  type DeliverySpot,
  type ExploreWorldData,
  type RaceWorldData,
} from './worldBuilder';

const BEST_RACE_KEY = 'amdavad-ride-best-race-v1';
const BEST_LAP_KEY = 'amdavad-ride-best-lap-v1';
const COINS_KEY = 'amdavad-ride-coins-v1';
const UNLOCKED_VARIANTS_KEY = 'amdavad-ride-unlocked-variants-v1';
const SELECTED_VARIANT_KEY = 'amdavad-ride-variant-v1';
const BEST_DELIVERIES_KEY = 'amdavad-ride-best-deliveries-v1';

const CHAI_NASHTA_ITEMS = [
  'Hot Jalebi-Fafda Box',
  'Cutting Chai Flask',
  'Khaman & Dhokla Pack',
  'Maska Bun & Adrak Chai',
  'Garam Gathiya Pack',
];

const RACE_PAYOUTS = [180, 120, 80, 50];

interface RivalRacer {
  rig: PlayerBikeRig;
  t: number; // 0..1 loop position
  lap: number;
  lateralOffset: number;
  baseSpeed: number;
  currentSpeed: number;
  x: number;
  z: number;
  heading: number;
  lean: number;
  wheelSpin: number;
  id: string;
}

interface RoamingVehicle {
  group: THREE.Group;
  x: number;
  z: number;
  vx: number;
  vz: number;
  heading: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  radius: number;
  isRickshaw: boolean;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  boost: boolean;
}

// Pre-allocated math helpers to keep render loop allocation-free
const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _bgColor = new THREE.Color();

export class AhmedabadBikeGame {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: ProceduralTextureLibrary;
  private sound = new SoundEngine();

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private skyMesh: THREE.Mesh;
  private skyTex: THREE.CanvasTexture | null = null;
  private lampBulbMat: THREE.MeshStandardMaterial;
  private waterMat: THREE.MeshPhysicalMaterial;
  private facadeMats: {
    sandstone: THREE.MeshStandardMaterial;
    terracotta: THREE.MeshStandardMaterial;
    cream: THREE.MeshStandardMaterial;
    ochre: THREE.MeshStandardMaterial;
    glass: THREE.MeshStandardMaterial;
  };
  private bikeLight: THREE.SpotLight;

  private playerRig: PlayerBikeRig;
  private raceWorld: RaceWorldData;
  private exploreWorld: ExploreWorldData;
  private activeWorldGroup: THREE.Group;

  private rivals: RivalRacer[] = [];
  private roamingTraffic: RoamingVehicle[] = [];
  private sparks: SparkParticle[] = [];
  private sparkGeo: THREE.BoxGeometry;
  private sparkMat: THREE.MeshBasicMaterial;

  private config: GameConfig;
  private phase: GamePhase = 'title';
  private bikeX = 82;
  private bikeZ = 80;
  private heading = 0; // radians; 0 faces -Z, +PI/2 faces -X (left turn!)
  private speed = 0;
  private leanAngle = 0;
  private wheelieAngle = 0;
  private wheelSpin = 0;
  private nitro = 80;
  private maxArmor = 3;
  private armor = 3;
  private invulnTimer = 0;
  private isBoosting = false;
  private wasBoosting = false;
  private topSpeedMph = 0;
  private distanceMeters = 0;

  // Persistent progression & unlockable Hero Honda variants
  private coins = 0;
  private unlockedVariants = new Set<BikeVariantId>(['splendor']);
  private bestDeliveries = 0;

  // Race state
  private playerTrackT = 0;
  private prevTrackT = 0;
  private lap = 1;
  private lapStartTime = 0;
  private raceTimeSec = 0;
  private bestLapSec: number | null = null;
  private bestRaceSec: number | null = null;
  private isNewBest = false;
  private racePosition = 1;

  // Explore & Chai/Nashta Delivery state
  private discovered = new Set<string>();
  private deliveriesDone = 0;
  private deliveryStreak = 0;
  private activeOrder: DeliveryOrder | null = null;
  private currentPickup: DeliverySpot | null = null;
  private currentDropoff: DeliverySpot | null = null;
  private lastPickupId = '';
  private deliveryBeacon: ReturnType<typeof buildDeliveryBeacon>;
  private guideArrow: ReturnType<typeof buildGuideArrow>;

  // Visual feedback
  private shakeIntensity = 0;
  private crashReason = '';
  private hitFlashId = 0;
  private callout: CalloutEvent | null = null;
  private calloutSeq = 0;
  private calloutClearTimer = 0;
  private titleCruiseT = 0;

  private keys: InputState = { left: false, right: false, up: false, down: false, boost: false };
  private touch: InputState = { left: false, right: false, up: false, down: false, boost: false };

  private frameId = 0;
  private lastTimestamp = 0;
  private hudEmitAccum = 0;
  private disposed = false;
  private contextLost = false;

  constructor(
    container: HTMLElement,
    initialConfig: GameConfig,
    onHudUpdate: (snapshot: HudSnapshot) => void,
  ) {
    this.container = container;
    this.config = { ...initialConfig };
    this.onHudUpdate = onHudUpdate;
    this.sound.setMuted(initialConfig.muted);

    try {
      const savedRace = localStorage.getItem(BEST_RACE_KEY);
      if (savedRace) this.bestRaceSec = parseFloat(savedRace) || null;
      const savedLap = localStorage.getItem(BEST_LAP_KEY);
      if (savedLap) this.bestLapSec = parseFloat(savedLap) || null;
      const savedCoins = localStorage.getItem(COINS_KEY);
      if (savedCoins) this.coins = Math.max(0, parseInt(savedCoins, 10) || 0);
      const savedBestDel = localStorage.getItem(BEST_DELIVERIES_KEY);
      if (savedBestDel) this.bestDeliveries = Math.max(0, parseInt(savedBestDel, 10) || 0);
      const savedUnlocked = localStorage.getItem(UNLOCKED_VARIANTS_KEY);
      if (savedUnlocked) {
        const arr = JSON.parse(savedUnlocked);
        if (Array.isArray(arr)) {
          arr.forEach((id) => {
            if (BIKE_VARIANTS.some((v) => v.id === id)) this.unlockedVariants.add(id);
          });
        }
      }
      this.unlockedVariants.add('splendor');
      const savedVariant = localStorage.getItem(SELECTED_VARIANT_KEY) as BikeVariantId | null;
      if (savedVariant && this.unlockedVariants.has(savedVariant)) {
        this.config.variantId = savedVariant;
      } else if (!this.unlockedVariants.has(this.config.variantId)) {
        this.config.variantId = 'splendor';
      }
    } catch {
      // Ignore storage errors
    }

    const activeSpec = this.getActiveVariantSpec();
    this.maxArmor = activeSpec.maxArmor;
    this.armor = activeSpec.maxArmor;

    // Software WebGL guard strictly from GPU renderer string
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    this.scene = new THREE.Scene();

    // Studio RoomEnvironment reflection map on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.15, 760);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextureLibrary(maxAniso, AHMEDABAD_SHOPS);

    this.skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(620, 24, 16),
      new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    this.skyMesh.rotation.y = Math.PI / 2;
    this.scene.add(this.skyMesh);

    // Three-point warm/cool outdoor rig
    this.sunLight = new THREE.DirectionalLight(0xffc780, 2.35);
    this.sunLight.position.set(140, 62, -90);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 360;
    const d = 110;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.hemiLight = new THREE.HemisphereLight(0x9abbe8, 0x70513c, 0.9);
    this.scene.add(this.hemiLight);

    this.rimLight = new THREE.DirectionalLight(0xffd09a, 0.55);
    this.rimLight.position.set(-90, 50, 120);
    this.scene.add(this.rimLight);

    this.lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffd27a,
      emissiveIntensity: 1.2,
    });
    this.waterMat = new THREE.MeshPhysicalMaterial({
      map: this.textures.water,
      normalMap: this.textures.waterNormal,
      normalScale: new THREE.Vector2(0.48, 0.48),
      color: 0x0ea5e9,
      emissive: 0x0c4a6e,
      emissiveIntensity: 0.36,
      roughness: 0.14,
      metalness: 0.78,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const makeFacadeMat = (f: ProceduralTextureLibrary['polSandstone']) =>
      new THREE.MeshStandardMaterial({
        map: f.map,
        emissiveMap: f.emissiveMap,
        emissive: 0xffffff,
        emissiveIntensity: 0.72,
        roughness: f.roughness,
        metalness: f.metalness,
      });
    this.facadeMats = {
      sandstone: makeFacadeMat(this.textures.polSandstone),
      terracotta: makeFacadeMat(this.textures.polTerracotta),
      cream: makeFacadeMat(this.textures.polCream),
      ochre: makeFacadeMat(this.textures.polOchre),
      glass: makeFacadeMat(this.textures.modernGlass),
    };

    // Build BOTH Ahmedabad worlds up front so mode switching is instant!
    this.raceWorld = buildRaceWorld(this.textures, this.facadeMats, this.lampBulbMat, this.waterMat);
    this.exploreWorld = buildExploreWorld(this.textures, this.facadeMats, this.lampBulbMat, this.waterMat);
    this.scene.add(this.raceWorld.group);
    this.scene.add(this.exploreWorld.group);

    this.activeWorldGroup =
      this.config.mode === 'race' ? this.raceWorld.group : this.exploreWorld.group;
    this.raceWorld.group.visible = this.config.mode === 'race';
    this.exploreWorld.group.visible = this.config.mode === 'explore';

    // Chai & Nashta Delivery pulsing target beacon + floating compass guide arrow
    this.deliveryBeacon = buildDeliveryBeacon(0xf97316);
    this.deliveryBeacon.group.visible = false;
    this.exploreWorld.group.add(this.deliveryBeacon.group);

    this.guideArrow = buildGuideArrow();
    this.guideArrow.group.visible = false;
    this.scene.add(this.guideArrow.group);

    // Build classic Hero Honda motorcycle for selected variant
    const paint = BIKE_PAINTS.find((p) => p.id === this.config.paintId) ?? BIKE_PAINTS[0];
    this.playerRig = buildPlayerBike(paint, this.textures.contactShadow, true, this.config.variantId);
    this.scene.add(this.playerRig.root);

    this.bikeLight = new THREE.SpotLight(0xfff4d4, 0, 58, Math.PI / 5, 0.55, 1.4);
    this.bikeLight.position.set(0, 1.0, -0.95);
    this.bikeLight.target.position.set(0, 0.0, -22);
    this.playerRig.bodyLean.add(this.bikeLight);
    this.playerRig.bodyLean.add(this.bikeLight.target);

    // Spark particles
    this.sparkGeo = new THREE.BoxGeometry(0.09, 0.09, 0.36);
    this.sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Spawn AI rival racers & roaming Ahmedabad rickshaws/cars
    this.buildRivals();
    this.buildRoamingTraffic();
    this.syncEntityVisibility();

    // Initialize bike placement for current mode
    this.placeAtModeStart();
    this.applyTimeOfDay(this.config.timeOfDay);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
    canvas.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.emitHud();
    this.lastTimestamp = performance.now();
    this.scheduleNextFrame();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };

  private handleContextRestored = () => {
    this.contextLost = false;
  };

  private buildRivals() {
    const configs = [
      { id: 'rival-1', paint: BIKE_PAINTS[1], lat: -2.6, speed: 35.5, t: 0.016 },
      { id: 'rival-2', paint: BIKE_PAINTS[2], lat: 2.6, speed: 33.0, t: 0.012 },
      { id: 'rival-3', paint: BIKE_PAINTS[3], lat: -5.0, speed: 30.8, t: 0.008 },
    ];
    configs.forEach((cfg) => {
      const rig = buildPlayerBike(cfg.paint, this.textures.contactShadow, false);
      this.raceWorld.group.add(rig.root);
      this.rivals.push({
        rig,
        t: cfg.t,
        lap: 1,
        lateralOffset: cfg.lat,
        baseSpeed: cfg.speed,
        currentSpeed: cfg.speed,
        x: 0,
        z: 0,
        heading: 0,
        lean: 0,
        wheelSpin: 0,
        id: cfg.id,
      });
    });
  }

  private buildRoamingTraffic() {
    const addMover = (
      kind: 'rickshaw' | 'car' | 'bus',
      x: number,
      z: number,
      vx: number,
      vz: number,
      minX: number,
      maxX: number,
      minZ: number,
      maxZ: number,
      colorHex = 0xe2e8f0,
    ) => {
      const group =
        kind === 'rickshaw'
          ? buildAutoRickshaw(this.textures.contactShadow)
          : kind === 'bus'
            ? buildBrtsBus(this.textures)
            : buildCityCar(this.textures.contactShadow, colorHex);
      const heading = Math.atan2(-vx, -vz);
      group.position.set(x, 0, z);
      group.rotation.y = heading;
      this.exploreWorld.group.add(group);
      this.roamingTraffic.push({
        group,
        x,
        z,
        vx,
        vz,
        heading,
        minX,
        maxX,
        minZ,
        maxZ,
        radius: kind === 'bus' ? 2.6 : kind === 'car' ? 1.55 : 1.15,
        isRickshaw: kind === 'rickshaw',
      });
    };

    // Authentic Ahmedabad Auto-Rickshaws, BRTS buses & cars cruising the city grid!
    addMover('rickshaw', -3, -95, 0, 9.5, -90, 90, -108, 108);
    addMover('rickshaw', 72, -70, 0, 8.8, 60, 85, -106, 106);
    addMover('rickshaw', -77, 45, 0, -9.2, -90, -68, -106, 106);
    addMover('rickshaw', -40, 81, 10.2, 0, -88, 82, 72, 92);
    addMover('rickshaw', 15, -81, -9.4, 0, -88, 82, -92, -72);
    addMover('bus', 79, 85, 0, -11.5, 65, 86, -104, 104);
    addMover('car', 3, 60, 0, -13.0, -10, 12, -105, 105, 0xdc2626);
    addMover('car', 25, 3.2, 12.0, 0, -88, 168, -5, 8, 0x1d4ed8); // Cruises right over Atal Bridge!
    addMover('car', -40, -3.2, -11.5, 0, -88, 168, -8, 5, 0xf8fafc);
    addMover('rickshaw', 172, -65, 0, 8.5, 160, 182, -90, 90);
  }

  private syncEntityVisibility() {
    this.raceWorld.group.visible = this.config.mode === 'race';
    this.exploreWorld.group.visible = this.config.mode === 'explore';
  }

  private placeAtModeStart() {
    if (this.config.mode === 'race') {
      this.bikeX = this.raceWorld.startPos.x;
      this.bikeZ = this.raceWorld.startPos.z;
      this.heading = this.raceWorld.startHeading;
      this.playerTrackT = 0;
      this.prevTrackT = 0;
      this.rivals.forEach((r, idx) => {
        r.t = 0.012 + (2 - idx) * 0.005;
        r.lap = 1;
        r.currentSpeed = r.baseSpeed;
        const p = this.raceWorld.curve.getPointAt(r.t);
        const tan = this.raceWorld.curve.getTangentAt(r.t).normalize();
        const right = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 1, 0)).normalize();
        r.x = p.x + right.x * r.lateralOffset;
        r.z = p.z + right.z * r.lateralOffset;
        r.heading = Math.atan2(-tan.x, -tan.z);
        r.rig.root.position.set(r.x, 0, r.z);
        r.rig.root.rotation.y = r.heading;
      });
    } else {
      this.bikeX = this.exploreWorld.startPos.x;
      this.bikeZ = this.exploreWorld.startPos.z;
      this.heading = this.exploreWorld.startHeading;
    }

    this.speed = 0;
    this.leanAngle = 0;
    this.wheelieAngle = 0;
    this.playerRig.root.position.set(this.bikeX, 0, this.bikeZ);
    this.playerRig.root.rotation.y = this.heading;
    this.playerRig.bodyLean.rotation.set(0, 0, 0);
    this.playerRig.bodyLean.visible = true;
    this.playerRig.nitroFlame.visible = false;
    this.playerRig.nitroFlameL.visible = false;

    // Snap camera immediately behind bike on mode change/start
    const backX = Math.sin(this.heading) * 6.5;
    const backZ = Math.cos(this.heading) * 6.5;
    this.camera.position.set(this.bikeX + backX, 3.3, this.bikeZ + backZ);
    this.camera.lookAt(
      this.bikeX - Math.sin(this.heading) * 18,
      1.4,
      this.bikeZ - Math.cos(this.heading) * 18,
    );
  }

  private handleResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    this.sound.unlock();

    if (code === 'ArrowLeft' || code === 'KeyA') this.keys.left = true;
    if (code === 'ArrowRight' || code === 'KeyD') this.keys.right = true;
    if (code === 'ArrowUp' || code === 'KeyW') this.keys.up = true;
    if (code === 'ArrowDown' || code === 'KeyS') this.keys.down = true;
    if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Space') this.keys.boost = true;

    if (e.repeat) return;
    if (code === 'KeyC') this.cycleCamera();
    else if (code === 'KeyH') {
      if (this.phase === 'playing') this.sound.playHorn();
    } else if (code === 'KeyM') this.toggleMute();
    else if (code === 'KeyP' || code === 'Escape') {
      if (this.phase === 'playing') this.setPhase('paused');
      else if (this.phase === 'paused') this.setPhase('playing');
    } else if (code === 'KeyR') {
      if (this.phase === 'playing' || this.phase === 'paused' || this.phase === 'finished' || this.phase === 'crashed') {
        this.startNewRun();
      }
    } else if (code === 'Enter') {
      if (this.phase === 'title' || this.phase === 'finished' || this.phase === 'crashed') {
        this.startNewRun();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    const code = e.code;
    if (code === 'ArrowLeft' || code === 'KeyA') this.keys.left = false;
    if (code === 'ArrowRight' || code === 'KeyD') this.keys.right = false;
    if (code === 'ArrowUp' || code === 'KeyW') this.keys.up = false;
    if (code === 'ArrowDown' || code === 'KeyS') this.keys.down = false;
    if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'Space') this.keys.boost = false;
  };

  public setTouchInput(control: keyof InputState, active: boolean) {
    this.sound.unlock();
    this.touch[control] = active;
  }

  public honk() {
    this.sound.unlock();
    this.sound.playHorn();
  }

  public setMode(mode: GameMode) {
    if (this.config.mode === mode) return;
    this.config.mode = mode;
    this.syncEntityVisibility();
    this.placeAtModeStart();
    this.emitHud();
  }

  public setTimeOfDay(timeOfDay: TimeOfDay) {
    this.config.timeOfDay = timeOfDay;
    this.applyTimeOfDay(timeOfDay);
    this.emitHud();
  }

  private getActiveVariantSpec(): BikeVariantSpec {
    return BIKE_VARIANTS.find((v) => v.id === this.config.variantId) ?? BIKE_VARIANTS[0];
  }

  private persistProgress() {
    try {
      localStorage.setItem(COINS_KEY, String(this.coins));
      localStorage.setItem(BEST_DELIVERIES_KEY, String(this.bestDeliveries));
      localStorage.setItem(UNLOCKED_VARIANTS_KEY, JSON.stringify(Array.from(this.unlockedVariants)));
      localStorage.setItem(SELECTED_VARIANT_KEY, this.config.variantId);
    } catch {
      // Ignore storage errors
    }
  }

  private rebuildPlayerRig() {
    const paint = BIKE_PAINTS.find((p) => p.id === this.config.paintId) ?? BIKE_PAINTS[0];
    const oldRoot = this.playerRig.root;
    this.playerRig.bodyLean.remove(this.bikeLight);
    this.playerRig.bodyLean.remove(this.bikeLight.target);
    this.scene.remove(oldRoot);

    this.playerRig = buildPlayerBike(paint, this.textures.contactShadow, true, this.config.variantId);
    this.playerRig.root.position.set(this.bikeX, 0, this.bikeZ);
    this.playerRig.root.rotation.y = this.heading;
    this.playerRig.bodyLean.add(this.bikeLight);
    this.playerRig.bodyLean.add(this.bikeLight.target);
    this.scene.add(this.playerRig.root);

    const spec = this.getActiveVariantSpec();
    this.maxArmor = spec.maxArmor;
    this.armor = Math.min(this.maxArmor, this.phase === 'playing' ? Math.max(this.armor, spec.maxArmor - 1) : spec.maxArmor);
  }

  public selectOrUnlockVariant(variantId: BikeVariantId) {
    const spec = BIKE_VARIANTS.find((v) => v.id === variantId);
    if (!spec) return;
    this.sound.unlock();

    if (this.unlockedVariants.has(variantId)) {
      if (this.config.variantId !== variantId) {
        this.config.variantId = variantId;
        this.rebuildPlayerRig();
        this.persistProgress();
        this.emitHud();
      }
      return;
    }

    if (this.coins < spec.price) {
      this.triggerCallout(`Need ₹${spec.price - this.coins} more`, 'red', `${spec.name} · Earn coins in Delivery or Race`);
      return;
    }

    this.coins -= spec.price;
    this.unlockedVariants.add(variantId);
    this.config.variantId = variantId;
    this.rebuildPlayerRig();
    this.persistProgress();
    this.sound.playToken();
    this.spawnSparkBurst(this.bikeX, 1.1, this.bikeZ, 22, 0xfbbf24);
    this.triggerCallout(`Unlocked ${spec.name}!`, 'green', spec.tagline);
    this.emitHud();
  }

  private spawnNextDeliveryOrder() {
    const pickups = this.exploreWorld.deliveryPickups;
    const dropoffs = this.exploreWorld.deliveryDropoffs;
    if (pickups.length === 0 || dropoffs.length === 0) return;

    const pickupPool = pickups.filter((p) => p.id !== this.lastPickupId);
    const pickup = pickupPool[Math.floor(Math.random() * pickupPool.length)] ?? pickups[0];
    this.lastPickupId = pickup.id;

    // Choose a drop-off landmark at least 65m away from pickup for a fun ride
    const farDrops = dropoffs.filter((d) => Math.hypot(d.x - pickup.x, d.z - pickup.z) >= 65);
    const dropPool = farDrops.length > 0 ? farDrops : dropoffs;
    const dropoff = dropPool[Math.floor(Math.random() * dropPool.length)] ?? dropoffs[0];

    const routeDist = Math.hypot(dropoff.x - pickup.x, dropoff.z - pickup.z);
    const item = CHAI_NASHTA_ITEMS[Math.floor(Math.random() * CHAI_NASHTA_ITEMS.length)];
    const timeLimitSec = Math.round(THREE.MathUtils.clamp(routeDist * 0.24 + 14, 28, 48));
    const rewardCoins = Math.round(THREE.MathUtils.clamp(routeDist * 0.55 + 25, 60, 140));
    const distToPlayer = Math.round(Math.hypot(pickup.x - this.bikeX, pickup.z - this.bikeZ));

    this.currentPickup = pickup;
    this.currentDropoff = dropoff;
    this.activeOrder = {
      stage: 'pickup',
      item,
      pickupName: pickup.name,
      dropName: dropoff.name,
      targetX: pickup.x,
      targetZ: pickup.z,
      timeLeftSec: timeLimitSec,
      timeLimitSec,
      rewardCoins,
      distanceMeters: distToPlayer,
    };

    this.deliveryBeacon.setColor(0xf97316);
    this.deliveryBeacon.group.position.set(pickup.x, 0.06, pickup.z);
    this.deliveryBeacon.group.visible = true;
    this.guideArrow.setColor(0xf97316);
    this.guideArrow.group.visible = true;
  }

  public setBikePaint(paintId: string) {
    const paint = BIKE_PAINTS.find((p) => p.id === paintId);
    if (!paint) return;
    this.config.paintId = paintId;
    this.playerRig.paintMaterials.forEach((m) => {
      m.color.setHex(paint.hex);
      m.metalness = paint.metalness;
      m.roughness = paint.roughness;
      m.clearcoat = paint.clearcoat;
    });
    this.playerRig.rimStripeMaterials.forEach((m) => {
      m.color.setHex(paint.hex);
      if (m.emissiveIntensity > 0) m.emissive.setHex(paint.hex);
    });
    this.emitHud();
  }

  public setCameraMode(mode: CameraMode) {
    this.config.cameraMode = mode;
    this.emitHud();
  }

  public cycleCamera() {
    const order: CameraMode[] = ['chase', 'low', 'cockpit'];
    this.setCameraMode(order[(order.indexOf(this.config.cameraMode) + 1) % order.length]);
  }

  public toggleMute() {
    this.config.muted = !this.config.muted;
    this.sound.setMuted(this.config.muted);
    this.emitHud();
  }

  public setPhase(phase: GamePhase) {
    this.phase = phase;
    if (phase !== 'playing') this.sound.updateEngine(false, 0, 0, false);
    this.emitHud();
  }

  public startNewRun() {
    this.sound.unlock();
    this.phase = 'playing';
    this.syncEntityVisibility();
    const spec = this.getActiveVariantSpec();
    this.maxArmor = spec.maxArmor;
    this.nitro = 85;
    this.armor = this.maxArmor;
    this.invulnTimer = 0;
    this.isBoosting = false;
    this.wasBoosting = false;
    this.topSpeedMph = 0;
    this.distanceMeters = 0;
    this.shakeIntensity = 0;
    this.crashReason = '';
    this.isNewBest = false;
    this.callout = null;
    this.calloutClearTimer = 0;
    this.clearSparks();

    this.placeAtModeStart();

    if (this.config.mode === 'race') {
      this.lap = 1;
      this.raceTimeSec = 0;
      this.lapStartTime = 0;
      this.racePosition = 4;
      this.activeOrder = null;
      this.deliveryBeacon.group.visible = false;
      this.guideArrow.group.visible = false;
      this.speed = 18; // Crisp rolling start!
      this.triggerCallout('Sabarmati GP', 'amber', '3 Laps · Top finish earns ₹180');
    } else {
      this.discovered.clear();
      this.deliveriesDone = 0;
      this.deliveryStreak = 0;
      this.exploreWorld.landmarkBeacons.forEach((b) => (b.visible = true));
      this.spawnNextDeliveryOrder();
      this.triggerCallout('Chai & Nashta Delivery', 'amber', 'Follow the orange arrow for pickup!');
    }
    this.emitHud();
  }

  public returnToTitle() {
    this.phase = 'title';
    this.callout = null;
    this.activeOrder = null;
    this.deliveryBeacon.group.visible = false;
    this.guideArrow.group.visible = false;
    this.sound.updateEngine(false, 0, 0, false);
    this.placeAtModeStart();
    this.emitHud();
  }

  private applyTimeOfDay(tod: TimeOfDay) {
    const p = TIME_PALETTES[tod];
    _bgColor.setHex(p.fogColor);
    this.scene.fog = new THREE.FogExp2(p.fogColor, p.fogDensity);
    this.scene.background = _bgColor.clone();

    if (this.skyTex) this.skyTex.dispose();
    this.skyTex = createSkyTexture(p);
    const skyMat = this.skyMesh.material as THREE.MeshBasicMaterial;
    skyMat.map = this.skyTex;
    skyMat.needsUpdate = true;

    this.sunLight.color.setHex(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.sunLight.position.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]);

    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;

    this.rimLight.color.setHex(p.rimColor);
    this.rimLight.intensity = p.rimIntensity;

    this.lampBulbMat.emissiveIntensity = p.lampIntensity;
    this.waterMat.color.setHex(p.waterColor);
    this.waterMat.emissive.setHex(p.waterEmissive);

    Object.values(this.facadeMats).forEach((m) => (m.emissiveIntensity = p.windowGlow));
    this.raceWorld.shopMats.forEach((m) => (m.emissiveIntensity = p.shopGlow));
    this.exploreWorld.shopMats.forEach((m) => (m.emissiveIntensity = p.shopGlow));

    this.bikeLight.intensity = tod === 'night' ? 9.0 : tod === 'golden' ? 2.8 : 0.0;
    this.renderer.toneMappingExposure = p.exposure;
  }

  private spawnSparkBurst(x: number, y: number, z: number, count: number, colorHex = 0xffd166) {
    this.sparkMat.color.setHex(colorHex);
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.sparkGeo, this.sparkMat);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.sparks.push({
        mesh,
        vx: (Math.random() - 0.5) * 14,
        vy: 2 + Math.random() * 6,
        vz: (Math.random() - 0.5) * 14,
        life: 0,
        maxLife: 0.28 + Math.random() * 0.3,
      });
    }
  }

  private clearSparks() {
    this.sparks.forEach((s) => this.scene.remove(s.mesh));
    this.sparks = [];
  }

  private triggerCallout(text: string, tone: CalloutEvent['tone'], sub?: string) {
    this.calloutSeq += 1;
    this.callout = { id: this.calloutSeq, text, sub, tone };
    this.calloutClearTimer = 2.0;
    this.emitHud();
  }

  private takeImpactDamage(label: string, pushX: number, pushZ: number) {
    if (this.invulnTimer > 0 || this.phase !== 'playing') return;
    if (this.armor > 1) {
      this.armor -= 1;
      this.invulnTimer = 1.4;
      this.shakeIntensity = 0.6;
      this.hitFlashId += 1;
      this.speed = Math.max(8, this.speed * 0.62);
      this.bikeX += pushX * 1.4;
      this.bikeZ += pushZ * 1.4;
      this.sound.playGraze();
      this.spawnSparkBurst(this.bikeX, 0.9, this.bikeZ, 16, 0xff9f1c);
      this.triggerCallout('Armor Hit', 'red', `${this.armor} Integrity Left`);
    } else {
      this.armor = 0;
      this.phase = 'crashed';
      this.crashReason = label;
      this.shakeIntensity = 0.85;
      this.isBoosting = false;
      this.playerRig.nitroFlame.visible = false;
      this.playerRig.nitroFlameL.visible = false;
      this.playerRig.bodyLean.visible = true;
      this.spawnSparkBurst(this.bikeX, 0.9, this.bikeZ, 24, 0xff9f1c);
      this.sound.playCrash();
      this.sound.updateEngine(false, 0, 0, false);
      this.emitHud();
    }
  }

  private computeGearAndRpm(speedMps: number): { gear: number; rpmRatio: number } {
    const absSpeed = Math.abs(speedMps);
    const ratio = THREE.MathUtils.clamp(absSpeed / MAX_BOOST_SPEED, 0, 1);
    const gear = Math.min(6, Math.max(1, Math.floor(ratio * 5.8) + 1));
    const span = 1 / 6;
    const local = ((ratio - (gear - 1) * span) / span) * 0.8 + 0.2;
    return { gear, rpmRatio: THREE.MathUtils.clamp(local, 0.14, 1) };
  }

  private updateSimulation(dt: number, elapsed: number) {
    // Animate shimmering Sabarmati River water (two counter-drifting ripple layers!)
    this.textures.water.offset.y -= dt * 0.045;
    this.textures.waterNormal.offset.y -= dt * 0.072;
    this.textures.waterNormal.offset.x += dt * 0.022;

    const moveLeft = this.keys.left || this.touch.left;
    const moveRight = this.keys.right || this.touch.right;
    const throttle = this.keys.up || this.touch.up;
    const brake = this.keys.down || this.touch.down;
    const wantBoost = this.keys.boost || this.touch.boost;

    if (this.phase === 'paused') return;

    // Gently bob & cruise Sabarmati River boats
    const activeBoats =
      this.config.mode === 'race' ? this.raceWorld.boats : this.exploreWorld.boats;
    for (let i = 0; i < activeBoats.length; i++) {
      const bt = activeBoats[i];
      bt.baseZ += bt.speed * bt.dir * dt;
      if (bt.baseZ > bt.maxZ) {
        bt.baseZ = bt.maxZ;
        bt.dir = -1;
      } else if (bt.baseZ < bt.minZ) {
        bt.baseZ = bt.minZ;
        bt.dir = 1;
      }
      bt.group.position.set(
        bt.baseX + Math.sin(elapsed * 0.4 + bt.phase) * 0.4,
        0.03 + Math.sin(elapsed * 1.9 + bt.phase) * 0.08,
        bt.baseZ,
      );
      bt.group.rotation.y = bt.dir > 0 ? Math.PI : 0;
      bt.group.rotation.z = Math.sin(elapsed * 1.5 + bt.phase) * 0.035;
      bt.group.rotation.x = Math.cos(elapsed * 1.2 + bt.phase) * 0.02;
    }

    // Animate Ahmedabad pedestrians (strolling Riverfront & chatting outside Jalebi/Fafda shops)
    const activePeds =
      this.config.mode === 'race' ? this.raceWorld.pedestrians : this.exploreWorld.pedestrians;
    for (let i = 0; i < activePeds.length; i++) {
      const ped = activePeds[i];
      if (ped.walking) {
        const travel = (ped.x - ped.baseX) * ped.axisX + (ped.z - ped.baseZ) * ped.axisZ;
        if (travel > ped.range) ped.dir = -1;
        else if (travel < -ped.range) ped.dir = 1;
        ped.x += ped.axisX * ped.speed * ped.dir * dt;
        ped.z += ped.axisZ * ped.speed * ped.dir * dt;
        ped.heading = Math.atan2(ped.axisX * ped.dir, ped.axisZ * ped.dir);
        ped.rig.root.position.set(ped.x, ped.y, ped.z);
        ped.rig.root.rotation.y = ped.heading;

        const stride = Math.sin(elapsed * ped.speed * 4.4 + ped.phase);
        ped.rig.leftLeg.rotation.x = stride * 0.52;
        ped.rig.rightLeg.rotation.x = -stride * 0.52;
        ped.rig.leftArm.rotation.x = -stride * 0.42;
        ped.rig.rightArm.rotation.x = stride * 0.42;
        ped.rig.torso.position.y = 0.88 + Math.abs(stride) * 0.045;
      } else {
        // Stationary shop customers gently bobbing & gesturing while enjoying hot jalebi-fafda
        const wave = Math.sin(elapsed * 2.1 + ped.phase);
        const nod = Math.sin(elapsed * 1.4 + ped.phase * 1.7);
        ped.rig.rightArm.rotation.x = -0.35 + wave * 0.16;
        ped.rig.leftArm.rotation.x = -0.1 + nod * 0.06;
        ped.rig.head.rotation.y = nod * 0.22;
        ped.rig.torso.position.y = 0.88 + Math.abs(wave) * 0.015;
      }
    }

    // Gentle roaming Ahmedabad city traffic always moves smoothly in Explore mode
    if (this.config.mode === 'explore') {
      for (let i = 0; i < this.roamingTraffic.length; i++) {
        const mv = this.roamingTraffic[i];
        mv.x += mv.vx * dt;
        mv.z += mv.vz * dt;
        if (mv.vx !== 0 && (mv.x < mv.minX || mv.x > mv.maxX)) {
          mv.vx = -mv.vx;
          mv.x = THREE.MathUtils.clamp(mv.x, mv.minX, mv.maxX);
          mv.heading = Math.atan2(-mv.vx, -mv.vz);
        }
        if (mv.vz !== 0 && (mv.z < mv.minZ || mv.z > mv.maxZ)) {
          mv.vz = -mv.vz;
          mv.z = THREE.MathUtils.clamp(mv.z, mv.minZ, mv.maxZ);
          mv.heading = Math.atan2(-mv.vx, -mv.vz);
        }
        mv.group.position.set(mv.x, 0, mv.z);
        mv.group.rotation.y = mv.heading;

        if (this.phase === 'playing') {
          const dx = this.bikeX - mv.x;
          const dz = this.bikeZ - mv.z;
          const dist = Math.hypot(dx, dz);
          const minDist = mv.radius + 0.9;
          if (dist < minDist && dist > 0.01) {
            this.takeImpactDamage(
              mv.isRickshaw ? 'Collided with Auto-Rickshaw' : 'Collided with City Traffic',
              dx / dist,
              dz / dist,
            );
          }
        }
      }
    }

    // Update AI Rivals in Race mode
    if (this.config.mode === 'race') {
      for (let i = 0; i < this.rivals.length; i++) {
        const r = this.rivals[i];
        if (this.phase === 'playing' || this.phase === 'title' || this.phase === 'finished') {
          const spd = this.phase === 'title' ? 24 : r.baseSpeed + Math.sin(elapsed * 0.7 + i * 2) * 2.5;
          r.currentSpeed = spd;
          const dtT = (spd * dt) / this.raceWorld.trackLength;
          r.t += dtT;
          if (r.t >= 1) {
            r.t -= 1;
            if (this.phase === 'playing') r.lap += 1;
          }
          const p = this.raceWorld.curve.getPointAt(r.t);
          const tan = this.raceWorld.curve.getTangentAt(r.t).normalize();
          const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
          const tx = p.x + right.x * r.lateralOffset;
          const tz = p.z + right.z * r.lateralOffset;
          const targetHead = Math.atan2(-tan.x, -tan.z);
          let dh = targetHead - r.heading;
          while (dh > Math.PI) dh -= Math.PI * 2;
          while (dh < -Math.PI) dh += Math.PI * 2;
          r.lean = THREE.MathUtils.damp(r.lean, THREE.MathUtils.clamp(dh * 3.5, -0.45, 0.45), 6, dt);
          r.heading = targetHead;
          r.x = tx;
          r.z = tz;
          r.wheelSpin += (spd / 0.32) * dt;
          r.rig.root.position.set(r.x, 0, r.z);
          r.rig.root.rotation.y = r.heading;
          r.rig.bodyLean.rotation.z = r.lean;
          r.rig.frontWheel.rotation.x = -r.wheelSpin;
          r.rig.rearWheel.rotation.x = -r.wheelSpin;
        }
      }
    }

    if (this.phase === 'title') {
      // Live scenic golden-hour showcase cruise!
      if (this.config.mode === 'race') {
        this.titleCruiseT = (this.titleCruiseT + (22 * dt) / this.raceWorld.trackLength) % 1;
        const p = this.raceWorld.curve.getPointAt(this.titleCruiseT);
        const tan = this.raceWorld.curve.getTangentAt(this.titleCruiseT).normalize();
        this.bikeX = p.x;
        this.bikeZ = p.z;
        const targetH = Math.atan2(-tan.x, -tan.z);
        let dh = targetH - this.heading;
        while (dh > Math.PI) dh -= Math.PI * 2;
        while (dh < -Math.PI) dh += Math.PI * 2;
        this.heading = targetH;
        this.leanAngle = THREE.MathUtils.damp(this.leanAngle, THREE.MathUtils.clamp(dh * 4, -0.42, 0.42), 5, dt);
        this.speed = 22;
      } else {
        this.titleCruiseT += dt * 0.25;
        this.bikeX = this.exploreWorld.startPos.x;
        this.bikeZ = this.exploreWorld.startPos.z;
        this.heading = Math.sin(this.titleCruiseT) * 0.15;
        this.speed = 0;
        this.leanAngle = 0;
      }
    } else if (this.phase === 'playing') {
      // Nitro Boost scaled by active Hero Honda variant!
      const variant = this.getActiveVariantSpec();
      const canBoost =
        wantBoost && (this.isBoosting ? this.nitro > 1 : this.nitro >= 10) && this.speed > 5;
      this.isBoosting = canBoost;
      if (this.isBoosting) {
        if (!this.wasBoosting) {
          this.sound.playBoostStart();
          this.triggerCallout('Nitro Boost', 'cyan');
        }
        this.nitro = Math.max(0, this.nitro - 26 * dt);
      } else {
        this.nitro = Math.min(100, this.nitro + 3.5 * variant.nitroRegenMult * dt);
      }
      this.wasBoosting = this.isBoosting;

      // Throttle / Brake / Reverse kinematics scaled by variant speed & pickup!
      const maxSpd = (this.isBoosting ? MAX_BOOST_SPEED : MAX_NORMAL_SPEED) * variant.speedMult;
      if (this.isBoosting) {
        this.speed = THREE.MathUtils.damp(this.speed, maxSpd, 2.8 * variant.accelMult, dt);
      } else if (throttle) {
        this.speed = THREE.MathUtils.damp(this.speed, maxSpd, 1.55 * variant.accelMult, dt);
      } else if (brake) {
        const minSpd = this.config.mode === 'explore' ? -8 : 0;
        this.speed = THREE.MathUtils.damp(this.speed, minSpd, 4.2, dt);
      } else {
        // Gentle coasting drag (in Race, keeps smooth rolling feel!)
        this.speed = THREE.MathUtils.damp(this.speed, 0, 0.9, dt);
      }

      const speedMph = Math.round(Math.abs(this.speed) * MPS_TO_MPH);
      if (speedMph > this.topSpeedMph) this.topSpeedMph = speedMph;

      // True left / right steering turning the bike heading!
      const steerInput = (moveLeft ? 1 : 0) - (moveRight ? 1 : 0);
      const turnAuthority =
        Math.abs(this.speed) < 0.8
          ? 0.0
          : THREE.MathUtils.clamp(Math.abs(this.speed) / 14, 0.45, 1.15) *
            (this.speed >= 0 ? 1 : -1);
      // Slightly faster steering agility in Explore/Delivery mode for tight Old City corners
      const maxTurnRate = (this.config.mode === 'explore' ? 2.35 : 1.95) * variant.turnMult;
      // Gently taper extreme turn rate at top speed so highway straights stay super stable
      const highSpeedDamp = this.speed > 38 ? 0.72 : 1.0;
      const yawRate = steerInput * maxTurnRate * turnAuthority * highSpeedDamp;
      this.heading += yawRate * dt;

      // Move bike forward along heading vector (-sin(h), -cos(h))
      const dx = -Math.sin(this.heading) * this.speed * dt;
      const dz = -Math.cos(this.heading) * this.speed * dt;
      this.bikeX += dx;
      this.bikeZ += dz;
      this.distanceMeters += Math.hypot(dx, dz);

      // Lean deeply into left/right corners!
      const targetLean =
        steerInput * 0.56 * THREE.MathUtils.clamp(Math.abs(this.speed) / 16, 0, 1);
      this.leanAngle = THREE.MathUtils.damp(this.leanAngle, targetLean, 10, dt);

      const targetWheelie = this.isBoosting ? 0.18 : throttle && this.speed > 6 && this.speed < 28 ? 0.07 : 0;
      this.wheelieAngle = THREE.MathUtils.damp(this.wheelieAngle, targetWheelie, 7, dt);

      this.playerRig.tailLightMat.emissiveIntensity = brake ? 3.8 : 1.5;

      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

      // Mode-specific world rules
      if (this.config.mode === 'race') {
        this.raceTimeSec += dt;
        const proj = this.raceWorld.getClosestSample(this.bikeX, this.bikeZ);
        const railLimit = this.raceWorld.halfWidth - 0.85;
        if (Math.abs(proj.lateralDist) > railLimit) {
          const sign = Math.sign(proj.lateralDist);
          this.bikeX = proj.point.x + proj.right.x * sign * railLimit;
          this.bikeZ = proj.point.z + proj.right.z * sign * railLimit;
          if (this.speed > 12) {
            this.speed *= 0.92;
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.18);
            this.spawnSparkBurst(this.bikeX, 0.55, this.bikeZ, 4, 0xffd166);
          }
        }

        // Lap crossing detection
        this.prevTrackT = this.playerTrackT;
        this.playerTrackT = proj.t;
        if (this.prevTrackT > 0.85 && this.playerTrackT < 0.15) {
          const lapDuration = this.raceTimeSec - this.lapStartTime;
          this.lapStartTime = this.raceTimeSec;
          if (this.bestLapSec === null || lapDuration < this.bestLapSec) {
            this.bestLapSec = lapDuration;
            try {
              localStorage.setItem(BEST_LAP_KEY, String(lapDuration));
            } catch {
              // Ignore
            }
          }
          if (this.lap >= RACE_TOTAL_LAPS) {
            this.phase = 'finished';
            const payout = RACE_PAYOUTS[Math.min(3, Math.max(0, this.racePosition - 1))];
            this.coins += payout;
            if (this.bestRaceSec === null || this.raceTimeSec < this.bestRaceSec) {
              this.bestRaceSec = this.raceTimeSec;
              this.isNewBest = true;
              try {
                localStorage.setItem(BEST_RACE_KEY, String(this.raceTimeSec));
              } catch {
                // Ignore
              }
            }
            this.persistProgress();
            this.sound.playToken();
            this.sound.updateEngine(false, 0, 0, false);
            this.emitHud();
          } else {
            this.lap += 1;
            this.sound.playToken();
            this.triggerCallout(`Lap ${this.lap} / ${RACE_TOTAL_LAPS}`, 'amber', `${lapDuration.toFixed(1)}s`);
          }
        }

        // Compute live race rank against 3 AI rivals
        const playerProgress = this.lap + this.playerTrackT;
        let ahead = 0;
        for (let i = 0; i < this.rivals.length; i++) {
          const r = this.rivals[i];
          if (r.lap + r.t > playerProgress) ahead++;
          // Gentle bump check against rival bike
          const rdx = this.bikeX - r.x;
          const rdz = this.bikeZ - r.z;
          const rDist = Math.hypot(rdx, rdz);
          if (rDist < 1.3 && rDist > 0.01 && this.invulnTimer <= 0) {
            this.bikeX += (rdx / rDist) * 0.6;
            this.bikeZ += (rdz / rDist) * 0.6;
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.22);
            this.sound.playGraze();
            this.spawnSparkBurst((this.bikeX + r.x) * 0.5, 0.8, (this.bikeZ + r.z) * 0.5, 6, 0xfbbf24);
          }
        }
        this.racePosition = 1 + ahead;
      } else {
        // Explore mode bounds & building/river collisions
        const b = this.exploreWorld.bounds;
        this.bikeX = THREE.MathUtils.clamp(this.bikeX, b.minX, b.maxX);
        this.bikeZ = THREE.MathUtils.clamp(this.bikeZ, b.minZ, b.maxZ);

        const pad = 0.85;
        for (let i = 0; i < this.exploreWorld.colliders.length; i++) {
          const c = this.exploreWorld.colliders[i];
          if (
            this.bikeX > c.minX - pad &&
            this.bikeX < c.maxX + pad &&
            this.bikeZ > c.minZ - pad &&
            this.bikeZ < c.maxZ + pad
          ) {
            const leftPen = this.bikeX - (c.minX - pad);
            const rightPen = c.maxX + pad - this.bikeX;
            const topPen = this.bikeZ - (c.minZ - pad);
            const botPen = c.maxZ + pad - this.bikeZ;
            const m = Math.min(leftPen, rightPen, topPen, botPen);
            if (m === leftPen) this.bikeX = c.minX - pad;
            else if (m === rightPen) this.bikeX = c.maxX + pad;
            else if (m === topPen) this.bikeZ = c.minZ - pad;
            else this.bikeZ = c.maxZ + pad;

            if (this.speed > 14) {
              this.speed *= 0.68;
              this.shakeIntensity = Math.max(this.shakeIntensity, 0.22);
              this.spawnSparkBurst(this.bikeX, 0.7, this.bikeZ, 6, 0xffd166);
            }
          }
        }

        // Discover iconic Ahmedabad landmarks & Jalebi/Fafda shops (+₹40 bonus!)
        for (let i = 0; i < this.exploreWorld.landmarks.length; i++) {
          const lm = this.exploreWorld.landmarks[i];
          if (!this.discovered.has(lm.id)) {
            const d = Math.hypot(this.bikeX - lm.x, this.bikeZ - lm.z);
            if (d < lm.radius) {
              this.discovered.add(lm.id);
              const beacon = this.exploreWorld.landmarkBeacons.get(lm.id);
              if (beacon) beacon.visible = false;
              this.coins += 40;
              this.persistProgress();
              this.nitro = 100;
              if (this.armor < this.maxArmor) this.armor += 1;
              this.sound.playToken();
              this.spawnSparkBurst(lm.x, 1.4, lm.z, 18, lm.kind === 'shop' ? 0xf97316 : 0x38bdf8);
              this.triggerCallout(
                lm.name,
                lm.kind === 'shop' ? 'amber' : 'cyan',
                `+₹40 · ${lm.tagline}`,
              );
            }
          }
        }

        // Active Chai & Nashta Delivery Mission loop!
        if (this.activeOrder && this.currentPickup && this.currentDropoff) {
          const ord = this.activeOrder;
          const dist = Math.hypot(this.bikeX - ord.targetX, this.bikeZ - ord.targetZ);
          ord.distanceMeters = Math.round(dist);

          if (ord.stage === 'pickup') {
            if (dist < 7.5) {
              ord.stage = 'dropoff';
              ord.targetX = this.currentDropoff.x;
              ord.targetZ = this.currentDropoff.z;
              ord.timeLeftSec = ord.timeLimitSec;
              ord.distanceMeters = Math.round(
                Math.hypot(this.bikeX - ord.targetX, this.bikeZ - ord.targetZ),
              );
              this.deliveryBeacon.setColor(0x10b981);
              this.deliveryBeacon.group.position.set(ord.targetX, 0.06, ord.targetZ);
              this.guideArrow.setColor(0x10b981);
              this.sound.playToken();
              this.spawnSparkBurst(this.bikeX, 1.3, this.bikeZ, 16, 0xf97316);
              this.triggerCallout('Order Picked Up!', 'green', `Deliver to ${ord.dropName} before it cools!`);
            }
          } else {
            ord.timeLeftSec = Math.max(0, ord.timeLeftSec - dt);
            if (dist < 9.0) {
              const streakBonus = this.deliveryStreak * 25;
              const earned = ord.rewardCoins + streakBonus;
              this.coins += earned;
              this.deliveriesDone += 1;
              this.deliveryStreak += 1;
              if (this.deliveriesDone > this.bestDeliveries) this.bestDeliveries = this.deliveriesDone;
              this.nitro = 100;
              if (this.armor < this.maxArmor) this.armor += 1;
              this.persistProgress();
              this.sound.playToken();
              this.spawnSparkBurst(ord.targetX, 1.6, ord.targetZ, 26, 0x10b981);
              this.triggerCallout(
                `Delivered Hot! +₹${earned}`,
                'green',
                streakBonus > 0
                  ? `${this.deliveryStreak}x Streak (+₹${streakBonus}) · Full Nitro!`
                  : `${ord.dropName} · Full Nitro!`,
              );
              this.spawnNextDeliveryOrder();
            } else if (ord.timeLeftSec <= 0) {
              this.deliveryStreak = 0;
              this.triggerCallout('Order Cold — Next One!', 'red', 'Streak reset · New pickup ready');
              this.spawnNextDeliveryOrder();
            }
          }
        }
      }

      const { rpmRatio } = this.computeGearAndRpm(this.speed);
      this.sound.updateEngine(
        true,
        THREE.MathUtils.clamp(Math.abs(this.speed) / MAX_BOOST_SPEED, 0, 1),
        rpmRatio,
        this.isBoosting,
      );
    } else {
      this.speed = THREE.MathUtils.damp(this.speed, 0, 4.0, dt);
      this.leanAngle = THREE.MathUtils.damp(this.leanAngle, this.phase === 'crashed' ? 1.15 : 0, 6, dt);
      this.wheelieAngle = 0;
    }

    // Apply transforms to hero superbike
    this.playerRig.root.position.set(this.bikeX, 0, this.bikeZ);
    this.playerRig.root.rotation.y = this.heading;
    this.playerRig.bodyLean.rotation.z = this.leanAngle;
    this.playerRig.bodyLean.rotation.x = this.wheelieAngle;
    this.playerRig.handlebars.rotation.y = this.leanAngle * 0.28;
    this.playerRig.riderTorso.rotation.z = this.leanAngle * 0.35;
    this.playerRig.riderTorso.rotation.x = this.isBoosting ? -0.18 : 0;

    if (this.phase === 'playing' && this.invulnTimer > 0) {
      this.playerRig.bodyLean.visible = Math.floor(elapsed * 18) % 2 === 0;
    } else {
      this.playerRig.bodyLean.visible = true;
    }

    const showFlames = this.isBoosting && this.phase === 'playing';
    this.playerRig.nitroFlame.visible = showFlames;
    this.playerRig.nitroFlameL.visible = showFlames;
    if (showFlames) {
      this.playerRig.nitroFlame.scale.set(1, 0.88 + Math.sin(elapsed * 58) * 0.3, 1);
      this.playerRig.nitroFlameL.scale.set(1, 0.86 + Math.cos(elapsed * 54) * 0.28, 1);
    }

    this.wheelSpin += (this.speed / 0.32) * dt;
    this.playerRig.frontWheel.rotation.x = -this.wheelSpin;
    this.playerRig.rearWheel.rotation.x = -this.wheelSpin;

    // Gentle landmark beacon rotation & pulsing Chai/Nashta delivery beacon + guide arrow
    if (this.config.mode === 'explore') {
      this.exploreWorld.landmarkBeacons.forEach((b) => {
        if (b.visible) b.rotation.y += dt * 1.4;
      });
      const showGuide = this.phase === 'playing' && this.activeOrder !== null;
      this.deliveryBeacon.group.visible = showGuide;
      this.guideArrow.group.visible = showGuide;
      if (showGuide && this.activeOrder) {
        const pulse = 1 + Math.sin(elapsed * 5.2) * 0.14;
        this.deliveryBeacon.ring.scale.set(pulse, pulse, 1);
        this.deliveryBeacon.diamond.rotation.y += dt * 2.6;
        this.deliveryBeacon.diamond.position.y = 4.2 + Math.sin(elapsed * 3.8) * 0.45;

        const gdx = this.activeOrder.targetX - this.bikeX;
        const gdz = this.activeOrder.targetZ - this.bikeZ;
        this.guideArrow.group.position.set(this.bikeX, 2.75 + Math.sin(elapsed * 4) * 0.08, this.bikeZ);
        this.guideArrow.group.rotation.y = Math.atan2(-gdx, -gdz);
      }
    } else {
      this.deliveryBeacon.group.visible = false;
      this.guideArrow.group.visible = false;
    }

    // Update sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life += dt;
      sp.vy -= 18 * dt;
      sp.mesh.position.x += sp.vx * dt;
      sp.mesh.position.y = Math.max(0.05, sp.mesh.position.y + sp.vy * dt);
      sp.mesh.position.z += sp.vz * dt;
      sp.mesh.scale.setScalar(Math.max(0.01, 1 - sp.life / sp.maxLife));
      if (sp.life >= sp.maxLife) {
        this.scene.remove(sp.mesh);
        this.sparks.splice(i, 1);
      }
    }

    if (this.callout && this.calloutClearTimer > 0) {
      this.calloutClearTimer -= dt;
      if (this.calloutClearTimer <= 0) this.callout = null;
    }

    // Keep shadow camera centered around player so crisp shadows cover the whole ride
    this.sunLight.target.position.set(this.bikeX, 0, this.bikeZ);
    this.skyMesh.position.set(this.bikeX, 0, this.bikeZ);

    // Heading-locked dynamic camera!
    this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 8, dt);
    const sx = (Math.random() - 0.5) * this.shakeIntensity;
    const sy = (Math.random() - 0.5) * this.shakeIntensity * 0.6;
    const fwdX = -Math.sin(this.heading);
    const fwdZ = -Math.cos(this.heading);

    let targetFov = 62 + THREE.MathUtils.clamp(Math.abs(this.speed) / 60, 0, 1) * 14;
    if (this.isBoosting) targetFov += 6;

    if (this.phase === 'title') {
      if (this.config.mode === 'explore') {
        const orbit = elapsed * 0.28;
        _camTarget.set(this.bikeX + Math.sin(orbit) * 9.5, 4.4, this.bikeZ + Math.cos(orbit) * 9.5);
        _camLook.set(this.bikeX + 6, 2.0, this.bikeZ - 8);
      } else {
        _camTarget.set(this.bikeX - fwdX * 6.8, 3.2, this.bikeZ - fwdZ * 6.8);
        _camLook.set(this.bikeX + fwdX * 20, 1.5, this.bikeZ + fwdZ * 20);
      }
      this.playerRig.riderTorso.visible = true;
    } else if (this.config.cameraMode === 'cockpit' && this.phase !== 'crashed') {
      targetFov += 8;
      _camTarget.set(this.bikeX + fwdX * 0.35 + sx * 0.2, 1.38 + sy * 0.2, this.bikeZ + fwdZ * 0.35);
      _camLook.set(this.bikeX + fwdX * 26, 1.28, this.bikeZ + fwdZ * 26);
      this.playerRig.riderTorso.visible = false;
    } else if (this.config.cameraMode === 'low' && this.phase !== 'crashed') {
      _camTarget.set(this.bikeX - fwdX * 4.5 + sx, 1.85 + sy, this.bikeZ - fwdZ * 4.5);
      _camLook.set(this.bikeX + fwdX * 22, 1.2, this.bikeZ + fwdZ * 22);
      this.playerRig.riderTorso.visible = true;
    } else {
      const distBack = this.isBoosting ? 6.8 : 6.1;
      _camTarget.set(this.bikeX - fwdX * distBack + sx, 3.1 + sy, this.bikeZ - fwdZ * distBack);
      _camLook.set(this.bikeX + fwdX * 20, 1.35, this.bikeZ + fwdZ * 20);
      this.playerRig.riderTorso.visible = true;
    }

    const camLerp = this.config.cameraMode === 'cockpit' && this.phase === 'playing' ? 18 : 7.5;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTarget.x, camLerp, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTarget.y, camLerp, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTarget.z, camLerp, dt);
    this.camera.lookAt(_camLook);
    this.camera.rotation.z += this.phase === 'playing' ? this.leanAngle * 0.1 : 0;

    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5.5, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private emitHud() {
    const { gear, rpmRatio } = this.computeGearAndRpm(this.speed);
    const isRace = this.config.mode === 'race';
    const markers: MinimapMarker[] = [];

    if (isRace) {
      this.rivals.forEach((r) => {
        markers.push({ id: r.id, x: r.x, z: r.z, kind: 'rival' });
      });
    } else {
      this.exploreWorld.landmarks.forEach((lm) => {
        markers.push({
          id: lm.id,
          x: lm.x,
          z: lm.z,
          kind: this.discovered.has(lm.id) ? 'discovered' : lm.kind,
          label: lm.name,
        });
      });
      if (this.phase === 'playing' && this.activeOrder) {
        markers.push({
          id: 'active-delivery-target',
          x: this.activeOrder.targetX,
          z: this.activeOrder.targetZ,
          kind: this.activeOrder.stage === 'pickup' ? 'target-pickup' : 'target-drop',
          label: this.activeOrder.stage === 'pickup' ? this.activeOrder.pickupName : this.activeOrder.dropName,
        });
      }
    }
    markers.push({
      id: 'player',
      x: this.bikeX,
      z: this.bikeZ,
      kind: 'player',
      heading: this.heading,
    });

    this.onHudUpdate({
      phase: this.phase,
      mode: this.config.mode,
      speedMph: Math.round(Math.abs(this.speed) * MPS_TO_MPH),
      gear,
      rpmRatio,
      nitro: Math.round(this.nitro),
      armor: this.armor,
      maxArmor: this.maxArmor,
      isBoosting: this.isBoosting,
      topSpeedMph: this.topSpeedMph,
      zoneName: isRace
        ? this.raceWorld.getZoneName(this.bikeX, this.bikeZ)
        : this.exploreWorld.getZoneName(this.bikeX, this.bikeZ),
      lap: this.lap,
      totalLaps: RACE_TOTAL_LAPS,
      position: this.racePosition,
      totalRacers: this.rivals.length + 1,
      raceTimeSec: this.raceTimeSec,
      bestLapSec: this.bestLapSec,
      bestRaceSec: this.bestRaceSec,
      isNewBest: this.isNewBest,
      discoveredCount: this.discovered.size,
      totalLandmarks: this.exploreWorld.landmarks.length,
      distanceKm: this.distanceMeters / 1000,
      coins: this.coins,
      deliveriesDone: this.deliveriesDone,
      deliveryStreak: this.deliveryStreak,
      bestDeliveries: this.bestDeliveries,
      activeOrder: this.activeOrder ? { ...this.activeOrder } : null,
      unlockedVariants: Array.from(this.unlockedVariants),
      variantId: this.config.variantId,
      crashReason: this.crashReason,
      callout: this.callout,
      hitFlashId: this.hitFlashId,
      muted: this.config.muted,
      cameraMode: this.config.cameraMode,
      timeOfDay: this.config.timeOfDay,
      paintId: this.config.paintId,
      mapBounds: isRace ? this.raceWorld.bounds : this.exploreWorld.bounds,
      mapPath: isRace ? this.raceWorld.minimapPath : [],
      mapMarkers: markers,
      riverRects: isRace ? this.raceWorld.riverRects : this.exploreWorld.riverRects,
      exploreRoads: isRace
        ? []
        : this.exploreWorld.roads.map((r) => ({ x1: r.x1, z1: r.z1, x2: r.x2, z2: r.z2 })),
    });
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private scheduleNextFrame() {
    if (this.disposed) return;
    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;

    if (!this.contextLost) {
      this.updateSimulation(dt, now * 0.001);
      this.renderer.render(this.scene, this.camera);
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.06) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
    this.scheduleNextFrame();
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.sound.dispose();
    this.textures.dispose();
    this.skyTex?.dispose();
    this.sparkGeo.dispose();
    this.sparkMat.dispose();
    this.renderer.dispose();
    if (canvas.parentElement) canvas.parentElement.removeChild(canvas);
  }
}
