import * as THREE from 'three';

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export interface TextureLibrary {
  grassMap: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  grassNormal: THREE.CanvasTexture;
  roadMap: THREE.CanvasTexture;
  roadBump: THREE.CanvasTexture;
  roadNormal: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  brickMap: THREE.CanvasTexture;
  brickBump: THREE.CanvasTexture;
  brickNormal: THREE.CanvasTexture;
  brickRoughness: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  barkNormal: THREE.CanvasTexture;
  tinRoofMap: THREE.CanvasTexture;
  facadeCream: THREE.CanvasTexture;
  facadeTerracotta: THREE.CanvasTexture;
  facadeMint: THREE.CanvasTexture;
  facadeBlue: THREE.CanvasTexture;
  soilMap: THREE.CanvasTexture;
  shadowDisc: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Converts a grayscale height canvas into a true tangent-space RGB Normal Map
 * using Sobel gradients (stored in linear NoColorSpace).
 */
function heightCanvasToNormalMap(
  srcCanvas: HTMLCanvasElement,
  strength = 2.4,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const sctx = srcCanvas.getContext('2d', { willReadFrequently: true })!;
  const src = sctx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const octx = outCanvas.getContext('2d')!;
  const out = octx.createImageData(w, h);

  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      out.data[idx] = Math.round(((-dx * invLen) * 0.5 + 0.5) * 255);
      out.data[idx + 1] = Math.round(((-dy * invLen) * 0.5 + 0.5) * 255);
      out.data[idx + 2] = Math.round(((dz * invLen) * 0.5 + 0.5) * 255);
      out.data[idx + 3] = 255;
    }
  }
  octx.putImageData(out, 0, 0);

  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

function makeRoughnessFromHeight(
  srcCanvas: HTMLCanvasElement,
  minR: number,
  maxR: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const sctx = srcCanvas.getContext('2d', { willReadFrequently: true })!;
  const src = sctx.getImageData(0, 0, w, h).data;
  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const octx = outCanvas.getContext('2d')!;
  const out = octx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const v = src[i * 4] / 255;
    const r = Math.round((minR + (1 - v) * (maxR - minR)) * 255);
    out.data[i * 4] = r;
    out.data[i * 4 + 1] = r;
    out.data[i * 4 + 2] = r;
    out.data[i * 4 + 3] = 255;
  }
  octx.putImageData(out, 0, 0);
  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

