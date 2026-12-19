import * as THREE from 'three';
import type { ProceduralTextureLibrary } from './textures';
import type { BikePaint, BikeVariantId, ShopBrand } from './types';

export interface PlayerBikeRig {
  root: THREE.Group;
  bodyLean: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  handlebars: THREE.Group;
  riderTorso: THREE.Group;
  tailLightMat: THREE.MeshStandardMaterial;
  nitroFlame: THREE.Mesh;
  nitroFlameL: THREE.Mesh;
  paintMaterials: THREE.MeshPhysicalMaterial[];
  rimStripeMaterials: THREE.MeshStandardMaterial[];
  contactShadow: THREE.Mesh;
}

function buildHeroHondaBadgeTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 96);

  // Classic Hero Honda sweeping red & silver wing stripes
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.moveTo(10, 56);
  ctx.lineTo(244, 24);
  ctx.lineTo(234, 42);
  ctx.lineTo(14, 72);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(22, 74);
  ctx.lineTo(238, 46);
  ctx.lineTo(228, 56);
  ctx.lineTo(28, 84);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('HERO HONDA', 132, 24);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildPlateTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 48;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 48);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 44);
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GJ-01 HH', 64, 25);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let cachedTankDecal: THREE.CanvasTexture | null = null;
let cachedPlateTex: THREE.CanvasTexture | null = null;

/**
 * Iconic Classic Hero Honda (Splendor / Passion / CBZ style) commuter legend!
 * Features rectangular chrome-bezel headlamp cowl + bikini visor, amber turn indicators,
 * sculpted teardrop tank with HERO HONDA wing stripes, twin chrome analog dials,
 * chrome leg/crash guard, finned air-cooled engine, long flat bench seat, rear grab rail,
 * saree guard, GJ-01 plate, dual coil shocks, chrome-shielded exhaust & upright rider!
 */
