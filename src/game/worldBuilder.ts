import * as THREE from 'three';
import {
  buildAtalBridge,
  buildBollard,
  buildFestivalBunting,
  buildKankariaPlaza,
  buildLandmarkBeacon,
  buildLawGardenMarket,
  buildNeemTree,
  buildPalmTree,
  buildParkedScooter,
  buildPerson,
  buildPlanterBox,
  buildPolHouse,
  buildRiverBench,
  buildRiverBoat,
  buildRiverLamp,
  buildRiverRailing,
  buildSabarmatiAshram,
  buildShopBuilding,
  buildSidiSaiyyedMosque,
  buildTeaTapri,
  buildTeenDarwaza,
  type AnimatedPerson,
} from './models';
import type { ProceduralTextureLibrary } from './textures';
import { AHMEDABAD_SHOPS, type LandmarkDef, type MinimapPoint } from './types';

export interface FacadeMatSet {
  sandstone: THREE.MeshStandardMaterial;
  terracotta: THREE.MeshStandardMaterial;
  cream: THREE.MeshStandardMaterial;
  ochre: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
}

export interface BoatActor {
  group: THREE.Group;
  baseX: number;
  baseZ: number;
  speed: number;
  dir: number;
  minZ: number;
  maxZ: number;
  phase: number;
}

export interface PedestrianActor {
  rig: AnimatedPerson;
  x: number;
  z: number;
  y: number;
  heading: number;
  phase: number;
  speed: number;
  walking: boolean;
  axisX: number;
  axisZ: number;
  baseX: number;
  baseZ: number;
  range: number;
  dir: number;
}

export interface RaceWorldData {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  trackLength: number;
  halfWidth: number;
  samples: { pos: THREE.Vector3; tangent: THREE.Vector3; right: THREE.Vector3; t: number }[];
  minimapPath: MinimapPoint[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  riverRects: { x: number; z: number; w: number; l: number }[];
  waterMeshes: THREE.Mesh[];
  boats: BoatActor[];
  pedestrians: PedestrianActor[];
  startPos: THREE.Vector3;
  startHeading: number;
  shopMats: Map<string, THREE.MeshStandardMaterial>;
  getClosestSample: (x: number, z: number) => {
    index: number;
    t: number;
    point: THREE.Vector3;
    right: THREE.Vector3;
    tangent: THREE.Vector3;
    lateralDist: number;
    distSq: number;
  };
  getZoneName: (x: number, z: number) => string;
}

export interface ExploreRoadSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  halfW: number;
  name: string;
}

export interface ExploreBoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface DeliverySpot {
  id: string;
  name: string;
  x: number;
  z: number;
  kind: 'pickup' | 'dropoff';
}

export interface ExploreWorldData {
  group: THREE.Group;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  roads: ExploreRoadSegment[];
  riverRects: { x: number; z: number; w: number; l: number }[];
  waterMeshes: THREE.Mesh[];
  boats: BoatActor[];
  pedestrians: PedestrianActor[];
  colliders: ExploreBoxCollider[];
  landmarks: LandmarkDef[];
  landmarkBeacons: Map<string, THREE.Group>;
  deliveryPickups: DeliverySpot[];
  deliveryDropoffs: DeliverySpot[];
  shopMats: Map<string, THREE.MeshStandardMaterial>;
  startPos: THREE.Vector3;
  startHeading: number;
  getZoneName: (x: number, z: number) => string;
  isOnBridge: (x: number, z: number) => boolean;
}

const _up = new THREE.Vector3(0, 1, 0);

const SHIRT_PALETTE = [0xf97316, 0x0ea5e9, 0xeab308, 0xec4899, 0x10b981, 0xf8fafc, 0x8b5cf6, 0xdc2626];
const PANTS_PALETTE = [0x1e293b, 0x334155, 0x1e3a8a, 0x3f2e21, 0x27272a];
const SKIN_PALETTE = [0xd19f74, 0xc68e5e, 0xb57b4a, 0xddaf86];
const DUPATTA_PALETTE = [0xfacc15, 0xf43f5e, 0x38bdf8, 0xfb923c, 0x22c55e];

function spawnPedestrian(
  parent: THREE.Group,
  list: PedestrianActor[],
  contactShadowTex: THREE.CanvasTexture,
  seed: number,
  x: number,
  y: number,
  z: number,
  heading: number,
  walking: boolean,
  axisX = 0,
  axisZ = 1,
  range = 8,
  speed = 1.6,
) {
  const isKurta = seed % 2 === 0;
  const hasDupatta = seed % 3 === 0;
  const rig = buildPerson({
    shirtHex: SHIRT_PALETTE[seed % SHIRT_PALETTE.length],
    pantsHex: PANTS_PALETTE[(seed * 3) % PANTS_PALETTE.length],
    skinHex: SKIN_PALETTE[seed % SKIN_PALETTE.length],
    isKurta,
    hasDupatta,
    dupattaHex: DUPATTA_PALETTE[seed % DUPATTA_PALETTE.length],
    contactShadowTex,
  });
  rig.root.position.set(x, y, z);
  rig.root.rotation.y = heading;
  parent.add(rig.root);

  list.push({
    rig,
    x,
    y,
    z,
    heading,
    phase: (seed * 1.37) % (Math.PI * 2),
    speed,
    walking,
    axisX,
    axisZ,
    baseX: x,
    baseZ: z,
    range,
    dir: seed % 2 === 0 ? 1 : -1,
  });
}

function buildCheckeredStartStrip(width: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const cols = 16;
  const rows = 4;
  const cw = c.width / cols;
  const ch = c.height / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? '#f8fafc' : '#111827';
      ctx.fillRect(col * cw, r * ch, cw, ch);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, width > 0 ? 4 : 1);
  return tex;
}

/**
 * Generates a flat ribbon road BufferGeometry along a closed CatmullRomCurve3.
 * Winding order uses (a, b, c, b, d, c) so surface normals point strictly UP (+Y).
 */
function buildRibbonRoadGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  halfWidth: number,
  yOffset: number,
  uvRepeatLen: number,
): THREE.BufferGeometry {
  const totalLen = curve.getLength();
  const positions: number[] = [];
  const uvs: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = (i % segments) / segments;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, _up).normalize();

    const lx = p.x - right.x * halfWidth;
    const lz = p.z - right.z * halfWidth;
    const rx = p.x + right.x * halfWidth;
    const rz = p.z + right.z * halfWidth;

    positions.push(lx, yOffset, lz, rx, yOffset, rz);
    normals.push(0, 1, 0, 0, 1, 0);

    const v = ((i / segments) * totalLen) / uvRepeatLen;
    uvs.push(0, v, 1, v);

    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      // Right-hand upward (+Y) winding: (b-a) x (c-a) = (+right) x (+tan) = +Y
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export function buildRaceWorld(
  tex: ProceduralTextureLibrary,
  facadeMats: FacadeMatSet,
  lampBulbMat: THREE.MeshStandardMaterial,
  waterMat: THREE.Material,
): RaceWorldData {
  const group = new THREE.Group();
  const shopMats = new Map<string, THREE.MeshStandardMaterial>();
  const waterMeshes: THREE.Mesh[] = [];
  const boats: BoatActor[] = [];
  const pedestrians: PedestrianActor[] = [];

  // Ground desert/warm-earth base extending to horizon fog
  const groundMat = new THREE.MeshStandardMaterial({ color: 0xb79f81, roughness: 0.96 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.15;
  ground.receiveShadow = true;
  group.add(ground);

  // Sabarmati River flowing cleanly along the EAST side (+X >= 109)
  const riverCenterX = 148;
  const riverW = 78;
  const riverL = 900;
  const riverMesh = new THREE.Mesh(new THREE.PlaneGeometry(riverW, riverL), waterMat);
  riverMesh.rotation.x = -Math.PI / 2;
  riverMesh.position.set(riverCenterX, -0.05, 0);
  riverMesh.receiveShadow = true;
  group.add(riverMesh);
  waterMeshes.push(riverMesh);

  // Realistic 3-tier Sabarmati Riverfront Ghat steps + wrought-iron embankment railings!
  const embMat = new THREE.MeshStandardMaterial({ color: 0xe6dccb, roughness: 0.85 });
  const ghatDark = new THREE.MeshStandardMaterial({ color: 0xcbb69b, roughness: 0.9 });
  [-1, 1].forEach((side) => {
    const bankX = riverCenterX + side * (riverW / 2);
    // 3 descending sandstone ghat steps right down into the river edge
    for (let st = 0; st < 3; st++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.35 + st * 0.32, riverL), st % 2 === 0 ? embMat : ghatDark);
      step.position.set(bankX + side * (1.2 + st * 2.1), -0.02 + st * 0.14, 0);
      step.receiveShadow = true;
      group.add(step);
    }
    const rail = buildRiverRailing(420);
    rail.position.set(bankX + side * 6.4, 0.38, 0);
    group.add(rail);
  });

  // Lush Sabarmati Riverfront green lawn park strip flanking the west embankment
  const lawnMat = new THREE.MeshStandardMaterial({ map: tex.parkGrass, roughness: 0.92 });
  const lawnW = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 420), lawnMat);
  lawnW.rotation.x = -Math.PI / 2;
  lawnW.position.set(riverCenterX - riverW / 2 - 12.2, 0.03, 0);
  lawnW.receiveShadow = true;
  group.add(lawnW);

  // Floating Sabarmati River cruise & paddle boats gently cruising N-S!
  const boatConfigs: [number, number, number, number, number][] = [
    [riverCenterX - 18, -45, 2.8, 1, 0xea580c],
    [riverCenterX + 16, 35, 2.4, -1, 0x0284c7],
    [riverCenterX - 6, 95, 3.1, -1, 0x16a34a],
    [riverCenterX + 8, -110, 2.6, 1, 0xdc2626],
  ];
  boatConfigs.forEach(([bx, bz, spd, dir, color], idx) => {
    const boat = buildRiverBoat(color);
    boat.position.set(bx, 0.02, bz);
    boat.rotation.y = dir > 0 ? Math.PI : 0;
    group.add(boat);
    boats.push({ group: boat, baseX: bx, baseZ: bz, speed: spd, dir, minZ: -170, maxZ: 170, phase: idx * 1.7 });
  });

  // Sculptural Atal Foot Bridge spanning over Sabarmati River + warm underside river light glow strip!
  const atal = buildAtalBridge(riverW + 18, 11);
  atal.position.set(riverCenterX, 5.2, -10);
  group.add(atal);
  const bridgeGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(riverW - 2, 14),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
  );
  bridgeGlow.rotation.x = -Math.PI / 2;
  bridgeGlow.position.set(riverCenterX, 0.01, -10);
  group.add(bridgeGlow);

  // Distant East-bank skyline across Sabarmati River (varied heights + authentic Ahmedabad hues)
  const allFacades = [
    facadeMats.sandstone,
    facadeMats.terracotta,
    facadeMats.cream,
    facadeMats.ochre,
    facadeMats.glass,
  ];
  for (let i = -5; i <= 5; i++) {
    const h = 24 + ((i * 19 + 120) % 30);
    const tower = buildPolHouse(allFacades[Math.abs(i) % allFacades.length], 22, h, 26);
    tower.position.set(riverCenterX + riverW / 2 + 30, 0, i * 44);
    group.add(tower);
  }

  // Sweeping Sabarmati Grand Circuit with real LEFT turns, RIGHT turns & Riverfront straight!
  const controlPts = [
    new THREE.Vector3(82, 0, 95),    // Start/finish Riverfront straight (heading North -Z)
    new THREE.Vector3(82, 0, -45),   // Fast Riverfront straight past Atal Bridge
    new THREE.Vector3(70, 0, -135),  // Left sweeper off Riverfront
    new THREE.Vector3(8, 0, -165),   // Fast upper curve
    new THREE.Vector3(-42, 0, -120), // Left bend into Old City
    new THREE.Vector3(-25, 0, -55),  // Right chicane S-bend past Jalebi-Fafda shops!
    new THREE.Vector3(-82, 0, -25),  // Left turn around Manek Chowk
    new THREE.Vector3(-92, 0, 62),   // West heritage avenue straight (Teen Darwaza)
    new THREE.Vector3(-56, 0, 140),  // Sweeping left bend south
    new THREE.Vector3(24, 0, 152),   // South boulevard straight
    new THREE.Vector3(76, 0, 138),   // Final corner back onto Riverfront!
  ];

  const curve = new THREE.CatmullRomCurve3(controlPts, true, 'catmullrom', 0.45);
  const trackLength = curve.getLength();
  const halfWidth = 8.4;

  // Promenade shoulder ribbon underneath road
  const shoulderGeo = buildRibbonRoadGeometry(curve, 260, halfWidth + 4.2, 0.04, 16);
  const shoulderMat = new THREE.MeshStandardMaterial({
    map: tex.promenade,
    roughness: 0.88,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const shoulderMesh = new THREE.Mesh(shoulderGeo, shoulderMat);
  shoulderMesh.receiveShadow = true;
  group.add(shoulderMesh);

  // Main racing ribbon road with saffron & white curbs (strictly above shoulder & ground!)
  const roadGeo = buildRibbonRoadGeometry(curve, 260, halfWidth, 0.14, 18);
  const roadMat = new THREE.MeshStandardMaterial({
    map: tex.roadRace,
    roughness: 0.78,
    metalness: 0.05,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Precompute dense lookup samples for physics, AI rivals & minimap
  const sampleCount = 320;
  const samples: RaceWorldData['samples'] = [];
  const minimapPath: MinimapPoint[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < sampleCount; i++) {
    const t = i / sampleCount;
    const pos = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, _up).normalize();
    samples.push({ pos, tangent, right, t });
    if (i % 4 === 0) minimapPath.push({ x: pos.x, z: pos.z });
    if (pos.x < minX) minX = pos.x;
    if (pos.x > maxX) maxX = pos.x;
    if (pos.z < minZ) minZ = pos.z;
    if (pos.z > maxZ) maxZ = pos.z;
  }

  // Start/Finish Checkered Gantry Arch at t=0 (heading North along Riverfront straight)
  const sfSample = samples[0];
  const sfGroup = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.7 });
  [-halfWidth - 1.2, halfWidth + 1.2].forEach((px) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.9, 9.2, 0.9), postMat);
    post.position.set(px, 4.6, 0);
    sfGroup.add(post);
  });
  const bannerMat = new THREE.MeshStandardMaterial({
    map: tex.startFinishBanner,
    emissiveMap: tex.startFinishBanner,
    emissive: 0xffffff,
    emissiveIntensity: 0.4,
  });
  const banner = new THREE.Mesh(new THREE.BoxGeometry(halfWidth * 2 + 2.8, 2.3, 0.6), bannerMat);
  banner.position.set(0, 8.2, 0);
  sfGroup.add(banner);
  sfGroup.position.copy(sfSample.pos);
  sfGroup.rotation.y = Math.atan2(sfSample.tangent.x, sfSample.tangent.z);
  group.add(sfGroup);

  // Checkered Start/Finish painted road strip under the gantry
  const sfStripe = new THREE.Mesh(
    new THREE.PlaneGeometry(halfWidth * 1.92, 3.2),
    new THREE.MeshStandardMaterial({
      map: buildCheckeredStartStrip(halfWidth * 2),
      roughness: 0.82,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  sfStripe.rotation.x = -Math.PI / 2;
  sfStripe.position.set(0, 0.17, 0);
  sfGroup.add(sfStripe);

  // Iconic Teen Darwaza Heritage Arch spanning the West Avenue!
  const tdSample = samples[Math.floor(sampleCount * 0.68)];
  const teenDarwaza = buildTeenDarwaza(halfWidth * 2);
  teenDarwaza.position.copy(tdSample.pos);
  teenDarwaza.rotation.y = Math.atan2(tdSample.tangent.x, tdSample.tangent.z);
  group.add(teenDarwaza);

  // Place roadside palm trees, Riverfront lamps, Jalebi & Fafda shops, and Pol houses cleanly outside road clearance
  for (let i = 0; i < sampleCount; i += 7) {
    const s = samples[i];
    const sideAngle = Math.atan2(s.tangent.x, s.tangent.z);

    // Subtle guard-bollards / lamps every interval
    if (i % 14 === 0) {
      const lampR = buildRiverLamp(lampBulbMat);
      lampR.position.set(
        s.pos.x + s.right.x * (halfWidth + 2.1),
        0,
        s.pos.z + s.right.z * (halfWidth + 2.1),
      );
      group.add(lampR);
    }

    // Palm trees flanking river side
    if (s.pos.x > 40 && i % 7 === 0) {
      const palm = buildPalmTree();
      palm.position.set(
        s.pos.x + s.right.x * (halfWidth + 4.8),
        0,
        s.pos.z + s.right.z * (halfWidth + 4.8),
      );
      group.add(palm);
    }

    // Place Jalebi-Fafda shops & heritage Pol buildings along outer/inner curves safely clear of road
    [-1, 1].forEach((side) => {
      const px = s.pos.x + s.right.x * side * (halfWidth + 13.5);
      const pz = s.pos.z + s.right.z * side * (halfWidth + 13.5);

      // Avoid blocking Sabarmati River or overlapping another part of the track
      if (px > 100 && px < 192) return;
      let tooClose = false;
      for (let j = 0; j < sampleCount; j += 4) {
        const o = samples[j].pos;
        const dSq = (px - o.x) * (px - o.x) + (pz - o.z) * (pz - o.z);
        if (dSq < (halfWidth + 8.5) * (halfWidth + 8.5)) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) return;

      const idx = (i + (side === 1 ? 3 : 0)) % 10;
      if (idx % 2 === 0) {
        const brand = AHMEDABAD_SHOPS[(i + (side === 1 ? 1 : 0)) % AHMEDABAD_SHOPS.length];
        const shop = buildShopBuilding(brand, tex, shopMats);
        shop.position.set(px, 0, pz);
        // Face shopfront toward track center
        const facingAngle = Math.atan2(s.pos.x - px, s.pos.z - pz);
        shop.rotation.y = facingAngle;
        group.add(shop);

        // Add customers chatting outside Jalebi/Fafda shops safely clear of the track
        const cx = px + Math.sin(facingAngle) * 7.2;
        const cz = pz + Math.cos(facingAngle) * 7.2;
        spawnPedestrian(
          group,
          pedestrians,
          tex.contactShadow,
          i * 3 + side + 1,
          cx + s.tangent.x * 1.2,
          0.04,
          cz + s.tangent.z * 1.2,
          facingAngle + Math.PI + 0.35,
          false,
        );
        spawnPedestrian(
          group,
          pedestrians,
          tex.contactShadow,
          i * 3 + side + 4,
          cx - s.tangent.x * 1.1,
          0.04,
          cz - s.tangent.z * 1.1,
          facingAngle - 0.5,
          false,
        );
      } else {
        const h = 12 + ((i * 7 + (side === 1 ? 5 : 2)) % 18);
        const fMat = allFacades[(i + (side === 1 ? 2 : 0)) % allFacades.length];
        const house = buildPolHouse(fMat, 11.4, h, 10.2);
        house.position.set(px, 0, pz);
        house.rotation.y = sideAngle;
        group.add(house);
      }

      // Parked scooters near Jalebi-Fafda shops & Pol houses
      if (idx % 2 === 0 && i % 14 === 0) {
        const sc = buildParkedScooter(i % 3 === 0 ? 0xf8fafc : i % 3 === 1 ? 0x0284c7 : 0xdc2626);
        sc.position.set(px - s.right.x * side * 6.4, 0.06, pz - s.right.z * side * 6.4);
        sc.rotation.y = sideAngle + 0.5;
        group.add(sc);
      }
    });

    // Rich promenade edge details: bougainvillea planters, teak benches, bollards & lush Neem trees!
    if (i % 14 === 7) {
      const sidePick = (i / 7) % 2 === 0 ? 1 : -1;
      const planter = buildPlanterBox(i % 3 === 0 ? 0xf97316 : 0xec4899);
      planter.position.set(
        s.pos.x + s.right.x * sidePick * (halfWidth + 2.3),
        0.04,
        s.pos.z + s.right.z * sidePick * (halfWidth + 2.3),
      );
      planter.rotation.y = sideAngle;
      group.add(planter);

      const bench = buildRiverBench();
      bench.position.set(
        s.pos.x + s.right.x * -sidePick * (halfWidth + 3.2),
        0.04,
        s.pos.z + s.right.z * -sidePick * (halfWidth + 3.2),
      );
      bench.rotation.y = sideAngle + (sidePick > 0 ? Math.PI / 2 : -Math.PI / 2);
      group.add(bench);
    }
    if (i % 21 === 0) {
      const treeSide = s.pos.x > 40 ? -1 : 1;
      const tx = s.pos.x + s.right.x * treeSide * (halfWidth + 6.4);
      const tz = s.pos.z + s.right.z * treeSide * (halfWidth + 6.4);
      if (!(tx > 100 && tx < 192)) {
        const neem = buildNeemTree(0.95 + (i % 3) * 0.12);
        neem.position.set(tx, 0, tz);
        group.add(neem);
      }
    }
    if (i % 7 === 0) {
      [-1, 1].forEach((side) => {
        const bol = buildBollard();
        bol.position.set(
          s.pos.x + s.right.x * side * (halfWidth + 1.05),
          0.03,
          s.pos.z + s.right.z * side * (halfWidth + 1.05),
        );
        group.add(bol);
      });
    }
    // Colorful overhead festival bunting strings in the Old City & Manek Chowk curves!
    if (s.pos.x < 18 && i % 28 === 0) {
      const bunting = buildFestivalBunting(halfWidth * 2 + 4.4);
      bunting.position.set(s.pos.x, 7.6, s.pos.z);
      bunting.rotation.y = sideAngle;
      group.add(bunting);
    }

    // Authentic roadside Tea Tapris (chai kitli) right beside the track shoulder!
    if (i === 14 || i === 70 || i === 154 || i === 238 || i === 294) {
      const tapriSide = i === 14 || i === 294 ? -1 : 1;
      const tx = s.pos.x + s.right.x * tapriSide * (halfWidth + 5.8);
      const tz = s.pos.z + s.right.z * tapriSide * (halfWidth + 5.8);
      if (!(tx > 100 && tx < 192)) {
        const tapri = buildTeaTapri();
        tapri.position.set(tx, 0.02, tz);
        const faceRoad = Math.atan2(s.pos.x - tx, s.pos.z - tz);
        tapri.rotation.y = faceRoad;
        group.add(tapri);

        // Two friends sipping cutting chai outside the tapri!
        const fx = tx + Math.sin(faceRoad) * 2.5;
        const fz = tz + Math.cos(faceRoad) * 2.5;
        spawnPedestrian(group, pedestrians, tex.contactShadow, i + 41, fx + s.tangent.x * 0.7, 0.04, fz + s.tangent.z * 0.7, faceRoad + Math.PI + 0.3, false);
        spawnPedestrian(group, pedestrians, tex.contactShadow, i + 53, fx - s.tangent.x * 0.8, 0.04, fz - s.tangent.z * 0.8, faceRoad + Math.PI - 0.3, false);
      }
    }

    // Strolling spectators along the promenade edge safely outside the racing road
    if (i % 14 === 0) {
      const specSide = (i / 14) % 2 === 0 ? 1 : -1;
      const sx = s.pos.x + s.right.x * specSide * (halfWidth + 2.7);
      const sz = s.pos.z + s.right.z * specSide * (halfWidth + 2.7);
      if (!(sx > 100 && sx < 192)) {
        spawnPedestrian(
          group,
          pedestrians,
          tex.contactShadow,
          i + 7,
          sx,
          0.05,
          sz,
          Math.atan2(s.tangent.x, s.tangent.z),
          true,
          s.tangent.x,
          s.tangent.z,
          7,
          1.35 + ((i % 3) * 0.2),
        );
      }
    }
  }

  // Start heading in our engine: bike forward is local -Z, so rotation.y = Math.atan2(-dx, -dz)
  const startPos = sfSample.pos.clone().addScaledVector(sfSample.tangent, -4);
  const startHeading = Math.atan2(-sfSample.tangent.x, -sfSample.tangent.z);

  const getClosestSample = (x: number, z: number) => {
    let bestIdx = 0;
    let bestDistSq = Infinity;
    for (let i = 0; i < sampleCount; i++) {
      const p = samples[i].pos;
      const dx = x - p.x;
      const dz = z - p.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    const s = samples[bestIdx];
    const lateralDist = (x - s.pos.x) * s.right.x + (z - s.pos.z) * s.right.z;
    return {
      index: bestIdx,
      t: s.t,
      point: s.pos,
      right: s.right,
      tangent: s.tangent,
      lateralDist,
      distSq: bestDistSq,
    };
  };

  const getZoneName = (x: number, z: number) => {
    if (x > 55) return 'Sabarmati Riverfront';
    if (z < -95) return 'Atal Curve · North';
    if (x < -55) return 'Teen Darwaza Avenue';
    if (z > 95) return 'Manek Chowk Blvd';
    return 'Old City Chicane';
  };

  return {
    group,
    curve,
    trackLength,
    halfWidth,
    samples,
    minimapPath,
    bounds: {
      minX: Math.min(minX - 24, -120),
      maxX: Math.max(maxX + 24, 195),
      minZ: Math.min(minZ - 24, -195),
      maxZ: Math.max(maxZ + 24, 185),
    },
    riverRects: [{ x: riverCenterX - riverW / 2, z: -260, w: riverW, l: 520 }],
    waterMeshes,
    boats,
    pedestrians,
    startPos,
    startHeading,
    shopMats,
    getClosestSample,
    getZoneName,
  };
}

/**
 * Free-roam Ahmedabad City Map with Sabarmati Riverfront, driveable arched Bridge,
 * Teen Darwaza Gate, Manek Chowk market plaza, and clusters of Jalebi & Fafda shops!
 */
export function buildExploreWorld(
  tex: ProceduralTextureLibrary,
  facadeMats: FacadeMatSet,
  lampBulbMat: THREE.MeshStandardMaterial,
  waterMat: THREE.Material,
): ExploreWorldData {
  const group = new THREE.Group();
  const shopMats = new Map<string, THREE.MeshStandardMaterial>();
  const waterMeshes: THREE.Mesh[] = [];
  const boats: BoatActor[] = [];
  const pedestrians: PedestrianActor[] = [];
  const colliders: ExploreBoxCollider[] = [];
  const landmarkBeacons = new Map<string, THREE.Group>();

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 1400),
    new THREE.MeshStandardMaterial({ color: 0xbfa88a, roughness: 0.96 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.14;
  ground.receiveShadow = true;
  group.add(ground);

  // Sabarmati River running N-S between x=92 and x=156
  const riverMinX = 92;
  const riverMaxX = 156;
  const riverW = riverMaxX - riverMinX;
  const riverCenterX = (riverMinX + riverMaxX) / 2;
  const riverLen = 680;
  const river = new THREE.Mesh(new THREE.PlaneGeometry(riverW, riverLen), waterMat);
  river.rotation.x = -Math.PI / 2;
  river.position.set(riverCenterX, -0.04, 0);
  river.receiveShadow = true;
  group.add(river);
  waterMeshes.push(river);

  // Tiered sandstone Ghat steps + Riverfront railings + stone promenade walkways along both banks
  const promMat = new THREE.MeshStandardMaterial({ map: tex.promenade, roughness: 0.88 });
  const stepLight = new THREE.MeshStandardMaterial({ color: 0xe6dccb, roughness: 0.86 });
  const stepDark = new THREE.MeshStandardMaterial({ color: 0xcab59a, roughness: 0.9 });

  const promWest = new THREE.Mesh(new THREE.BoxGeometry(10, 0.24, 340), promMat);
  promWest.position.set(riverMinX - 4.5, 0.08, 0);
  promWest.receiveShadow = true;
  group.add(promWest);

  const promEast = new THREE.Mesh(new THREE.BoxGeometry(10, 0.24, 340), promMat);
  promEast.position.set(riverMaxX + 4.5, 0.08, 0);
  promEast.receiveShadow = true;
  group.add(promEast);

  [-1, 1].forEach((side) => {
    const bankX = side < 0 ? riverMinX : riverMaxX;
    for (let st = 0; st < 2; st++) {
      const ghat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.26 + st * 0.22, 340), st === 0 ? stepDark : stepLight);
      ghat.position.set(bankX + side * (0.4 + st * 0.9), -0.02 + st * 0.06, 0);
      group.add(ghat);
    }
    // Split railings around the driveable Atal Bridge (z in [-8, +8])
    [-70, 70].forEach((rz) => {
      const rail = buildRiverRailing(124);
      rail.position.set(bankX + side * 0.9, 0.16, rz);
      group.add(rail);
    });
  });

  // Sabarmati River cruise & paddle boats bobbing gently North & South of Atal Bridge
  const exploreBoatCfgs: [number, number, number, number, number][] = [
    [riverCenterX - 15, -48, 2.5, 1, 0xea580c],
    [riverCenterX + 14, 42, 2.2, -1, 0x0284c7],
    [riverCenterX + 4, -85, 2.8, 1, 0xdc2626],
  ];
  exploreBoatCfgs.forEach(([bx, bz, spd, dir, color], idx) => {
    const boat = buildRiverBoat(color);
    boat.position.set(bx, 0.02, bz);
    boat.rotation.y = dir > 0 ? Math.PI : 0;
    group.add(boat);
    boats.push({ group: boat, baseX: bx, baseZ: bz, speed: spd, dir, minZ: -120, maxZ: -14, phase: idx * 2.1 });
    if (bz > 0) {
      boats[boats.length - 1].minZ = 14;
      boats[boats.length - 1].maxZ = 115;
    }
  });

  // Palm trees, Neem shade trees, benches, bougainvillea planters & double-globe lamps along Riverfront
  for (let z = -110; z <= 110; z += 22) {
    if (Math.abs(z) < 14) continue; // Keep bridge entry clear
    const pW = buildPalmTree();
    pW.position.set(riverMinX - 3.0, 0.16, z);
    group.add(pW);

    const lW = buildRiverLamp(lampBulbMat);
    lW.position.set(riverMinX - 1.5, 0.16, z + 11);
    group.add(lW);

    const benchW = buildRiverBench();
    benchW.position.set(riverMinX - 3.6, 0.18, z + 7);
    benchW.rotation.y = Math.PI / 2;
    group.add(benchW);

    const pE = buildPalmTree();
    pE.position.set(riverMaxX + 3.0, 0.16, z);
    group.add(pE);

    const lE = buildRiverLamp(lampBulbMat);
    lE.position.set(riverMaxX + 1.5, 0.16, z + 11);
    group.add(lE);

    const planterE = buildPlanterBox(z % 44 === 0 ? 0xec4899 : 0xf97316);
    planterE.position.set(riverMaxX + 3.8, 0.18, z + 7);
    planterE.rotation.y = Math.PI / 2;
    group.add(planterE);
  }

  // Wide driveable road grid with properly tiled lane markings
  const roadMat = new THREE.MeshStandardMaterial({
    map: tex.roadCity,
    roughness: 0.78,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const junctionMat = new THREE.MeshStandardMaterial({
    color: 0x32353c,
    roughness: 0.82,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const roadW = 14.4;
  const roads: ExploreRoadSegment[] = [
    // N-S Avenues
    { x1: -80, z1: -115, x2: -80, z2: 115, halfW: roadW / 2, name: 'Heritage Pol Road' },
    { x1: 0, z1: -115, x2: 0, z2: 115, halfW: roadW / 2, name: 'Ashram Road' },
    { x1: 76, z1: -115, x2: 76, z2: 115, halfW: roadW / 2, name: 'West Riverfront' },
    { x1: 172, z1: -100, x2: 172, z2: 100, halfW: roadW / 2, name: 'East Riverfront' },
    // E-W Boulevards
    { x1: -95, z1: -84, x2: 88, z2: -84, halfW: roadW / 2, name: 'North Bazar Lane' },
    { x1: -95, z1: 0, x2: 184, z2: 0, halfW: roadW / 2, name: 'Atal Bridge Avenue' },
    { x1: -95, z1: 84, x2: 88, z2: 84, halfW: roadW / 2, name: 'Manek Chowk Road' },
  ];

  roads.forEach((rd) => {
    const isNS = Math.abs(rd.x2 - rd.x1) < 1;
    const len = Math.hypot(rd.x2 - rd.x1, rd.z2 - rd.z1);
    const geo = new THREE.PlaneGeometry(roadW, len);
    const uvAttr = geo.attributes.uv as THREE.BufferAttribute;
    const repeatV = len / 18;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setY(i, uvAttr.getY(i) * repeatV);
    }
    uvAttr.needsUpdate = true;
    const mesh = new THREE.Mesh(geo, roadMat);
    mesh.rotation.x = -Math.PI / 2;
    if (!isNS) mesh.rotation.z = Math.PI / 2;
    mesh.position.set((rd.x1 + rd.x2) / 2, 0.1, (rd.z1 + rd.z2) / 2);
    mesh.receiveShadow = true;
    group.add(mesh);
  });

  // Clean asphalt junction squares so lane dashes don't overlap awkwardly at crossroads
  const junctionXs = [-80, 0, 76];
  const junctionZs = [-84, 0, 84];
  junctionXs.forEach((jx) => {
    junctionZs.forEach((jz) => {
      const sq = new THREE.Mesh(new THREE.PlaneGeometry(roadW + 0.15, roadW + 0.15), junctionMat);
      sq.rotation.x = -Math.PI / 2;
      sq.position.set(jx, 0.105, jz);
      sq.receiveShadow = true;
      group.add(sq);
    });
  });
  const eastJunc = new THREE.Mesh(new THREE.PlaneGeometry(roadW + 0.15, roadW + 0.15), junctionMat);
  eastJunc.rotation.x = -Math.PI / 2;
  eastJunc.position.set(172, 0.105, 0);
  group.add(eastJunc);

  // Sculptural Atal-inspired Orange & White Driveable Bridge spanning Sabarmati River at z=0!
  // Seated slightly lower (y=-0.02) so the tiled road asphalt runs flush across the top of the deck.
  const bridgeSpan = riverW + 22;
  const bridge = buildAtalBridge(bridgeSpan, roadW + 2.2);
  bridge.position.set(riverCenterX, -0.02, 0);
  group.add(bridge);
  const exploreBridgeGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(riverW - 2, roadW + 18),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
  );
  exploreBridgeGlow.rotation.x = -Math.PI / 2;
  exploreBridgeGlow.position.set(riverCenterX, 0.01, 0);
  group.add(exploreBridgeGlow);

  // Iconic Teen Darwaza spanning Ashram Road at x=0, z=-42
  const td = buildTeenDarwaza(roadW);
  td.position.set(0, 0, -42);
  group.add(td);

  // Add city blocks filled with Jalebi & Fafda shops and Pol heritage buildings
  const addSolidBuilding = (obj: THREE.Group, x: number, z: number, halfX: number, halfZ: number, rotY = 0) => {
    obj.position.set(x, 0, z);
    obj.rotation.y = rotY;
    group.add(obj);
    colliders.push({
      minX: x - halfX,
      maxX: x + halfX,
      minZ: z - halfZ,
      maxZ: z + halfZ,
    });
  };

  // Block 1 (NW: x between -68 and -14, z between -72 and -14)
  addSolidBuilding(
    buildShopBuilding(AHMEDABAD_SHOPS[0], tex, shopMats),
    -42,
    -20,
    5.4,
    4.5,
    0,
  );
  addSolidBuilding(
    buildShopBuilding(AHMEDABAD_SHOPS[2], tex, shopMats),
    -24,
    -20,
    5.4,
    4.5,
    0,
  );
  addSolidBuilding(buildPolHouse(facadeMats.sandstone, 22, 18, 18), -52, -52, 11.2, 9.2);
  addSolidBuilding(buildPolHouse(facadeMats.terracotta, 18, 14, 16), -26, -54, 9.2, 8.2);

  // Block 2 (NE West-bank: x between 14 and 62, z between -72 and -14)
  addSolidBuilding(
    buildShopBuilding(AHMEDABAD_SHOPS[3], tex, shopMats),
    56,
    -22,
    5.4,
    4.5,
    Math.PI / 2,
  );
  addSolidBuilding(buildPolHouse(facadeMats.glass, 24, 30, 22), 30, -48, 12.2, 11.2);
  addSolidBuilding(buildPolHouse(facadeMats.sandstone, 16, 16, 18), 54, -54, 8.2, 9.2);

  // Block 3 (SW Manek Chowk: x between -68 and -14, z between 14 and 72)
  addSolidBuilding(
    buildShopBuilding(AHMEDABAD_SHOPS[1], tex, shopMats),
    -42,
    66,
    5.4,
    4.5,
    Math.PI,
  );
  addSolidBuilding(
    buildShopBuilding(AHMEDABAD_SHOPS[4], tex, shopMats),
    -24,
    66,
    5.4,
    4.5,
    Math.PI,
  );
  addSolidBuilding(buildPolHouse(facadeMats.terracotta, 24, 15, 22), -52, 34, 12.2, 11.2);
  addSolidBuilding(buildPolHouse(facadeMats.sandstone, 18, 19, 18), -25, 34, 9.2, 9.2);

  // Block 4 (SE Riverfront side: x between 14 and 62, z between 14 and 72)
  addSolidBuilding(
    buildShopBuilding(AHMEDABAD_SHOPS[0], tex, shopMats),
    24,
    20,
    5.4,
    4.5,
    Math.PI,
  );
  addSolidBuilding(buildPolHouse(facadeMats.glass, 22, 26, 20), 42, 46, 11.2, 10.2);
  addSolidBuilding(buildPolHouse(facadeMats.terracotta, 16, 15, 16), 22, 54, 8.2, 8.2);

  // East Bank skyline towers beyond East Riverfront road (x > 186), leaving z > 40 open for Kankaria Lake Plaza
  for (let z = -80; z <= 80; z += 36) {
    if (z > 40) continue;
    const h = 22 + ((z + 200) % 24);
    addSolidBuilding(
      buildPolHouse(z % 72 === 0 ? facadeMats.glass : facadeMats.sandstone, 22, h, 24),
      202,
      z,
      11,
      12,
    );
  }

  // 4 Iconic Ahmedabad Heritage Landmarks!
  // 1. Sidi Saiyyed Mosque (Tree of Life Jaali arches) facing North Bazar Lane
  addSolidBuilding(buildSidiSaiyyedMosque(), -40, -104, 9.5, 6.0, 0);
  // 2. Sabarmati Ashram (Hriday Kunj cottage + spinning charkha) facing North Bazar Lane
  addSolidBuilding(buildSabarmatiAshram(), 40, -105, 10.0, 8.0, 0);
  // 3. Kankaria Lake Plaza (circular turquoise fountain + orange arch gate) along East Riverfront
  addSolidBuilding(buildKankariaPlaza(), 198, 62, 10.0, 10.0, 0);
  // 4. Law Garden Night Market (colorful Gujarati chaniya-choli stalls) facing Heritage Pol Road
  addSolidBuilding(buildLawGardenMarket(), -98, 42, 2.5, 10.0, Math.PI / 2);

  // 11 Authentic Discoverable Landmarks & Jalebi/Fafda Shops!
  const landmarks: LandmarkDef[] = [
    {
      id: 'jalebi-house',
      name: 'Jalebi Fafda House',
      tagline: 'Fresh garam jalebi & crispy fafda with kadhi!',
      x: -42,
      z: -6,
      radius: 7.5,
      kind: 'shop',
    },
    {
      id: 'ambica-farsan',
      name: 'Ambica Farsan Mart',
      tagline: 'Famous old-city gathiya, jalebi & chorafali.',
      x: -24,
      z: -6,
      radius: 7.5,
      kind: 'shop',
    },
    {
      id: 'manek-chowk',
      name: 'Manek Chowk Nashta',
      tagline: 'Iconic Ahmedabad street food square — khaman & fafda!',
      x: -36,
      z: 84,
      radius: 8.5,
      kind: 'shop',
    },
    {
      id: 'sabarmati-chai',
      name: 'Sabarmati Chai Stop',
      tagline: 'Steaming masala chai & maska bun near the river.',
      x: 76,
      z: -22,
      radius: 8.0,
      kind: 'shop',
    },
    {
      id: 'teen-darwaza',
      name: 'Teen Darwaza Gate',
      tagline: 'Historic triple-arched sandstone gateway of Ahmedabad.',
      x: 0,
      z: -42,
      radius: 9.0,
      kind: 'landmark',
    },
    {
      id: 'atal-bridge',
      name: 'Atal Bridge Crossing',
      tagline: 'Sweeping orange-and-white landmark over the Sabarmati.',
      x: riverCenterX,
      z: 0,
      radius: 9.5,
      kind: 'landmark',
    },
    {
      id: 'east-riverfront',
      name: 'East Sabarmati Riverfront',
      tagline: 'Scenic palm promenade overlooking the city skyline.',
      x: 172,
      z: -48,
      radius: 9.0,
      kind: 'landmark',
    },
    {
      id: 'sidi-saiyyed',
      name: 'Sidi Saiyyed Mosque',
      tagline: 'Iconic Tree of Life carved sandstone jaali latticework.',
      x: -40,
      z: -86,
      radius: 9.0,
      kind: 'landmark',
    },
    {
      id: 'sabarmati-ashram',
      name: 'Sabarmati Ashram',
      tagline: 'Peaceful Hriday Kunj riverside cottage & spinning charkha.',
      x: 40,
      z: -86,
      radius: 9.0,
      kind: 'landmark',
    },
    {
      id: 'kankaria-lake',
      name: 'Kankaria Lake Plaza',
      tagline: 'Bright circular lakefront fountain & festive arch gate.',
      x: 176,
      z: 62,
      radius: 9.5,
      kind: 'landmark',
    },
    {
      id: 'law-garden',
      name: 'Law Garden Market',
      tagline: 'Vibrant Gujarati handicrafts & evening street bazaar.',
      x: -82,
      z: 42,
      radius: 9.0,
      kind: 'landmark',
    },
  ];

  // Chai & Nashta Delivery mission pickup shops/tapris & landmark drop-offs
  const deliveryPickups: DeliverySpot[] = [
    { id: 'pk-jalebi', name: 'Jalebi Fafda House', x: -42, z: -6, kind: 'pickup' },
    { id: 'pk-ambica', name: 'Ambica Farsan Mart', x: -24, z: -6, kind: 'pickup' },
    { id: 'pk-manek', name: 'Manek Chowk Nashta', x: -36, z: 84, kind: 'pickup' },
    { id: 'pk-chai', name: 'Sabarmati Chai Stop', x: 76, z: -22, kind: 'pickup' },
    { id: 'pk-tapri-riv', name: 'Riverfront Tea Tapri', x: 72, z: 32, kind: 'pickup' },
    { id: 'pk-tapri-ash', name: 'Ashram Rd Tea Tapri', x: 4, z: 24, kind: 'pickup' },
  ];

  const deliveryDropoffs: DeliverySpot[] = [
    { id: 'dp-sidi', name: 'Sidi Saiyyed Mosque', x: -40, z: -86, kind: 'dropoff' },
    { id: 'dp-ashram', name: 'Sabarmati Ashram', x: 40, z: -86, kind: 'dropoff' },
    { id: 'dp-kankaria', name: 'Kankaria Lake Plaza', x: 176, z: 62, kind: 'dropoff' },
    { id: 'dp-law', name: 'Law Garden Market', x: -82, z: 42, kind: 'dropoff' },
    { id: 'dp-teen', name: 'Teen Darwaza Gate', x: 0, z: -42, kind: 'dropoff' },
    { id: 'dp-atal', name: 'Atal Bridge Crossing', x: riverCenterX, z: 0, kind: 'dropoff' },
    { id: 'dp-east', name: 'East Riverfront', x: 172, z: -48, kind: 'dropoff' },
  ];

  landmarks.forEach((lm) => {
    const beacon = buildLandmarkBeacon(lm.kind === 'shop' ? 0xf97316 : 0x38bdf8);
    beacon.position.set(lm.x, 0.06, lm.z);
    group.add(beacon);
    landmarkBeacons.set(lm.id, beacon);
  });

  // Lively Ahmedabad people: Riverfront strollers, Jalebi-Fafda shop customers & Old City locals
  let pSeed = 1;
  // Sabarmati Riverfront West & East promenades
  [-74, -46, -24, 24, 52, 78].forEach((z) => {
    spawnPedestrian(group, pedestrians, tex.contactShadow, pSeed++, riverMinX - 5.2, 0.2, z, 0, true, 0, 1, 9, 1.35 + (pSeed % 3) * 0.2);
    spawnPedestrian(group, pedestrians, tex.contactShadow, pSeed++, riverMaxX + 5.2, 0.2, z + 6, Math.PI, true, 0, 1, 9, 1.45);
  });
  // Crowds enjoying hot Jalebi & Fafda outside each shop
  const shopCrowds: [number, number, number][] = [
    [-42, -13.0, 0],
    [-24, -13.0, 0],
    [-42, 73.0, Math.PI],
    [-24, 73.0, Math.PI],
    [62.5, -22, Math.PI / 2],
    [24, 13.0, Math.PI],
  ];
  shopCrowds.forEach(([sx, sz, faceAng]) => {
    const sideX = Math.cos(faceAng);
    const sideZ = -Math.sin(faceAng);
    spawnPedestrian(group, pedestrians, tex.contactShadow, pSeed++, sx - sideX * 2.1, 0.04, sz - sideZ * 2.1, faceAng + Math.PI + 0.3, false);
    spawnPedestrian(group, pedestrians, tex.contactShadow, pSeed++, sx + sideX * 1.9, 0.04, sz + sideZ * 1.9, faceAng + Math.PI - 0.3, false);
    spawnPedestrian(group, pedestrians, tex.contactShadow, pSeed++, sx + sideX * 0.2, 0.04, sz + sideZ * 0.2, faceAng + 0.4, false);
  });
  // Pedestrians strolling along Ashram Road sidewalks near Teen Darwaza & Manek Chowk
  spawnPedestrian(group, pedestrians, tex.contactShadow, pSeed++, -10.5, 0.04, -36, 0, true, 0, 1, 14, 1.5);
  spawnPedestrian(group, pedestrians, tex.contactShadow, pSeed++, 10.5, 0.04, -22, Math.PI, true, 0, 1, 14, 1.4);
  spawnPedestrian(group, pedestrians, tex.contactShadow, pSeed++, -10.5, 0.04, 34, 0, true, 0, 1, 12, 1.6);
  spawnPedestrian(group, pedestrians, tex.contactShadow, pSeed++, 10.5, 0.04, 48, Math.PI, true, 0, 1, 12, 1.35);

  // Enriched nearby street details: Neem trees, bougainvillea planters, parked scooters & festival bunting!
  const neemSpots: [number, number][] = [
    [-12, -16],
    [-64, -18],
    [14, -18],
    [60, -68],
    [-62, 62],
    [14, 66],
    [56, 20],
    [-12, 22],
  ];
  neemSpots.forEach(([tx, tz], i) => {
    const t = buildNeemTree(0.95 + (i % 3) * 0.14);
    t.position.set(tx, 0, tz);
    group.add(t);
  });

  // Festival bunting strings crossing Old City streets & Manek Chowk!
  [
    [0, 7.6, -24, 0],
    [0, 7.6, 28, 0],
    [-42, 7.4, 84, Math.PI / 2],
    [-42, 7.4, 0, Math.PI / 2],
  ].forEach(([bx, by, bz, ry]) => {
    const b = buildFestivalBunting(16.8);
    b.position.set(bx, by, bz);
    b.rotation.y = ry;
    group.add(b);
  });

  // Parked scooters outside authentic Jalebi & Fafda shops
  [
    [-35, -13.2, 0.4, 0xf8fafc],
    [-17, -13.2, -0.5, 0x0284c7],
    [-35, 73.2, 2.7, 0xdc2626],
    [63.2, -15, 1.2, 0xeab308],
    [18, 13.2, 3.0, 0x10b981],
  ].forEach(([sx, sz, ry, col]) => {
    const sc = buildParkedScooter(col);
    sc.position.set(sx, 0.06, sz);
    sc.rotation.y = ry;
    group.add(sc);
  });

  // Authentic roadside Tea Tapris (chai kitli) right alongside Ahmedabad streets!
  const tapriSpots: [number, number, number][] = [
    [65.5, 32, Math.PI / 2],   // Right near start along West Riverfront!
    [65.5, -42, Math.PI / 2],  // Near Sabarmati Chai Stop
    [11.2, 24, -Math.PI / 2],  // Ashram Road East sidewalk
    [-11.2, -16, Math.PI / 2], // Ashram Road near Teen Darwaza
    [-58, 73.2, 0],            // Manek Chowk South roadside
    [183.5, 36, -Math.PI / 2], // East Sabarmati Riverfront!
  ];
  tapriSpots.forEach(([tx, tz, ry], idx) => {
    const tapri = buildTeaTapri();
    tapri.position.set(tx, 0.02, tz);
    tapri.rotation.y = ry;
    group.add(tapri);

    // Friends sipping cutting chai at each roadside tapri
    const fx = tx + Math.sin(ry) * 2.55;
    const fz = tz + Math.cos(ry) * 2.55;
    const sx = Math.cos(ry) * 0.75;
    const sz = -Math.sin(ry) * 0.75;
    spawnPedestrian(group, pedestrians, tex.contactShadow, 200 + idx * 3, fx + sx, 0.04, fz + sz, ry + Math.PI + 0.35, false);
    spawnPedestrian(group, pedestrians, tex.contactShadow, 201 + idx * 3, fx - sx, 0.04, fz - sz, ry + Math.PI - 0.35, false);
  });

  // River bank guard colliders (leaving z in [-7.2, +7.2] open for the driveable bridge!)
  colliders.push({ minX: riverMinX + 0.5, maxX: riverMaxX - 0.5, minZ: -200, maxZ: -7.2 });
  colliders.push({ minX: riverMinX + 0.5, maxX: riverMaxX - 0.5, minZ: 7.2, maxZ: 200 });

  const isOnBridge = (x: number, z: number) =>
    x >= riverMinX - 4 && x <= riverMaxX + 4 && Math.abs(z) <= roadW / 2 + 2;

  const getZoneName = (x: number, z: number) => {
    if (isOnBridge(x, z)) return 'Atal Bridge';
    if (x > riverMaxX) return z > 20 ? 'Kankaria Plaza' : 'East Riverfront';
    if (x > 58) return 'West Riverfront';
    if (z < -72 && x < -10) return 'Sidi Saiyyed';
    if (z < -72 && x >= 10) return 'Sabarmati Ashram';
    if (x < -68 && z > 10) return 'Law Garden';
    if (z > 55 && x < 0) return 'Manek Chowk';
    if (x > -20 && x < 20 && z < -20) return 'Teen Darwaza';
    if (x < -40) return 'Old Pol Market';
    return 'Ashram Road';
  };

  return {
    group,
    bounds: { minX: -108, maxX: 204, minZ: -116, maxZ: 112 },
    roads,
    riverRects: [{ x: riverMinX, z: -130, w: riverW, l: 260 }],
    waterMeshes,
    boats,
    pedestrians,
    colliders,
    landmarks,
    landmarkBeacons,
    deliveryPickups,
    deliveryDropoffs,
    shopMats,
    startPos: new THREE.Vector3(76, 0, 48),
    startHeading: 0, // Facing North along Sabarmati Riverfront!
    getZoneName,
    isOnBridge,
  };
}
