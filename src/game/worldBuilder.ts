import * as THREE from 'three';
import {
  buildAtalBridge,
  buildLandmarkBeacon,
  buildPalmTree,
  buildPolHouse,
  buildRiverLamp,
  buildShopBuilding,
  buildTeenDarwaza,
} from './models';
import type { ProceduralTextureLibrary } from './textures';
import { AHMEDABAD_SHOPS, type LandmarkDef, type MinimapPoint } from './types';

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

export interface ExploreWorldData {
  group: THREE.Group;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  roads: ExploreRoadSegment[];
  riverRects: { x: number; z: number; w: number; l: number }[];
  waterMeshes: THREE.Mesh[];
  colliders: ExploreBoxCollider[];
  landmarks: LandmarkDef[];
  landmarkBeacons: Map<string, THREE.Group>;
  shopMats: Map<string, THREE.MeshStandardMaterial>;
  startPos: THREE.Vector3;
  startHeading: number;
  getZoneName: (x: number, z: number) => string;
  isOnBridge: (x: number, z: number) => boolean;
}

const _up = new THREE.Vector3(0, 1, 0);

/**
 * Generates a flat ribbon road BufferGeometry along a closed CatmullRomCurve3.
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
      indices.push(a, c, b, b, c, d);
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
  facadeMats: {
    sandstone: THREE.MeshStandardMaterial;
    terracotta: THREE.MeshStandardMaterial;
    glass: THREE.MeshStandardMaterial;
  },
  lampBulbMat: THREE.MeshStandardMaterial,
  waterMat: THREE.MeshStandardMaterial,
): RaceWorldData {
  const group = new THREE.Group();
  const shopMats = new Map<string, THREE.MeshStandardMaterial>();
  const waterMeshes: THREE.Mesh[] = [];

  // Ground desert/warm-earth base extending to horizon fog
  const groundMat = new THREE.MeshStandardMaterial({ color: 0xb79f81, roughness: 0.96 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.15;
  ground.receiveShadow = true;
  group.add(ground);

  // Sabarmati River flowing cleanly along the EAST side (+X >= 106)
  const riverCenterX = 148;
  const riverW = 78;
  const riverL = 900;
  const riverMesh = new THREE.Mesh(new THREE.PlaneGeometry(riverW, riverL), waterMat);
  riverMesh.rotation.x = -Math.PI / 2;
  riverMesh.position.set(riverCenterX, -0.05, 0);
  group.add(riverMesh);
  waterMeshes.push(riverMesh);

  // White tiered Riverfront embankment walls flanking Sabarmati River
  const embMat = new THREE.MeshStandardMaterial({ color: 0xe6dccb, roughness: 0.85 });
  const embW = new THREE.Mesh(new THREE.BoxGeometry(6, 1.4, riverL), embMat);
  embW.position.set(riverCenterX - riverW / 2 - 2.5, 0.2, 0);
  group.add(embW);
  const embE = new THREE.Mesh(new THREE.BoxGeometry(6, 1.4, riverL), embMat);
  embE.position.set(riverCenterX + riverW / 2 + 2.5, 0.2, 0);
  group.add(embE);

  // Sculptural Atal Foot Bridge spanning over Sabarmati River!
  const atal = buildAtalBridge(riverW + 18, 11);
  atal.position.set(riverCenterX, 5.2, -10);
  group.add(atal);

  // Distant East-bank skyline across Sabarmati River
  for (let i = -4; i <= 4; i++) {
    const h = 24 + ((i * 19 + 100) % 28);
    const tower = buildPolHouse(i % 2 === 0 ? facadeMats.glass : facadeMats.sandstone, 22, h, 26);
    tower.position.set(riverCenterX + riverW / 2 + 28, 0, i * 48);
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
  const shoulderGeo = buildRibbonRoadGeometry(curve, 260, halfWidth + 3.8, 0.02, 16);
  const shoulderMat = new THREE.MeshStandardMaterial({
    map: tex.promenade,
    roughness: 0.88,
  });
  const shoulderMesh = new THREE.Mesh(shoulderGeo, shoulderMat);
  shoulderMesh.receiveShadow = true;
  group.add(shoulderMesh);

  // Main racing ribbon road with saffron & white curbs
  const roadGeo = buildRibbonRoadGeometry(curve, 260, halfWidth, 0.08, 18);
  const roadMat = new THREE.MeshStandardMaterial({
    map: tex.roadRace,
    roughness: 0.78,
    metalness: 0.06,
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
      } else {
        const h = 12 + ((i * 7 + (side === 1 ? 5 : 2)) % 16);
        const fMat =
          i % 3 === 0 ? facadeMats.sandstone : i % 3 === 1 ? facadeMats.terracotta : facadeMats.glass;
        const house = buildPolHouse(fMat, 11, h, 10);
        house.position.set(px, 0, pz);
        house.rotation.y = sideAngle;
        group.add(house);
      }
    });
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
  facadeMats: {
    sandstone: THREE.MeshStandardMaterial;
    terracotta: THREE.MeshStandardMaterial;
    glass: THREE.MeshStandardMaterial;
  },
  lampBulbMat: THREE.MeshStandardMaterial,
  waterMat: THREE.MeshStandardMaterial,
): ExploreWorldData {
  const group = new THREE.Group();
  const shopMats = new Map<string, THREE.MeshStandardMaterial>();
  const waterMeshes: THREE.Mesh[] = [];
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
  group.add(river);
  waterMeshes.push(river);

  // Riverfront stone promenade walkways along both banks
  const promMat = new THREE.MeshStandardMaterial({ map: tex.promenade, roughness: 0.88 });
  const promWest = new THREE.Mesh(new THREE.BoxGeometry(10, 0.24, 340), promMat);
  promWest.position.set(riverMinX - 4.5, 0.08, 0);
  promWest.receiveShadow = true;
  group.add(promWest);

  const promEast = new THREE.Mesh(new THREE.BoxGeometry(10, 0.24, 340), promMat);
  promEast.position.set(riverMaxX + 4.5, 0.08, 0);
  promEast.receiveShadow = true;
  group.add(promEast);

  // Palm trees & globe lamps along West & East Sabarmati Riverfront
  for (let z = -110; z <= 110; z += 22) {
    if (Math.abs(z) < 14) continue; // Keep bridge entry clear
    const pW = buildPalmTree();
    pW.position.set(riverMinX - 3.0, 0.16, z);
    group.add(pW);

    const lW = buildRiverLamp(lampBulbMat);
    lW.position.set(riverMinX - 1.2, 0.16, z + 11);
    group.add(lW);

    const pE = buildPalmTree();
    pE.position.set(riverMaxX + 3.0, 0.16, z);
    group.add(pE);

    const lE = buildRiverLamp(lampBulbMat);
    lE.position.set(riverMaxX + 1.2, 0.16, z + 11);
    group.add(lE);
  }

  // Wide driveable road grid
  const roadMat = new THREE.MeshStandardMaterial({ map: tex.roadCity, roughness: 0.8 });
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
    const mesh = new THREE.Mesh(geo, roadMat);
    mesh.rotation.x = -Math.PI / 2;
    if (!isNS) mesh.rotation.z = Math.PI / 2;
    mesh.position.set((rd.x1 + rd.x2) / 2, 0.06, (rd.z1 + rd.z2) / 2);
    mesh.receiveShadow = true;
    group.add(mesh);
  });

  // Sculptural Atal-inspired Orange & White Driveable Bridge deck spanning Sabarmati River at z=0!
  const bridgeSpan = riverW + 22;
  const bridge = buildAtalBridge(bridgeSpan, roadW + 1.8);
  bridge.position.set(riverCenterX, 0.02, 0);
  group.add(bridge);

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

  // East Bank skyline towers beyond East Riverfront road (x > 186)
  for (let z = -80; z <= 80; z += 36) {
    const h = 22 + ((z + 200) % 24);
    addSolidBuilding(
      buildPolHouse(z % 72 === 0 ? facadeMats.glass : facadeMats.sandstone, 22, h, 24),
      202,
      z,
      11,
      12,
    );
  }

  // 7 Authentic Discoverable Landmarks & Jalebi/Fafda Shops!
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
      z: 48,
      radius: 9.0,
      kind: 'landmark',
    },
  ];

  landmarks.forEach((lm) => {
    const beacon = buildLandmarkBeacon(lm.kind === 'shop' ? 0xf97316 : 0x38bdf8);
    beacon.position.set(lm.x, 0.06, lm.z);
    group.add(beacon);
    landmarkBeacons.set(lm.id, beacon);
  });

  // River bank guard colliders (leaving z in [-7.2, +7.2] open for the driveable bridge!)
  colliders.push({ minX: riverMinX + 0.5, maxX: riverMaxX - 0.5, minZ: -200, maxZ: -7.2 });
  colliders.push({ minX: riverMinX + 0.5, maxX: riverMaxX - 0.5, minZ: 7.2, maxZ: 200 });

  const isOnBridge = (x: number, z: number) =>
    x >= riverMinX - 4 && x <= riverMaxX + 4 && Math.abs(z) <= roadW / 2 + 2;

  const getZoneName = (x: number, z: number) => {
    if (isOnBridge(x, z)) return 'Atal Bridge';
    if (x > riverMaxX) return 'East Riverfront';
    if (x > 58) return 'West Riverfront';
    if (z > 55 && x < 0) return 'Manek Chowk';
    if (x > -20 && x < 20 && z < -20) return 'Teen Darwaza';
    if (x < -40) return 'Old Pol Market';
    return 'Ashram Road';
  };

  return {
    group,
    bounds: { minX: -96, maxX: 184, minZ: -112, maxZ: 112 },
    roads,
    riverRects: [{ x: riverMinX, z: -130, w: riverW, l: 260 }],
    waterMeshes,
    colliders,
    landmarks,
    landmarkBeacons,
    shopMats,
    startPos: new THREE.Vector3(76, 0, 48),
    startHeading: 0, // Facing North along Sabarmati Riverfront!
    getZoneName,
    isOnBridge,
  };
}