export function buildPlayerBike(
  paint: BikePaint,
  contactShadowTex: THREE.CanvasTexture,
  highDetail = true,
  variantId: BikeVariantId = 'splendor',
): PlayerBikeRig {
  const root = new THREE.Group();
  const isPassion = variantId === 'passion';
  const isCbz = variantId === 'cbz';

  if (!cachedTankDecal) cachedTankDecal = buildHeroHondaBadgeTex();
  if (!cachedPlateTex) cachedPlateTex = buildPlateTex();

  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.68,
  });
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.05), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.03;
  root.add(contactShadow);

  const bodyLean = new THREE.Group();
  root.add(bodyLean);

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x151619, roughness: 0.9, metalness: 0.04 });
  const alloyMat = new THREE.MeshStandardMaterial({ color: 0xbac4cf, roughness: 0.28, metalness: 0.85 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1b1f26, roughness: 0.45, metalness: 0.72 });
  const engineMat = new THREE.MeshStandardMaterial({ color: 0x8f98a3, roughness: 0.42, metalness: 0.76 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf2, roughness: 0.12, metalness: 0.96 });
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paint.hex,
    metalness: paint.metalness,
    roughness: paint.roughness,
    clearcoat: paint.clearcoat,
    clearcoatRoughness: 0.08,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x991b1b,
    emissiveIntensity: 0.14,
    roughness: 0.35,
    metalness: 0.4,
  });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x18191d, roughness: 0.9, metalness: 0.02 });
  const indicatorMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 1.55,
    roughness: 0.2,
  });
  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfff3c4,
    emissiveIntensity: 2.5,
    roughness: 0.1,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x111827,
    roughness: 0.08,
    metalness: 0.2,
    transparent: true,
    opacity: 0.78,
  });

  // Classic 5-spoke silver alloy commuter wheels
  const buildWheel = (radius: number, width: number): THREE.Group => {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(
      new THREE.TorusGeometry(radius, width * 0.48, highDetail ? 10 : 8, highDetail ? 22 : 14),
      tireMat,
    );
    tire.rotation.y = Math.PI / 2;
    if (highDetail) tire.castShadow = true;
    g.add(tire);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.74, 0.022, 6, highDetail ? 22 : 14),
      alloyMat,
    );
    rim.rotation.y = Math.PI / 2;
    g.add(rim);

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.26, radius * 0.26, width * 0.85, 12),
      alloyMat,
    );
    hub.rotation.z = Math.PI / 2;
    g.add(hub);

    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      const sp = new THREE.Mesh(new THREE.BoxGeometry(width * 0.28, radius * 1.18, 0.045), alloyMat);
      sp.rotation.x = a;
      g.add(sp);
    }
    return g;
  };

  const rearWheel = buildWheel(0.31, 0.18);
  rearWheel.position.set(0, 0.33, 0.84);
  bodyLean.add(rearWheel);

  const frontWheel = buildWheel(0.31, 0.15);
  frontWheel.position.set(0, 0.33, -0.88);
  bodyLean.add(frontWheel);

  // Classic front & rear painted mudguards (fenders)
  const frontFender = new THREE.Mesh(
    new THREE.TorusGeometry(0.365, 0.068, 6, 14, Math.PI * 0.68),
    paintMat,
  );
  frontFender.rotation.y = Math.PI / 2;
  frontFender.rotation.z = Math.PI * 0.16;
  frontFender.position.set(0, 0.33, -0.88);
  bodyLean.add(frontFender);

  const rearFender = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.54), frameMat);
  rearFender.position.set(0, 0.62, 1.05);
  rearFender.rotation.x = -0.78;
  bodyLean.add(rearFender);

  // Tubular steel double-cradle chassis & fully enclosed chain case (iconic Splendor signature!)
  const mainTube = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.15, 8), frameMat);
  mainTube.rotation.x = Math.PI / 2 - 0.12;
  mainTube.position.set(0, 0.78, -0.2);
  bodyLean.add(mainTube);

  const chainCase = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.22, 0.78), frameMat);
  chainCase.position.set(-0.17, 0.35, 0.48);
  bodyLean.add(chainCase);

  // Classic rear chrome swingarm & dual chrome coil-spring shock absorbers!
  [-0.17, 0.17].forEach((x) => {
    const swing = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.08, 0.68), frameMat);
    swing.position.set(x, 0.34, 0.5);
    bodyLean.add(swing);

    const shock = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.48, 8), chromeMat);
    shock.position.set(x * 1.12, 0.58, 0.68);
    shock.rotation.x = -0.26;
    bodyLean.add(shock);
  });

  // Iconic chrome Saree Guard on left rear side (authentic Indian motorcycle detail!)
  if (highDetail) {
    const sareeFrame = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.36, 0.48), chromeMat);
    sareeFrame.position.set(-0.24, 0.54, 0.78);
    bodyLean.add(sareeFrame);
    for (let si = -1; si <= 1; si++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.46, 6), chromeMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(-0.24, 0.54 + si * 0.11, 0.78);
      bodyLean.add(bar);
    }
  }

  // Air-cooled finned single-cylinder 100cc/125cc Hero Honda engine block
  const crankcase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.3, 0.46), engineMat);
  crankcase.position.set(0, 0.42, -0.05);
  bodyLean.add(crankcase);

  const cylHead = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.28), engineMat);
  cylHead.position.set(0, 0.62, -0.24);
  cylHead.rotation.x = 0.2;
  bodyLean.add(cylHead);

  for (let fi = 0; fi < 4; fi++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, 0.32), chromeMat);
    fin.position.set(0, 0.52 + fi * 0.06, -0.24);
    fin.rotation.x = 0.2;
    bodyLean.add(fin);
  }

  // Classic Chrome Tubular Leg Guard / Crash Bumper!
  [-1, 1].forEach((side) => {
    const guardHoriz = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.36, 8), chromeMat);
    guardHoriz.rotation.z = Math.PI / 2;
    guardHoriz.position.set(side * 0.26, 0.6, -0.52);
    bodyLean.add(guardHoriz);

    const guardVert = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.34, 8), chromeMat);
    guardVert.position.set(side * 0.43, 0.52, -0.52);
    bodyLean.add(guardVert);

    const guardBot = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.36, 8), chromeMat);
    guardBot.rotation.z = Math.PI / 2;
    guardBot.position.set(side * 0.26, 0.36, -0.52);
    bodyLean.add(guardBot);
  });

  // Painted side utility/battery box panels with racing stripe
  [-0.19, 0.19].forEach((x) => {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.48), paintMat);
    panel.position.set(x, 0.68, 0.14);
    bodyLean.add(panel);
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.05, 0.44), stripeMat);
    s.position.set(x, 0.72, 0.14);
    bodyLean.add(s);
  });

  // Classic sculpted Hero Honda Teardrop Fuel Tank + Wing Decal Badges
  const tankShape = new THREE.Shape();
  tankShape.moveTo(-0.42, 0);
  tankShape.lineTo(0.4, 0);
  tankShape.quadraticCurveTo(0.48, 0.22, 0.2, 0.32);
  tankShape.quadraticCurveTo(-0.1, 0.36, -0.34, 0.22);
  tankShape.quadraticCurveTo(-0.45, 0.12, -0.42, 0);

  const tankGeo = new THREE.ExtrudeGeometry(tankShape, {
    depth: 0.36,
    bevelEnabled: true,
    bevelSegments: highDetail ? 3 : 1,
    steps: 1,
    bevelSize: 0.048,
    bevelThickness: 0.048,
  });
  tankGeo.center();
  tankGeo.rotateY(Math.PI / 2);
  const tank = new THREE.Mesh(tankGeo, paintMat);
  tank.position.set(0, 0.92, -0.22);
  if (highDetail) tank.castShadow = true;
  bodyLean.add(tank);

  // Side HERO HONDA wing decal plates
  const decalMat = new THREE.MeshBasicMaterial({ map: cachedTankDecal, transparent: true });
  [-0.232, 0.232].forEach((x, idx) => {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.24), decalMat);
    decal.position.set(x, 0.93, -0.22);
    decal.rotation.y = idx === 0 ? -Math.PI / 2 : Math.PI / 2;
    bodyLean.add(decal);
  });

  // Iconic Long Flat Ribbed Two-Seater Commuter Bench Seat
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.88), seatMat);
  seat.position.set(0, 0.84, 0.44);
  seat.castShadow = true;
  bodyLean.add(seat);

  // Classic Chrome Tubular Rear Grab Rail / Luggage Carrier
  const grabBack = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.36, 8), chromeMat);
  grabBack.rotation.z = Math.PI / 2;
  grabBack.position.set(0, 0.9, 0.98);
  bodyLean.add(grabBack);
  [-0.17, 0.17].forEach((x) => {
    const grabSide = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.32, 8), chromeMat);
    grabSide.rotation.x = Math.PI / 2;
    grabSide.position.set(x, 0.9, 0.82);
    bodyLean.add(grabSide);
  });

  // Tail cowl, rectangular red tail lamp, GJ-01 plate & twin amber rear turn signals
  const tailCowl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.32), paintMat);
  tailCowl.position.set(0, 0.8, 0.92);
  bodyLean.add(tailCowl);

  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.06), tailLightMat);
  tl.position.set(0, 0.81, 1.09);
  bodyLean.add(tl);

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.26, 0.1),
    new THREE.MeshBasicMaterial({ map: cachedPlateTex }),
  );
  plate.position.set(0, 0.64, 1.19);
  plate.rotation.x = 0.25;
  bodyLean.add(plate);

  [-0.18, 0.18].forEach((x) => {
    const indR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.06), indicatorMat);
    indR.position.set(x, 0.78, 1.04);
    bodyLean.add(indR);
  });

  // Telescopic chrome front forks with black rubber dust gaiters
  [-0.135, 0.135].forEach((x) => {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.024, 0.74, 8), chromeMat);
    fork.position.set(x, 0.68, -0.74);
    fork.rotation.x = 0.36;
    bodyLean.add(fork);
    const gaiter = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.2, 8), seatMat);
    gaiter.position.set(x, 0.7, -0.73);
    gaiter.rotation.x = 0.36;
    bodyLean.add(gaiter);
  });

  // Iconic Hero Honda Rectangular Headlight Cowl + Chrome Bezel + Tinted Bikini Visor!
  const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.26), paintMat);
  cowl.position.set(0, 0.99, -0.78);
  bodyLean.add(cowl);

  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.05), chromeMat);
  bezel.position.set(0, 0.96, -0.92);
  bodyLean.add(bezel);

  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.04), headLightMat);
  hl.position.set(0, 0.96, -0.94);
  bodyLean.add(hl);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.04), visorMat);
  visor.position.set(0, 1.18, -0.76);
  visor.rotation.x = -0.45;
  bodyLean.add(visor);

  // Twin front amber turn indicators on stalks
  [-0.24, 0.24].forEach((x) => {
    const indF = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.07), indicatorMat);
    indF.position.set(x, 0.95, -0.78);
    bodyLean.add(indF);
  });

  // Upright Chrome Tubular Handlebars, Twin Analog Dials & Round Wing Mirrors!
  const handlebars = new THREE.Group();
  handlebars.position.set(0, 1.09, -0.58);
  bodyLean.add(handlebars);

  // Classic twin round analog speedometer + fuel gauge pod
  [-0.085, 0.085].forEach((dx) => {
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 12), chromeMat);
    dial.rotation.x = 0.72;
    dial.position.set(dx, 0.06, -0.1);
    handlebars.add(dial);
    const face = new THREE.Mesh(
      new THREE.CircleGeometry(0.052, 12),
      new THREE.MeshStandardMaterial({ color: 0x111827, emissive: 0x38bdf8, emissiveIntensity: 0.4 }),
    );
    face.position.set(dx, 0.082, -0.078);
    face.rotation.x = -0.85;
    handlebars.add(face);
  });

  [-1, 1].forEach((side) => {
    const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 8), chromeMat);
    riser.position.set(side * 0.12, 0.05, 0.02);
    riser.rotation.z = -side * 0.35;
    handlebars.add(riser);

    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 8), chromeMat);
    bar.rotation.z = Math.PI / 2 - side * 0.12;
    bar.position.set(side * 0.26, 0.08, 0.05);
    handlebars.add(bar);

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 8), seatMat);
    grip.rotation.z = Math.PI / 2 - side * 0.12;
    grip.position.set(side * 0.37, 0.07, 0.05);
    handlebars.add(grip);

    // Classic round wing mirrors on chrome stalks
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 6), chromeMat);
    stalk.position.set(side * 0.28, 0.17, 0.03);
    stalk.rotation.z = -side * 0.22;
    handlebars.add(stalk);
    const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 10), frameMat);
    mirror.rotation.x = Math.PI / 2;
    mirror.position.set(side * 0.33, 0.26, 0.03);
    handlebars.add(mirror);
  });

  // Classic long horizontal chrome-shielded exhaust muffler (right side!) + twin nitro flame hooks
  const buildExhaust = (side: -1 | 1): THREE.Mesh => {
    if (side === 1) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.044, 0.96, 10), frameMat);
      pipe.rotation.x = Math.PI / 2 - 0.08;
      pipe.position.set(0.24, 0.34, 0.42);
      bodyLean.add(pipe);

      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.062, 0.58, 10), chromeMat);
      shield.rotation.x = Math.PI / 2 - 0.08;
      shield.position.set(0.255, 0.34, 0.48);
      bodyLean.add(shield);
    }

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.075, 0.85, 8),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    flame.rotation.x = Math.PI / 2;
    flame.position.set(side * 0.24, 0.38, 1.32);
    flame.visible = false;
    bodyLean.add(flame);
    return flame;
  };

  const nitroFlame = buildExhaust(1);
  const nitroFlameL = buildExhaust(-1);

  // Variant-specific Hero Honda upgrades (Passion Plus & CBZ Xtreme!)
  if (isPassion || isCbz) {
    // Sportier sculpted tank side shrouds
    [-0.22, 0.22].forEach((sx) => {
      const shroud = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, isCbz ? 0.28 : 0.2, isCbz ? 0.56 : 0.4),
        isCbz ? paintMat : stripeMat,
      );
      shroud.position.set(sx, isCbz ? 0.85 : 0.88, -0.46);
      shroud.rotation.x = 0.26;
      bodyLean.add(shroud);
    });

    // Sleeker angled sporty bikini fairing wings flanking headlight cowl
    [-0.19, 0.19].forEach((sx, idx) => {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.34), paintMat);
      cheek.position.set(sx, 0.96, -0.74);
      cheek.rotation.y = idx === 0 ? -0.18 : 0.18;
      bodyLean.add(cheek);
    });
  }

  if (isCbz) {
    // CBZ Xtreme 150cc beefier rear tire, front disc rotor, red sporty shock springs & wider exhaust!
    const fatRear = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.135, 8, 20), tireMat);
    fatRear.rotation.y = Math.PI / 2;
    fatRear.position.set(0, 0.33, 0.84);
    bodyLean.add(fatRear);

    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.022, 16), chromeMat);
    disc.rotation.z = Math.PI / 2;
    disc.position.set(0.1, 0.33, -0.88);
    bodyLean.add(disc);

    [-0.19, 0.19].forEach((sx) => {
      const redSpring = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.24, 8), stripeMat);
      redSpring.position.set(sx, 0.61, 0.67);
      redSpring.rotation.x = -0.26;
      bodyLean.add(redSpring);
    });

    // Muscular upswept twin-tone chrome exhaust canister
    const cbzCan = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.062, 0.66, 10), chromeMat);
    cbzCan.rotation.x = Math.PI / 2 - 0.18;
    cbzCan.position.set(0.28, 0.44, 0.64);
    bodyLean.add(cbzCan);

    // Split sporty grab rails
    [-0.22, 0.22].forEach((sx) => {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.36), alloyMat);
      wing.position.set(sx, 0.94, 0.88);
      wing.rotation.x = -0.18;
      bodyLean.add(wing);
    });

    // Tough engine belly cowl
    const belly = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.56), paintMat);
    belly.position.set(0, 0.3, -0.18);
    belly.rotation.x = 0.08;
    bodyLean.add(belly);
  }

  // Relaxed Upright Indian Street-Bike Rider (jeans, jacket/shirt, open-face classic helmet!)
  const riderTorso = new THREE.Group();
  riderTorso.position.set(0, 0.94, 0.2);
  bodyLean.add(riderTorso);

  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.82 });
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0x263244, roughness: 0.9 });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    roughness: 0.22,
    metalness: 0.15,
    clearcoat: 0.9,
  });
  const hVisorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.8 });

  [-1, 1].forEach((side) => {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.088, 0.38, 5, 8), jeansMat);
    leg.position.set(side * 0.24, 0.66, 0.06);
    leg.rotation.x = 0.22;
    bodyLean.add(leg);
  });

  // Upright natural posture (slight forward lean instead of MotoGP race tuck!)
  const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.56, 0.24), jacketMat);
  torsoMesh.position.set(0, 0.3, -0.02);
  torsoMesh.rotation.x = 0.18;
  torsoMesh.castShadow = true;
  riderTorso.add(torsoMesh);

  [-1, 1].forEach((side) => {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.42, 5, 8), jacketMat);
    arm.position.set(side * 0.26, 0.34, -0.26);
    arm.rotation.x = 1.25;
    arm.rotation.z = -side * 0.22;
    riderTorso.add(arm);
  });

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), helmetMat);
  helmet.position.set(0, 0.72, -0.08);
  helmet.scale.set(0.95, 1.0, 1.08);
  helmet.castShadow = true;
  riderTorso.add(helmet);

  const hVisor = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8, 0, Math.PI, 0.4, 0.42), hVisorMat);
  hVisor.position.set(0, 0.71, -0.12);
  hVisor.rotation.y = Math.PI;
  riderTorso.add(hVisor);

  return {
    root,
    bodyLean,
    frontWheel,
    rearWheel,
    handlebars,
    riderTorso,
    tailLightMat,
    nitroFlame,
    nitroFlameL,
    paintMaterials: [paintMat],
    rimStripeMaterials: [stripeMat],
    contactShadow,
  };
}

