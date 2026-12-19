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
  parkGrass: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  polSandstone: FacadeSet;
  polTerracotta: FacadeSet;
  polCream: FacadeSet;
  polOchre: FacadeSet;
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

  // Rich medium-dark asphalt with subtle warm-dust variation common on Indian avenues
  ctx.fillStyle = '#32353c';
  ctx.fillRect(0, 0, w, h);

  // Aggregate noise
  for (let i = 0; i < 18000; i++) {
    const v = 38 + Math.floor(rand() * 38);
    ctx.fillStyle = `rgba(${v},${v + 1},${v + 2},0.38)`;
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }

  // Subtle shoulder dust near curbs
  const leftDust = ctx.createLinearGradient(0, 0, 80, 0);
  leftDust.addColorStop(0, 'rgba(130,108,82,0.28)');
  leftDust.addColorStop(1, 'rgba(130,108,82,0)');
  ctx.fillStyle = leftDust;
  ctx.fillRect(0, 0, 80, h);
  const rightDust = ctx.createLinearGradient(w, 0, w - 80, 0);
  rightDust.addColorStop(0, 'rgba(130,108,82,0.28)');
  rightDust.addColorStop(1, 'rgba(130,108,82,0)');
  ctx.fillStyle = rightDust;
  ctx.fillRect(w - 80, 0, 80, h);

  // Dark tire wear paths
  [w * 0.28, w * 0.72].forEach((cx) => {
    const grad = ctx.createLinearGradient(cx - 64, 0, cx + 64, 0);
    grad.addColorStop(0, 'rgba(10,12,15,0)');
    grad.addColorStop(0.5, 'rgba(10,12,15,0.34)');
    grad.addColorStop(1, 'rgba(10,12,15,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 64, 0, 128, h);
  });

  if (withCurbs) {
    // Bold saffron & white Ahmedabad Grand Prix apex curbs
    const curbW = 34;
    const stripeH = 64;
    for (let y = 0; y < h; y += stripeH) {
      ctx.fillStyle = Math.floor(y / stripeH) % 2 === 0 ? '#ea580c' : '#f8fafc';
      ctx.fillRect(0, y, curbW, stripeH);
      ctx.fillRect(w - curbW, y, curbW, stripeH);
    }
    ctx.fillStyle = 'rgba(248,250,252,0.9)';
    ctx.fillRect(curbW + 8, 0, 8, h);
    ctx.fillRect(w - curbW - 16, 0, 8, h);
  } else {
    // Crisp solid white edge markings
    ctx.fillStyle = 'rgba(248,250,252,0.88)';
    ctx.fillRect(16, 0, 10, h);
    ctx.fillRect(w - 26, 0, 10, h);
  }

  // Crisp bold center lane dashes
  ctx.fillStyle = withCurbs ? 'rgba(254,240,138,0.92)' : 'rgba(250,204,21,0.88)';
  for (let y = 16; y < h; y += 128) {
    ctx.fillRect(w / 2 - 7, y, 14, 78);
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

function buildParkGrassCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const rand = makeRand(313);
  ctx.fillStyle = '#4e733b';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle = rand() > 0.45 ? 'rgba(98,138,66,0.34)' : 'rgba(56,82,42,0.32)';
    ctx.fillRect(rand() * 256, rand() * 256, 3, 5);
  }
  return c;
}

function buildWaterCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = makeRand(222);

  // Crisp blue river cross-section depth gradient (bright cerulean banks -> rich royal blue channel)
  const depthGrad = ctx.createLinearGradient(0, 0, 512, 0);
  depthGrad.addColorStop(0, '#38bdf8');
  depthGrad.addColorStop(0.14, '#0284c7');
  depthGrad.addColorStop(0.5, '#035388');
  depthGrad.addColorStop(0.86, '#0284c7');
  depthGrad.addColorStop(1, '#38bdf8');
  ctx.fillStyle = depthGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Soft layered organic current ribbons & sunlit caustics (tileable vertically via wrap draw)
  for (let i = 0; i < 240; i++) {
    const cx = rand() * 512;
    const cy = rand() * 512;
    const rw = 14 + rand() * 44;
    const rh = 28 + rand() * 88;
    const light = rand() > 0.48;
    const col = light ? 'rgba(186,230,253,0.16)' : 'rgba(7,34,54,0.22)';
    ctx.fillStyle = col;
    [-512, 0, 512].forEach((oy) => {
      ctx.beginPath();
      ctx.ellipse(cx, cy + oy, rw, rh, (rand() - 0.5) * 0.25, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Fine bright sun-glint crest ripples
  for (let i = 0; i < 420; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const w = 18 + rand() * 58;
    ctx.fillStyle = rand() > 0.35 ? 'rgba(224,246,255,0.22)' : 'rgba(255,232,190,0.16)';
    ctx.fillRect(x, y, w, 2.2);
  }

  // Subtle soft foam streaks hugging both river banks
  for (let side = 0; side < 2; side++) {
    const bx = side === 0 ? 0 : 492;
    for (let i = 0; i < 90; i++) {
      const y = rand() * 512;
      ctx.fillStyle = 'rgba(240,249,255,0.26)';
      ctx.beginPath();
      ctx.ellipse(bx + rand() * 20, y, 4 + rand() * 7, 12 + rand() * 22, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return c;
}

/**
 * Generates a tileable tangent-space normal map from seamless layered sine wave ripples
 * so specular sunlight glints realistically across flowing Sabarmati water.
 */
function buildWaterNormalCanvas(): HTMLCanvasElement {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const hAt = (x: number, y: number) => {
    const u = (x / size) * Math.PI * 2;
    const v = (y / size) * Math.PI * 2;
    return (
      Math.sin(u * 4 + v * 2) * 0.35 +
      Math.sin(u * 7 - v * 5) * 0.22 +
      Math.sin(u * 2 + v * 9) * 0.25 +
      Math.cos(u * 11 + v * 6) * 0.14 +
      Math.sin(u * 5 - v * 12) * 0.12
    );
  };

  const strength = 2.6;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (hAt(x + 1, y) - hAt(x - 1, y)) * strength;
      const dy = (hAt(x, y + 1) - hAt(x, y - 1)) * strength;
      const invLen = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const nx = -dx * invLen;
      const ny = -dy * invLen;
      const nz = invLen;
      const idx = (y * size + x) * 4;
      data[idx] = Math.floor((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.floor((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.floor((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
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

  // Authentic plaster/masonry grain & vertical weathering streaks
  for (let i = 0; i < 6500; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,248,236,0.06)' : 'rgba(40,26,18,0.07)';
    ctx.fillRect(rand() * w, rand() * h, 4, 4);
  }

  const cols = style === 'glass' ? 8 : 5;
  const rows = style === 'glass' ? 12 : 6;
  const cw = w / cols;
  const ch = h / rows;

  for (let r = 0; r < rows; r++) {
    // Deep cornice shadow under each floor slab
    const shadowGrad = ctx.createLinearGradient(0, r * ch, 0, r * ch + 22);
    shadowGrad.addColorStop(0, 'rgba(20,14,10,0.34)');
    shadowGrad.addColorStop(1, 'rgba(20,14,10,0)');
    ctx.fillStyle = shadowGrad;
    ctx.fillRect(0, r * ch, w, 22);

    ctx.fillStyle = trimHex;
    ctx.fillRect(0, r * ch, w, style === 'glass' ? 6 : 11);

    for (let col = 0; col < cols; col++) {
      const px = col * cw + (style === 'glass' ? 4 : 15);
      const py = r * ch + (style === 'glass' ? 9 : 21);
      const pw = cw - (style === 'glass' ? 8 : 30);
      const ph = ch - (style === 'glass' ? 12 : 34);

      if (style === 'glass') {
        const gGrad = ctx.createLinearGradient(px, py, px + pw, py + ph);
        gGrad.addColorStop(0, rand() > 0.5 ? '#5b8fb2' : '#3d6382');
        gGrad.addColorStop(0.55, '#253c52');
        gGrad.addColorStop(1, '#1c2f42');
        ctx.fillStyle = gGrad;
        ctx.fillRect(px, py, pw, ph);
        // Diagonal sky reflection highlight
        ctx.fillStyle = 'rgba(224,244,255,0.18)';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + pw * 0.65, py);
        ctx.lineTo(px, py + ph * 0.65);
        ctx.closePath();
        ctx.fill();
        // Aluminum mullion
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2;
        ctx.strokeRect(px, py, pw, ph);
      } else {
        // Projecting concrete/stone sunshade (chajja) drop shadow
        ctx.fillStyle = 'rgba(28,18,12,0.32)';
        ctx.fillRect(px - 5, py + 4, pw + 10, 12);

        // Carved sandstone/wood outer surround
        ctx.fillStyle = '#e6d5be';
        ctx.fillRect(px - 4, py - 4, pw + 8, ph + 8);
        ctx.fillStyle = '#472d1c';
        ctx.fillRect(px - 1, py - 1, pw + 2, ph + 2);

        // Deep interior glass recess with subtle reflection
        const winGrad = ctx.createLinearGradient(px, py, px, py + ph);
        winGrad.addColorStop(0, '#18202c');
        winGrad.addColorStop(1, '#2b323d');
        ctx.fillStyle = winGrad;
        ctx.fillRect(px, py, pw, ph);

        // Wooden Gujarati Pol shutter/grille crossbars
        ctx.fillStyle = style === 'sandstone' ? '#7c4d2e' : '#3a5a52';
        ctx.fillRect(px + pw / 2 - 2, py, 4, ph);
        ctx.fillRect(px, py + ph * 0.45 - 2, pw, 4);

        // Subtle interior curtain/blind hint for lived-in realism
        if (rand() < 0.35) {
          ctx.fillStyle = 'rgba(244,228,198,0.22)';
          ctx.fillRect(px + 2, py + 2, pw * 0.35, ph - 4);
        }

        // Window sill ledge
        ctx.fillStyle = trimHex;
        ctx.fillRect(px - 7, py + ph, pw + 14, 6);

        // Occasional exterior AC condenser unit
        if (rand() < 0.24) {
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(px + pw - 16, py + ph - 14, 18, 12);
          ctx.fillStyle = '#475569';
          ctx.fillRect(px + pw - 14, py + ph - 12, 9, 8);
        }
      }

      if (rand() < (style === 'glass' ? 0.36 : 0.42)) {
        ectx.fillStyle = style === 'glass' ? '#ffe9be' : '#ffc973';
        ectx.fillRect(px + 2, py + 2, pw - 4, ph - 4);
      }
    }
  }

  return {
    map: finalizeTexture(a, anisotropy, true, 1, 1),
    emissiveMap: finalizeTexture(e, anisotropy, true, 1, 1),
    roughness: style === 'glass' ? 0.24 : 0.86,
    metalness: style === 'glass' ? 0.72 : 0.04,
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

  // Soft wispy atmospheric clouds (warm-tinted golden hour, crisp white daytime, muted slate night)
  const rand = makeRand(palette.skyHorizon === '#f4a964' ? 501 : palette.skyTop === '#0f172a' ? 707 : 606);
  const isNight = palette.fogColor < 0x202030;
  const cloudColor = isNight
    ? 'rgba(148,163,184,0.08)'
    : palette.skyHorizon === '#f4a964'
      ? 'rgba(255,214,170,0.28)'
      : 'rgba(255,255,255,0.32)';
  ctx.fillStyle = cloudColor;
  for (let i = 0; i < 24; i++) {
    const cx = rand() * 512;
    const cy = 48 + rand() * 98;
    const rw = 26 + rand() * 58;
    const rh = 6 + rand() * 14;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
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
  const parkGrass = finalizeTexture(buildParkGrassCanvas(), anisotropy, true, 3, 18);
  const water = finalizeTexture(buildWaterCanvas(), anisotropy, true, 1, 10);
  water.wrapS = THREE.ClampToEdgeWrapping;
  water.wrapT = THREE.RepeatWrapping;

  const waterNormal = finalizeTexture(buildWaterNormalCanvas(), anisotropy, false, 4, 16);
  waterNormal.wrapS = THREE.RepeatWrapping;
  waterNormal.wrapT = THREE.RepeatWrapping;

  const polSandstone = buildPolFacade('#d4b48c', '#b38b62', 'sandstone', anisotropy, 11);
  const polTerracotta = buildPolFacade('#c87654', '#9e5338', 'terracotta', anisotropy, 22);
  const polCream = buildPolFacade('#e8dcc6', '#c2a684', 'sandstone', anisotropy, 44);
  const polOchre = buildPolFacade('#d9a45b', '#a87433', 'terracotta', anisotropy, 55);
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
    parkGrass,
    water,
    waterNormal,
    polSandstone,
    polTerracotta,
    polCream,
    polOchre,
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
      parkGrass.dispose();
      water.dispose();
      waterNormal.dispose();
      [polSandstone, polTerracotta, polCream, polOchre, modernGlass].forEach((f) => {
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