export function createSignTexture(
  title: string,
  subtitle: string,
  bgColor: string,
  fgColor: string,
  borderColor: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, canvas.width - 20, canvas.height - 20);

  ctx.fillStyle = fgColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 54px "Hind Siliguri", sans-serif';
  ctx.fillText(title, canvas.width / 2, subtitle ? 64 : 82);

  if (subtitle) {
    ctx.globalAlpha = 0.9;
    ctx.font = '600 28px "Hind Siliguri", sans-serif';
    ctx.fillText(subtitle, canvas.width / 2, 118);
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createBusBannerTexture(
  brandBn: string,
  brandEn: string,
  routeBn: string,
  primaryHex: string,
  stripeHex: string,
  accentHex: string,
  anisotropy: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, c.width, c.height);

  // Dynamic sweeping diagonal coach graphics
  ctx.fillStyle = stripeHex;
  ctx.beginPath();
  ctx.moveTo(0, 180);
  ctx.lineTo(1024, 110);
  ctx.lineTo(1024, 256);
  ctx.lineTo(0, 256);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(0, 155);
  ctx.lineTo(1024, 92);
  ctx.lineTo(1024, 116);
  ctx.lineTo(0, 184);
  ctx.closePath();
  ctx.fill();

  // Crisp upper brand banner
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 64px "Hind Siliguri", sans-serif';
  ctx.fillText(brandBn, 512, 74);

  ctx.fillStyle = '#ffeb99';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(brandEn, 512, 134);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px "Hind Siliguri", sans-serif';
  ctx.fillText(routeBn, 512, 208);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createTruckArtTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Rich teal/vermilion wood-plank truck side art
  ctx.fillStyle = '#0f6e49';
  ctx.fillRect(0, 0, 512, 256);

  // Horizontal wooden plank grooves
  ctx.fillStyle = '#09452d';
  for (let y = 0; y < 256; y += 64) {
    ctx.fillRect(0, y, 512, 6);
  }

  // Painted yellow & red Bangladeshi folk borders
  ctx.strokeStyle = '#f4c430';
  ctx.lineWidth = 12;
  ctx.strokeRect(14, 14, 484, 228);
  ctx.strokeStyle = '#d9381e';
  ctx.lineWidth = 6;
  ctx.strokeRect(26, 26, 460, 204);

  // Decorative rosette flowers on left & right
  for (const fx of [82, 430]) {
    ctx.fillStyle = '#f4c430';
    ctx.beginPath();
    ctx.arc(fx, 128, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9381e';
    ctx.beginPath();
    ctx.arc(fx, 128, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#fff3cf';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 48px "Hind Siliguri", sans-serif';
  ctx.fillText('মায়ের দোয়া', 256, 108);
  ctx.fillStyle = '#ffd15c';
  ctx.font = 'bold 26px "Hind Siliguri", sans-serif';
  ctx.fillText('বগুড়া ট্রান্সপোর্ট', 256, 166);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createRickshawHoodTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#b91c2b';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#157f3d';
  ctx.fillRect(16, 16, 224, 224);
  ctx.strokeStyle = '#f7c948';
  ctx.lineWidth = 10;
  ctx.strokeRect(22, 22, 212, 212);
  ctx.fillStyle = '#f7c948';
  ctx.beginPath();
  ctx.arc(128, 128, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e03e2d';
  ctx.beginPath();
  ctx.arc(128, 128, 30, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createClockDialTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#faf3e0';
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#3b2d1f';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, 112, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#c4902c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 100, 0, Math.PI * 2);
  ctx.stroke();

  // 12 Hour ticks
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const r0 = i % 3 === 0 ? 74 : 84;
    const r1 = 96;
    ctx.strokeStyle = '#241c14';
    ctx.lineWidth = i % 3 === 0 ? 8 : 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Clock hands (10:10 iconic pose)
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1b1610';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx - 42, cy - 28);
  ctx.stroke();

  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + 54, cy - 42);
  ctx.stroke();

  ctx.fillStyle = '#bd4c35';
  ctx.beginPath();
  ctx.arc(cx, cy, 9, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function makeGrassTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(101);

  ctx.fillStyle = '#386826';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 8 + rand() * 26;
    const tone = rand();
    ctx.fillStyle = tone > 0.65 ? 'rgba(72, 118, 40, 0.34)' : tone > 0.3 ? 'rgba(34, 68, 22, 0.36)' : 'rgba(92, 98, 46, 0.2)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 4800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(104, 152, 58, 0.36)' : 'rgba(24, 52, 16, 0.36)';
    ctx.fillRect(x, y, 2, 7);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(96, 96);
  map.anisotropy = anisotropy;

  const bc = document.createElement('canvas');
  bc.width = 256;
  bc.height = 256;
  const bctx = bc.getContext('2d', { willReadFrequently: true })!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const v = 86 + Math.floor(rand() * 88);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(rand() * 256, rand() * 256, 2, 3);
  }
  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(96, 96);
  const normal = heightCanvasToNormalMap(bc, 2.1, 96, 96);
  return { map, bump, normal };
}

function makeRoadTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(202);

  // Rich dark Bangladeshi tarmac
  ctx.fillStyle = '#292c30';
  ctx.fillRect(0, 0, size, size);

  // Earthy shoulders on edges
  ctx.fillStyle = '#635643';
  ctx.fillRect(0, 0, 14, size);
  ctx.fillRect(size - 14, 0, 14, size);

  // Edge stripes
  ctx.fillStyle = '#e6e0d2';
  ctx.fillRect(18, 0, 5, size);
  ctx.fillRect(size - 23, 0, 5, size);

  // Subtle asphalt aggregate grain
  for (let i = 0; i < 1600; i++) {
    const v = 28 + Math.floor(rand() * 32);
    ctx.fillStyle = `rgba(${v},${v},${v + 2},0.55)`;
    ctx.fillRect(14 + rand() * (size - 28), rand() * size, 2, 2);
  }

  // Center dashed yellow line (typical BD highway)
  ctx.fillStyle = '#e4b73b';
  for (let y = 12; y < size; y += 64) {
    ctx.fillRect(size / 2 - 4, y, 8, 36);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = anisotropy;

  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d', { willReadFrequently: true })!;
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1800; i++) {
    const v = 100 + Math.floor(rand() * 55);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(rand() * size, rand() * size, 2, 2);
  }
  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  const normal = heightCanvasToNormalMap(bc, 2.2, 1, 1);
  const roughness = makeRoughnessFromHeight(bc, 0.72, 0.94, 1, 1);
  return { map, bump, normal, roughness };
}

function makeBrickTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d', { willReadFrequently: true })!;
  const rand = seededRand(303);

  ctx.fillStyle = '#7e5a49';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#303030';
  bctx.fillRect(0, 0, size, size);

  const brickH = 16;
  const brickW = 42;
  for (let row = 0; row < size / brickH; row++) {
    const offset = row % 2 === 0 ? 0 : brickW / 2;
    for (let x = -brickW; x < size + brickW; x += brickW) {
      const r = 160 + Math.floor(rand() * 34);
      const g = 78 + Math.floor(rand() * 24);
      const b = 52 + Math.floor(rand() * 18);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x + offset + 2, row * brickH + 2, brickW - 4, brickH - 3);
      bctx.fillStyle = `rgb(${180 + Math.floor(rand() * 40)},${180},${180})`;
      bctx.fillRect(x + offset + 2, row * brickH + 2, brickW - 4, brickH - 3);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = anisotropy;

  const bump = new THREE.CanvasTexture(bc);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  const normal = heightCanvasToNormalMap(bc, 3.0, 1, 1);
  const roughness = makeRoughnessFromHeight(bc, 0.78, 0.96, 1, 1);
  return { map, bump, normal, roughness };
}

function makeTinRoofTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  for (let x = 0; x < size; x += 8) {
    ctx.fillStyle = '#9aa8b0';
    ctx.fillRect(x, 0, 4, size);
    ctx.fillStyle = '#6f7e86';
    ctx.fillRect(x + 4, 0, 4, size);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = anisotropy;
  return tex;
}

function makeFacadeTexture(baseHex: string, trimHex: string, seed: number, anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = seededRand(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle tropical weathering
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(rand() * size, rand() * size, 24, 30);
  }

  // Horizontal slab trim lines
  ctx.fillStyle = trimHex;
  for (let y = 0; y < size; y += 64) {
    ctx.fillRect(0, y, size, 6);
  }

  // Recessed windows & grills
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const wx = 18 + col * 80;
      const wy = 16 + row * 64;
      // Outer frame
      ctx.fillStyle = trimHex;
      ctx.fillRect(wx - 3, wy - 3, 50, 38);
      // Dark interior glass
      ctx.fillStyle = rand() > 0.25 ? '#263a47' : '#3d5059';
      ctx.fillRect(wx, wy, 44, 32);
      // Slight sky reflection diagonal
      ctx.fillStyle = 'rgba(255, 242, 210, 0.16)';
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + 24, wy);
      ctx.lineTo(wx + 8, wy + 32);
      ctx.lineTo(wx, wy + 32);
      ctx.closePath();
      ctx.fill();
      // Window bars
      ctx.fillStyle = '#1b2226';
      ctx.fillRect(wx + 14, wy, 2, 32);
      ctx.fillRect(wx + 28, wy, 2, 32);
      ctx.fillRect(wx, wy + 15, 44, 2);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

function makeSoilTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5c3f28';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 16) {
    ctx.fillStyle = '#472f1c';
    ctx.fillRect(0, y, size, 6);
    ctx.fillStyle = '#6c4b30';
    ctx.fillRect(0, y + 6, size, 10);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  return tex;
}

function makeShadowDisc(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.52)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

function makeBarkTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bctx = bc.getContext('2d', { willReadFrequently: true })!;
  const rand = seededRand(505);

  ctx.fillStyle = '#4e3522';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#787878';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 3 + rand() * 7;
    const h = 24 + rand() * 70;
    const dark = rand() > 0.45;
    ctx.fillStyle = dark ? 'rgba(42, 25, 14, 0.55)' : 'rgba(110, 82, 54, 0.42)';
    ctx.fillRect(x, y, w, h);
    const bv = dark ? 52 : 196;
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, w, h);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 3);
  map.anisotropy = anisotropy;
  const normal = heightCanvasToNormalMap(bc, 2.8, 2, 3);
  return { map, normal };
}

