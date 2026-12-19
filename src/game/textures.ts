import * as THREE from 'three';
import type { ShopBrand, TimePalette } from './types';

export interface FacadeSet {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  roughness: number;
  metalness: number;
}

export interface ProceduralTextureLibrary {
  roadRace: THREE.CanvasTexture;
  roadCity: THREE.CanvasTexture;
  promenade: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  polSandstone: FacadeSet;
  polTerracotta: FacadeSet;
  modernGlass: FacadeSet;
  shopSigns: Map<string, THREE.CanvasTexture>;
  shopAwnings: Map<string, THREE.CanvasTexture>;
  foodCounter: THREE.CanvasTexture;
  brtsBusSide: THREE.CanvasTexture;
  startFinishBanner: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor = true,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(anisotropy, 8);
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX > 1 || repeatY > 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function makeRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildRoadCanvas(withCurbs: boolean): HTMLCanvasElement {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rand = makeRand(withCurbs ? 4411 : 8822);

  ctx.fillStyle = '#363940';
  ctx.fillRect(0, 0, w, h);

  // Subtle weathered asphalt aggregate
  for (let i = 0; i < 12000; i++) {
    const v = 42 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgba(${v},${v + 1},${v + 3},0.35)`;
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }

  // Subtle tire lanes
  [w * 0.28, w * 0.72].forEach((cx) => {
    const grad = ctx.createLinearGradient(cx - 56, 0, cx + 56, 0);
    grad.addColorStop(0, 'rgba(15,17,20,0)');
    grad.addColorStop(0.5, 'rgba(15,17,20,0.22)');
    grad.addColorStop(1, 'rgba(15,17,20,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 56, 0, 112, h);
  });

  if (withCurbs) {
    // Festive Ahmedabad saffron & white racing apex curbs
    const curbW = 28;
    const stripeH = 64;
    for (let y = 0; y < h; y += stripeH) {
      ctx.fillStyle = Math.floor(y / stripeH) % 2 === 0 ? '#ea580c' : '#f8fafc';
      ctx.fillRect(0, y, curbW, stripeH);
      ctx.fillRect(w - curbW, y, curbW, stripeH);
    }
    ctx.fillStyle = 'rgba(248,250,252,0.75)';
    ctx.fillRect(curbW + 6, 0, 6, h);
    ctx.fillRect(w - curbW - 12, 0, 6, h);
  } else {
    ctx.fillStyle = 'rgba(248,250,252,0.78)';
    ctx.fillRect(14, 0, 7, h);
    ctx.fillRect(w - 21, 0, 7, h);
  }

  // Center dashed line
  ctx.fillStyle = withCurbs ? 'rgba(254,240,138,0.85)' : 'rgba(248,250,252,0.82)';
  for (let y = 20; y < h; y += 128) {
    ctx.fillRect(w / 2 - 5, y, 10, 72);
  }

  return c;
}

function buildPromenadeCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = makeRand(919);

  // Warm Sabarmati Riverfront sandstone/terracotta pavers
  ctx.fillStyle = '#c2a68a';
  ctx.fillRect(0, 0, 512, 512);

  const cell = 64;
  for (let y = 0; y < 512; y += cell) {
    for (let x = 0; x < 512; x += cell) {
      const warm = (x / cell + y / cell) % 2 === 0;
      ctx.fillStyle = warm ? '#cbb196' : '#ba9c80';
      ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
      if (rand() < 0.25) {
        ctx.fillStyle = 'rgba(180,83,9,0.12)';
        ctx.fillRect(x + 4, y + 4, cell - 8, cell - 8);
      }
    }
  }
  return c;
}

function buildWaterCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = makeRand(222);

  ctx.fillStyle = '#1b6d91';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 420; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const len = 24 + rand() * 75;
    ctx.fillStyle = rand() > 0.45 ? 'rgba(220,244,255,0.22)' : 'rgba(12,50,74,0.28)';
    ctx.fillRect(x, y, 3, len);
  }
  return c;
}

function buildPolFacade(
  baseHex: string,
  trimHex: string,
  style: 'sandstone' | 'terracotta' | 'glass',
  anisotropy: number,
  seed: number,
): FacadeSet {
  const w = 512;
  const h = 512;
  const a = document.createElement('canvas');
  a.width = w;
  a.height = h;
  const ctx = a.getContext('2d')!;

  const e = document.createElement('canvas');
  e.width = w;
  e.height = h;
  const ectx = e.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  const rand = makeRand(seed);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  const cols = style === 'glass' ? 8 : 5;
  const rows = style === 'glass' ? 12 : 6;
  const cw = w / cols;
  const ch = h / rows;

  for (let r = 0; r < rows; r++) {
    // Traditional horizontal carved cornice bands on Pol houses
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, r * ch, w, style === 'glass' ? 6 : 12);

    for (let col = 0; col < cols; col++) {
      const px = col * cw + (style === 'glass' ? 5 : 16);
      const py = r * ch + (style === 'glass' ? 10 : 22);
      const pw = cw - (style === 'glass' ? 10 : 32);
      const ph = ch - (style === 'glass' ? 14 : 34);

      if (style === 'glass') {
        ctx.fillStyle = rand() > 0.5 ? '#4c799b' : '#2d4e6b';
        ctx.fillRect(px, py, pw, ph);
        ctx.fillStyle = 'rgba(220,242,255,0.14)';
        ctx.fillRect(px, py, pw * 0.35, ph);
      } else {
        // Arched wooden Pol window frame
        ctx.fillStyle = '#3b2418';
        ctx.fillRect(px - 3, py - 3, pw + 6, ph + 6);
        ctx.fillStyle = '#251a14';
        ctx.fillRect(px, py, pw, ph);
        // Wooden lattice bars
        ctx.fillStyle = '#6c4228';
        ctx.fillRect(px + pw / 2 - 2, py, 4, ph);
        ctx.fillRect(px, py + ph / 2 - 2, pw, 4);
      }

      if (rand() < (style === 'glass' ? 0.35 : 0.45)) {
        ectx.fillStyle = style === 'glass' ? '#ffe7b8' : '#ffc973';
        ectx.fillRect(px + 2, py + 2, pw - 4, ph - 4);
      }
    }
  }

  return {
    map: finalizeTexture(a, anisotropy, true, 1, 1),
    emissiveMap: finalizeTexture(e, anisotropy, true, 1, 1),
    roughness: style === 'glass' ? 0.25 : 0.85,
    metalness: style === 'glass' ? 0.68 : 0.04,
  };
}

function buildShopSign(brand: ShopBrand, anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = brand.bg;
  ctx.fillRect(0, 0, 512, 160);

  // Festive double border
  ctx.strokeStyle = brand.accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, 472, 120);

  // Drawn jalebi spiral icon badge on left & right sides
  const drawJalebi = (cx: number, cy: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let t = 0; t < Math.PI * 5; t += 0.2) {
      const r = t * 1.45;
      const x = Math.cos(t) * r;
      const y = Math.sin(t) * r;
      if (t === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  };
  drawJalebi(56, 80);
  drawJalebi(456, 80);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(brand.title, 256, 66);

  ctx.fillStyle = brand.accent;
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(brand.sub, 256, 112);

  return finalizeTexture(c, anisotropy, true);
}

function buildAwningTexture(aColor: string, bColor: string, anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const stripeW = 32;
  for (let x = 0; x < 256; x += stripeW) {
    ctx.fillStyle = (x / stripeW) % 2 === 0 ? aColor : bColor;
    ctx.fillRect(x, 0, stripeW, 128);
  }
  return finalizeTexture(c, anisotropy, true);
}

/**
 * Hand-painted authentic Ahmedabad street food display counter showing trays of
 * bright orange jalebi swirls, golden fafda strips, and green chili / chutney bowls!
 */
function buildFoodCounterTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Warm illuminated interior glass showcase background
  ctx.fillStyle = '#451a03';
  ctx.fillRect(0, 0, 512, 256);

  // Steel shelf counter top
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 148, 512, 108);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 148, 512, 12);

  // Tray 1: Bright orange Jalebi spirals
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(28, 72, 198, 80);
  ctx.fillStyle = '#f97316';
  for (let j = 0; j < 10; j++) {
    const cx = 54 + (j % 5) * 36;
    const cy = 96 + Math.floor(j / 5) * 32;
    ctx.strokeStyle = j % 2 === 0 ? '#fb923c' : '#ea580c';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Tray 2: Golden crispy Fafda strips + green chutney bowl
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(262, 72, 222, 80);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#eab308' : '#facc15';
    ctx.fillRect(276 + i * 24, 86 + (i % 2) * 8, 16, 54);
  }

  // Steel chutney & papaya sambharo bowls on top edge
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(246, 136, 14, 0, Math.PI * 2);
  ctx.fill();

  // Warm front signage stripe on steel counter
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(0, 180, 512, 54);
  ctx.fillStyle = '#fef9c3';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GARAM JALEBI  ·  FAFDA  ·  CHAI', 256, 207);

  return finalizeTexture(c, anisotropy, true);
}

function buildBrtsBusCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 192);

  // Iconic Ahmedabad Janmarg saffron & red stripe
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(0, 122, 512, 26);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 148, 512, 14);
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 166, 512, 26);

  ctx.fillStyle = '#1e293b';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(18 + i * 79, 24, 68, 86);
  }
  return c;
}

function buildStartFinishBannerCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  // Checkered sides
  const sz = 24;
  for (let y = 0; y < 128; y += sz) {
    for (let x = 0; x < 72; x += sz) {
      ctx.fillStyle = (x / sz + y / sz) % 2 === 0 ? '#ffffff' : '#0f172a';
      ctx.fillRect(x, y, sz, sz);
      ctx.fillRect(512 - 72 + x, y, sz, sz);
    }
  }
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(72, 0, 368, 128);
  ctx.fillStyle = '#fef9c3';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SABARMATI GP', 256, 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('AHMEDABAD RIVERFRONT', 256, 88);
  return c;
}

function buildContactShadowCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0,0,0,0.65)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return c;
}

export function createSkyTexture(palette: TimePalette): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, palette.skyTop);
  grad.addColorStop(0.55, palette.skyMid);
  grad.addColorStop(0.84, palette.skyHorizon);
  grad.addColorStop(1, palette.skyHorizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  if (palette.skyHorizon === '#f4a964') {
    const sg = ctx.createRadialGradient(256, 172, 6, 256, 172, 105);
    sg.addColorStop(0, 'rgba(255,244,205,0.92)');
    sg.addColorStop(0.4, 'rgba(255,180,96,0.38)');
    sg.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(140, 62, 232, 220);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextureLibrary(
  anisotropy: number,
  shops: ShopBrand[],
): ProceduralTextureLibrary {
  const roadRace = finalizeTexture(buildRoadCanvas(true), anisotropy, true, 1, 1);
  roadRace.wrapS = THREE.RepeatWrapping;
  roadRace.wrapT = THREE.RepeatWrapping;

  const roadCity = finalizeTexture(buildRoadCanvas(false), anisotropy, true, 1, 1);
  roadCity.wrapS = THREE.RepeatWrapping;
  roadCity.wrapT = THREE.RepeatWrapping;

  const promenade = finalizeTexture(buildPromenadeCanvas(), anisotropy, true, 4, 4);
  const water = finalizeTexture(buildWaterCanvas(), anisotropy, true, 6, 14);
  water.wrapS = THREE.RepeatWrapping;
  water.wrapT = THREE.RepeatWrapping;

  const polSandstone = buildPolFacade('#d4b48c', '#b38b62', 'sandstone', anisotropy, 11);
  const polTerracotta = buildPolFacade('#c87654', '#9e5338', 'terracotta', anisotropy, 22);
  const modernGlass = buildPolFacade('#6e8ea8', '#334155', 'glass', anisotropy, 33);

  const shopSigns = new Map<string, THREE.CanvasTexture>();
  const shopAwnings = new Map<string, THREE.CanvasTexture>();
  shops.forEach((s) => {
    shopSigns.set(s.id, buildShopSign(s, anisotropy));
    shopAwnings.set(s.id, buildAwningTexture(s.awningA, s.awningB, anisotropy));
  });

  const foodCounter = buildFoodCounterTexture(anisotropy);
  const brtsBusSide = finalizeTexture(buildBrtsBusCanvas(), anisotropy, true);
  const startFinishBanner = finalizeTexture(buildStartFinishBannerCanvas(), anisotropy, true);
  const contactShadow = finalizeTexture(buildContactShadowCanvas(), 1, true);

  return {
    roadRace,
    roadCity,
    promenade,
    water,
    polSandstone,
    polTerracotta,
    modernGlass,
    shopSigns,
    shopAwnings,
    foodCounter,
    brtsBusSide,
    startFinishBanner,
    contactShadow,
    dispose() {
      roadRace.dispose();
      roadCity.dispose();
      promenade.dispose();
      water.dispose();
      [polSandstone, polTerracotta, modernGlass].forEach((f) => {
        f.map.dispose();
        f.emissiveMap.dispose();
      });
      shopSigns.forEach((t) => t.dispose());
      shopAwnings.forEach((t) => t.dispose());
      foodCounter.dispose();
      brtsBusSide.dispose();
      startFinishBanner.dispose();
      contactShadow.dispose();
    },
  };
}
