import * as THREE from 'three';
import type { ProceduralTextureLibrary } from './textures';
import type { BikePaint } from './types';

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
): PlayerBikeRig {
  const root = new THREE.Group();

  // Contact shadow disc grounded just above road
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 3.25), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  // Lean pivot right at ground tire contact center
  const bodyLean = new THREE.Group();
  root.add(bodyLean);

  // Distinct PBR materials with deliberate roughness/metalness contrast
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

  // Detailed wide sportbike wheel with rim-stripe decal & twin slotted brake discs
  const buildWheel = (radius: number, width: number, dualDisc: boolean): THREE.Group => {
    const g = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(radius, width * 0.48, 14, 28), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    g.add(tire);

    // Painted racing rim stripes on both sidewalls
    [-1, 1].forEach((side) => {
      const stripe = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.73, 0.015, 6, 28),
        rimStripeMat,
      );
      stripe.rotation.y = Math.PI / 2;
      stripe.position.x = side * (width * 0.36);
      g.add(stripe);
    });

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.24, radius * 0.24, width * 0.85, 14),
      rimMat,
    );
    hub.rotation.z = Math.PI / 2;
    g.add(hub);

    // Outer barrel rim
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.69, radius * 0.69, width * 0.56, 20, 1, true),
      rimMat,
    );
    barrel.rotation.z = Math.PI / 2;
    g.add(barrel);

    // Y-style split racing spokes (6 spoke pairs)
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      [-0.14, 0.14].forEach((off) => {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(width * 0.26, radius * 0.62, 0.036), rimMat);
        sp.position.set(0, Math.cos(a) * radius * 0.36, Math.sin(a) * radius * 0.36);
        sp.rotation.x = -(a + off);
        g.add(sp);
      });
    }

    // Brake disc(s)
    const addDisc = (side: number) => {
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, 0.022, 20),
        chromeMat,
      );
      disc.rotation.z = Math.PI / 2;
      disc.position.x = side * (width * 0.42);
      g.add(disc);
    };
    addDisc(1);
    if (dualDisc) addDisc(-1);

    return g;
  };

  // Beefy wide rear slick & sharp front wheel
  const rearWheel = buildWheel(0.33, 0.3, false);
  rearWheel.position.set(0, 0.35, 0.86);
  bodyLean.add(rearWheel);

  const frontWheel = buildWheel(0.31, 0.18, true);
  frontWheel.position.set(0, 0.33, -0.94);
  bodyLean.add(frontWheel);

  // Heavy-duty red front brake calipers
  [-0.125, 0.125].forEach((x) => {
    const cal = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.1), caliperMat);
    cal.position.set(x, 0.39, -0.78);
    cal.rotation.x = 0.28;
    bodyLean.add(cal);
  });

  // Sculpted extruded rear fender hugger + front sport fender
  const fFender = new THREE.Mesh(
    new THREE.TorusGeometry(0.34, 0.085, 8, 16, Math.PI * 0.55),
    carbonMat,
  );
  fFender.rotation.y = Math.PI / 2;
  fFender.rotation.x = -0.35;
  fFender.position.set(0, 0.35, -0.94);
  bodyLean.add(fFender);

  const rHugger = new THREE.Mesh(
    new THREE.TorusGeometry(0.37, 0.1, 8, 16, Math.PI * 0.42),
    carbonMat,
  );
  rHugger.rotation.y = Math.PI / 2;
  rHugger.rotation.x = -1.1;
  rHugger.position.set(0, 0.36, 0.86);
  bodyLean.add(rHugger);

  // Heavy beefed-up braced swingarm + rear sprocket & gold chain hint
  [-0.22, 0.22].forEach((x) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.12, 0.78), frameMat);
    arm.position.set(x, 0.39, 0.5);
    arm.rotation.x = -0.05;
    bodyLean.add(arm);
  });
  const sprocket = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 18), goldForkMat);
  sprocket.rotation.z = Math.PI / 2;
  sprocket.position.set(-0.2, 0.35, 0.86);
  bodyLean.add(sprocket);
  const chain = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.04, 0.74), goldForkMat);
  chain.position.set(-0.2, 0.45, 0.52);
  chain.rotation.x = 0.08;
  bodyLean.add(chain);

  // Aggressive sculpted extruded fuel tank
  const tankShape = new THREE.Shape();
  tankShape.moveTo(-0.46, 0);
  tankShape.lineTo(0.42, 0);
  tankShape.quadraticCurveTo(0.5, 0.22, 0.24, 0.36);
  tankShape.quadraticCurveTo(-0.08, 0.42, -0.34, 0.26);
  tankShape.quadraticCurveTo(-0.48, 0.14, -0.46, 0);

  const tankGeo = new THREE.ExtrudeGeometry(tankShape, {
    depth: 0.42,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.055,
    bevelThickness: 0.055,
  });
  tankGeo.center();
  tankGeo.rotateY(Math.PI / 2);
  const tank = new THREE.Mesh(tankGeo, paintMat);
  tank.position.set(0, 0.94, -0.22);
  tank.castShadow = true;
  bodyLean.add(tank);

  // Carbon-fiber top tank pad & intake scoop
  const tankPad = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.34), carbonMat);
  tankPad.position.set(0, 1.15, -0.14);
  tankPad.rotation.x = 0.12;
  bodyLean.add(tankPad);

  // Engine block + exposed tubular steel trellis frame rails
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 0.72), frameMat);
  engineBlock.position.set(0, 0.56, -0.08);
  engineBlock.castShadow = true;
  bodyLean.add(engineBlock);

  // Rugged lower carbon belly pan (armored under-cowling)
  const bellyPan = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.98), carbonMat);
  bellyPan.position.set(0, 0.32, -0.18);
  bellyPan.rotation.x = 0.06;
  bellyPan.castShadow = true;
  bodyLean.add(bellyPan);

  // Tough side tubular frame sliders / crash cage bars
  [-0.29, 0.29].forEach((x) => {
    const upperRail = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.78, 8), caliperMat);
    upperRail.rotation.x = Math.PI / 2 - 0.16;
    upperRail.position.set(x * 0.88, 0.76, -0.12);
    bodyLean.add(upperRail);

    const sliderPost = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.16, 10), frameMat);
    sliderPost.rotation.z = Math.PI / 2;
    sliderPost.position.set(x * 1.12, 0.62, -0.26);
    bodyLean.add(sliderPost);

    const sliderPuck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.06, 12), carbonMat);
    sliderPuck.rotation.z = Math.PI / 2;
    sliderPuck.position.set(x * 1.32, 0.62, -0.26);
    bodyLean.add(sliderPuck);
  });

  // Swept aerodynamic side fairings with beveled profile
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
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.025,
  });
  fGeo.rotateY(Math.PI / 2);

  [-0.27, 0.24].forEach((x, idx) => {
    const fairing = new THREE.Mesh(fGeo, paintMat);
    fairing.position.set(x, 0.7, -0.44);
    fairing.rotation.y = idx === 0 ? -0.06 : 0.06;
    fairing.castShadow = true;
    bodyLean.add(fairing);
  });

  // MotoGP-style front aerodynamic carbon winglets (canards!)
  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.032, 0.22), carbonMat);
    wing.position.set(side * 0.34, 0.84, -0.76);
    wing.rotation.z = side * 0.22;
    wing.rotation.x = 0.25;
    wing.castShadow = true;
    bodyLean.add(wing);

    const wingTip = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.1, 0.18), paintMat);
    wingTip.position.set(side * 0.45, 0.88, -0.76);
    bodyLean.add(wingTip);
  });

  // Sharp aggressive nose cowl with twin angry DRL eyes & ram-air intake
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.52), paintMat);
  nose.position.set(0, 0.94, -0.78);
  nose.rotation.x = 0.42;
  nose.castShadow = true;
  bodyLean.add(nose);

  const ramAir = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.09), carbonMat);
  ramAir.position.set(0, 0.88, -1.02);
  bodyLean.add(ramAir);

  [-0.14, 0.14].forEach((x, idx) => {
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.06), headLightMat);
    drl.position.set(x, 0.94, -1.0);
    drl.rotation.z = idx === 0 ? 0.28 : -0.28;
    bodyLean.add(drl);
  });

  // Tall double-bubble dark racing windscreen
  const windscreen = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.04), glassMat);
  windscreen.position.set(0, 1.18, -0.7);
  windscreen.rotation.x = -0.68;
  bodyLean.add(windscreen);

  // Heavy-duty Gold USD Inverted Front Forks + chrome inner stanchions
  [-0.15, 0.15].forEach((x) => {
    const upperFork = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.46, 12), goldForkMat);
    upperFork.position.set(x, 0.8, -0.73);
    upperFork.rotation.x = 0.36;
    bodyLean.add(upperFork);

    const lowerFork = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.026, 0.36, 10), chromeMat);
    lowerFork.position.set(x, 0.48, -0.86);
    lowerFork.rotation.x = 0.36;
    bodyLean.add(lowerFork);
  });

  // Clip-on racing handlebars + TFT shift-light cockpit dash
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
    const clipOn = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 10), frameMat);
    clipOn.rotation.z = Math.PI / 2 - side * 0.18;
    clipOn.rotation.y = side * 0.22;
    clipOn.position.set(side * 0.24, -0.02, 0.04);
    handlebars.add(clipOn);

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.14, 10), seatMat);
    grip.rotation.z = Math.PI / 2 - side * 0.18;
    grip.rotation.y = side * 0.22;
    grip.position.set(side * 0.34, -0.035, 0.06);
    handlebars.add(grip);

    // Compact lever guard (MotoGP toughness touch)
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.1), caliperMat);
    guard.position.set(side * 0.4, -0.03, -0.01);
    handlebars.add(guard);
  });

  // Sculpted sharp upswept superbike tail cowl + solo seat hump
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
  tailCowl.castShadow = true;
  bodyLean.add(tailCowl);

  // Twin angled LED boomerang taillights
  [-0.1, 0.1].forEach((x, idx) => {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, 0.05), tailLightMat);
    tl.position.set(x, 1.07, 1.15);
    tl.rotation.z = idx === 0 ? -0.3 : 0.3;
    bodyLean.add(tl);
  });

  // Dual stubby titanium racing exhaust cans with heat-blued tips + twin nitro flames
  const buildExhaust = (side: -1 | 1): THREE.Mesh => {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.05, 0.62, 12), titaniumMat);
    ex.rotation.x = Math.PI / 2 - 0.26;
    ex.position.set(side * 0.26, 0.56, 0.68);
    bodyLean.add(ex);

    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.14, 12), heatBlueMat);
    tip.rotation.x = Math.PI / 2 - 0.26;
    tip.position.set(side * 0.26, 0.64, 0.99);
    bodyLean.add(tip);

    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.085, 0.92, 10),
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

  // --- Aggressively Tucked Sportbike Rider ---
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

  // Armored thighs & knee sliders gripping tank
  [-1, 1].forEach((side) => {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.092, 0.34, 6, 10), suitMat);
    leg.position.set(side * 0.26, -0.08, -0.14);
    leg.rotation.x = 0.85;
    bodyLean.add(leg);

    const slider = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.11, 0.09), accentMat);
    slider.position.set(side * 0.33, -0.06, -0.22);
    bodyLean.add(slider);
  });

  // Deeply tucked torso with racing speed hump
  const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.54, 0.25), suitMat);
  torsoMesh.position.set(0, 0.24, -0.24);
  torsoMesh.rotation.x = 0.72;
  torsoMesh.castShadow = true;
  riderTorso.add(torsoMesh);

  // MotoGP aerodynamic back hump
  const hump = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.24, 6, 8), accentMat);
  hump.position.set(0, 0.36, -0.14);
  hump.rotation.x = 0.78;
  riderTorso.add(hump);

  // Shoulder armor pads
  [-0.22, 0.22].forEach((x) => {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), armorMat);
    pad.position.set(x, 0.36, -0.34);
    riderTorso.add(pad);
  });

  // Arms locked onto clip-ons
  [-1, 1].forEach((side) => {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.066, 0.38, 6, 8), suitMat);
    arm.position.set(side * 0.27, 0.25, -0.48);
    arm.rotation.x = 1.15;
    arm.rotation.z = -side * 0.26;
    riderTorso.add(arm);
  });

  // Aggressive full-face racing helmet with aero rear spoiler & iridium visor
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), helmetMat);
  helmet.scale.set(0.92, 0.96, 1.22);
  helmet.position.set(0, 0.56, -0.46);
  helmet.castShadow = true;
  riderTorso.add(helmet);

  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.14), accentMat);
  spoiler.position.set(0, 0.62, -0.28);
  spoiler.rotation.x = 0.24;
  riderTorso.add(spoiler);

  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.148, 12, 10, 0, Math.PI, 0.35, 0.48), visorMat);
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

