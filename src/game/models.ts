import * as THREE from 'three';
import type { ProceduralTextureLibrary } from './textures';
import type { BikePaint, ShopBrand } from './types';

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

export function buildPlayerBike(
  paint: BikePaint,
  contactShadowTex: THREE.CanvasTexture,
  highDetail = true,
): PlayerBikeRig {
  const root = new THREE.Group();

  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 3.25), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.03;
  root.add(contactShadow);

  const bodyLean = new THREE.Group();
  root.add(bodyLean);

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x121316, roughness: 0.9, metalness: 0.04 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.28, metalness: 0.88 });
  const rimStripeMat = new THREE.MeshStandardMaterial({
    color: paint.hex,
    emissive: paint.hex,
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.6,
  });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.42, metalness: 0.8 });
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.56, metalness: 0.28 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdce3ec, roughness: 0.12, metalness: 0.96 });
  const goldForkMat = new THREE.MeshStandardMaterial({ color: 0xd4a437, roughness: 0.22, metalness: 0.92 });
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.28, metalness: 0.65 });
  const titaniumMat = new THREE.MeshStandardMaterial({ color: 0x8b847d, roughness: 0.24, metalness: 0.9 });
  const heatBlueMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x1d4ed8,
    emissiveIntensity: 0.22,
    roughness: 0.2,
    metalness: 0.92,
  });
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paint.hex,
    metalness: paint.metalness,
    roughness: paint.roughness,
    clearcoat: paint.clearcoat,
    clearcoatRoughness: 0.06,
  });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x17181d, roughness: 0.92, metalness: 0.02 });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff1f1f,
    emissive: 0xff0d0d,
    emissiveIntensity: 1.65,
    roughness: 0.18,
  });
  const headLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff8e2,
    emissiveIntensity: 2.8,
    roughness: 0.08,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.06,
    metalness: 0.18,
    transparent: true,
    opacity: 0.72,
  });

  const buildWheel = (radius: number, width: number, dualDisc: boolean): THREE.Group => {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(
      new THREE.TorusGeometry(radius, width * 0.48, highDetail ? 12 : 8, highDetail ? 24 : 16),
      tireMat,
    );
    tire.rotation.y = Math.PI / 2;
    if (highDetail) tire.castShadow = true;
    g.add(tire);

    [-1, 1].forEach((side) => {
      const stripe = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.73, 0.015, 6, highDetail ? 24 : 14),
        rimStripeMat,
      );
      stripe.rotation.y = Math.PI / 2;
      stripe.position.x = side * (width * 0.36);
      g.add(stripe);
    });

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.24, radius * 0.24, width * 0.85, 12),
      rimMat,
    );
    hub.rotation.z = Math.PI / 2;
    g.add(hub);

    const spokeCount = highDetail ? 6 : 3;
    for (let i = 0; i < spokeCount; i++) {
      const a = (i * Math.PI * 2) / spokeCount;
      const sp = new THREE.Mesh(new THREE.BoxGeometry(width * 0.26, radius * 1.15, 0.042), rimMat);
      sp.rotation.x = a;
      g.add(sp);
    }

    if (highDetail) {
      const addDisc = (side: number) => {
        const disc = new THREE.Mesh(
          new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, 0.022, 18),
          chromeMat,
        );
        disc.rotation.z = Math.PI / 2;
        disc.position.x = side * (width * 0.42);
        g.add(disc);
      };
      addDisc(1);
      if (dualDisc) addDisc(-1);
    }
    return g;
  };

  const rearWheel = buildWheel(0.33, 0.3, false);
  rearWheel.position.set(0, 0.35, 0.86);
  bodyLean.add(rearWheel);

  const frontWheel = buildWheel(0.31, 0.18, true);
  frontWheel.position.set(0, 0.33, -0.94);
  bodyLean.add(frontWheel);

  if (highDetail) {
    [-0.125, 0.125].forEach((x) => {
      const cal = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.1), caliperMat);
      cal.position.set(x, 0.39, -0.78);
      cal.rotation.x = 0.28;
      bodyLean.add(cal);
    });
  }

  // Braced swingarm + gold chain & sprocket
  [-0.22, 0.22].forEach((x) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.12, 0.78), frameMat);
    arm.position.set(x, 0.39, 0.5);
    arm.rotation.x = -0.05;
    bodyLean.add(arm);
  });
  const sprocket = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 14), goldForkMat);
  sprocket.rotation.z = Math.PI / 2;
  sprocket.position.set(-0.2, 0.35, 0.86);
  bodyLean.add(sprocket);

  // Sculpted extruded fuel tank
  const tankShape = new THREE.Shape();
  tankShape.moveTo(-0.46, 0);
  tankShape.lineTo(0.42, 0);
  tankShape.quadraticCurveTo(0.5, 0.22, 0.24, 0.36);
  tankShape.quadraticCurveTo(-0.08, 0.42, -0.34, 0.26);
  tankShape.quadraticCurveTo(-0.48, 0.14, -0.46, 0);

  const tankGeo = new THREE.ExtrudeGeometry(tankShape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelSegments: highDetail ? 3 : 1,
    steps: 1,
    bevelSize: 0.055,
    bevelThickness: 0.055,
  });
  tankGeo.center();
  tankGeo.rotateY(Math.PI / 2);
  const tank = new THREE.Mesh(tankGeo, paintMat);
  tank.position.set(0, 0.94, -0.22);
  if (highDetail) tank.castShadow = true;
  bodyLean.add(tank);

  // Engine block & rugged carbon belly pan
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.72), frameMat);
  engineBlock.position.set(0, 0.56, -0.08);
  bodyLean.add(engineBlock);

  const bellyPan = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.98), carbonMat);
  bellyPan.position.set(0, 0.32, -0.18);
  bellyPan.rotation.x = 0.06;
  bodyLean.add(bellyPan);

  // Tough side trellis rails & frame sliders
  [-0.29, 0.29].forEach((x) => {
    const upperRail = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.78, 8), caliperMat);
    upperRail.rotation.x = Math.PI / 2 - 0.16;
    upperRail.position.set(x * 0.88, 0.76, -0.12);
    bodyLean.add(upperRail);

    const sliderPost = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.16, 8), frameMat);
    sliderPost.rotation.z = Math.PI / 2;
    sliderPost.position.set(x * 1.12, 0.62, -0.26);
    bodyLean.add(sliderPost);

    const sliderPuck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.06, 10), carbonMat);
    sliderPuck.rotation.z = Math.PI / 2;
    sliderPuck.position.set(x * 1.32, 0.62, -0.26);
    bodyLean.add(sliderPuck);
  });

  // Swept side fairings
  const fairingShape = new THREE.Shape();
  fairingShape.moveTo(-0.56, -0.16);
  fairingShape.lineTo(0.42, -0.24);
  fairingShape.lineTo(0.56, 0.22);
  fairingShape.lineTo(0.18, 0.34);
  fairingShape.lineTo(-0.46, 0.14);
  fairingShape.closePath();

  const fGeo = new THREE.ExtrudeGeometry(fairingShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelSegments: highDetail ? 2 : 1,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.025,
  });
  fGeo.rotateY(Math.PI / 2);

  [-0.27, 0.24].forEach((x, idx) => {
    const fairing = new THREE.Mesh(fGeo, paintMat);
    fairing.position.set(x, 0.7, -0.44);
    fairing.rotation.y = idx === 0 ? -0.06 : 0.06;
    if (highDetail) fairing.castShadow = true;
    bodyLean.add(fairing);
  });

  // MotoGP aero winglets
  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.032, 0.22), carbonMat);
    wing.position.set(side * 0.34, 0.84, -0.76);
    wing.rotation.z = side * 0.22;
    wing.rotation.x = 0.25;
    bodyLean.add(wing);

    const wingTip = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.1, 0.18), paintMat);
    wingTip.position.set(side * 0.45, 0.88, -0.76);
    bodyLean.add(wingTip);
  });

  // Aggressive nose cowl & dual DRL headlights
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.52), paintMat);
  nose.position.set(0, 0.94, -0.78);
  nose.rotation.x = 0.42;
  bodyLean.add(nose);

  [-0.14, 0.14].forEach((x, idx) => {
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.06), headLightMat);
    drl.position.set(x, 0.94, -1.0);
    drl.rotation.z = idx === 0 ? 0.28 : -0.28;
    bodyLean.add(drl);
  });

  const windscreen = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.04), glassMat);
  windscreen.position.set(0, 1.18, -0.7);
  windscreen.rotation.x = -0.68;
  bodyLean.add(windscreen);

  // Heavy-duty Gold USD Forks
  [-0.15, 0.15].forEach((x) => {
    const upperFork = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.46, 10), goldForkMat);
    upperFork.position.set(x, 0.8, -0.73);
    upperFork.rotation.x = 0.36;
    bodyLean.add(upperFork);

    const lowerFork = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.36, 8), chromeMat);
    lowerFork.position.set(x, 0.48, -0.86);
    lowerFork.rotation.x = 0.36;
    bodyLean.add(lowerFork);
  });

  // Handlebars + TFT cockpit dash
  const handlebars = new THREE.Group();
  handlebars.position.set(0, 1.03, -0.56);
  bodyLean.add(handlebars);

  const tripleClamp = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.12), carbonMat);
  handlebars.add(tripleClamp);

  const dash = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.09, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x0b1220, emissive: 0x38bdf8, emissiveIntensity: 0.65 }),
  );
  dash.position.set(0, 0.06, -0.1);
  dash.rotation.x = -0.58;
  handlebars.add(dash);

  [-1, 1].forEach((side) => {
    const clipOn = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 8), frameMat);
    clipOn.rotation.z = Math.PI / 2 - side * 0.18;
    clipOn.rotation.y = side * 0.22;
    clipOn.position.set(side * 0.24, -0.02, 0.04);
    handlebars.add(clipOn);

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.14, 8), seatMat);
    grip.rotation.z = Math.PI / 2 - side * 0.18;
    grip.rotation.y = side * 0.22;
    grip.position.set(side * 0.34, -0.035, 0.06);
    handlebars.add(grip);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.1), caliperMat);
    guard.position.set(side * 0.4, -0.03, -0.01);
    handlebars.add(guard);
  });

  // Upswept superbike tail cowl + boomerang taillights
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.085, 0.52), seatMat);
  seat.position.set(0, 0.87, 0.28);
  bodyLean.add(seat);

  const tailShape = new THREE.Shape();
  tailShape.moveTo(0, -0.05);
  tailShape.lineTo(0.68, 0.22);
  tailShape.lineTo(0.76, 0.32);
  tailShape.lineTo(0.18, 0.26);
  tailShape.lineTo(-0.08, 0.08);
  tailShape.closePath();

  const tailGeo = new THREE.ExtrudeGeometry(tailShape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.03,
    bevelThickness: 0.03,
  });
  tailGeo.rotateY(-Math.PI / 2);
  const tailCowl = new THREE.Mesh(tailGeo, paintMat);
  tailCowl.position.set(0.14, 0.86, 0.4);
  if (highDetail) tailCowl.castShadow = true;
  bodyLean.add(tailCowl);

  [-0.1, 0.1].forEach((x, idx) => {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, 0.05), tailLightMat);
    tl.position.set(x, 1.07, 1.15);
    tl.rotation.z = idx === 0 ? -0.3 : 0.3;
    bodyLean.add(tl);
  });

  // Dual titanium racing exhausts + twin nitro flames
  const buildExhaust = (side: -1 | 1): THREE.Mesh => {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.05, 0.62, 10), titaniumMat);
    ex.rotation.x = Math.PI / 2 - 0.26;
    ex.position.set(side * 0.26, 0.56, 0.68);
    bodyLean.add(ex);

    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.14, 10), heatBlueMat);
    tip.rotation.x = Math.PI / 2 - 0.26;
    tip.position.set(side * 0.26, 0.64, 0.99);
    bodyLean.add(tip);

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.085, 0.92, 8),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    flame.rotation.x = Math.PI / 2 - 0.15;
    flame.position.set(side * 0.26, 0.68, 1.38);
    flame.visible = false;
    bodyLean.add(flame);
    return flame;
  };

  const nitroFlame = buildExhaust(1);
  const nitroFlameL = buildExhaust(-1);

  // Tucked MotoGP Rider
  const riderTorso = new THREE.Group();
  riderTorso.position.set(0, 0.96, 0.22);
  bodyLean.add(riderTorso);

  const suitMat = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: 0.68, metalness: 0.12 });
  const armorMat = new THREE.MeshStandardMaterial({ color: 0x2a303c, roughness: 0.45, metalness: 0.45 });
  const accentMat = new THREE.MeshStandardMaterial({ color: paint.hex, roughness: 0.38, metalness: 0.35 });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: 0x111827,
    roughness: 0.12,
    metalness: 0.45,
    clearcoat: 1.0,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.05,
    metalness: 0.95,
  });

  [-1, 1].forEach((side) => {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.092, 0.34, 6, 8), suitMat);
    leg.position.set(side * 0.26, -0.08, -0.14);
    leg.rotation.x = 0.85;
    bodyLean.add(leg);

    const slider = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.09), accentMat);
    slider.position.set(side * 0.33, -0.06, -0.22);
    bodyLean.add(slider);
  });

  const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.54, 0.25), suitMat);
  torsoMesh.position.set(0, 0.24, -0.24);
  torsoMesh.rotation.x = 0.72;
  riderTorso.add(torsoMesh);

  const hump = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.24, 6, 8), accentMat);
  hump.position.set(0, 0.36, -0.14);
  hump.rotation.x = 0.78;
  riderTorso.add(hump);

  [-0.22, 0.22].forEach((x) => {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), armorMat);
    pad.position.set(x, 0.36, -0.34);
    riderTorso.add(pad);
  });

  [-1, 1].forEach((side) => {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.066, 0.38, 6, 8), suitMat);
    arm.position.set(side * 0.27, 0.25, -0.48);
    arm.rotation.x = 1.15;
    arm.rotation.z = -side * 0.26;
    riderTorso.add(arm);
  });

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 12), helmetMat);
  helmet.scale.set(0.92, 0.96, 1.22);
  helmet.position.set(0, 0.56, -0.46);
  riderTorso.add(helmet);

  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.14), accentMat);
  spoiler.position.set(0, 0.62, -0.28);
  spoiler.rotation.x = 0.24;
  riderTorso.add(spoiler);

  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.148, 10, 8, 0, Math.PI, 0.35, 0.48), visorMat);
  visor.position.set(0, 0.56, -0.51);
  visor.rotation.y = Math.PI;
  riderTorso.add(visor);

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
    rimStripeMaterials: [rimStripeMat, accentMat],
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