/**
 * Iconic Ahmedabad Green & Yellow 3-Wheel Auto-Rickshaw!
 */
export function buildAutoRickshaw(contactShadowTex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.42, metalness: 0.25 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.62, metalness: 0.1 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x17181c, roughness: 0.9 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.14, metalness: 0.5 });

  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 2.95),
    new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.52 }),
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.025;
  g.add(sh);

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.68, 2.25), greenMat);
  body.position.set(0, 0.58, 0.05);
  body.castShadow = true;
  g.add(body);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.48), greenMat);
  nose.position.set(0, 0.56, -1.12);
  g.add(nose);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.72, 1.85), yellowMat);
  canopy.position.set(0, 1.28, 0.18);
  canopy.castShadow = true;
  g.add(canopy);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.56, 0.08), glassMat);
  windshield.position.set(0, 1.22, -0.78);
  windshield.rotation.x = 0.2;
  g.add(windshield);

  // Brass headlight
  const hl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.1, 10),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3c4, emissiveIntensity: 1.6 }),
  );
  hl.rotation.x = Math.PI / 2;
  hl.position.set(0, 0.68, -1.36);
  g.add(hl);

  // Tail lights
  [-0.48, 0.48].forEach((x) => {
    const tl = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.12, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 1.3 }),
    );
    tl.position.set(x, 0.65, 1.19);
    g.add(tl);
  });

  // 3 wheels (1 front, 2 rear)
  const addW = (x: number, z: number) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 12), tireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.24, z);
    g.add(w);
  };
  addW(0, -1.08);
  addW(-0.62, 0.72);
  addW(0.62, 0.72);
  return g;
}

export function buildCityCar(contactShadowTex: THREE.CanvasTexture, colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.48,
    roughness: 0.3,
    clearcoat: 0.85,
  });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.14, metalness: 0.6 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.9 });

  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 4.4),
    new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, depthWrite: false, opacity: 0.55 }),
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.025;
  g.add(sh);

  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.68, 3.85), bodyMat);
  lower.position.y = 0.64;
  lower.castShadow = true;
  g.add(lower);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.56, 2.05), bodyMat);
  cabin.position.set(0, 1.24, 0.12);
  g.add(cabin);

  const win = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.42, 1.85), glassMat);
  win.position.set(0, 1.22, 0.12);
  g.add(win);

  [-0.78, 0.78].forEach((x) => {
    [-1.2, 1.2].forEach((z) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 12), tireMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(x, 0.32, z);
      g.add(w);
    });
  });
  return g;
}

export function buildBrtsBus(tex: ProceduralTextureLibrary): THREE.Group {
  const g = new THREE.Group();
  const busMat = new THREE.MeshStandardMaterial({ map: tex.brtsBusSide, roughness: 0.42 });
  const topMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.9 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.48, 2.65, 9.8), [
    busMat,
    busMat,
    topMat,
    tireMat,
    topMat,
    topMat,
  ]);
  body.position.y = 1.72;
  body.castShadow = true;
  g.add(body);

  [-1.12, 1.12].forEach((x) => {
    [-3.1, 2.8].forEach((z) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.28, 12), tireMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(x, 0.45, z);
      g.add(w);
    });
  });
  return g;
}

export interface AnimatedPerson {
  root: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
}

export interface PersonOptions {
  shirtHex: number;
  pantsHex: number;
  skinHex: number;
  hairHex?: number;
  hasDupatta?: boolean;
  dupattaHex?: number;
  isKurta?: boolean;
  contactShadowTex: THREE.CanvasTexture;
}

/**
 * Articulated 3D pedestrian with hip/shoulder pivots for smooth walking & chatting animations.
 */
export function buildPerson(opts: PersonOptions): AnimatedPerson {
  const root = new THREE.Group();

  const shadowMat = new THREE.MeshBasicMaterial({
    map: opts.contactShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.45,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  const skinMat = new THREE.MeshStandardMaterial({ color: opts.skinHex, roughness: 0.82 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: opts.shirtHex, roughness: 0.86 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: opts.pantsHex, roughness: 0.9 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.85 });
  const hairMat = new THREE.MeshStandardMaterial({ color: opts.hairHex ?? 0x171412, roughness: 0.92 });

  const makeLeg = (x: number): THREE.Group => {
    const hip = new THREE.Group();
    hip.position.set(x, 0.86, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.54, 4, 7), pantsMat);
    leg.position.y = -0.36;
    leg.castShadow = true;
    hip.add(leg);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.24), shoeMat);
    foot.position.set(0, -0.78, 0.04);
    hip.add(foot);
    root.add(hip);
    return hip;
  };

  const leftLeg = makeLeg(-0.115);
  const rightLeg = makeLeg(0.115);

  const torso = new THREE.Group();
  torso.position.set(0, 0.88, 0);
  root.add(torso);

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.54, 0.22), shirtMat);
  body.position.y = 0.27;
  body.castShadow = true;
  torso.add(body);

  if (opts.isKurta) {
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.34, 8), shirtMat);
    skirt.position.y = -0.06;
    skirt.scale.set(1, 1, 0.72);
    torso.add(skirt);
  }

  if (opts.hasDupatta) {
    const dupMat = new THREE.MeshStandardMaterial({
      color: opts.dupattaHex ?? 0xf97316,
      roughness: 0.84,
    });
    const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.14, 0.25), dupMat);
    scarf.position.y = 0.44;
    torso.add(scarf);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.42, 0.05), dupMat);
    tail.position.set(-0.12, 0.2, 0.13);
    tail.rotation.z = 0.12;
    torso.add(tail);
  }

  const makeArm = (side: -1 | 1): THREE.Group => {
    const sh = new THREE.Group();
    sh.position.set(side * 0.25, 0.49, 0);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.22, 4, 6), shirtMat);
    sleeve.position.y = -0.14;
    sh.add(sleeve);

    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.2, 4, 6), skinMat);
    fore.position.y = -0.37;
    sh.add(fore);
    torso.add(sh);
    return sh;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const head = new THREE.Group();
  head.position.set(0, 0.62, 0);
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.1, 8), skinMat);
  neck.position.y = -0.02;
  head.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8), skinMat);
  skull.position.y = 0.12;
  skull.scale.set(0.94, 1.05, 0.98);
  skull.castShadow = true;
  head.add(skull);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.142, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat,
  );
  hair.position.set(0, 0.13, -0.01);
  hair.rotation.x = -0.18;
  head.add(hair);

  return { root, leftLeg, rightLeg, leftArm, rightArm, torso, head };
}