export type VehicleKind = 'taxi' | 'bus' | 'truck' | 'sedan' | 'suv' | 'barricade';

export interface VehicleTemplate {
  kind: VehicleKind;
  group: THREE.Group;
  halfWidth: number;
  halfLength: number;
  wheels: THREE.Mesh[];
  brakeLights: THREE.Mesh[];
  headLights: THREE.Mesh[];
}

const SEDAN_COLORS = [0x1f2937, 0x7f1d1d, 0x1e3a5f, 0x9ca3af, 0x1f4e3d, 0x3f3f46];

export function buildVehicle(
  kind: VehicleKind,
  tex: ProceduralTextureLibrary,
  oncoming: boolean,
): VehicleTemplate {
  const group = new THREE.Group();
  const wheels: THREE.Mesh[] = [];
  const brakeLights: THREE.Mesh[] = [];
  const headLights: THREE.Mesh[] = [];

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.9, metalness: 0.05 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x162230, roughness: 0.14, metalness: 0.65 });
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.72, metalness: 0.2 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff0c2,
    emissiveIntensity: oncoming ? 2.6 : 1.4,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: oncoming ? 0.45 : 1.4,
  });

  const addShadow = (w: number, l: number) => {
    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 0.55, l + 0.65),
      new THREE.MeshBasicMaterial({
        map: tex.contactShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      }),
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.02;
    group.add(sh);
  };

  const addWheel = (x: number, y: number, z: number, r = 0.34, w = 0.24) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14), tireMat);
    mesh.rotation.z = Math.PI / 2;
    mesh.position.set(x, y, z);
    group.add(mesh);
    wheels.push(mesh);
  };

  let halfWidth = 0.95;
  let halfLength = 2.25;

  if (kind === 'taxi' || kind === 'sedan' || kind === 'suv') {
    const isTaxi = kind === 'taxi';
    const isSuv = kind === 'suv';
    const bodyColor = isTaxi
      ? 0xf5b800
      : SEDAN_COLORS[Math.floor(Math.random() * SEDAN_COLORS.length)];
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: bodyColor,
      metalness: isTaxi ? 0.25 : 0.55,
      roughness: isTaxi ? 0.32 : 0.28,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    });

    const w = isSuv ? 2.02 : 1.88;
    const l = isSuv ? 4.65 : 4.42;
    halfWidth = w * 0.5;
    halfLength = l * 0.5;
    addShadow(w, l);

    // Lower body
    const lower = new THREE.Mesh(new THREE.BoxGeometry(w, isSuv ? 0.88 : 0.72, l), bodyMat);
    lower.position.y = isSuv ? 0.78 : 0.66;
    lower.castShadow = true;
    lower.receiveShadow = true;
    group.add(lower);

    // Checker stripe panels on Yellow Cab
    if (isTaxi) {
      const stripMat = new THREE.MeshStandardMaterial({ map: tex.taxiChecker, roughness: 0.45 });
      const stripL = new THREE.Mesh(new THREE.PlaneGeometry(l * 0.68, 0.24), stripMat);
      stripL.position.set(-w / 2 - 0.01, 0.68, 0);
      stripL.rotation.y = -Math.PI / 2;
      group.add(stripL);
      const stripR = new THREE.Mesh(new THREE.PlaneGeometry(l * 0.68, 0.24), stripMat);
      stripR.position.set(w / 2 + 0.01, 0.68, 0);
      stripR.rotation.y = Math.PI / 2;
      group.add(stripR);
    }

    // Cabin
    const cabH = isSuv ? 0.72 : 0.58;
    const cabL = isSuv ? 3.05 : 2.35;
    const cabZ = isSuv ? 0.25 : 0.12;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(w - 0.22, cabH, cabL), bodyMat);
    cabin.position.set(0, (isSuv ? 1.22 : 1.02) + cabH * 0.5, cabZ);
    cabin.castShadow = true;
    group.add(cabin);

    // Tinted glass wrap
    const glassWrap = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.16, cabH - 0.16, cabL - 0.14),
      glassMat,
    );
    glassWrap.position.copy(cabin.position);
    glassWrap.position.y -= 0.02;
    group.add(glassWrap);

    // Iconic glowing NYC Taxi roof sign
    if (isTaxi) {
      const medallion = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.22, 0.26),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xffe48f,
          emissiveIntensity: 1.5,
          roughness: 0.25,
        }),
      );
      medallion.position.set(0, cabin.position.y + cabH * 0.5 + 0.11, -0.05);
      group.add(medallion);
    }

    // Bumpers
    const fBumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.24, 0.2), bumperMat);
    fBumper.position.set(0, 0.36, -l / 2);
    group.add(fBumper);
    const rBumper = fBumper.clone();
    rBumper.position.z = l / 2;
    group.add(rBumper);

    // Headlights (-Z is front of vehicle in local space)
    [-0.64, 0.64].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.08), headMat);
      hl.position.set(x, 0.72, -l / 2 - 0.02);
      group.add(hl);
      headLights.push(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.08), tailMat);
      tl.position.set(x, 0.74, l / 2 + 0.02);
      group.add(tl);
      brakeLights.push(tl);
    });

    const wz = l * 0.31;
    const wx = w * 0.46;
    const wr = isSuv ? 0.38 : 0.34;
    addWheel(-wx, wr, -wz, wr);
    addWheel(wx, wr, -wz, wr);
    addWheel(-wx, wr, wz, wr);
    addWheel(wx, wr, wz, wr);
  } else if (kind === 'bus') {
    const w = 2.52;
    const l = 10.6;
    halfWidth = w * 0.5;
    halfLength = l * 0.5;
    addShadow(w, l);

    const busMat = new THREE.MeshStandardMaterial({ map: tex.busSide, roughness: 0.42, metalness: 0.18 });
    const topMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });
    const frontMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.45 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 2.75, l), [
      busMat,
      busMat,
      topMat,
      bumperMat,
      frontMat,
      frontMat,
    ]);
    body.position.y = 1.78;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Front windshield & amber route sign
    const ws = new THREE.Mesh(new THREE.BoxGeometry(w - 0.24, 1.12, 0.08), glassMat);
    ws.position.set(0, 2.02, -l / 2 - 0.02);
    group.add(ws);

    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(1.45, 0.26, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xf59e0b, emissiveIntensity: 1.5 }),
    );
    sign.position.set(0, 2.86, -l / 2 - 0.02);
    group.add(sign);

    // Roof AC pods
    [-2.4, 2.2].forEach((z) => {
      const ac = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 1.9), topMat);
      ac.position.set(0, 3.28, z);
      group.add(ac);
    });

    [-0.95, 0.95].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.08), headMat);
      hl.position.set(x, 0.82, -l / 2 - 0.02);
      group.add(hl);
      headLights.push(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.08), tailMat);
      tl.position.set(x, 0.92, l / 2 + 0.02);
      group.add(tl);
      brakeLights.push(tl);
    });

    addWheel(-w * 0.46, 0.48, -3.4, 0.48, 0.3);
    addWheel(w * 0.46, 0.48, -3.4, 0.48, 0.3);
    addWheel(-w * 0.46, 0.48, 3.0, 0.48, 0.34);
    addWheel(w * 0.46, 0.48, 3.0, 0.48, 0.34);
  } else if (kind === 'truck') {
    const w = 2.28;
    const l = 6.9;
    halfWidth = w * 0.5;
    halfLength = l * 0.5;
    addShadow(w, l);

    const cargoMat = new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.62, metalness: 0.12 });
    const cabMat = new THREE.MeshStandardMaterial({ color: 0x2c3a4b, roughness: 0.38, metalness: 0.45 });

    const cargo = new THREE.Mesh(new THREE.BoxGeometry(w, 2.35, 4.7), cargoMat);
    cargo.position.set(0, 1.98, 1.05);
    cargo.castShadow = true;
    cargo.receiveShadow = true;
    group.add(cargo);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, 1.82, 2.05), cabMat);
    cab.position.set(0, 1.38, -2.35);
    cab.castShadow = true;
    group.add(cab);

    const ws = new THREE.Mesh(new THREE.BoxGeometry(w - 0.32, 0.78, 0.08), glassMat);
    ws.position.set(0, 1.82, -3.38);
    group.add(ws);

    [-0.78, 0.78].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.08), headMat);
      hl.position.set(x, 0.78, -3.4);
      group.add(hl);
      headLights.push(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.08), tailMat);
      tl.position.set(x, 0.94, 3.42);
      group.add(tl);
      brakeLights.push(tl);
    });

    addWheel(-w * 0.44, 0.42, -2.25, 0.42, 0.28);
    addWheel(w * 0.44, 0.42, -2.25, 0.42, 0.28);
    addWheel(-w * 0.44, 0.42, 2.0, 0.42, 0.3);
    addWheel(w * 0.44, 0.42, 2.0, 0.42, 0.3);
  } else {
    // Construction barricade (static road hazard)
    halfWidth = 1.25;
    halfLength = 0.55;
    const plankMat = new THREE.MeshStandardMaterial({ map: tex.barricade, roughness: 0.65 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.6, metalness: 0.5 });

    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.52, 0.12), plankMat);
    plank.position.set(0, 0.82, 0);
    plank.castShadow = true;
    group.add(plank);

    [-0.95, 0.95].forEach((x) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.05, 0.65), legMat);
      leg.position.set(x, 0.52, 0);
      group.add(leg);
    });

    // Amber hazard beacon
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 0.22, 10),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 2.2,
      }),
    );
    beacon.position.set(0, 1.18, 0);
    group.add(beacon);
    brakeLights.push(beacon);
  }

  // Oncoming vehicles face +Z (towards the player)
  if (oncoming && kind !== 'barricade') {
    group.rotation.y = Math.PI;
  }

  return {
    kind,
    group,
    halfWidth,
    halfLength,
    wheels,
    brakeLights,
    headLights,
  };
}