export function buildTextureLibrary(renderer: THREE.WebGLRenderer): TextureLibrary {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const grass = makeGrassTextures(aniso);
  const road = makeRoadTextures(aniso);
  const brick = makeBrickTextures(aniso);
  const bark = makeBarkTextures(aniso);
  const tinRoofMap = makeTinRoofTexture(aniso);
  const facadeCream = makeFacadeTexture('#e6dbc5', '#c8bba1', 401, aniso);
  const facadeTerracotta = makeFacadeTexture('#c87252', '#ede0cc', 402, aniso);
  const facadeMint = makeFacadeTexture('#a4bfaf', '#dde5de', 403, aniso);
  const facadeBlue = makeFacadeTexture('#8da9bd', '#e5ecf0', 404, aniso);
  const soilMap = makeSoilTexture(aniso);
  const shadowDisc = makeShadowDisc();

  const all = [
    grass.map,
    grass.bump,
    grass.normal,
    road.map,
    road.bump,
    road.normal,
    road.roughness,
    brick.map,
    brick.bump,
    brick.normal,
    brick.roughness,
    bark.map,
    bark.normal,
    tinRoofMap,
    facadeCream,
    facadeTerracotta,
    facadeMint,
    facadeBlue,
    soilMap,
    shadowDisc,
  ];

  return {
    grassMap: grass.map,
    grassBump: grass.bump,
    grassNormal: grass.normal,
    roadMap: road.map,
    roadBump: road.bump,
    roadNormal: road.normal,
    roadRoughness: road.roughness,
    brickMap: brick.map,
    brickBump: brick.bump,
    brickNormal: brick.normal,
    brickRoughness: brick.roughness,
    barkMap: bark.map,
    barkNormal: bark.normal,
    tinRoofMap,
    facadeCream,
    facadeTerracotta,
    facadeMint,
    facadeBlue,
    soilMap,
    shadowDisc,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
