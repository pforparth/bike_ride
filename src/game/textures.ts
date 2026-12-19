import * as THREE from 'three';
import type { TimePalette } from './types';

export interface FacadeSet {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  roughness: number;
  metalness: number;
}

export interface ProceduralTextureLibrary {
  roadTwoWay: THREE.CanvasTexture;
  roadOneWay: THREE.CanvasTexture;
  sidewalk: THREE.CanvasTexture;
  facades: {
    artDeco: FacadeSet;
    glass: FacadeSet;
    granite: FacadeSet;
    brick: FacadeSet;
  };
  billboards: THREE.CanvasTexture[];
  taxiChecker: THREE.CanvasTexture;
  busSide: THREE.CanvasTexture;
  barricade: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  steamPuff: THREE.CanvasTexture;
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

function makeSeededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildRoadCanvas(isTwoWay: boolean): HTMLCanvasElement {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRand(isTwoWay ? 104729 : 33211);

  // Base asphalt
  ctx.fillStyle = '#31353d';
  ctx.fillRect(0, 0, w, h);

  // Aggregate noise
  for (let i = 0; i < 24000; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const v = 38 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle vertical tire wear paths in each of the 4 lanes
  // Total road width is 16.4m, lane centers at -5.55, -1.85, +1.85, +5.55
  const laneOffsets = [-5.55, -1.85, 1.85, 5.55].map((m) => (m / 16.4 + 0.5) * w);
  laneOffsets.forEach((cx) => {
    const trackOffsets = [-42, 42];
    trackOffsets.forEach((dx) => {
      const grad = ctx.createLinearGradient(cx + dx - 28, 0, cx + dx + 28, 0);
      grad.addColorStop(0, 'rgba(18,20,24,0)');
      grad.addColorStop(0.5, 'rgba(18,20,24,0.28)');
      grad.addColorStop(1, 'rgba(18,20,24,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(cx + dx - 28, 0, 56, h);
    });
  });

  // Subtle painted green NYC bike lane buffer near right & left edges
  ctx.fillStyle = 'rgba(29, 108, 72, 0.36)';
  ctx.fillRect(10, 0, 26, h);
  ctx.fillRect(w - 36, 0, 26, h);

  // Solid crisp white outer edge lines
  ctx.fillStyle = 'rgba(232, 236, 240, 0.85)';
  ctx.fillRect(38, 0, 9, h);
  ctx.fillRect(w - 47, 0, 9, h);

  // Lane divider positions between lanes (in normalized road coords)
  const dividers = [-3.7, 0, 3.7].map((m) => (m / 16.4 + 0.5) * w);

  // Dashed lane lines
  const drawDash = (x: number, color: string, widthPx: number) => {
    ctx.fillStyle = color;
    const dashLen = 84;
    const gap = 86;
    for (let y = 30; y < h; y += dashLen + gap) {
      ctx.fillRect(x - widthPx / 2, y, widthPx, Math.min(dashLen, h - y));
    }
  };

  drawDash(dividers[0], 'rgba(236,240,245,0.82)', 10);
  drawDash(dividers[2], 'rgba(236,240,245,0.82)', 10);

  if (isTwoWay) {
    // Double yellow Manhattan median
    ctx.fillStyle = '#eab308';
    ctx.fillRect(dividers[1] - 13, 0, 9, h);
    ctx.fillRect(dividers[1] + 4, 0, 9, h);
  } else {
    drawDash(dividers[1], 'rgba(236,240,245,0.82)', 10);
  }

  // Subtle manhole covers
  const manholes = [
    [laneOffsets[1] - 18, 280],
    [laneOffsets[2] + 22, 680],
  ];
  manholes.forEach(([mx, my]) => {
    ctx.beginPath();
    ctx.arc(mx, my, 20, 0, Math.PI * 2);
    ctx.fillStyle = '#24272d';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#484d56';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(mx, my, 13, 0, Math.PI * 2);
    ctx.strokeStyle = '#383d46';
    ctx.stroke();
  });

  // Crosswalk stripes at bottom seam (representing NYC intersections)
  ctx.fillStyle = 'rgba(232, 236, 240, 0.72)';
  const stripeCount = 12;
  const startX = 68;
  const endX = w - 68;
  const step = (endX - startX) / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillRect(startX + i * step + 6, h - 78, step - 18, 66);
  }
  // Stop bar before crosswalk on same-direction side
  ctx.fillStyle = 'rgba(238, 242, 246, 0.78)';
  if (isTwoWay) {
    ctx.fillRect(dividers[1] + 18, h - 106, w - dividers[1] - 72, 12);
    ctx.fillRect(54, 16, dividers[1] - 72, 12);
  } else {
    ctx.fillRect(54, h - 106, w - 108, 12);
  }

  return canvas;
}

function buildSidewalkCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = makeSeededRand(777);

  ctx.fillStyle = '#8b8d91';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const v = 122 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgba(${v},${v - 1},${v - 2},0.28)`;
    ctx.fillRect(rand() * 512, rand() * 512, 3, 3);
  }

  ctx.strokeStyle = 'rgba(52,55,60,0.45)';
  ctx.lineWidth = 4;
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  return canvas;
}

function buildFacade(
  style: 'artDeco' | 'glass' | 'granite' | 'brick',
  anisotropy: number,
  seed: number,
): FacadeSet {
  const w = 512;
  const h = 512;
  const albedo = document.createElement('canvas');
  albedo.width = w;
  albedo.height = h;
  const ctx = albedo.getContext('2d')!;

  const emis = document.createElement('canvas');
  emis.width = w;
  emis.height = h;
  const ectx = emis.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  const rand = makeSeededRand(seed);

  if (style === 'glass') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#4f6d88');
    grad.addColorStop(1, '#2b3e52');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const cols = 8;
    const rows = 14;
    const cw = w / cols;
    const ch = h / rows;

    for (let r = 0; r < rows; r++) {
      const litFloor = rand() < 0.42;
      for (let c = 0; c < cols; c++) {
        const px = c * cw + 4;
        const py = r * ch + 4;
        const pw = cw - 8;
        const ph = ch - 8;
        const tone = rand();
        ctx.fillStyle = tone > 0.5 ? '#5d83a6' : '#3a556e';
        ctx.fillRect(px, py, pw, ph);

        // Glass mullion glint
        ctx.fillStyle = 'rgba(200,228,255,0.16)';
        ctx.fillRect(px, py, pw * 0.35, ph);

        const isLit = litFloor ? rand() < 0.72 : rand() < 0.14;
        if (isLit) {
          const warm = rand() < 0.55;
          ectx.fillStyle = warm ? '#ffe0a8' : '#b8e0ff';
          ectx.fillRect(px + 2, py + 2, pw - 4, ph - 4);
        }
      }
      // Horizontal floor spandrel
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(0, r * ch, w, 5);
    }
    return {
      map: finalizeTexture(albedo, anisotropy, true, 1, 2),
      emissiveMap: finalizeTexture(emis, anisotropy, true, 1, 2),
      roughness: 0.25,
      metalness: 0.72,
    };
  }

  if (style === 'artDeco') {
    ctx.fillStyle = '#b9ab97';
    ctx.fillRect(0, 0, w, h);

    // Limestone horizontal banding
    for (let i = 0; i < h; i += 32) {
      ctx.fillStyle = i % 64 === 0 ? 'rgba(90,80,68,0.14)' : 'rgba(255,245,230,0.08)';
      ctx.fillRect(0, i, w, 3);
    }

    const cols = 6;
    const rows = 10;
    const cw = w / cols;
    const ch = h / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = c * cw + 14;
        const py = r * ch + 9;
        const pw = cw - 28;
        const ph = ch - 18;
        ctx.fillStyle = '#333742';
        ctx.fillRect(px, py, pw, ph);
        ctx.strokeStyle = '#8b7d6b';
        ctx.lineWidth = 3;
        ctx.strokeRect(px, py, pw, ph);

        if (rand() < 0.36) {
          ectx.fillStyle = rand() < 0.8 ? '#ffd38a' : '#fff0cc';
          ectx.fillRect(px + 2, py + 2, pw - 4, ph - 4);
        }
      }
    }

    // Vertical Art Deco pilasters
    ctx.fillStyle = '#cfc2ae';
    for (let c = 0; c <= cols; c++) {
      ctx.fillRect(c * cw - 5, 0, 10, h);
    }

    return {
      map: finalizeTexture(albedo, anisotropy, true, 1, 2),
      emissiveMap: finalizeTexture(emis, anisotropy, true, 1, 2),
      roughness: 0.78,
      metalness: 0.08,
    };
  }

  if (style === 'granite') {
    ctx.fillStyle = '#6c727d';
    ctx.fillRect(0, 0, w, h);

    const cols = 8;
    const rows = 12;
    const cw = w / cols;
    const ch = h / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = c * cw + 8;
        const py = r * ch + 8;
        const pw = cw - 16;
        const ph = ch - 16;
        ctx.fillStyle = '#252c36';
        ctx.fillRect(px, py, pw, ph);

        if (rand() < 0.38) {
          ectx.fillStyle = rand() < 0.6 ? '#ffe2b0' : '#d0e4ff';
          ectx.fillRect(px + 2, py + 2, pw - 4, ph - 4);
        }
      }
    }

    return {
      map: finalizeTexture(albedo, anisotropy, true, 1, 2),
      emissiveMap: finalizeTexture(emis, anisotropy, true, 1, 2),
      roughness: 0.65,
      metalness: 0.25,
    };
  }

  // SoHo classic brick with cast-iron cornice & subtle fire escape diagonal lines
  ctx.fillStyle = '#7c4134';
  ctx.fillRect(0, 0, w, h);

  // Subtle brick mortar lines
  ctx.fillStyle = 'rgba(42,20,16,0.28)';
  for (let y = 0; y < h; y += 16) {
    ctx.fillRect(0, y, w, 2);
  }
  const cols = 6;
  const rows = 8;
  const cw = w / cols;
  const ch = h / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const px = c * cw + 14;
      const py = r * ch + 10;
      const pw = cw - 28;
      const ph = ch - 20;

      // Stone lintel & sill
      ctx.fillStyle = '#a3998f';
      ctx.fillRect(px - 3, py - 5, pw + 6, 5);
      ctx.fillRect(px - 3, py + ph, pw + 6, 4);

      ctx.fillStyle = '#262328';
      ctx.fillRect(px, py, pw, ph);

      // Window frame cross
      ctx.fillStyle = '#5c534c';
      ctx.fillRect(px, py + ph * 0.5 - 1, pw, 2);

      if (rand() < 0.42) {
        ectx.fillStyle = rand() < 0.85 ? '#ffca78' : '#ffe8b8';
        ectx.fillRect(px + 2, py + 2, pw - 4, ph - 4);
      }
    }
  }

  // Iron fire-escape hint along middle columns
  ctx.strokeStyle = 'rgba(20, 22, 26, 0.72)';
  ctx.lineWidth = 4;
  for (let r = 0; r < rows; r++) {
    const y = r * ch + ch - 12;
    ctx.strokeRect(cw * 2 - 4, y - 16, cw * 2 + 8, 16);
    if (r < rows - 1) {
      ctx.beginPath();
      ctx.moveTo(cw * 2 + 10, y);
      ctx.lineTo(cw * 3 - 10, y + ch);
      ctx.stroke();
    }
  }

  return {
    map: finalizeTexture(albedo, anisotropy, true, 1, 1),
    emissiveMap: finalizeTexture(emis, anisotropy, true, 1, 1),
    roughness: 0.86,
    metalness: 0.04,
  };
}

function buildBillboards(anisotropy: number): THREE.CanvasTexture[] {
  const designs = [
    { bg: '#b91c1c', accent: '#fbbf24', title: 'BROADWAY', sub: 'EVENING SHOWS · 42ND ST' },
    { bg: '#0f172a', accent: '#38bdf8', title: 'HUDSON JAZZ', sub: 'LIVE QUARTET NIGHTLY' },
    { bg: '#d97706', accent: '#fef3c7', title: 'EAST ROAST', sub: 'ESPRESSO & BAKERY' },
    { bg: '#1e3a8a', accent: '#f8fafc', title: '5TH AVENUE', sub: 'AUTUMN COLLECTION' },
    { bg: '#111827', accent: '#f59e0b', title: 'SKYLINE RUN', sub: 'MANHATTAN NIGHT 10K' },
    { bg: '#065f46', accent: '#ecfdf5', title: 'PARK MARKET', sub: 'FRESH ROASTED DAILY' },
  ];

  return designs.map((d) => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = d.bg;
    ctx.fillRect(0, 0, 512, 256);

    // Graphic stripe motif
    ctx.fillStyle = d.accent;
    ctx.globalAlpha = 0.22;
    ctx.fillRect(0, 0, 128, 256);
    ctx.beginPath();
    ctx.arc(460, 50, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Border frame
    ctx.strokeStyle = d.accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, 484, 228);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 58px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(d.title, 256, 112);

    ctx.fillStyle = d.accent;
    ctx.font = '600 22px sans-serif';
    ctx.fillText(d.sub, 256, 174);

    return finalizeTexture(c, anisotropy, true);
  });
}

function buildTaxiCheckerCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f5b800';
  ctx.fillRect(0, 0, 256, 64);

  const size = 16;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 16; col++) {
      const dark = (row + col) % 2 === 0;
      ctx.fillStyle = dark ? '#111111' : '#ffffff';
      ctx.fillRect(col * size, 16 + row * size, size, size);
    }
  }
  return c;
}

function buildBusSideCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e8edf2';
  ctx.fillRect(0, 0, 512, 192);

  // Iconic blue MTA-inspired stripe
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 128, 512, 26);

  // Dark lower skirt
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 166, 512, 26);

  // Tinted passenger windows
  ctx.fillStyle = '#182230';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(18 + i * 79, 24, 68, 86);
  }
  return c;
}

function buildBarricadeCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);

  ctx.fillStyle = '#ea580c';
  for (let x = -64; x < 320; x += 56) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 28, 0);
    ctx.lineTo(x + 28 + 32, 64);
    ctx.lineTo(x + 32, 64);
    ctx.closePath();
    ctx.fill();
  }
  return c;
}

function buildRadialCanvas(size: number, innerColor: string, outerColor: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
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

  // Subtle sun disc glow for golden hour
  if (palette.skyHorizon === '#e99e63') {
    const sg = ctx.createRadialGradient(256, 175, 4, 256, 175, 95);
    sg.addColorStop(0, 'rgba(255, 240, 200, 0.92)');
    sg.addColorStop(0.35, 'rgba(255, 185, 105, 0.42)');
    sg.addColorStop(1, 'rgba(255, 150, 75, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(140, 70, 232, 210);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextureLibrary(anisotropy: number): ProceduralTextureLibrary {
  const roadTwoWay = finalizeTexture(buildRoadCanvas(true), anisotropy, true);
  const roadOneWay = finalizeTexture(buildRoadCanvas(false), anisotropy, true);
  const sidewalk = finalizeTexture(buildSidewalkCanvas(), anisotropy, true, 1, 8);
  const facades = {
    artDeco: buildFacade('artDeco', anisotropy, 101),
    glass: buildFacade('glass', anisotropy, 202),
    granite: buildFacade('granite', anisotropy, 303),
    brick: buildFacade('brick', anisotropy, 404),
  };
  const billboards = buildBillboards(anisotropy);
  const taxiChecker = finalizeTexture(buildTaxiCheckerCanvas(), anisotropy, true);
  const busSide = finalizeTexture(buildBusSideCanvas(), anisotropy, true);
  const barricade = finalizeTexture(buildBarricadeCanvas(), anisotropy, true);
  const contactShadow = finalizeTexture(
    buildRadialCanvas(128, 'rgba(0,0,0,0.62)', 'rgba(0,0,0,0)'),
    1,
    true,
  );
  const steamPuff = finalizeTexture(
    buildRadialCanvas(128, 'rgba(235,240,248,0.65)', 'rgba(235,240,248,0)'),
    1,
    true,
  );

  return {
    roadTwoWay,
    roadOneWay,
    sidewalk,
    facades,
    billboards,
    taxiChecker,
    busSide,
    barricade,
    contactShadow,
    steamPuff,
    dispose() {
      roadTwoWay.dispose();
      roadOneWay.dispose();
      sidewalk.dispose();
      Object.values(facades).forEach((f) => {
        f.map.dispose();
        f.emissiveMap.dispose();
      });
      billboards.forEach((b) => b.dispose());
      taxiChecker.dispose();
      busSide.dispose();
      barricade.dispose();
      contactShadow.dispose();
      steamPuff.dispose();
    },
  };
}