/**
 * Authentic Ahmedabad Jalebi / Fafda / Farsan / Chai Shop!
 * Includes warm lit storefront, striped cloth awning, signboard with jalebi emblem,
 * painted display counter showing orange jalebi swirls & golden fafda, and stools.
 */
export function buildShopBuilding(
  brand: ShopBrand,
  tex: ProceduralTextureLibrary,
  shopGlowMatMap: Map<string, THREE.MeshStandardMaterial>,
): THREE.Group {
  const g = new THREE.Group();
  const w = 10.2;
  const d = 8.4;
  const h = 9.2;

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe7d2b5, roughness: 0.88 });
  const upperMat = new THREE.MeshStandardMaterial({
    map: tex.polTerracotta.map,
    emissiveMap: tex.polTerracotta.emissiveMap,
    emissive: 0xffffff,
    emissiveIntensity: 0.45,
    roughness: 0.86,
  });

  // Ground shop base
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, 4.4, d), wallMat);
  base.position.y = 2.2;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  // Upper Pol apartment floor above shop
  const upper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, h - 4.4, d - 0.2), upperMat);
  upper.position.set(0, 4.4 + (h - 4.4) / 2, -0.1);
  upper.castShadow = true;
  g.add(upper);

  // Carved parapet roof cornice
  const cornice = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.8, 0.55, d + 0.4),
    new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.82 }),
  );
  cornice.position.set(0, h + 0.25, 0);
  g.add(cornice);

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
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(w - 0.4, 2.1, 0.35), signMat);
  signBoard.position.set(0, 4.45, d / 2 + 0.28);
  g.add(signBoard);

  // Striped colorful cloth awning projecting over sidewalk
  const awningTex = tex.shopAwnings.get(brand.id)!;
  const awningMat = new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.78 });
  const awning = new THREE.Mesh(new THREE.BoxGeometry(w - 0.3, 0.16, 2.4), awningMat);
  awning.position.set(0, 3.25, d / 2 + 1.15);
  awning.rotation.x = 0.28;
  awning.castShadow = true;
  g.add(awning);

  // Glass display counter showing orange Jalebi & golden Fafda!
  const counterMat = new THREE.MeshStandardMaterial({
    map: tex.foodCounter,
    emissiveMap: tex.foodCounter,
    emissive: 0xfff0d4,
    emissiveIntensity: 0.55,
    roughness: 0.35,
  });
  const counter = new THREE.Mesh(new THREE.BoxGeometry(w - 1.2, 2.15, 0.9), counterMat);
  counter.position.set(0, 1.08, d / 2 + 0.25);
  g.add(counter);

  // Marigold festive garland toran across awning front edge
  const marigoldMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.8 });
  for (let i = -3; i <= 3; i++) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), marigoldMat);
    ball.position.set(i * 1.35, 2.86, d / 2 + 2.25);
    g.add(ball);
  }

  // Sidewalk steel stools for eating fresh hot fafda-jalebi
  const stoolMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.82 });
  [-3.2, -1.6, 1.8, 3.3].forEach((sx) => {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.56, 8), stoolMat);
    st.position.set(sx, 0.28, d / 2 + 1.9);
    g.add(st);
  });

  return g;
}

export function buildPolHouse(
  facadeMat: THREE.MeshStandardMaterial,
  w: number,
  h: number,
  d: number,
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Warm sandstone parapet top
  const parapet = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.45, 0.65, d + 0.45),
    new THREE.MeshStandardMaterial({ color: 0xb4845a, roughness: 0.88 }),
  );
  parapet.position.y = h + 0.3;
  g.add(parapet);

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
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.72 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 5.4, 8), poleMat);
  pole.position.y = 2.7;
  g.add(pole);

  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), lampBulbMat);
  globe.position.y = 5.65;
  g.add(globe);
  return g;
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