/**
 * Helper to add a 4-sided recessed rooftop parapet rim, water tank, and AC/solar unit.
 */
function addRooftopDetails(g: THREE.Group, w: number, h: number, d: number, parapetHex: number) {
  const pMat = new THREE.MeshStandardMaterial({ color: parapetHex, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x766c61, roughness: 0.95 });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.15 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.7 });
  const acMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.6, metalness: 0.25 });

  // Slightly recessed tar/concrete roof slab
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.14, d - 0.1), roofMat);
  slab.position.y = h + 0.04;
  g.add(slab);

  // 4-sided parapet walls + coping lip
  const wallH = 0.85;
  const wallT = 0.36;
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(w + 0.32, wallH, wallT), pMat);
  frontWall.position.set(0, h + wallH / 2, d / 2 - wallT / 2 + 0.08);
  g.add(frontWall);
  const backWall = frontWall.clone();
  backWall.position.z = -d / 2 + wallT / 2 - 0.08;
  g.add(backWall);

  const sideWallL = new THREE.Mesh(new THREE.BoxGeometry(wallT, wallH, d + 0.12), pMat);
  sideWallL.position.set(-w / 2 + wallT / 2 - 0.08, h + wallH / 2, 0);
  g.add(sideWallL);
  const sideWallR = sideWallL.clone();
  sideWallR.position.x = w / 2 - wallT / 2 + 0.08;
  g.add(sideWallR);

  // Overhead Indian cylindrical water tank on a small masonry stand
  const tankX = -w * 0.24;
  const tankZ = -d * 0.2;
  const stand = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 1.5), steelMat);
  stand.position.set(tankX, h + 0.5, tankZ);
  g.add(stand);

  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.35, 10), tankMat);
  tank.position.set(tankX, h + 1.58, tankZ);
  g.add(tank);

  // Rooftop stair-cabin, AC condenser box, solar water-heater & dish antenna (classic Ahmedabad rooftops!)
  if (w >= 9 && d >= 8) {
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.9, 2.6), pMat);
    cabin.position.set(w * 0.24, h + 1.0, -d * 0.18);
    g.add(cabin);
    const acBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.72, 0.7), acMat);
    acBox.position.set(w * 0.24, h + 0.45, d * 0.22);
    g.add(acBox);

    // Angled solar water heater array
    const solarMat = new THREE.MeshStandardMaterial({
      color: 0x0f2a4a,
      roughness: 0.18,
      metalness: 0.78,
    });
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 1.9), solarMat);
    panel.position.set(-w * 0.14, h + 0.95, d * 0.2);
    panel.rotation.x = 0.42;
    g.add(panel);
    const solarTank = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 2.2, 8), acMat);
    solarTank.rotation.z = Math.PI / 2;
    solarTank.position.set(-w * 0.14, h + 1.5, d * 0.06);
    g.add(solarTank);

    // Subtle rooftop satellite dish
    const dishPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.2, 6), steelMat);
    dishPole.position.set(w * 0.34, h + 0.6, d * 0.28);
    g.add(dishPole);
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.1, 0.18, 10), acMat);
    dish.position.set(w * 0.34, h + 1.22, d * 0.28);
    dish.rotation.x = 0.95;
    g.add(dish);
  }
}

/**
 * Authentic Ahmedabad Jalebi / Fafda / Farsan / Chai Shop!
 * Includes warm lit storefront, steel-supported striped awning with warm pendant bulbs,
 * signboard with jalebi emblem, painted display counter showing orange jalebi swirls &
 * golden fafda, upper-floor projecting balcony, parapet walls, and rooftop water tank.
 */
export function buildShopBuilding(
  brand: ShopBrand,
  tex: ProceduralTextureLibrary,
  shopGlowMatMap: Map<string, THREE.MeshStandardMaterial>,
): THREE.Group {
  const g = new THREE.Group();
  const w = 10.4;
  const d = 8.4;
  const h = 9.4;

  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x6b5c4d, roughness: 0.94 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe7d2b5, roughness: 0.88 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x8a5230, roughness: 0.84 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.75 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff7d6,
    emissive: 0xffd06b,
    emissiveIntensity: 1.6,
  });
  const upperMat = new THREE.MeshStandardMaterial({
    map: tex.polTerracotta.map,
    emissiveMap: tex.polTerracotta.emissiveMap,
    emissive: 0xffffff,
    emissiveIntensity: 0.48,
    roughness: 0.86,
  });

  // Raised sidewalk curb plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.28, d + 2.8), plinthMat);
  plinth.position.set(0, 0.14, 1.0);
  plinth.receiveShadow = true;
  g.add(plinth);

  // Ground shop base
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, 4.3, d), wallMat);
  base.position.y = 2.43;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Side pilasters framing the storefront
  [-w / 2 + 0.28, w / 2 - 0.28].forEach((px) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.58, 4.5, 0.42), trimMat);
    pil.position.set(px, 2.4, d / 2 + 0.16);
    g.add(pil);
  });

  // Projecting mid-floor cornice ledge
  const midLedge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.65, 0.28, d + 0.72), trimMat);
  midLedge.position.set(0, 4.6, 0.08);
  g.add(midLedge);

  // Upper Pol apartment floor above shop
  const upper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, h - 4.6, d - 0.2), upperMat);
  upper.position.set(0, 4.6 + (h - 4.6) / 2, -0.1);
  upper.castShadow = true;
  upper.receiveShadow = true;
  g.add(upper);

  // Projecting upper-floor balcony with iron railing & chajja shade
  const balDeck = new THREE.Mesh(new THREE.BoxGeometry(w - 1.2, 0.22, 1.25), plinthMat);
  balDeck.position.set(0, 5.85, d / 2 + 0.5);
  balDeck.castShadow = true;
  g.add(balDeck);

  const railTop = new THREE.Mesh(new THREE.BoxGeometry(w - 1.2, 0.08, 0.09), steelMat);
  railTop.position.set(0, 6.72, d / 2 + 1.05);
  g.add(railTop);
  for (let i = -3; i <= 3; i++) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.86, 0.07), steelMat);
    post.position.set(i * 1.45, 6.3, d / 2 + 1.05);
    g.add(post);
  }
  const chajja = new THREE.Mesh(new THREE.BoxGeometry(w - 0.8, 0.16, 0.88), trimMat);
  chajja.position.set(0, 8.2, d / 2 + 0.35);
  g.add(chajja);

  // Rooftop recessed parapet walls, water tank & stair cabin
  addRooftopDetails(g, w + 0.2, h, d - 0.1, 0x9a3412);

  // Glowing shopfront sign board facing +Z
  let signMat = shopGlowMatMap.get(brand.id);
  if (!signMat) {
    const signTex = tex.shopSigns.get(brand.id)!;
    signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.9,
      roughness: 0.42,
    });
    shopGlowMatMap.set(brand.id, signMat);
  }
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(w - 0.4, 2.05, 0.36), signMat);
  signBoard.position.set(0, 4.48, d / 2 + 0.32);
  g.add(signBoard);

  // Striped colorful cloth awning projecting over sidewalk
  const awningTex = tex.shopAwnings.get(brand.id)!;
  const awningMat = new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.78 });
  const awning = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.16, 2.45), awningMat);
  awning.position.set(0, 3.28, d / 2 + 1.18);
  awning.rotation.x = 0.26;
  awning.castShadow = true;
  g.add(awning);

  // Steel awning support poles descending cleanly to the curb plinth
  [-w / 2 + 0.45, w / 2 - 0.45].forEach((px) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 2.75, 8), steelMat);
    pole.position.set(px, 1.56, d / 2 + 2.24);
    g.add(pole);
  });

  // Warm hanging pendant bulbs under the awning edge
  [-3.2, -1.05, 1.05, 3.2].forEach((bx) => {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), bulbMat);
    bulb.position.set(bx, 2.86, d / 2 + 1.9);
    g.add(bulb);
  });

  // Glass display counter showing orange Jalebi & golden Fafda!
  const counterMat = new THREE.MeshStandardMaterial({
    map: tex.foodCounter,
    emissiveMap: tex.foodCounter,
    emissive: 0xfff0d4,
    emissiveIntensity: 0.55,
    roughness: 0.35,
  });
  const counter = new THREE.Mesh(new THREE.BoxGeometry(w - 1.2, 2.15, 0.92), counterMat);
  counter.position.set(0, 1.32, d / 2 + 0.25);
  g.add(counter);

  // Marigold festive garland toran across awning front edge
  const marigoldMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.8 });
  for (let i = -3; i <= 3; i++) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), marigoldMat);
    ball.position.set(i * 1.35, 2.88, d / 2 + 2.28);
    g.add(ball);
  }

  // Sidewalk steel stools for eating fresh hot fafda-jalebi
  const stoolMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.82 });
  [-3.2, -1.6, 1.8, 3.3].forEach((sx) => {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.56, 8), stoolMat);
    st.position.set(sx, 0.56, d / 2 + 1.88);
    g.add(st);
  });

  // Sidewalk A-frame painted menu board standee
  const standee = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 1.25, 0.14),
    new THREE.MeshStandardMaterial({ color: brand.bg, roughness: 0.65 }),
  );
  standee.position.set(-w / 2 + 0.6, 0.9, d / 2 + 2.65);
  standee.rotation.y = 0.25;
  standee.rotation.x = -0.14;
  g.add(standee);

  const standeeTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.98, 0.16),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.7 }),
  );
  standeeTrim.position.set(-w / 2 + 0.6, 0.92, d / 2 + 2.65);
  standeeTrim.rotation.y = 0.25;
  standeeTrim.rotation.x = -0.14;
  g.add(standeeTrim);

  // Small hot jalebi kadhai / fryer stand on opposite end of storefront
  const fryerStand = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.95, 0.88), steelMat);
  fryerStand.position.set(w / 2 - 1.15, 0.75, d / 2 + 1.35);
  g.add(fryerStand);
  const kadhai = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.26, 0.28, 12),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.85 }),
  );
  kadhai.position.set(w / 2 - 1.15, 1.34, d / 2 + 1.35);
  g.add(kadhai);
  const oilGlow = new THREE.Mesh(
    new THREE.CircleGeometry(0.36, 12),
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xea580c,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    }),
  );
  oilGlow.rotation.x = -Math.PI / 2;
  oilGlow.position.set(w / 2 - 1.15, 1.49, d / 2 + 1.35);
  g.add(oilGlow);

  return g;
}

