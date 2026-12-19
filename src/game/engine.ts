import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  buildBoostToken,
  buildParkTree,
  buildPlayerBike,
  buildStreetLamp,
  buildVehicle,
  buildWaterTower,
  type PlayerBikeRig,
  type VehicleKind,
  type VehicleTemplate,
} from './models';
import {
  createProceduralTextureLibrary,
  createSkyTexture,
  type ProceduralTextureLibrary,
} from './textures';
import {
  BASE_CRUISE_SPEED,
  BIKE_HALF_BOUND,
  BIKE_PAINTS,
  CHUNK_COUNT,
  CHUNK_LENGTH,
  getCrossStreetLabel,
  getDistrictAtDistance,
  LANE_CENTERS,
  MAX_BOOST_SPEED,
  MAX_NORMAL_SPEED,
  METERS_TO_MILES,
  MIN_SPEED,
  MPS_TO_MPH,
  ROAD_WIDTH,
  SIDEWALK_WIDTH,
  TIME_PALETTES,
  type CalloutEvent,
  type CameraMode,
  type GameConfig,
  type GamePhase,
  type HudSnapshot,
  type TimeOfDay,
  type TrafficMode,
} from './types';

const BEST_SCORE_STORAGE_KEY = 'manhattan-run-best-score-v1';

interface CityChunk {
  group: THREE.Group;
  roadMesh: THREE.Mesh;
  z: number;
  districtId: 'midtown' | 'park' | 'soho';
  dynamicDecor: THREE.Group;
}

interface ActiveTraffic {
  template: VehicleTemplate;
  lane: number;
  x: number;
  z: number;
  speed: number; // world forward speed (positive = moves toward -Z, negative = oncoming toward +Z)
  oncoming: boolean;
  nearMissed: boolean;
  grazed: boolean;
  beaconPhase: number;
}

interface ActiveToken {
  mesh: THREE.Group;
  x: number;
  z: number;
  rot: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface SteamPlume {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  phase: number;
}

interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  boost: boolean;
}

// Pre-allocated math helpers outside the render loop to eliminate GC churn
const _camTarget = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _bgColor = new THREE.Color();

export class ManhattanBikeGame {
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
  private roadMat: THREE.MeshStandardMaterial;
  private sidewalkMat: THREE.MeshStandardMaterial;
  private lampBulbMat: THREE.MeshStandardMaterial;
  private billboardMats: THREE.MeshStandardMaterial[] = [];
  private facadeMats: {
    artDeco: THREE.MeshStandardMaterial;
    glass: THREE.MeshStandardMaterial;
    granite: THREE.MeshStandardMaterial;
    brick: THREE.MeshStandardMaterial;
  };
  private bikeLight: THREE.SpotLight;

  private playerRig: PlayerBikeRig;
  private chunks: CityChunk[] = [];
  private traffic: ActiveTraffic[] = [];
  private tokens: ActiveToken[] = [];
  private sparks: SparkParticle[] = [];
  private steamPlumes: SteamPlume[] = [];
  private sparkGeo: THREE.BoxGeometry;
  private sparkMat: THREE.MeshBasicMaterial;
  private steamGeo: THREE.PlaneGeometry;
  private steamMat: THREE.MeshBasicMaterial;