export function buildBoostToken(): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.75,
    metalness: 0.85,
    roughness: 0.2,
  });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.11, 10, 22), goldMat);
  g.add(rim);

  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.4,
      metalness: 0.5,
      roughness: 0.15,
    }),
  );
  g.add(core);
  g.position.y = 1.15;
  return g;
}

export function buildStreetLamp(lampBulbMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.55, metalness: 0.72 });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 7.6, 8), poleMat);
  pole.position.y = 3.8;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.12), poleMat);
  arm.position.set(1.0, 7.52, 0);
  g.add(arm);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 0.28), poleMat);
  head.position.set(1.92, 7.45, 0);
  g.add(head);

  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.22), lampBulbMat);
  bulb.position.set(1.92, 7.36, 0);
  g.add(bulb);

  return g;
}

export function buildWaterTower(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b5344, roughness: 0.88 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x33373d, roughness: 0.5, metalness: 0.7 });

  const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 3.2, 12), woodMat);
  tank.position.y = 4.2;
  g.add(tank);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.82, 1.35, 12), steelMat);
  roof.position.y = 6.45;
  g.add(roof);

  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2 + Math.PI / 4;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.8, 6), steelMat);
    leg.position.set(Math.cos(angle) * 1.15, 1.4, Math.sin(angle) * 1.15);
    g.add(leg);
  }
  return g;
}

export function buildParkTree(tintHex: number): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.34, 3.4, 7),
    new THREE.MeshStandardMaterial({ color: 0x4b3b2c, roughness: 0.92 }),
  );
  trunk.position.y = 1.7;
  g.add(trunk);

  const leafMat = new THREE.MeshStandardMaterial({ color: tintHex, roughness: 0.88 });
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.85, 0), leafMat);
  c1.position.set(0, 4.4, 0);
  g.add(c1);

  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.35, 0), leafMat);
  c2.position.set(0.9, 3.7, 0.4);
  g.add(c2);

  const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 0), leafMat);
  c3.position.set(-0.8, 3.9, -0.5);
  g.add(c3);

  return g;
}