export function buildPolHouse(
  facadeMat: THREE.MeshStandardMaterial,
  w: number,
  h: number,
  d: number,
): THREE.Group {
  const g = new THREE.Group();
  const isTower = h >= 22;
  const plinthMat = new THREE.MeshStandardMaterial({ color: isTower ? 0x3b4454 : 0x73614e, roughness: 0.92 });
  const ledgeMat = new THREE.MeshStandardMaterial({ color: isTower ? 0x64748b : 0xb2875c, roughness: 0.82 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 });

  // Ground-floor dark stone plinth / podium base
  const plinthH = Math.min(2.6, h * 0.22);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.36, plinthH, d + 0.36), plinthMat);
  plinth.position.y = plinthH / 2;
  plinth.receiveShadow = true;
  g.add(plinth);

  // Main textured building shaft
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Vertical architectural corner pilasters giving crisp 3D edge silhouettes
  const pilW = isTower ? 0.65 : 0.48;
  [-1, 1].forEach((sx) => {
    [-1, 1].forEach((sz) => {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(pilW, h, pilW), ledgeMat);
      pil.position.set(sx * (w / 2 - 0.12), h / 2, sz * (d / 2 - 0.12));
      g.add(pil);
    });
  });

  // Ground-floor shaded veranda awning on heritage Pol houses
  if (!isTower && w >= 10) {
    const verMat = new THREE.MeshStandardMaterial({ color: 0x8d5533, roughness: 0.86 });
    const ver = new THREE.Mesh(new THREE.BoxGeometry(w - 0.8, 0.16, 1.35), verMat);
    ver.position.set(0, 3.15, d / 2 + 0.62);
    ver.rotation.x = 0.24;
    g.add(ver);
  }

  // Projecting 3D horizontal floor-band ledges, bracket corbels & balcony plants
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f7a3e, roughness: 0.85 });
  const potMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.88 });
  const floorStep = isTower ? 6.2 : 4.2;
  for (let fy = floorStep; fy < h - 1.8; fy += floorStep) {
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.58, 0.28, d + 0.58), ledgeMat);
    ledge.position.y = fy;
    g.add(ledge);

    // Overhanging balconies with carved bracket corbels & potted greenery on alternate floors
    if (!isTower && Math.round(fy / floorStep) % 2 === 1 && w >= 10) {
      [-1, 1].forEach((side) => {
        const bw = Math.min(w * 0.64, 10.8);
        const bal = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.24, 1.22), plinthMat);
        bal.position.set(0, fy + 0.14, side * (d / 2 + 0.5));
        bal.castShadow = true;
        g.add(bal);

        // Carved under-balcony bracket corbels
        [-bw * 0.38, 0, bw * 0.38].forEach((cx) => {
          const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.86), ledgeMat);
          corbel.position.set(cx, fy - 0.18, side * (d / 2 + 0.34));
          g.add(corbel);
        });

        const rail = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.1, 0.08), railMat);
        rail.position.set(0, fy + 1.0, side * (d / 2 + 1.04));
        g.add(rail);

        const postCount = Math.max(2, Math.floor(bw / 2.2));
        for (let pi = 0; pi <= postCount; pi++) {
          const px = -bw / 2 + (pi / postCount) * bw;
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.08), railMat);
          post.position.set(px, fy + 0.56, side * (d / 2 + 1.04));
          g.add(post);
        }

        // Potted terrace plants lining balcony edge
        [-bw * 0.3, bw * 0.28].forEach((px) => {
          const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.28, 7), potMat);
          pot.position.set(px, fy + 0.4, side * (d / 2 + 0.72));
          g.add(pot);
          const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), leafMat);
          bush.position.set(px, fy + 0.66, side * (d / 2 + 0.72));
          g.add(bush);
        });
      });
    }
  }

  // Architectural roof crown: parapet rim + water tank + solar heater + mechanical/stair cabin
  addRooftopDetails(g, w, h, d, isTower ? 0x475569 : 0xb4845a);

  return g;
}

/**
 * Iconic triple-arched carved sandstone gateway inspired by Teen Darwaza in Old Ahmedabad!
 */
export function buildTeenDarwaza(roadWidth: number): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc99c6b, roughness: 0.86 });
  const darkStone = new THREE.MeshStandardMaterial({ color: 0x996d42, roughness: 0.88 });

  const totalW = roadWidth + 7.5;
  const height = 12.2;
  const depth = 4.6;

  // Overhead lintel bridge spanning road
  const top = new THREE.Mesh(new THREE.BoxGeometry(totalW, 4.4, depth), stoneMat);
  top.position.y = height - 2.2;
  top.castShadow = true;
  g.add(top);

  // Decorative scalloped parapet cornice
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.8, 0.8, depth + 0.6), darkStone);
  cornice.position.y = height + 0.4;
  g.add(cornice);

  // 4 carved pillars forming 3 iconic arches (main center wide + 2 side arches)
  [-totalW / 2 + 1.4, -roadWidth / 2 - 0.5, roadWidth / 2 + 0.5, totalW / 2 - 1.4].forEach((px) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(2.4, height - 4.0, depth), stoneMat);
    pil.position.set(px, (height - 4.0) / 2, 0);
    pil.castShadow = true;
    g.add(pil);
  });

  // Two tiny carved chhatri domes on top
  [-totalW / 4, totalW / 4].forEach((dx) => {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), darkStone);
    dome.position.set(dx, height + 0.8, 0);
    g.add(dome);
  });

  return g;
}

/**
 * Sweeping bright orange & white sculptural diagonal truss bridge inspired by
 * Ahmedabad's iconic Atal Foot Bridge over the Sabarmati River!
 */