  private config: GameConfig;
  private phase: GamePhase = 'title';
  private score = 0;
  private bestScore = 0;
  private isNewBest = false;
  private distance = 0;
  private chunkCursorDist = 0;
  private speed = BASE_CRUISE_SPEED;
  private bikeX = 1.85;
  private bikeVx = 0;
  private leanAngle = 0;
  private wheelieAngle = 0;
  private wheelSpin = 0;
  private nitro = 65;
  private readonly maxArmor = 3;
  private armor = 3;
  private invulnTimer = 0;
  private isBoosting = false;
  private wasBoosting = false;
  private combo = 1;
  private comboTimer = 0;
  private nearMisses = 0;
  private tokensCollected = 0;
  private topSpeedMph = 0;
  private grazeCooldown = 0;
  private shakeIntensity = 0;
  private crashTimer = 0;
  private crashReason = '';
  private spawnTimer = 0.6;
  private tokenTimer = 3.2;
  private titleCruisePhase = 0;
  private oncomingTick = 0;
  private hitFlashId = 0;
  private callout: CalloutEvent | null = null;
  private calloutSeq = 0;
  private calloutClearTimer = 0;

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
      const saved = localStorage.getItem(BEST_SCORE_STORAGE_KEY);
      if (saved) this.bestScore = Math.max(0, parseInt(saved, 10) || 0);
    } catch {
      // Ignore storage failures
    }

    // Detect software WebGL strictly from renderer string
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

    // Studio RoomEnvironment reflection map on every device so chrome & clearcoat gleam
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.12, 520);
    this.camera.position.set(1.85, 3.3, 6.2);

    // Procedural PBR texture library
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextureLibrary(maxAniso);

    // Sky Dome (rotated so u=0.5 sun glow aligns straight ahead down -Z)
    this.skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(420, 24, 16),
      new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false }),
    );
    this.skyMesh.rotation.y = Math.PI / 2;
    this.scene.add(this.skyMesh);

    // Lighting rig (warm key + cool sky/ground fill + subtle rim)
    this.sunLight = new THREE.DirectionalLight(0xffc07a, 2.35);
    this.sunLight.position.set(18, 28, -95);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 200;
    const d = 32;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.hemiLight = new THREE.HemisphereLight(0x89a9d6, 0x5c4338, 0.85);
    this.scene.add(this.hemiLight);

    this.rimLight = new THREE.DirectionalLight(0x8ab4ff, 0.7);
    this.rimLight.position.set(-18, 22, 34);
    this.scene.add(this.rimLight);

    // Shared city materials updated dynamically on TimeOfDay switch
    this.roadMat = new THREE.MeshStandardMaterial({
      map: this.config.trafficMode === 'two-way' ? this.textures.roadTwoWay : this.textures.roadOneWay,
      roughness: 0.72,
      metalness: 0.08,
    });
    this.sidewalkMat = new THREE.MeshStandardMaterial({
      map: this.textures.sidewalk,
      roughness: 0.88,
      metalness: 0.04,
    });
    this.lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffd27a,
      emissiveIntensity: 1.0,
    });
    this.billboardMats = this.textures.billboards.map(
      (tex) =>
        new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: 0xffffff,
          emissiveIntensity: 0.75,
          roughness: 0.45,
        }),
    );

    const makeFacadeMat = (f: ProceduralTextureLibrary['facades']['artDeco']) =>
      new THREE.MeshStandardMaterial({
        map: f.map,
        emissiveMap: f.emissiveMap,
        emissive: 0xffffff,
        emissiveIntensity: 0.85,
        roughness: f.roughness,
        metalness: f.metalness,
      });

    this.facadeMats = {
      artDeco: makeFacadeMat(this.textures.facades.artDeco),
      glass: makeFacadeMat(this.textures.facades.glass),
      granite: makeFacadeMat(this.textures.facades.granite),
      brick: makeFacadeMat(this.textures.facades.brick),
    };

    // Player bike + subtle forward headlight cone
    const paint = BIKE_PAINTS.find((p) => p.id === this.config.paintId) ?? BIKE_PAINTS[0];
    this.playerRig = buildPlayerBike(paint, this.textures.contactShadow);
    this.playerRig.root.position.set(this.bikeX, 0, 0);
    this.scene.add(this.playerRig.root);

    this.bikeLight = new THREE.SpotLight(0xfff4d4, 0, 55, Math.PI / 5, 0.55, 1.4);
    this.bikeLight.position.set(0, 1.0, -0.95);
    this.bikeLight.target.position.set(0, 0.0, -20);
    this.playerRig.bodyLean.add(this.bikeLight);
    this.playerRig.bodyLean.add(this.bikeLight.target);

    // Spark & Steam particle geometries
    this.sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.34);
    this.sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.steamGeo = new THREE.PlaneGeometry(2.6, 2.6);
    this.steamMat = new THREE.MeshBasicMaterial({
      map: this.textures.steamPuff,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });

    // Apply initial atmosphere
    this.applyTimeOfDay(this.config.timeOfDay);

    // Initialize streaming city chunks & ambient traffic
    this.buildInitialWorld();
    this.seedSteamPlumes();
    this.seedInitialTraffic();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind listeners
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

    if (code === 'KeyC') {
      this.cycleCamera();
    } else if (code === 'KeyH') {
      if (this.phase === 'playing') this.sound.playHorn();
    } else if (code === 'KeyM') {
      this.toggleMute();
    } else if (code === 'KeyP' || code === 'Escape') {
      if (this.phase === 'playing') this.setPhase('paused');
      else if (this.phase === 'paused') this.setPhase('playing');
    } else if (code === 'KeyR') {
      if (this.phase === 'crashed' || this.phase === 'paused' || this.phase === 'playing') {
        this.startNewRun();
      }
    } else if (code === 'Enter') {
      if (this.phase === 'title' || this.phase === 'crashed') {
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

  public setTimeOfDay(timeOfDay: TimeOfDay) {
    this.config.timeOfDay = timeOfDay;
    this.applyTimeOfDay(timeOfDay);
    this.emitHud();
  }

  public setTrafficMode(mode: TrafficMode) {
    if (this.config.trafficMode === mode) return;
    this.config.trafficMode = mode;
    this.roadMat.map = mode === 'two-way' ? this.textures.roadTwoWay : this.textures.roadOneWay;
    this.roadMat.needsUpdate = true;
    this.clearTraffic();
    this.seedInitialTraffic();
    this.emitHud();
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
    const idx = order.indexOf(this.config.cameraMode);
    this.setCameraMode(order[(idx + 1) % order.length]);
  }

  public toggleMute() {
    this.config.muted = !this.config.muted;
    this.sound.setMuted(this.config.muted);
    this.emitHud();
  }

  public setPhase(phase: GamePhase) {
    this.phase = phase;
    if (phase !== 'playing') {
      this.sound.updateEngine(false, 0, 0, false);
    }
    this.emitHud();
  }

  public startNewRun() {
    this.sound.unlock();
    this.phase = 'playing';
    this.score = 0;
    this.isNewBest = false;
    this.distance = 0;
    this.speed = BASE_CRUISE_SPEED;
    this.bikeX = this.config.trafficMode === 'two-way' ? 1.85 : 0;
    this.bikeVx = 0;
    this.leanAngle = 0;
    this.wheelieAngle = 0;
    this.nitro = 65;
    this.armor = this.maxArmor;
    this.invulnTimer = 0;
    this.isBoosting = false;
    this.wasBoosting = false;
    this.combo = 1;
    this.comboTimer = 0;
    this.nearMisses = 0;
    this.tokensCollected = 0;
    this.topSpeedMph = Math.round(BASE_CRUISE_SPEED * MPS_TO_MPH);
    this.grazeCooldown = 0;
    this.shakeIntensity = 0;
    this.crashTimer = 0;
    this.crashReason = '';
    this.callout = null;
    this.calloutClearTimer = 0;
    this.spawnTimer = 0.7;
    this.tokenTimer = 2.8;

    this.playerRig.root.position.set(this.bikeX, 0, 0);
    this.playerRig.bodyLean.visible = true;
    this.playerRig.bodyLean.rotation.set(0, 0, 0);
    this.playerRig.bodyLean.position.y = 0;

    this.clearTraffic();
    this.clearTokens();
    this.clearSparks();
    this.seedInitialTraffic();
    this.emitHud();
  }

  public returnToTitle() {
    this.phase = 'title';
    this.speed = BASE_CRUISE_SPEED;
    this.isBoosting = false;
    this.wasBoosting = false;
    this.playerRig.nitroFlame.visible = false;
    this.playerRig.nitroFlameL.visible = false;
    this.playerRig.bodyLean.visible = true;
    this.playerRig.bodyLean.rotation.set(0, 0, 0);
    this.playerRig.bodyLean.position.y = 0;
    this.callout = null;
    this.sound.updateEngine(false, 0, 0, false);
    this.clearTraffic();
    this.clearTokens();
    this.seedInitialTraffic();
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
    this.billboardMats.forEach((m) => (m.emissiveIntensity = p.billboardGlow));
    Object.values(this.facadeMats).forEach((m) => (m.emissiveIntensity = p.windowGlow));

    this.roadMat.color.setHex(p.asphaltTint).multiplyScalar(2.6);
    this.roadMat.roughness = p.asphaltRoughness;

    this.bikeLight.intensity = tod === 'night' ? 8.0 : tod === 'golden' ? 2.8 : 0.0;
    this.renderer.toneMappingExposure = p.exposure;
  }

  private buildInitialWorld() {
    this.chunkCursorDist = 0;
    for (let i = 0; i < CHUNK_COUNT; i++) {
      const z = 40 - i * CHUNK_LENGTH;
      const chunk = this.createChunk(z, this.chunkCursorDist);
      this.chunks.push(chunk);
      this.scene.add(chunk.group);
      this.chunkCursorDist += CHUNK_LENGTH;
    }
  }

  private createChunk(z: number, worldDist: number): CityChunk {
    const group = new THREE.Group();
    group.position.z = z;

    // Ground roadbed
    const roadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(ROAD_WIDTH, CHUNK_LENGTH),
      this.roadMat,
    );
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.receiveShadow = true;
    group.add(roadMesh);

    // Extended surrounding city ground so there is never an empty void
    const skirtGeo = new THREE.PlaneGeometry(160, CHUNK_LENGTH);
    const skirtMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.95 });
    const skirtL = new THREE.Mesh(skirtGeo, skirtMat);
    skirtL.rotation.x = -Math.PI / 2;
    skirtL.position.set(-ROAD_WIDTH / 2 - SIDEWALK_WIDTH - 80, -0.04, 0);
    group.add(skirtL);
    const skirtR = skirtL.clone();
    skirtR.position.x = ROAD_WIDTH / 2 + SIDEWALK_WIDTH + 80;
    group.add(skirtR);

    // Raised granite sidewalks & curbs
    const curbGeo = new THREE.BoxGeometry(SIDEWALK_WIDTH, 0.24, CHUNK_LENGTH);
    const swL = new THREE.Mesh(curbGeo, this.sidewalkMat);
    swL.position.set(-ROAD_WIDTH / 2 - SIDEWALK_WIDTH / 2, 0.12, 0);
    swL.receiveShadow = true;
    group.add(swL);
    const swR = swL.clone();
    swR.position.x = ROAD_WIDTH / 2 + SIDEWALK_WIDTH / 2;
    group.add(swR);

    // Streetlamps flanking both curbs
    const lampZOffsets = [-18, 12];
    lampZOffsets.forEach((lz) => {
      const lLeft = buildStreetLamp(this.lampBulbMat);
      lLeft.position.set(-ROAD_WIDTH / 2 - 0.65, 0.22, lz);
      group.add(lLeft);

      const lRight = buildStreetLamp(this.lampBulbMat);
      lRight.position.set(ROAD_WIDTH / 2 + 0.65, 0.22, lz);
      lRight.rotation.y = Math.PI;
      group.add(lRight);
    });

    // District-specific buildings / park / billboards
    const dynamicDecor = new THREE.Group();
    group.add(dynamicDecor);

    const chunk: CityChunk = {
      group,
      roadMesh,
      z,
      districtId: 'midtown',
      dynamicDecor,
    };
    this.populateChunkDecor(chunk, worldDist);
    return chunk;
  }

  private populateChunkDecor(chunk: CityChunk, worldDist: number) {
    // Clear and dispose previous dynamic geometries (keeping shared facade/billboard materials)
    while (chunk.dynamicDecor.children.length > 0) {
      const child = chunk.dynamicDecor.children.pop()!;
      child.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh && mesh.geometry) {
          mesh.geometry.dispose();
        }
      });
      chunk.dynamicDecor.remove(child);
    }

    const district = getDistrictAtDistance(worldDist);
    chunk.districtId = district.id;

    const sideBaseX = ROAD_WIDTH / 2 + SIDEWALK_WIDTH;
    const seed = Math.abs(Math.floor(worldDist / CHUNK_LENGTH)) + 1;
    const pickFacade = (idx: number) => {
      if (district.id === 'soho') {
        return idx % 3 === 0 ? this.facadeMats.artDeco : this.facadeMats.brick;
      }
      const pool = [this.facadeMats.glass, this.facadeMats.artDeco, this.facadeMats.granite];
      return pool[(seed + idx) % pool.length];
    };

    const populateSide = (side: -1 | 1) => {
      const isCentralParkSide = district.id === 'park' && side === -1;

      if (isCentralParkSide) {
        // Low classic stone park wall
        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 1.15, CHUNK_LENGTH - 2),
          new THREE.MeshStandardMaterial({ color: 0x7a7670, roughness: 0.9 }),
        );
        wall.position.set(side * (sideBaseX - 0.6), 0.72, 0);
        chunk.dynamicDecor.add(wall);

        // Grass ground
        const grass = new THREE.Mesh(
          new THREE.PlaneGeometry(42, CHUNK_LENGTH),
          new THREE.MeshStandardMaterial({ color: 0x355c39, roughness: 0.96 }),
        );
        grass.rotation.x = -Math.PI / 2;
        grass.position.set(side * (sideBaseX + 21), 0.08, 0);
        chunk.dynamicDecor.add(grass);

        // Lush trees with slight seasonal autumn tints
        const tints = [0x2f6b3c, 0x3c7a3e, 0x9c6d2c, 0x4f7c34, 0xb85a2e];
        for (let i = 0; i < 6; i++) {
          const tree = buildParkTree(tints[(seed + i) % tints.length]);
          const scale = 0.85 + ((seed * 17 + i * 13) % 10) * 0.045;
          tree.scale.setScalar(scale);
          tree.position.set(
            side * (sideBaseX + 3.2 + ((i * 5) % 14)),
            0.05,
            -22 + i * 9 + ((i % 2) * 2 - 1) * 1.4,
          );
          chunk.dynamicDecor.add(tree);
        }

        // Distant skyline backdrop towers behind Central Park
        const skylineMat = this.facadeMats.glass;
        const farTower = new THREE.Mesh(new THREE.BoxGeometry(22, 68 + (seed % 4) * 14, 24), skylineMat);
        farTower.position.set(side * (sideBaseX + 52), (68 + (seed % 4) * 14) / 2, 0);
        chunk.dynamicDecor.add(farTower);
        return;
      }

      // Build 2 distinct avenue-front buildings per chunk per side
      for (let b = 0; b < 2; b++) {
        const bSeed = seed * 31 + b * 17 + (side === 1 ? 7 : 3);
        const width = 14 + (bSeed % 7);
        const depth = 22 + (bSeed % 4);
        const height =
          district.id === 'soho'
            ? 17 + (bSeed % 16)
            : district.id === 'park'
              ? 36 + (bSeed % 34)
              : 32 + (bSeed % 52);

        const facadeMat = pickFacade(b + (side === 1 ? 1 : 0));
        const bldg = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), facadeMat);
        const bx = side * (sideBaseX + width / 2 - 0.1);
        const bz = -14 + b * 28;
        bldg.position.set(bx, height / 2, bz);
        bldg.castShadow = !this.isSoftwareGl && height < 46;
        bldg.receiveShadow = true;
        chunk.dynamicDecor.add(bldg);

        // Stepped Art Deco crown / setback on taller Midtown towers
        if (district.id === 'midtown' && height > 46) {
          const capH = 8 + (bSeed % 10);
          const cap = new THREE.Mesh(
            new THREE.BoxGeometry(width * 0.72, capH, depth * 0.72),
            facadeMat,
          );
          cap.position.set(bx, height + capH / 2, bz);
          chunk.dynamicDecor.add(cap);
        }

        // Classic NYC wooden rooftop water tower on brick / medium buildings
        if ((district.id === 'soho' || height < 38) && bSeed % 3 === 0) {
          const wt = buildWaterTower();
          wt.position.set(side * (sideBaseX + 4.5), height, bz + 2);
          chunk.dynamicDecor.add(wt);
        }

        // Illuminated Times Square billboards along Midtown avenue fronts
        if (district.id === 'midtown' && (bSeed % 2 === 0 || (side === 1 && b === 0))) {
          const bbMat = this.billboardMats[bSeed % this.billboardMats.length];
          const bbW = 11.5;
          const bbH = 5.6;
          const bb = new THREE.Mesh(new THREE.BoxGeometry(0.45, bbH, bbW), bbMat);
          bb.position.set(side * (sideBaseX - 0.15), 8.2 + (bSeed % 3) * 4.2, bz);
          chunk.dynamicDecor.add(bb);
        }
      }
    };

    populateSide(-1);
    populateSide(1);
  }

  private seedSteamPlumes() {
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(this.steamGeo, this.steamMat);
      const x = (i % 2 === 0 ? -1 : 1) * (ROAD_WIDTH * 0.28 + (i % 3) * 0.6);
      const z = -20 - i * 42;
      m.position.set(x, 1.0, z);
      this.scene.add(m);
      this.steamPlumes.push({ mesh: m, x, z, phase: Math.random() * Math.PI * 2 });
    }
  }

  private clearTraffic() {
    this.traffic.forEach((t) => this.scene.remove(t.template.group));
    this.traffic = [];
  }

  private clearTokens() {
    this.tokens.forEach((t) => this.scene.remove(t.mesh));
    this.tokens = [];
  }

  private clearSparks() {
    this.sparks.forEach((s) => this.scene.remove(s.mesh));
    this.sparks = [];
  }

  private seedInitialTraffic() {
    const startZ = [-48, -82, -118, -154, -196];
    startZ.forEach((z, idx) => {
      this.spawnTrafficAt(z, idx === 0 ? 0 : undefined);
    });
  }

  private chooseVehicleKind(oncoming: boolean): VehicleKind {
    const r = Math.random();
    if (!oncoming && this.distance > 180 && r < 0.08) return 'barricade';
    if (r < 0.42) return 'taxi';
    if (r < 0.62) return 'sedan';
    if (r < 0.78) return 'suv';
    if (r < 0.9) return 'truck';
    return 'bus';
  }

  private spawnTrafficAt(z: number, forcedLane?: number) {
    // Pick lane ensuring at least one clear passable lane across the road
    const lane =
      forcedLane !== undefined ? forcedLane : Math.floor(Math.random() * LANE_CENTERS.length);
    const x = LANE_CENTERS[lane];

    // Prevent overlapping existing vehicle in same lane
    for (let i = 0; i < this.traffic.length; i++) {
      const other = this.traffic[i];
      if (other.lane === lane && Math.abs(other.z - z) < 26) {
        return;
      }
    }

    // Also avoid sealing all 4 lanes horizontally in a wall
    let blockedNear = 0;
    for (let i = 0; i < this.traffic.length; i++) {
      const other = this.traffic[i];
      if (Math.abs(other.z - z) < 15) blockedNear++;
    }
    if (blockedNear >= 2) return;

    const oncoming = this.config.trafficMode === 'two-way' && lane < 2;
    const kind = this.chooseVehicleKind(oncoming);
    const template = buildVehicle(kind, this.textures, oncoming);
    template.group.position.set(x, 0, z);
    this.scene.add(template.group);

    let worldSpeed = 0;
    if (kind === 'barricade') {
      worldSpeed = 0;
    } else if (oncoming) {
      worldSpeed = -(14 + Math.random() * 11); // Moving toward player (+Z)
    } else {
      worldSpeed = kind === 'bus' ? 10 + Math.random() * 3.5 : 13 + Math.random() * 8.5;
    }

    this.traffic.push({
      template,
      lane,
      x,
      z,
      speed: worldSpeed,
      oncoming,
      nearMissed: false,
      grazed: false,
      beaconPhase: Math.random() * Math.PI * 2,
    });
  }

  private spawnToken() {
    const lane = Math.floor(Math.random() * LANE_CENTERS.length);
    const x = LANE_CENTERS[lane];
    const z = -195;

    // Skip if right inside a vehicle
    for (let i = 0; i < this.traffic.length; i++) {
      const t = this.traffic[i];
      if (t.lane === lane && Math.abs(t.z - z) < 12) return;
    }

    const mesh = buildBoostToken();
    mesh.position.set(x, 1.15, z);
    this.scene.add(mesh);
    this.tokens.push({ mesh, x, z, rot: 0 });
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
        vy: 2 + Math.random() * 7,
        vz: (Math.random() - 0.3) * 10,
        life: 0,
        maxLife: 0.25 + Math.random() * 0.35,
      });
    }
  }

  private triggerCallout(text: string, tone: CalloutEvent['tone'], sub?: string) {
    this.calloutSeq += 1;
    this.callout = { id: this.calloutSeq, text, sub, tone };
    this.calloutClearTimer = 1.2;
    this.emitHud();
  }

  private triggerCrash(reason: string) {
    this.phase = 'crashed';
    this.crashReason = reason;
    this.crashTimer = 0;
    this.shakeIntensity = 0.85;
    this.isBoosting = false;
    this.playerRig.nitroFlame.visible = false;
    this.playerRig.nitroFlameL.visible = false;
    this.playerRig.bodyLean.visible = true;
    this.spawnSparkBurst(this.bikeX, 0.9, -0.4, 24, 0xff9f1c);
    this.sound.playCrash();
    this.sound.updateEngine(false, 0, 0, false);

    if (Math.floor(this.score) > this.bestScore) {
      this.bestScore = Math.floor(this.score);
      this.isNewBest = true;
      try {
        localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(this.bestScore));
      } catch {
        // Ignore storage errors
      }
    }
    this.emitHud();
  }

  private computeGearAndRpm(speedMps: number): { gear: number; rpmRatio: number } {
    const ratio = THREE.MathUtils.clamp(speedMps / MAX_BOOST_SPEED, 0, 1);
    const gear = Math.min(6, Math.max(1, Math.floor(ratio * 5.8) + 1));
    const gearSpan = 1 / 6;
    const local = ((ratio - (gear - 1) * gearSpan) / gearSpan) * 0.82 + 0.18;
    return { gear, rpmRatio: THREE.MathUtils.clamp(local, 0.15, 1) };
  }

  private updateSimulation(dt: number, elapsed: number) {
    const moveLeft = this.keys.left || this.touch.left;
    const moveRight = this.keys.right || this.touch.right;
    const throttle = this.keys.up || this.touch.up;
    const brake = this.keys.down || this.touch.down;
    const wantBoost = this.keys.boost || this.touch.boost;

    if (this.phase === 'title') {
      // Live animated NYC auto-cruise background
      this.titleCruisePhase += dt;
      this.speed = BASE_CRUISE_SPEED + 6;
      const targetX =
        (this.config.trafficMode === 'two-way' ? 1.85 : 0) +
        Math.sin(this.titleCruisePhase * 0.48) * 1.45;
      this.bikeVx = (targetX - this.bikeX) * 3.0;
      this.bikeX += this.bikeVx * dt;
      this.leanAngle = THREE.MathUtils.damp(this.leanAngle, -this.bikeVx * 0.065, 6, dt);
      this.wheelieAngle = THREE.MathUtils.damp(this.wheelieAngle, 0, 8, dt);
    } else if (this.phase === 'playing') {
      // Boost handling
      const canBoost = wantBoost && (this.isBoosting ? this.nitro > 1 : this.nitro >= 10);
      this.isBoosting = canBoost;
      if (this.isBoosting) {
        if (!this.wasBoosting) {
          this.sound.playBoostStart();
          this.triggerCallout('Nitro Boost', 'cyan');
        }
        this.nitro = Math.max(0, this.nitro - 28 * dt);
      } else {
        // Gentle passive refill while riding fast
        this.nitro = Math.min(100, this.nitro + (this.speed > 36 ? 4.8 : 2.2) * dt);
      }
      this.wasBoosting = this.isBoosting;

      // Speed progression with distance
      const difficultyCap = Math.min(MAX_NORMAL_SPEED, BASE_CRUISE_SPEED + 22 + this.distance * 0.008);
      const targetSpeed = this.isBoosting
        ? MAX_BOOST_SPEED
        : brake
          ? MIN_SPEED
          : throttle
            ? Math.min(MAX_NORMAL_SPEED, difficultyCap + 10)
            : BASE_CRUISE_SPEED + Math.min(12, this.distance * 0.004);

      const accelRate = this.isBoosting ? 2.8 : brake ? 4.6 : throttle ? 1.55 : 0.85;
      this.speed = THREE.MathUtils.damp(this.speed, targetSpeed, accelRate, dt);

      const speedMph = this.speed * MPS_TO_MPH;
      if (speedMph > this.topSpeedMph) this.topSpeedMph = Math.round(speedMph);

      // Crisp superbike steering & aggressive knee-down lean
      const steerDir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
      const steerSpeed = 12.6 + Math.min(4.8, this.speed * 0.068);
      this.bikeVx = THREE.MathUtils.damp(this.bikeVx, steerDir * steerSpeed, 14, dt);
      this.bikeX = THREE.MathUtils.clamp(
        this.bikeX + this.bikeVx * dt,
        -BIKE_HALF_BOUND,
        BIKE_HALF_BOUND,
      );

      // Wall bounce cushion if pressed against curb
      if (Math.abs(this.bikeX) >= BIKE_HALF_BOUND - 0.02 && steerDir !== 0) {
        this.bikeVx *= 0.25;
      }

      const targetLean = -THREE.MathUtils.clamp(this.bikeVx / 13.5, -1, 1) * 0.56;
      this.leanAngle = THREE.MathUtils.damp(this.leanAngle, targetLean, 12, dt);

      const targetWheelie = this.isBoosting ? 0.18 : throttle && this.speed < 42 ? 0.065 : 0;
      this.wheelieAngle = THREE.MathUtils.damp(this.wheelieAngle, targetWheelie, 7, dt);

      // Brake light flare
      this.playerRig.tailLightMat.emissiveIntensity = brake ? 3.8 : 1.35;

      // Score accumulation + Oncoming bonus
      const isOncoming = this.config.trafficMode === 'two-way' && this.bikeX < -0.15;
      this.score += this.speed * dt * (isOncoming ? 2.4 : 1.0) * (this.combo * 0.5 + 0.5);
      if (isOncoming) {
        this.oncomingTick += dt;
        if (this.oncomingTick > 2.2) {
          this.oncomingTick = 0;
          this.score += 120;
          this.nitro = Math.min(100, this.nitro + 8);
          this.triggerCallout('Wrong Way Bonus', 'red', '+120');
        }
      } else {
        this.oncomingTick = Math.max(0, this.oncomingTick - dt);
      }

      // Combo decay
      if (this.combo > 1) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) {
          this.combo = 1;
        }
      }

      if (this.grazeCooldown > 0) this.grazeCooldown -= dt;
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);

      // Update Web Audio engine
      const { rpmRatio } = this.computeGearAndRpm(this.speed);
      this.sound.updateEngine(
        true,
        THREE.MathUtils.clamp(this.speed / MAX_BOOST_SPEED, 0, 1),
        rpmRatio,
        this.isBoosting,
      );
    } else if (this.phase === 'crashed') {
      this.crashTimer += dt;
      this.speed = THREE.MathUtils.damp(this.speed, 0, 4.5, dt);
      this.leanAngle = THREE.MathUtils.damp(this.leanAngle, 1.15, 7, dt);
      this.wheelieAngle = THREE.MathUtils.damp(this.wheelieAngle, 0, 8, dt);
    } else {
      // Paused
      return;
    }

    // Move player visual rig
    this.playerRig.root.position.x = this.bikeX;
    const suspensionBob =
      this.phase === 'playing' ? Math.sin(elapsed * 22) * 0.012 * (this.speed / 40) : 0;
    this.playerRig.bodyLean.position.y = suspensionBob;
    this.playerRig.bodyLean.rotation.z = this.leanAngle;
    this.playerRig.bodyLean.rotation.x = this.wheelieAngle;
    this.playerRig.handlebars.rotation.y = this.leanAngle * 0.25;
    this.playerRig.riderTorso.rotation.z = this.leanAngle * 0.35;
    this.playerRig.riderTorso.rotation.x = this.isBoosting ? -0.18 : 0;

    // Wheel spin
    this.wheelSpin += (this.speed / 0.32) * dt;
    this.playerRig.frontWheel.rotation.x = -this.wheelSpin;
    this.playerRig.rearWheel.rotation.x = -this.wheelSpin;

    // Tough brief visibility flicker while recovering from absorbed armor hit
    if (this.phase === 'playing' && this.invulnTimer > 0) {
      this.playerRig.bodyLean.visible = Math.floor(elapsed * 18) % 2 === 0;
    } else {
      this.playerRig.bodyLean.visible = true;
    }

    // Twin titanium exhaust nitro flames
    const showFlames = this.isBoosting && this.phase === 'playing';
    this.playerRig.nitroFlame.visible = showFlames;
    this.playerRig.nitroFlameL.visible = showFlames;
    if (showFlames) {
      const fScale = 0.88 + Math.sin(elapsed * 58) * 0.3;
      this.playerRig.nitroFlame.scale.set(1, fScale, 1);
      this.playerRig.nitroFlameL.scale.set(1, 0.86 + Math.cos(elapsed * 54) * 0.28, 1);
    }

    // Stream world forward
    const stepZ = this.speed * dt;
    if (this.phase !== 'title') {
      this.distance += stepZ;
    } else {
      this.distance += stepZ * 0.5;
    }

    // Scroll city chunks
    let minZ = Infinity;
    for (let i = 0; i < this.chunks.length; i++) {
      if (this.chunks[i].z < minZ) minZ = this.chunks[i].z;
    }
    for (let i = 0; i < this.chunks.length; i++) {
      const ch = this.chunks[i];
      ch.z += stepZ;
      if (ch.z > 58) {
        ch.z = minZ - CHUNK_LENGTH;
        minZ = ch.z;
        this.populateChunkDecor(ch, this.chunkCursorDist);
        this.chunkCursorDist += CHUNK_LENGTH;
      }
      ch.group.position.z = ch.z;
    }

    // Animate manhole steam plumes rising subtly
    for (let i = 0; i < this.steamPlumes.length; i++) {
      const sp = this.steamPlumes[i];
      sp.z += stepZ;
      if (sp.z > 24) {
        sp.z = -240 - Math.random() * 40;
      }
      const p = (elapsed * 0.9 + sp.phase) % 1;
      sp.mesh.position.set(sp.x + Math.sin(elapsed + sp.phase) * 0.35, 0.4 + p * 3.8, sp.z);
      const s = 0.7 + p * 1.45;
      sp.mesh.scale.set(s, s, 1);
      sp.mesh.lookAt(this.camera.position);
    }

    // Spawn new traffic smoothly scaled with difficulty
    if (this.phase === 'playing' || this.phase === 'title') {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTrafficAt(-210);
        const minGap = this.phase === 'title' ? 1.15 : Math.max(0.46, 1.05 - this.distance * 0.00022);
        this.spawnTimer = minGap + Math.random() * 0.48;
      }

      if (this.phase === 'playing') {
        this.tokenTimer -= dt;
        if (this.tokenTimer <= 0) {
          this.spawnToken();
          this.tokenTimer = 4.2 + Math.random() * 2.8;
        }
      }
    }

    // Update traffic & check collisions / near misses
    const bikeHalfW = 0.42;
    const bikeHalfL = 1.02;

    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const tr = this.traffic[i];
      const relDz = (this.speed - tr.speed) * dt;
      tr.z += relDz;
      tr.template.group.position.z = tr.z;

      // Spin traffic wheels
      const wheelRot = tr.speed * dt * 2.6;
      for (let w = 0; w < tr.template.wheels.length; w++) {
        tr.template.wheels[w].rotation.x -= wheelRot;
      }

      // Flash construction beacon
      if (tr.template.kind === 'barricade' && tr.template.brakeLights.length > 0) {
        tr.beaconPhase += dt * 7;
        const bm = tr.template.brakeLights[0].material as THREE.MeshStandardMaterial;
        bm.emissiveIntensity = Math.sin(tr.beaconPhase) > 0 ? 3.2 : 0.35;
      }

      if (this.phase === 'playing') {
        const dx = Math.abs(this.bikeX - tr.x);
        const dz = Math.abs(tr.z);
        const hitX = bikeHalfW + tr.template.halfWidth;
        const hitZ = bikeHalfL + tr.template.halfLength;

        if (dx < hitX && dz < hitZ && this.invulnTimer <= 0) {
          const overlapX = hitX - dx;
          // Edge graze forgiveness for thrilling close weaves
          if (overlapX < 0.44 && this.grazeCooldown <= 0 && tr.template.kind !== 'barricade') {
            this.grazeCooldown = 0.6;
            this.shakeIntensity = Math.max(this.shakeIntensity, 0.28);
            const pushDir = this.bikeX >= tr.x ? 1 : -1;
            this.bikeX = THREE.MathUtils.clamp(
              this.bikeX + pushDir * 0.72,
              -BIKE_HALF_BOUND,
              BIKE_HALF_BOUND,
            );
            this.bikeVx = pushDir * 6.5;
            this.speed = Math.max(MIN_SPEED, this.speed * 0.9);
            this.combo = 1;
            this.hitFlashId += 1;
            this.sound.playGraze();
            this.spawnSparkBurst(
              (this.bikeX + tr.x) * 0.5,
              0.85,
              tr.z > 0 ? 0.5 : -0.5,
              12,
              0xfbbf24,
            );
            this.triggerCallout('Side Graze', 'amber', 'Shrugged Off');
          } else if (overlapX >= 0.44 || tr.template.kind === 'barricade') {
            const label =
              tr.template.kind === 'taxi'
                ? 'Yellow Cab'
                : tr.template.kind === 'bus'
                  ? 'City Bus'
                  : tr.template.kind === 'truck'
                    ? 'Delivery Truck'
                    : tr.template.kind === 'barricade'
                      ? 'Road Work Barricade'
                      : 'Manhattan Traffic';

            // Tough armor absorbs heavy hits until integrity reaches 0
            if (this.armor > 1) {
              this.armor -= 1;
              this.invulnTimer = 1.45;
              this.shakeIntensity = 0.65;
              this.hitFlashId += 1;
              this.combo = 1;
              this.speed = Math.max(MIN_SPEED + 4, this.speed * 0.72);
              const pushDir = this.bikeX >= tr.x ? 1 : -1;
              this.bikeX = THREE.MathUtils.clamp(
                this.bikeX + pushDir * 1.45,
                -BIKE_HALF_BOUND,
                BIKE_HALF_BOUND,
              );
              this.bikeVx = pushDir * 8.5;
              this.sound.playGraze();
              this.spawnSparkBurst(
                (this.bikeX + tr.x) * 0.5,
                0.9,
                0,
                18,
                0xff9f1c,
              );
              this.triggerCallout(
                'Armor Hit',
                'red',
                `${this.armor} Integrity Left`,
              );
            } else {
              this.armor = 0;
              this.triggerCrash(`Collided with ${label}`);
            }
          }
        } else if (
          !tr.nearMissed &&
          tr.z > tr.template.halfLength &&
          tr.z < tr.template.halfLength + 5.5 &&
          dx < hitX + 1.05 &&
          this.speed > 20
        ) {
          tr.nearMissed = true;
          this.nearMisses += 1;
          this.combo = Math.min(5, this.combo + 1);
          this.comboTimer = 4.2;
          const pts = (tr.oncoming ? 250 : 150) * this.combo;
          this.score += pts;
          this.nitro = Math.min(100, this.nitro + (tr.oncoming ? 24 : 16));
          this.shakeIntensity = Math.max(this.shakeIntensity, 0.14);
          this.sound.playNearMiss(this.combo);
          this.triggerCallout(
            tr.oncoming ? `Oncoming Miss ×${this.combo}` : `Near Miss ×${this.combo}`,
            tr.oncoming ? 'red' : 'amber',
            `+${pts}`,
          );
        }
      }

      if (tr.z > 28) {
        this.scene.remove(tr.template.group);
        this.traffic.splice(i, 1);
      }
    }

    // Update collectible boost tokens
    for (let i = this.tokens.length - 1; i >= 0; i--) {
      const tk = this.tokens[i];
      tk.z += stepZ;
      tk.rot += dt * 3.1;
      tk.mesh.position.z = tk.z;
      tk.mesh.position.y = 1.15 + Math.sin(elapsed * 4 + i) * 0.18;
      tk.mesh.rotation.y = tk.rot;

      if (
        this.phase === 'playing' &&
        Math.abs(this.bikeX - tk.x) < 1.2 &&
        Math.abs(tk.z) < 1.65
      ) {
        this.tokensCollected += 1;
        this.score += 200;
        this.nitro = Math.min(100, this.nitro + 30);
        const repaired = this.armor < this.maxArmor;
        if (repaired) this.armor += 1;
        this.sound.playToken();
        this.spawnSparkBurst(tk.x, 1.15, tk.z, 8, repaired ? 0x34d399 : 0xfbbf24);
        this.triggerCallout(
          repaired ? 'Repair & Nitro' : 'Boost Token',
          repaired ? 'cyan' : 'amber',
          repaired ? '+1 Armor · Nitro +30%' : '+200 · Nitro +30%',
        );
        this.scene.remove(tk.mesh);
        this.tokens.splice(i, 1);
        continue;
      }

      if (tk.z > 20) {
        this.scene.remove(tk.mesh);
        this.tokens.splice(i, 1);
      }
    }

    // Update spark particles
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life += dt;
      sp.vy -= 18 * dt;
      sp.mesh.position.x += sp.vx * dt;
      sp.mesh.position.y = Math.max(0.05, sp.mesh.position.y + sp.vy * dt);
      sp.mesh.position.z += (sp.vz + this.speed * 0.25) * dt;
      const ratio = 1 - sp.life / sp.maxLife;
      sp.mesh.scale.setScalar(Math.max(0.01, ratio));
      if (sp.life >= sp.maxLife) {
        this.scene.remove(sp.mesh);
        this.sparks.splice(i, 1);
      }
    }

    // Clear transient callout timer
    if (this.callout && this.calloutClearTimer > 0) {
      this.calloutClearTimer -= dt;
      if (this.calloutClearTimer <= 0) {
        this.callout = null;
      }
    }

    // Smooth camera choreography across modes
    this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 8, dt);
    const shakeX = (Math.random() - 0.5) * this.shakeIntensity;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity * 0.7;

    let targetFov = 62 + THREE.MathUtils.clamp((this.speed - 20) / 58, 0, 1) * 16;
    if (this.isBoosting) targetFov += 6;

    if (this.phase === 'title') {
      _camTarget.set(this.bikeX * 0.72 + Math.sin(elapsed * 0.35) * 0.8, 3.05, 6.2);
      _camLook.set(this.bikeX * 0.45, 1.55, -24);
      this.playerRig.riderTorso.visible = true;
    } else if (this.config.cameraMode === 'cockpit' && this.phase !== 'crashed') {
      targetFov += 8;
      _camTarget.set(this.bikeX + shakeX * 0.3, 1.38 + shakeY * 0.3, -0.34);
      _camLook.set(this.bikeX - this.leanAngle * 4.0, 1.28, -32);
      this.playerRig.riderTorso.visible = false;
    } else if (this.config.cameraMode === 'low' && this.phase !== 'crashed') {
      _camTarget.set(this.bikeX * 0.88 + shakeX, 1.85 + shakeY, 4.4);
      _camLook.set(this.bikeX * 0.65, 1.15, -28);
      this.playerRig.riderTorso.visible = true;
    } else {
      // Classic third-person chase cam
      _camTarget.set(this.bikeX * 0.82 + shakeX, 3.05 + shakeY, 5.95 + (this.isBoosting ? 0.55 : 0));
      _camLook.set(this.bikeX * 0.55, 1.25, -24);
      this.playerRig.riderTorso.visible = true;
    }

    const camLerp = this.config.cameraMode === 'cockpit' ? 18 : 8.5;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTarget.x, camLerp, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTarget.y, camLerp, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTarget.z, camLerp, dt);
    this.camera.lookAt(_camLook);
    this.camera.rotation.z = THREE.MathUtils.damp(
      this.camera.rotation.z,
      this.phase === 'playing' ? this.leanAngle * 0.14 : 0,
      7,
      dt,
    );

    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5.5, dt);
      this.camera.updateProjectionMatrix();
    }
  }

  private emitHud() {
    const { gear, rpmRatio } = this.computeGearAndRpm(this.speed);
    const district = getDistrictAtDistance(this.distance);
    this.onHudUpdate({
      phase: this.phase,
      score: Math.floor(this.score),
      bestScore: Math.max(this.bestScore, Math.floor(this.score)),
      speedMph: Math.round(this.speed * MPS_TO_MPH),
      gear,
      rpmRatio,
      distanceMiles: this.distance * METERS_TO_MILES,
      nitro: Math.round(this.nitro),
      armor: this.armor,
      maxArmor: this.maxArmor,
      isBoosting: this.isBoosting,
      isOncoming:
        this.phase === 'playing' &&
        this.config.trafficMode === 'two-way' &&
        this.bikeX < -0.15,
      combo: this.combo,
      nearMisses: this.nearMisses,
      tokensCollected: this.tokensCollected,
      topSpeedMph: this.topSpeedMph,
      streetName: getCrossStreetLabel(this.distance),
      districtName: district.name,
      crashReason: this.crashReason,
      callout: this.callout,
      hitFlashId: this.hitFlashId,
      isNewBest: this.isNewBest,
      muted: this.config.muted,
      cameraMode: this.config.cameraMode,
      timeOfDay: this.config.timeOfDay,
      trafficMode: this.config.trafficMode,
      paintId: this.config.paintId,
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
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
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
    this.steamGeo.dispose();
    this.steamMat.dispose();
    this.renderer.dispose();
    if (canvas.parentElement) canvas.parentElement.removeChild(canvas);
  }
}