export function buildAtalBridge(spanLength: number, deckWidth = 10): THREE.Group {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.25 });
  const orangeMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    emissive: 0xc2410c,
    emissiveIntensity: 0.16,
    roughness: 0.42,
    metalness: 0.22,
  });

  // Sweeping bridge deck (top surface flush around y=+0.09 when bridge placed at y=0)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(spanLength, 0.9, deckWidth), whiteMat);
  deck.position.y = -0.36;
  g.add(deck);

  // Orange sculptural side trusses curving gracefully over span
  const segs = 12;
  const segL = spanLength / segs;
  for (let i = 0; i < segs; i++) {
    const t = (i + 0.5) / segs;
    const archH = Math.sin(t * Math.PI) * 9.5 + 2.4;
    const x = -spanLength / 2 + (i + 0.5) * segL;

    [-deckWidth / 2 + 0.25, deckWidth / 2 - 0.25].forEach((z) => {
      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(segL * 0.88, archH, 0.42),
        i % 2 === 0 ? orangeMat : whiteMat,
      );
      rib.position.set(x, archH / 2 + 0.3, z);
      rib.rotation.z = Math.cos(t * Math.PI) * 0.22;
      g.add(rib);

      // Top sweeping curved orange chord
      const chord = new THREE.Mesh(new THREE.BoxGeometry(segL * 1.15, 0.55, 0.65), orangeMat);
      chord.position.set(x, archH + 0.35, z);
      chord.rotation.z = Math.cos(t * Math.PI) * 0.38;
      g.add(chord);
    });
  }
  return g;
}

export function buildPalmTree(): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f7a3e, roughness: 0.82 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 6.8, 7), trunkMat);
  trunk.position.y = 3.4;
  trunk.rotation.z = 0.05;
  g.add(trunk);

  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    const frond = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 2.8), leafMat);
    frond.position.set(Math.cos(a) * 1.2 + 0.2, 6.65, Math.sin(a) * 1.2);
    frond.rotation.y = -a + Math.PI / 2;
    frond.rotation.x = 0.38;
    g.add(frond);
  }
  return g;
}

export function buildRiverLamp(lampBulbMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.78 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.65, 8), poleMat);
  base.position.y = 0.32;
  g.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.4, 8), poleMat);
  pole.position.y = 2.95;
  g.add(pole);

  // Decorative double curved cross-arm reminiscent of Sabarmati Riverfront lamps
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.08), poleMat);
  arm.position.y = 5.4;
  g.add(arm);

  [-0.72, 0.72].forEach((gx) => {
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), lampBulbMat);
    globe.position.set(gx, 5.65, 0);
    g.add(globe);
  });
  return g;
}

/**
 * Sabarmati Riverfront paddle/cruise boat gently bobbing on the river.
 */
export function buildRiverBoat(accentHex = 0xea580c): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.12 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.4 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xb4845a, roughness: 0.8 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.72 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.75 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffd27a,
    emissiveIntensity: 1.5,
  });

  // Main hull body + tapered bow
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 6.4), hullMat);
  hull.position.y = 0.25;
  hull.castShadow = true;
  g.add(hull);

  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.85, 2.2, 4), hullMat);
  bow.rotation.y = Math.PI / 4;
  bow.rotation.x = -Math.PI / 2;
  bow.scale.set(1, 1, 0.46);
  bow.position.set(0, 0.25, -4.15);
  g.add(bow);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.24, 6.5), stripeMat);
  stripe.position.y = 0.48;
  g.add(stripe);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 5.4), deckMat);
  deck.position.y = 0.7;
  g.add(deck);

  // Shade canopy supported by 4 steel poles
  [-0.95, 0.95].forEach((px) => {
    [-1.8, 1.8].forEach((pz) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.65, 6), steelMat);
      pole.position.set(px, 1.55, pz);
      g.add(pole);
    });
  });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.16, 4.2), canopyMat);
  roof.position.y = 2.4;
  roof.castShadow = true;
  g.add(roof);

  // Warm bow lantern
  const bowLamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), lampMat);
  bowLamp.position.set(0, 0.85, -3.55);
  g.add(bowLamp);

  // Soft white wake ring underneath hull
  const wake = new THREE.Mesh(
    new THREE.RingGeometry(1.85, 2.35, 18),
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  wake.rotation.x = -Math.PI / 2;
  wake.scale.set(0.95, 2.15, 1);
  wake.position.y = 0.04;
  g.add(wake);

  return g;
}

/**
 * Lush broad Indian Neem / Banyan shade tree with layered organic foliage clusters.
 */
export function buildNeemTree(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4330, roughness: 0.94 });
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x265e32, roughness: 0.86 });
  const leafBright = new THREE.MeshStandardMaterial({ color: 0x3f8a42, roughness: 0.84 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 3.6, 7), trunkMat);
  trunk.position.y = 1.8;
  trunk.castShadow = true;
  g.add(trunk);

  const clusters: [number, number, number, number, boolean][] = [
    [0, 4.8, 0, 1.85, true],
    [-1.25, 4.15, 0.6, 1.25, false],
    [1.2, 4.25, -0.5, 1.32, true],
    [0.2, 4.35, 1.15, 1.18, false],
    [-0.4, 4.2, -1.1, 1.2, false],
    [0, 5.85, 0.15, 1.12, true],
  ];
  clusters.forEach(([x, y, z, r, bright]) => {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), bright ? leafBright : leafDark);
    puff.position.set(x, y, z);
    puff.castShadow = true;
    g.add(puff);
  });
  g.scale.setScalar(scale);
  return g;
}

/**
 * Sandstone street planter box with vibrant bougainvillea blooms (pink/orange) & shrubs.
 */
export function buildPlanterBox(flowerHex = 0xec4899): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd1b99d, roughness: 0.88 });
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x453120, roughness: 0.96 });
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0x2f7539, roughness: 0.86 });
  const bloomMat = new THREE.MeshStandardMaterial({ color: flowerHex, roughness: 0.78 });

  const box = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.72, 1.05), stoneMat);
  box.position.y = 0.36;
  box.castShadow = true;
  box.receiveShadow = true;
  g.add(box);

  const soil = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.08, 0.78), soilMat);
  soil.position.y = 0.72;
  g.add(soil);

  [-0.72, 0, 0.72].forEach((bx, idx) => {
    const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), shrubMat);
    bush.position.set(bx, 0.98, 0);
    g.add(bush);
    const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), bloomMat);
    bloom.position.set(bx + (idx % 2 === 0 ? 0.18 : -0.14), 1.24, 0.14);
    g.add(bloom);
  });
  return g;
}

/**
 * Wrought-iron & teakwood Sabarmati Riverfront bench.
 */
export function buildRiverBench(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.82 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.78 });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.56), woodMat);
  seat.position.y = 0.48;
  seat.castShadow = true;
  g.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.46, 0.08), woodMat);
  back.position.set(0, 0.82, -0.24);
  back.rotation.x = -0.14;
  g.add(back);

  [-0.78, 0.78].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.5), ironMat);
    leg.position.set(lx, 0.24, 0);
    g.add(leg);
  });
  return g;
}

/**
 * Low sandstone safety bollard with saffron reflective band.
 */
export function buildBollard(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcbb398, roughness: 0.86 });
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.35,
    roughness: 0.45,
  });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.78, 8), stoneMat);
  body.position.y = 0.39;
  g.add(body);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.146, 0.146, 0.12, 8), bandMat);
  band.position.y = 0.62;
  g.add(band);
  return g;
}

/**
 * Colorful festive overhead bunting string (Uttarayan / Old City Ahmedabad street charm).
 */
export function buildFestivalBunting(spanWidth: number): THREE.Group {
  const g = new THREE.Group();
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  const colors = [0xf97316, 0xfacc15, 0x0ea5e9, 0xec4899, 0x22c55e];
  const flags = Math.max(8, Math.floor(spanWidth / 1.45));

  for (let i = 0; i <= flags; i++) {
    const t = i / flags;
    const x = -spanWidth / 2 + t * spanWidth;
    const sag = Math.sin(t * Math.PI) * 1.15;
    if (i < flags) {
      const nextT = (i + 1) / flags;
      const nx = -spanWidth / 2 + nextT * spanWidth;
      const nsag = Math.sin(nextT * Math.PI) * 1.15;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(nx - x, nsag - sag), 0.04, 0.04), wireMat);
      seg.position.set((x + nx) / 2, -(sag + nsag) / 2, 0);
      seg.rotation.z = Math.atan2(-(nsag - sag), nx - x);
      g.add(seg);
    }
    const tri = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.62, 3),
      new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.72, side: THREE.DoubleSide }),
    );
    tri.position.set(x, -sag - 0.32, 0);
    tri.rotation.x = Math.PI;
    g.add(tri);
  }
  return g;
}

/**
 * Iconic parked Indian scooter outside Jalebi & Fafda shops for street-level authenticity.
 */
export function buildParkedScooter(colorHex = 0xe2e8f0): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.32, metalness: 0.38 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.9 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.9 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.45, 1.45), bodyMat);
  base.position.y = 0.42;
  base.castShadow = true;
  g.add(base);

  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.72, 0.24), bodyMat);
  shield.position.set(0, 0.78, -0.58);
  shield.rotation.x = -0.18;
  g.add(shield);

  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.08), seatMat);
  bar.position.set(0, 1.14, -0.54);
  g.add(bar);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.72), seatMat);
  seat.position.set(0, 0.7, 0.22);
  g.add(seat);

  [-0.52, 0.52].forEach((z) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 10), tireMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(0, 0.2, z);
    g.add(w);
  });
  return g;
}

/**
 * Low sandstone parapet + wrought-iron railing lining the Sabarmati Riverfront embankment.
 */
export function buildRiverRailing(length: number): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe6dccb, roughness: 0.85 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 });

  const curb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.48, length), stoneMat);
  curb.position.y = 0.24;
  g.add(curb);

  const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, length), ironMat);
  topRail.position.y = 1.15;
  g.add(topRail);

  const midRail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, length), ironMat);
  midRail.position.y = 0.8;
  g.add(midRail);

  const step = 6;
  for (let z = -length / 2; z <= length / 2; z += step) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.14), ironMat);
    post.position.set(0, 0.82, z);
    g.add(post);
  }
  return g;
}

let cachedTapriSignTex: THREE.CanvasTexture | null = null;

function buildTeaTapriSignTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f766e';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 88);

  // Small steaming cup icon
  ctx.fillStyle = '#fef9c3';
  ctx.fillRect(18, 38, 28, 30);
  ctx.strokeStyle = '#fef9c3';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(46, 52, 8, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TEA TAPRI', 142, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('ADRAK CHAI · MASKA BUN', 142, 66);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Authentic roadside Ahmedabad Tea Tapri (chai kitli) with blue tarp/tin awning,
 * TEA TAPRI signboard, steel counter, glowing stove & kettle, glass biscuit jars,
 * warm hanging bulb, and roadside benches/stools for chai lovers!
 */
export function buildTeaTapri(): THREE.Group {
  const g = new THREE.Group();
  if (!cachedTapriSignTex) cachedTapriSignTex = buildTeaTapriSignTex();

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4d2b, roughness: 0.9 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.85 });
  const tinMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.62, metalness: 0.2 });
  const darkIron = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.72 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffd166,
    emissiveIntensity: 1.9,
  });

  // Compact raised wooden pallet deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 2.5), woodMat);
  deck.position.y = 0.07;
  deck.receiveShadow = true;
  g.add(deck);

  // Back & side half-panels of classic wooden kitli stall
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.35, 0.14), woodMat);
  backWall.position.set(0, 1.32, -0.95);
  backWall.castShadow = true;
  g.add(backWall);

  [-1.65, 1.65].forEach((sx) => {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 1.75), woodMat);
    side.position.set(sx, 0.66, -0.05);
    g.add(side);
  });

  // Stainless steel front serving counter
  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.92, 0.72), steelMat);
  counter.position.set(0, 0.6, 0.56);
  counter.castShadow = true;
  g.add(counter);

  // 4 corner steel/bamboo support posts holding the sloped blue tin/tarpaulin roof
  [-1.62, 1.62].forEach((px) => {
    const postB = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 2.55, 6), darkIron);
    postB.position.set(px, 1.35, -0.92);
    g.add(postB);

    const postF = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 2.15, 6), darkIron);
    postF.position.set(px, 1.15, 0.95);
    g.add(postF);
  });

  // Iconic sloped blue tarpaulin/corrugated awning overhanging the roadside edge
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.1, 3.1), tinMat);
  roof.position.set(0, 2.48, 0.28);
  roof.rotation.x = 0.2;
  roof.castShadow = true;
  g.add(roof);

  // Painted TEA TAPRI signboard mounted prominently across the front edge
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(2.75, 0.85, 0.12),
    new THREE.MeshStandardMaterial({
      map: cachedTapriSignTex,
      emissiveMap: cachedTapriSignTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.45,
      roughness: 0.48,
    }),
  );
  sign.position.set(0, 2.75, 1.25);
  g.add(sign);

  // Gas burner stove + glowing flame + classic aluminum boiling tea kettle
  const stove = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.52), darkIron);
  stove.position.set(-0.75, 1.13, 0.5);
  g.add(stove);
  const flame = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.16, 0.06, 8),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0xf97316,
      emissiveIntensity: 1.5,
    }),
  );
  flame.position.set(-0.75, 1.22, 0.5);
  g.add(flame);
  const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.34, 10), steelMat);
  kettle.position.set(-0.75, 1.41, 0.5);
  g.add(kettle);

  // Transparent glass snack/biscuit jars (Parle-G, Khari, Maska Bun!)
  const jarColors = [0xd97706, 0xb45309, 0xfacc15];
  [0.15, 0.55, 0.95].forEach((jx, idx) => {
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.34, 8),
      new THREE.MeshStandardMaterial({
        color: jarColors[idx],
        roughness: 0.32,
        transparent: true,
        opacity: 0.88,
      }),
    );
    jar.position.set(jx, 1.24, 0.58);
    g.add(jar);
  });

  // Warm hanging bulb illuminating the cutting chai counter
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), bulbMat);
  bulb.position.set(0, 2.08, 0.65);
  g.add(bulb);

  // Roadside plastic stools & low wooden bench in front of tapri for friends drinking chai
  const stoolMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.55 });
  [-1.1, 0.0, 1.15].forEach((sx) => {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.48, 8), stoolMat);
    st.position.set(sx, 0.24, 1.65);
    g.add(st);
  });

  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.44, 0.46), woodMat);
  bench.position.set(2.55, 0.22, 0.65);
  bench.rotation.y = Math.PI / 2;
  g.add(bench);

  return g;
}

let cachedJaaliTex: THREE.CanvasTexture | null = null;

function buildSidiSaiyyedJaaliTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  // Warm golden sunlit glow behind the carved stone filigree arch
  const bg = ctx.createRadialGradient(256, 220, 20, 256, 200, 250);
  bg.addColorStop(0, '#fef08a');
  bg.addColorStop(0.55, '#f59e0b');
  bg.addColorStop(1, '#78350f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 384);

  // Carved sandstone frame arch border
  ctx.fillStyle = '#c49666';
  ctx.fillRect(0, 0, 512, 384);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.moveTo(42, 372);
  ctx.lineTo(42, 168);
  ctx.quadraticCurveTo(42, 26, 256, 18);
  ctx.quadraticCurveTo(470, 26, 470, 168);
  ctx.lineTo(470, 372);
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';

  // Golden glowing window opening filled behind cutout
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(42, 372);
  ctx.lineTo(42, 168);
  ctx.quadraticCurveTo(42, 26, 256, 18);
  ctx.quadraticCurveTo(470, 26, 470, 168);
  ctx.lineTo(470, 372);
  ctx.closePath();
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.clip();

  // Iconic "Tree of Life" intertwined curving stone filigree branches!
  ctx.strokeStyle = '#6b4728';
  ctx.lineCap = 'round';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(256, 380);
  ctx.quadraticCurveTo(248, 250, 256, 150);
  ctx.stroke();

  const drawBranch = (x1: number, y1: number, cx: number, cy: number, x2: number, y2: number, w: number) => {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.stroke();
  };
  [-1, 1].forEach((s) => {
    drawBranch(256, 290, 256 + s * 80, 220, 256 + s * 175, 195, 10);
    drawBranch(256, 235, 256 + s * 95, 155, 256 + s * 165, 92, 9);
    drawBranch(256, 185, 256 + s * 55, 110, 256 + s * 95, 42, 8);
    drawBranch(256 + s * 95, 215, 256 + s * 120, 160, 256 + s * 188, 155, 6);
    drawBranch(256 + s * 115, 145, 256 + s * 145, 100, 256 + s * 175, 58, 5);
    drawBranch(256 + s * 45, 125, 256 + s * 20, 75, 256 + s * 40, 32, 5);
    // Decorative stone rosette circles
    for (let k = 0; k < 5; k++) {
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(256 + s * (55 + k * 28), 260 - k * 38, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  });
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Iconic Sidi Saiyyed Mosque monument featuring Ahmedabad's world-famous
 * carved "Tree of Life" sandstone Jaali lattice arch!
 */
export function buildSidiSaiyyedMosque(): THREE.Group {
  const g = new THREE.Group();
  if (!cachedJaaliTex) cachedJaaliTex = buildSidiSaiyyedJaaliTex();

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc99c6b, roughness: 0.86 });
  const darkStone = new THREE.MeshStandardMaterial({ color: 0x8f663c, roughness: 0.88 });
  const jaaliMat = new THREE.MeshStandardMaterial({
    map: cachedJaaliTex,
    emissiveMap: cachedJaaliTex,
    emissive: 0xffd166,
    emissiveIntensity: 0.55,
    roughness: 0.72,
  });

  // Raised sandstone plinth base
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(19, 0.9, 12), darkStone);
  plinth.position.y = 0.45;
  plinth.receiveShadow = true;
  g.add(plinth);

  // Main arched carved sandstone hall
  const hall = new THREE.Mesh(new THREE.BoxGeometry(16.5, 8.8, 9.2), stoneMat);
  hall.position.y = 5.3;
  hall.castShadow = true;
  hall.receiveShadow = true;
  g.add(hall);

  // Iconic "Tree of Life" Jaali lattice arch window displayed on BOTH front & back facades!
  [-1, 1].forEach((side) => {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 5.4), jaaliMat);
    win.position.set(0, 5.2, side * 4.66);
    if (side < 0) win.rotation.y = Math.PI;
    g.add(win);

    // Side smaller arch windows
    [-5.2, 5.2].forEach((wx) => {
      const sub = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 4.2), jaaliMat);
      sub.position.set(wx, 4.9, side * 4.66);
      if (side < 0) sub.rotation.y = Math.PI;
      g.add(sub);
    });
  });

  // Carved chajja cornice & scalloped parapet + classic central dome
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(17.6, 0.65, 10.6), darkStone);
  cornice.position.y = 9.9;
  g.add(cornice);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.6, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    stoneMat,
  );
  dome.position.y = 10.2;
  g.add(dome);
  [-5.6, 5.6].forEach((dx) => {
    const miniDome = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      darkStone,
    );
    miniDome.position.set(dx, 10.2, 0);
    g.add(miniDome);
  });

  return g;
}

/**
 * Iconic Sabarmati Ashram (Hriday Kunj) — peaceful whitewashed cottage with
 * sloped Mangalore-tile terracotta roof, veranda pillars & charkha courtyard!
 */
export function buildSabarmatiAshram(): THREE.Group {
  const g = new THREE.Group();
  const whiteWall = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.9 });
  const tileRoof = new THREE.MeshStandardMaterial({ color: 0xb4532c, roughness: 0.86 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.85 });
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0xcab99f, roughness: 0.92 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x4f7a3d, roughness: 0.94 });

  // Peaceful lawn courtyard
  const lawn = new THREE.Mesh(new THREE.BoxGeometry(20, 0.22, 16), grassMat);
  lawn.position.y = 0.11;
  lawn.receiveShadow = true;
  g.add(lawn);

  // Raised courtyard veranda plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.52, 8.8), plinthMat);
  plinth.position.set(0, 0.36, -1.6);
  plinth.receiveShadow = true;
  g.add(plinth);

  // Whitewashed Hriday Kunj cottage main walls
  const cottage = new THREE.Mesh(new THREE.BoxGeometry(13.8, 3.6, 5.8), whiteWall);
  cottage.position.set(0, 2.4, -2.5);
  cottage.castShadow = true;
  g.add(cottage);

  // Wooden door & shuttered windows
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.2, 0.18), woodMat);
  door.position.set(0, 1.75, 0.42);
  g.add(door);
  [-3.8, 3.8].forEach((wx) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 0.18), woodMat);
    win.position.set(wx, 2.2, 0.42);
    g.add(win);
  });

  // Shaded veranda columns
  [-6.2, -3.1, 0, 3.1, 6.2].forEach((cx) => {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.2, 0.28), woodMat);
    col.position.set(cx, 2.2, 2.35);
    g.add(col);
  });

  // Iconic sloped terracotta Mangalore-tile gable roof
  const roofF = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.35, 5.6), tileRoof);
  roofF.position.set(0, 4.75, 0.2);
  roofF.rotation.x = 0.42;
  roofF.castShadow = true;
  g.add(roofF);

  const roofB = new THREE.Mesh(new THREE.BoxGeometry(16.4, 0.35, 5.2), tileRoof);
  roofB.position.set(0, 4.8, -4.4);
  roofB.rotation.x = -0.4;
  g.add(roofB);

  // Symbolic Charkha spinning-wheel pedestal in front courtyard
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.75, 10), whiteWall);
  ped.position.set(0, 0.56, 4.8);
  g.add(ped);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 6, 14), woodMat);
  wheel.position.set(0, 1.5, 4.8);
  wheel.rotation.y = Math.PI / 4;
  g.add(wheel);

  return g;
}

/**
 * Iconic Kankaria Lake Plaza & Central Fountain Pavilion!
 */
export function buildKankariaPlaza(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2cfb4, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc29e73, roughness: 0.88 });
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0ea5e9,
    emissive: 0x0369a1,
    emissiveIntensity: 0.38,
    roughness: 0.12,
    metalness: 0.7,
    clearcoat: 1.0,
  });
  const orangeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.25,
    roughness: 0.45,
  });

  // Circular promenade deck & stepped sandstone rim
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 10.2, 0.36, 28), rimMat);
  deck.position.y = 0.18;
  deck.receiveShadow = true;
  g.add(deck);

  const water = new THREE.Mesh(new THREE.CircleGeometry(7.8, 28), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.38;
  g.add(water);

  // Central island fountain spire (Nagina Wadi inspired!)
  const island = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.5, 0.9, 16), stoneMat);
  island.position.y = 0.55;
  g.add(island);
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.65, 3.6, 10), orangeMat);
  spire.position.y = 2.6;
  g.add(spire);
  const sprayRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.6, 0.08, 6, 18),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.75 }),
  );
  sprayRing.rotation.x = Math.PI / 2;
  sprayRing.position.y = 1.9;
  g.add(sprayRing);

  // Festive Kankaria Balloon / Entry Arch Gate facing West
  [-3.8, 3.8].forEach((pz) => {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.2, 0.9), stoneMat);
    pil.position.set(-8.6, 2.6, pz);
    g.add(pil);
  });
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 8.8), orangeMat);
  archTop.position.set(-8.6, 5.6, 0);
  g.add(archTop);

  return g;
}

/**
 * Vibrant Law Garden Night Market colorful stall row!
 */
export function buildLawGardenMarket(): THREE.Group {
  const g = new THREE.Group();
  const colors = [0xec4899, 0xf97316, 0x0ea5e9, 0xeab308];
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x784c2a, roughness: 0.88 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffcf60,
    emissiveIntensity: 1.8,
  });

  for (let i = 0; i < 4; i++) {
    const x = -6.6 + i * 4.4;
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.1, 2.8), woodMat);
    base.position.set(x, 0.55, 0);
    base.castShadow = true;
    g.add(base);

    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(4.1, 0.16, 3.4),
      new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.72 }),
    );
    canopy.position.set(x, 3.2, 0.2);
    canopy.rotation.x = 0.22;
    canopy.castShadow = true;
    g.add(canopy);

    // Colorful mirror-work fabric displays hanging at back
    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 2.0, 0.15),
      new THREE.MeshStandardMaterial({
        color: colors[(i + 1) % colors.length],
        emissive: colors[(i + 1) % colors.length],
        emissiveIntensity: 0.18,
      }),
    );
    cloth.position.set(x, 2.0, -1.2);
    g.add(cloth);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), bulbMat);
    bulb.position.set(x, 2.85, 1.35);
    g.add(bulb);
  }
  return g;
}

/**
 * Bold pulsing target beacon for active Chai & Nashta pickup or drop-off location!
 */
export function buildDeliveryBeacon(colorHex = 0xf97316): {
  group: THREE.Group;
  ring: THREE.Mesh;
  pillar: THREE.Mesh;
  diamond: THREE.Mesh;
  setColor: (hex: number) => void;
} {
  const group = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.1, 4.1, 32), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.14;
  group.add(ring);

  const pillarMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.4, 26, 12, 1, true), pillarMat);
  pillar.position.y = 13;
  group.add(pillar);

  const diamondMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), diamondMat);
  diamond.position.y = 4.2;
  group.add(diamond);

  return {
    group,
    ring,
    pillar,
    diamond,
    setColor(hex: number) {
      ringMat.color.setHex(hex);
      pillarMat.color.setHex(hex);
      diamondMat.color.setHex(hex);
      diamondMat.emissive.setHex(hex);
    },
  };
}

/**
 * Floating directional compass chevron hovering gently above the Hero Honda
 * to point riders straight toward their active Chai & Nashta pickup or drop-off!
 */
export function buildGuideArrow(): { group: THREE.Group; setColor: (hex: number) => void } {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xf97316,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 4), mat);
  tip.rotation.x = -Math.PI / 2;
  tip.position.z = -0.35;
  group.add(tip);

  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.5), mat);
  shaft.position.z = 0.2;
  group.add(shaft);

  return {
    group,
    setColor(hex: number) {
      mat.color.setHex(hex);
      mat.emissive.setHex(hex);
    },
  };
}

export function buildLandmarkBeacon(colorHex = 0xf59e0b): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 3.35, 28),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  g.add(ring);

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 12, 10, 1, true),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  pillar.position.y = 6;
  g.add(pillar);
  return g;
}
