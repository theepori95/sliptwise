import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface IcebergSceneProps {
  theme: 'light' | 'dark';
  scrollProgressRef: React.MutableRefObject<number>;
  className?: string;
}

// Pre-allocated scratch helpers (zero GC inside animation loop)
const _tmpColor = new THREE.Color();
const _targetFog = new THREE.Color();
const _targetWater = new THREE.Color();
const _cSnow = new THREE.Color();
const _cIceLight = new THREE.Color();
const _cIceMid = new THREE.Color();
const _cIceShadow = new THREE.Color();
const _cCrevasse = new THREE.Color();
const _cSubTop = new THREE.Color();
const _cSubDeep = new THREE.Color();
const _keelColor = new THREE.Color();
const _sunWorldDir = new THREE.Vector3(14, 6.2, 5.5).normalize();
const _sunViewDir = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();

// Deterministic 3D value noise
function hash3(x: number, y: number, z: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function fade(t: number): number {
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function noise3D(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = fade(x - ix);
  const fy = fade(y - iy);
  const fz = fade(z - iz);

  return lerp(
    lerp(
      lerp(hash3(ix, iy, iz), hash3(ix + 1, iy, iz), fx),
      lerp(hash3(ix, iy + 1, iz), hash3(ix + 1, iy + 1, iz), fx),
      fy
    ),
    lerp(
      lerp(hash3(ix, iy, iz + 1), hash3(ix + 1, iy, iz + 1), fx),
      lerp(hash3(ix, iy + 1, iz + 1), hash3(ix + 1, iy + 1, iz + 1), fx),
      fy
    ),
    fz
  );
}

function fbm3(x: number, y: number, z: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise3D(x * freq, y * freq, z * freq);
    freq *= 2.12;
    amp *= 0.48;
  }
  return value;
}

function ridgedFbm3(x: number, y: number, z: number, octaves = 4): number {
  let value = 0;
  let amp = 0.58;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    const n = noise3D(x * freq, y * freq, z * freq);
    const ridge = 1.0 - Math.abs(n * 2.0 - 1.0);
    value += amp * Math.pow(ridge, 1.7);
    freq *= 2.24;
    amp *= 0.46;
  }
  return value;
}

/**
 * Generates a true RGB tangent-space normal map + roughness map from procedural glacial
 * strata, vertical fracture striations, and wind-scoured snow sastrugi.
 */
function createGlacialPBRMaps(): {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const heights = new Float32Array(size * size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      // Seamless toroidal coordinates so normal tiles have zero visible seams
      const sx = Math.cos(u) * 1.4;
      const sz = Math.sin(u) * 1.4;
      const sy = Math.cos(v) * 1.4;
      const sw = Math.sin(v) * 1.4;

      const strata = fbm3(sx * 1.8 + sw * 0.5, sy * 6.5, sz * 1.8, 3);
      const sharpCliff = ridgedFbm3(sx * 4.2, sy * 2.1 + sw * 0.4, sz * 4.2 + 3.1, 4);
      const fineCrack = ridgedFbm3(sx * 8.5 + 2.0, sy * 5.2, sz * 8.5 + sw * 1.2, 2);

      const h = Math.min(1, Math.max(0, sharpCliff * 0.52 + strata * 0.28 + fineCrack * 0.2));
      heights[y * size + x] = h;

      // Exposed vertical fracture planes are slick blue ice; strata ridges hold matte snow
      const roughVal = Math.round(
        Math.min(1, Math.max(0, 0.14 + strata * 0.54 + (1 - sharpCliff) * 0.24)) * 255
      );
      const idx = (y * size + x) * 4;
      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;
    }
  }
  rCtx.putImageData(rImg, 0, 0);

  // Convert heightfield to tangent-space RGB normal map via central differences
  const normCanvas = document.createElement('canvas');
  normCanvas.width = size;
  normCanvas.height = size;
  const nCtx = normCanvas.getContext('2d')!;
  const nImg = nCtx.createImageData(size, size);
  const strength = 5.5;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const dX = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dY = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const nz = 1.0;
      const len = Math.hypot(-dX, -dY, nz) || 1;

      const idx = (y * size + x) * 4;
      nImg.data[idx] = Math.round(((-dX / len) * 0.5 + 0.5) * 255);
      nImg.data[idx + 1] = Math.round(((-dY / len) * 0.5 + 0.5) * 255);
      nImg.data[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      nImg.data[idx + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const normalMap = new THREE.CanvasTexture(normCanvas);
  normalMap.wrapS = THREE.RepeatWrapping;
  normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(2.2, 2.2);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2.2, 2.2);

  return { normalMap, roughnessMap };
}

/**
 * Seamless RGB ocean wave normal map for crisp moving specular ripples across the polar sea.
 */
function createOceanNormalTexture(): THREE.CanvasTexture {
  const size = 256;
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    const v = (y / size) * Math.PI * 2;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const w1 = ridgedFbm3(Math.cos(u) * 2.6 + 4, Math.sin(u) * 2.6 + 4, Math.cos(v) * 2.6 + 4, 3);
      const w2 = fbm3(Math.sin(v) * 5.0 + 9, Math.cos(u) * 4.2 + 1, Math.sin(u) * 2.9 + 6, 3);
      const swell = (Math.sin(v * 3 + Math.sin(u * 2) * 0.7) * 0.5 + 0.5) * 0.3;
      heights[y * size + x] = w1 * 0.4 + w2 * 0.3 + swell;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const strength = 4.2;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dX = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dY = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const len = Math.hypot(-dX, -dY, 1.0) || 1;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(((-dX / len) * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round(((-dY / len) * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round(((1.0 / len) * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  return tex;
}

/**
 * Broken organic lacy sea-foam ring hugging the iceberg waterline.
 */
function createWaterlineFoamTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const half = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const r = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx);
      const n = fbm3(Math.cos(ang) * 4.5 + 2, Math.sin(ang) * 4.5 + 2, r * 9.5, 4);
      const ring = Math.exp(-Math.pow((r - 0.56 + (n - 0.5) * 0.16) / 0.09, 2));
      const lacy = Math.max(0, (n - 0.3) * 1.5);
      const alpha = Math.min(1, Math.max(0, ring * lacy * 0.58));

      const idx = (y * size + x) * 4;
      img.data[idx] = 198;
      img.data[idx + 1] = 228;
      img.data[idx + 2] = 250;
      img.data[idx + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft radial sprite texture for underwater drifting ice motes.
 */
function createMoteTexture(): THREE.CanvasTexture {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(186, 232, 255, 0.9)');
  g.addColorStop(0.45, 'rgba(56, 189, 248, 0.35)');
  g.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Kelvin Zero atmospheric sky dome: deep abyssal twilight with electric-azure horizon rim
 * (dark) or crisp overcast polar daylight mist (light).
 */
function createSkyGradientTexture(dark: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  if (dark) {
    grad.addColorStop(0.0, '#01050c');
    grad.addColorStop(0.34, '#050f21');
    grad.addColorStop(0.47, '#0d2648');
    grad.addColorStop(0.525, '#1d4570'); // crisp luminous horizon rim framing the 3D silhouette
    grad.addColorStop(0.58, '#061a33');
    grad.addColorStop(0.78, '#021226');
    grad.addColorStop(1.0, '#010812');
  } else {
    grad.addColorStop(0.0, '#6991b8');
    grad.addColorStop(0.34, '#9abbd9');
    grad.addColorStop(0.49, '#d2e2f2');
    grad.addColorStop(0.535, '#e2eef8');
    grad.addColorStop(0.62, '#3b739f');
    grad.addColorStop(0.82, '#113e66');
    grad.addColorStop(1.0, '#072038');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface CleavagePlane {
  nx: number;
  ny: number;
  nz: number;
  dist: number;
  strength: number;
}

function buildCleavagePlanes(seed: number, count: number): CleavagePlane[] {
  const planes: CleavagePlane[] = [];
  for (let i = 0; i < count; i++) {
    const theta = hash3(seed + i * 1.7, 2.3, 4.1) * Math.PI * 2;
    const phi = lerp(0.14, 0.86, hash3(seed, i * 3.1 + 1, 7.2));
    const nx = Math.sin(theta) * Math.sin(phi * Math.PI);
    const ny = Math.cos(phi * Math.PI) * 0.58;
    const nz = Math.cos(theta) * Math.sin(phi * Math.PI);
    const len = Math.hypot(nx, ny, nz) || 1;
    planes.push({
      nx: nx / len,
      ny: ny / len,
      nz: nz / len,
      dist: lerp(0.56, 0.88, hash3(seed * 2.1, 5.4, i * 2.7)),
      strength: lerp(0.58, 0.94, hash3(i * 4.2, seed, 8.9)),
    });
  }
  return planes;
}

/**
 * Sculpts a dramatic volumetric 3D glacier peak with cleavage planes, sea-notch undercut,
 * carved canyon channels, and per-vertex baked cavity ambient occlusion (`ao` factor).
 */
function buildVolumetricIcebergPart(
  radius: number,
  widthSegs: number,
  heightSegs: number,
  opts: {
    topHeight: number;
    bottomDepth: number;
    xStretch: number;
    zStretch: number;
    peakShiftX: number;
    peakShiftZ?: number;
    ridgeAmp: number;
    seed: number;
    dark: boolean;
    flattenTop?: boolean;
    seaNotch?: boolean;
    cleavageCount?: number;
  }
): THREE.BufferGeometry {
  const baseGeo = new THREE.SphereGeometry(radius, widthSegs, heightSegs);
  const planes = buildCleavagePlanes(opts.seed, opts.cleavageCount ?? 11);
  const pos = baseGeo.attributes.position;
  const count = pos.count;
  const aoFactors = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const ox = pos.getX(i);
    const oy = pos.getY(i);
    const oz = pos.getZ(i);

    const nx = ox / radius;
    const ny = oy / radius; // -1..1
    const nz = oz / radius;

    // Apply planar glacial cleavage slicing to carve sheer cliffs & dramatic angular planes
    let rx = nx;
    let ry = ny;
    let rz = nz;
    let shearCutAmount = 0;
    for (let p = 0; p < planes.length; p++) {
      const pl = planes[p];
      const d = rx * pl.nx + ry * pl.ny + rz * pl.nz;
      if (d > pl.dist) {
        const push = (d - pl.dist) * pl.strength;
        rx -= pl.nx * push;
        ry -= pl.ny * push;
        rz -= pl.nz * push;
        shearCutAmount += push;
      }
    }

    const broad = fbm3(rx * 1.9 + opts.seed, ry * 2.1, rz * 1.9 - opts.seed, 4);
    const crags = ridgedFbm3(rx * 3.2 - opts.seed * 0.7, ry * 2.4, rz * 3.2 + opts.seed, 4);
    const strata = Math.sin(ry * 18 + broad * 3.6) * 0.038;

    let x = rx * radius * opts.xStretch;
    let z = rz * radius * opts.zStretch;
    let y = ry * radius;

    // Sculpt realistic undercut sea-notch right at waterline for dramatic overhang shadows
    const notch = opts.seaNotch
      ? Math.exp(-Math.pow((ny + 0.03) / 0.11, 2)) * 0.16 * (0.65 + broad * 0.7)
      : 0;

    if (ny >= 0) {
      const t = Math.pow(ny, 0.72);
      const waist = (opts.flattenTop ? 1.0 - t * 0.15 : 1.0 - t * 0.56) - notch;
      x = x * waist + opts.peakShiftX * t * t;
      z = z * waist + (opts.peakShiftZ ?? 0) * t * t;

      const disp =
        (broad - 0.5) * opts.ridgeAmp * 0.85 +
        (crags - 0.3) * opts.ridgeAmp * 1.38 +
        strata * radius;
      x += rx * disp;
      z += rz * disp;

      y = Math.pow(Math.max(0, ry), opts.flattenTop ? 0.55 : 0.88) * radius * opts.topHeight;
      if (!opts.flattenTop) {
        y += (crags - 0.24) * 0.96 + (broad - 0.5) * 0.26;
      } else {
        y = Math.min(y, radius * opts.topHeight * 0.72) + (crags - 0.4) * 0.08;
      }
    } else {
      // Deep fluted underwater keel with dramatic concave scallops
      const t = Math.pow(Math.abs(ny), 0.7);
      const flare =
        (ny > -0.22 ? 1.04 + Math.sin(t * Math.PI * 2.1) * 0.1 : 1.0 - (t - 0.12) * 0.82) - notch;
      const disp = (broad - 0.5) * opts.ridgeAmp * 1.25 + (crags - 0.34) * opts.ridgeAmp * 1.55;
      x = x * Math.max(0.12, flare) + rx * disp * 1.12;
      z = z * Math.max(0.12, flare) + rz * disp * 1.12;
      y = -Math.pow(Math.abs(ny), 0.86) * radius * opts.bottomDepth - crags * 0.65;
    }

    pos.setXYZ(i, x, y, z);

    // Baked Cavity Ambient Occlusion: recessed valleys, sea-notch overhangs, and sheared crevices read darker
    const ridgeExpose = THREE.MathUtils.clamp((crags - 0.22) * 1.25, 0, 1);
    const notchShade = 1.0 - notch * 2.4;
    const shearShade = 1.0 - Math.min(0.28, shearCutAmount * 0.35);
    aoFactors[i] = THREE.MathUtils.clamp(
      (0.56 + ridgeExpose * 0.44) * notchShade * shearShade,
      0.34,
      1.0
    );
  }

  // Mostly smooth sculptural normals + 26% crisp ridge bevels for unmistakable carved 3D form
  baseGeo.computeVertexNormals();
  const smoothNormals = new Float32Array(baseGeo.attributes.normal.array);

  const geo = baseGeo.index ? baseGeo.toNonIndexed() : baseGeo;
  const origIndex = baseGeo.index;
  geo.computeVertexNormals();
  const flatNorm = geo.attributes.normal as THREE.BufferAttribute;
  const expandedAo = new Float32Array(flatNorm.count);

  if (origIndex) {
    for (let i = 0; i < flatNorm.count; i++) {
      const vi = origIndex.getX(i);
      expandedAo[i] = aoFactors[vi];
      const si = vi * 3;
      const fx = flatNorm.getX(i);
      const fy = flatNorm.getY(i);
      const fz = flatNorm.getZ(i);
      const bx = fx * 0.26 + smoothNormals[si] * 0.74;
      const by = fy * 0.26 + smoothNormals[si + 1] * 0.74;
      const bz = fz * 0.26 + smoothNormals[si + 2] * 0.74;
      const len = Math.hypot(bx, by, bz) || 1;
      flatNorm.setXYZ(i, bx / len, by / len, bz / len);
    }
    flatNorm.needsUpdate = true;
    baseGeo.dispose();
  }

  geo.setAttribute('aAo', new THREE.BufferAttribute(expandedAo, 1));
  updateIcebergVertexColors(geo, opts.dark, opts.seed);
  return geo;
}

function updateIcebergVertexColors(geo: THREE.BufferGeometry, dark: boolean, seed: number): void {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const aoAttr = geo.attributes.aAo as THREE.BufferAttribute | undefined;
  const count = pos.count;
  const existing = geo.attributes.color as THREE.BufferAttribute | undefined;
  const colors = existing ? (existing.array as Float32Array) : new Float32Array(count * 3);

  _cSnow.setHex(dark ? 0xdbeafe : 0xf2f8ff);
  _cIceLight.setHex(dark ? 0x73b6e8 : 0x8cc6eb);
  _cIceMid.setHex(dark ? 0x2065a6 : 0x3681bf);
  _cIceShadow.setHex(dark ? 0x0b2d56 : 0x1a568d);
  _cCrevasse.setHex(dark ? 0x061b38 : 0x103860);
  _cSubTop.setHex(dark ? 0x22b5e6 : 0x2bb0dc);
  _cSubDeep.setHex(dark ? 0x041a35 : 0x0a3258);

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ny = norm.getY(i);
    const ao = aoAttr ? aoAttr.getX(i) : 1.0;

    const n = fbm3(x * 0.72 + seed, y * 0.85, z * 0.72 - seed, 3);
    const ridge = ridgedFbm3(x * 1.15 - seed, y * 0.95, z * 1.15 + seed, 3);
    const yW = y + (n - 0.5) * 0.58;

    const snowFactor = THREE.MathUtils.clamp((ny - 0.44) * 2.5 + (n - 0.52) * 0.82, 0, 1);
    const crevasseFactor = THREE.MathUtils.clamp((0.46 - n) * 2.8 + (0.38 - ridge) * 0.65, 0, 1);
    const wallHeight = THREE.MathUtils.clamp((y + 0.3) / 3.5, 0, 1);

    _tmpColor.copy(_cIceShadow).lerp(_cIceMid, THREE.MathUtils.clamp(wallHeight * 0.85 + n * 0.35, 0, 1));
    _tmpColor.lerp(_cIceLight, THREE.MathUtils.clamp(ridge * 0.7 + ny * 0.25, 0, 1) * 0.76);
    _tmpColor.lerp(_cCrevasse, crevasseFactor * 0.82);
    _tmpColor.lerp(_cSnow, snowFactor * 0.92);

    if (yW < 0.25) {
      const subBlend = THREE.MathUtils.smoothstep(0.25 - yW, 0, 0.95);
      const depthT = THREE.MathUtils.clamp((-0.2 - yW) / 5.2, 0, 1);
      _keelColor.copy(_cSubTop).lerp(_cSubDeep, Math.pow(depthT, 0.76));
      _keelColor.lerp(_cIceLight, THREE.MathUtils.clamp((ridge - 0.5) * 0.78, 0, 0.42));
      _keelColor.lerp(_cCrevasse, (1 - n) * 0.36);
      _tmpColor.lerp(_keelColor, subBlend);
    }

    // Apply baked crevice AO so folds, undercuts, and canyon bottoms have unmistakable 3D depth
    _tmpColor.multiplyScalar(ao);

    colors[i * 3] = _tmpColor.r;
    colors[i * 3 + 1] = _tmpColor.g;
    colors[i * 3 + 2] = _tmpColor.b;
  }

  if (existing) {
    existing.needsUpdate = true;
  } else {
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function IcebergScene({ theme, scrollProgressRef, className = '' }: IcebergSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const initialDark = themeRef.current === 'dark';
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const initialFog = initialDark ? 0x071529 : 0xc6daee;
    scene.fog = new THREE.FogExp2(initialFog, initialDark ? 0.021 : 0.018);

    // Wider 42° cinematic lens enhances true 3D perspective & foreground-to-background parallax
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 200);
    camera.position.set(-1.35, 1.55, 11.4);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = initialDark ? 1.08 : 1.02;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Controlled studio environment reflection (keeps dark ocean rich indigo)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = initialDark ? 0.16 : 0.44;
    pmrem.dispose();

    // Polar Sky Gradient Dome
    let skyTex = createSkyGradientTexture(initialDark);
    const skyGeo = new THREE.SphereGeometry(110, 24, 24);
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Dramatic Warm-Key / Cool-Fill / Electric-Rim Arctic 3-Point Lighting Rig
    const hemiLight = new THREE.HemisphereLight(
      initialDark ? 0x6296cc : 0xe0eeff,
      initialDark ? 0x020f20 : 0x1e4d73,
      initialDark ? 0.44 : 0.88
    );
    scene.add(hemiLight);

    // Low raking arctic sun sculpting steep sunlit snow ridges vs deep sapphire shadows
    const sunLight = new THREE.DirectionalLight(initialDark ? 0xfff0db : 0xfff3de, initialDark ? 3.5 : 2.75);
    sunLight.position.set(14, 6.2, 5.5);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = 42;
      sunLight.shadow.camera.left = -12;
      sunLight.shadow.camera.right = 12;
      sunLight.shadow.camera.top = 12;
      sunLight.shadow.camera.bottom = -12;
      sunLight.shadow.bias = -0.0005;
      sunLight.shadow.normalBias = 0.03;
    }
    scene.add(sunLight);

    // Crisp glacial-cyan backlight carving the outer 3D silhouette edge
    const rimLight = new THREE.DirectionalLight(0x38bdf8, initialDark ? 1.85 : 0.95);
    rimLight.position.set(-12, 4.2, -10.5);
    scene.add(rimLight);

    // Subtle secondary top-left cobalt accent to reveal depth inside left canyons
    const coolFill = new THREE.DirectionalLight(0x324eef, initialDark ? 0.55 : 0.25);
    coolFill.position.set(-8, 6, 8);
    scene.add(coolFill);

    // Broad subsurface turquoise keel lighting (no harsh vertical specular bar)
    const subGlow = new THREE.PointLight(0x38bdf8, initialDark ? 11 : 7, 34, 1.35);
    subGlow.position.set(3.4, -5.6, 6.5);
    scene.add(subGlow);

    const subBack = new THREE.PointLight(0x0284c7, initialDark ? 7 : 4.5, 30, 1.3);
    subBack.position.set(-4.2, -4.8, -4.5);
    scene.add(subBack);

    // Procedural RGB Normal Map & Roughness Map
    const { normalMap, roughnessMap } = createGlacialPBRMaps();
    normalMap.anisotropy = renderer.capabilities.getMaxAnisotropy();
    roughnessMap.anisotropy = renderer.capabilities.getMaxAnisotropy();

    // Custom GLSL uniforms for view-dependent Fresnel rim + fake subsurface scattering + underwater caustics
    const iceUniforms = {
      uTime: { value: 0 },
      uUnderwater: { value: 0 },
      uDark: { value: initialDark ? 1.0 : 0.0 },
      uSunDirView: { value: new THREE.Vector3(0.8, 0.4, 0.4) },
    };

    const icebergMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap,
      roughness: 0.76,
      metalness: 0.03,
      clearcoat: 0.34,
      clearcoatRoughness: 0.26,
      envMapIntensity: 0.52,
    });

    icebergMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = iceUniforms.uTime;
      shader.uniforms.uUnderwater = iceUniforms.uUnderwater;
      shader.uniforms.uDark = iceUniforms.uDark;
      shader.uniforms.uSunDirView = iceUniforms.uSunDirView;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `
          #include <common>
          varying vec3 vIceWorldPos;
          `
        )
        .replace(
          '#include <project_vertex>',
          `
          #include <project_vertex>
          vIceWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          `
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `
          #include <common>
          uniform float uTime;
          uniform float uUnderwater;
          uniform float uDark;
          uniform vec3 uSunDirView;
          varying vec3 vIceWorldPos;
          `
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
          #include <emissivemap_fragment>
          vec3 iceV = normalize(vViewPosition);
          vec3 iceN = normalize(normal);

          // View-dependent icy Fresnel edge rim (makes every overlapping peak pop in 3D!)
          float fresnel = pow(1.0 - max(dot(iceN, iceV), 0.0), 3.1);
          vec3 rimHue = mix(vec3(0.45, 0.76, 0.96), vec3(0.22, 0.76, 1.0), uDark);
          totalEmissiveRadiance += rimHue * fresnel * mix(0.28, 0.58, uDark);

          // Subsurface scattering wrap from the raking sun through thin glacial ridges
          float backScatter = pow(clamp(dot(iceV, -uSunDirView), 0.0, 1.0), 2.4);
          float thinHeight = smoothstep(-3.8, 2.2, vIceWorldPos.y);
          vec3 sssHue = vec3(0.08, 0.62, 0.88);
          totalEmissiveRadiance += sssHue * backScatter * thinHeight * mix(0.22, 0.36, uDark);

          // Animated shimmering underwater caustic veins across the submerged hull
          float subMask = smoothstep(0.35, -1.2, vIceWorldPos.y);
          float c1 = sin(vIceWorldPos.x * 2.4 + uTime * 1.15 + sin(vIceWorldPos.z * 2.1 - uTime * 0.7));
          float c2 = cos(vIceWorldPos.z * 2.8 - uTime * 0.95 + sin(vIceWorldPos.y * 1.9 + uTime * 0.8));
          float caustic = pow(max(0.0, (c1 * c2) * 0.5 + 0.5), 4.0);
          totalEmissiveRadiance += vec3(0.2, 0.78, 0.98) * caustic * subMask * (0.14 + uUnderwater * 0.38);
          `
        );
    };

    // Multi-Depth Composite Volumetric Iceberg Group (staggered across X, Y, Z for dramatic parallax!)
    const icebergGroup = new THREE.Group();
    icebergGroup.position.set(0.75, 0.0, 0);
    scene.add(icebergGroup);

    const segW = isSoftwareGl ? 42 : 60;
    const segH = isSoftwareGl ? 32 : 46;

    // 1. Towering central glacier cathedral peak (recessed slightly back at z = -0.25)
    const mainGeo = buildVolumetricIcebergPart(2.38, segW, segH, {
      topHeight: 1.56,
      bottomDepth: 2.32,
      xStretch: 1.24,
      zStretch: 0.96,
      peakShiftX: -0.42,
      peakShiftZ: -0.22,
      ridgeAmp: 0.9,
      seed: 2.4,
      dark: initialDark,
      seaNotch: true,
      cleavageCount: 13,
    });
    const mainBerg = new THREE.Mesh(mainGeo, icebergMat);
    mainBerg.position.set(0.15, 0.06, -0.25);
    mainBerg.castShadow = !isSoftwareGl;
    mainBerg.receiveShadow = !isSoftwareGl;
    icebergGroup.add(mainBerg);

    // 2. Dramatic foreground knife-edge spire (z = +1.35) giving crisp parallax across the main massif!
    const fgSpireGeo = buildVolumetricIcebergPart(1.18, isSoftwareGl ? 24 : 36, isSoftwareGl ? 18 : 28, {
      topHeight: 1.38,
      bottomDepth: 1.75,
      xStretch: 0.85,
      zStretch: 0.78,
      peakShiftX: -0.24,
      peakShiftZ: 0.2,
      ridgeAmp: 0.56,
      seed: 14.2,
      dark: initialDark,
      seaNotch: true,
      cleavageCount: 9,
    });
    const fgSpire = new THREE.Mesh(fgSpireGeo, icebergMat);
    fgSpire.position.set(-1.32, -0.04, 1.35);
    fgSpire.rotation.set(-0.08, 0.72, 0.14);
    fgSpire.castShadow = !isSoftwareGl;
    fgSpire.receiveShadow = !isSoftwareGl;
    icebergGroup.add(fgSpire);

    // 3. Sweeping right tabular shoulder shelf with undercut sea-notch (z = +0.5)
    const shelfGeo = buildVolumetricIcebergPart(1.52, isSoftwareGl ? 26 : 38, isSoftwareGl ? 20 : 28, {
      topHeight: 0.84,
      bottomDepth: 1.78,
      xStretch: 1.24,
      zStretch: 0.88,
      peakShiftX: 0.42,
      ridgeAmp: 0.66,
      seed: 6.1,
      dark: initialDark,
      seaNotch: true,
      cleavageCount: 10,
    });
    const shelfBerg = new THREE.Mesh(shelfGeo, icebergMat);
    shelfBerg.position.set(2.05, -0.02, 0.48);
    shelfBerg.rotation.set(0.05, -0.48, -0.11);
    shelfBerg.castShadow = !isSoftwareGl;
    shelfBerg.receiveShadow = !isSoftwareGl;
    icebergGroup.add(shelfBerg);

    // 4. Deep rear alpine ridge peeking behind on orbit (z = -1.75)
    const rearRidgeGeo = buildVolumetricIcebergPart(1.75, isSoftwareGl ? 24 : 36, isSoftwareGl ? 18 : 28, {
      topHeight: 1.32,
      bottomDepth: 2.05,
      xStretch: 1.18,
      zStretch: 0.85,
      peakShiftX: 0.55,
      ridgeAmp: 0.76,
      seed: 19.6,
      dark: initialDark,
      cleavageCount: 9,
    });
    const rearRidge = new THREE.Mesh(rearRidgeGeo, icebergMat);
    rearRidge.position.set(1.38, -0.1, -1.75);
    rearRidge.rotation.set(0.04, 1.85, -0.08);
    rearRidge.castShadow = !isSoftwareGl;
    rearRidge.receiveShadow = !isSoftwareGl;
    icebergGroup.add(rearRidge);

    // 5. Broken lacy waterline sea-foam collar
    const foamTex = createWaterlineFoamTexture();
    const foamGeo = new THREE.PlaneGeometry(12.2, 10.6);
    const foamMat = new THREE.MeshBasicMaterial({
      map: foamTex,
      transparent: true,
      opacity: initialDark ? 0.44 : 0.64,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const foamRing = new THREE.Mesh(foamGeo, foamMat);
    foamRing.rotation.x = -Math.PI / 2;
    foamRing.position.set(0.3, 0.04, 0.05);
    foamRing.renderOrder = 3;
    icebergGroup.add(foamRing);

    // 6. Staggered 3D Sea-Ice Pan Floes (foreground & midground depth cues; clear of lower-left text)
    const floeSpecs: Array<{ x: number; z: number; sx: number; sz: number; r: number; seed: number }> = [
      { x: 5.2, z: 2.1, sx: 1.25, sz: 0.78, r: 0.64, seed: 3.1 },
      { x: 2.8, z: 4.3, sx: 0.86, sz: 0.62, r: 0.42, seed: 11.4 },
      { x: 6.2, z: -2.4, sx: 1.45, sz: 0.92, r: 0.74, seed: 5.7 },
      { x: -3.2, z: -3.6, sx: 1.38, sz: 0.88, r: 0.68, seed: 8.2 },
      { x: -2.1, z: -7.5, sx: 1.6, sz: 1.0, r: 0.9, seed: 22.8 },
    ];
    const floeMeshes: Array<{ mesh: THREE.Mesh; baseY: number; phase: number }> = [];
    floeSpecs.forEach((f, idx) => {
      const fGeo = buildVolumetricIcebergPart(f.r, 16, 12, {
        topHeight: 0.28,
        bottomDepth: 0.56,
        xStretch: f.sx,
        zStretch: f.sz,
        peakShiftX: 0,
        ridgeAmp: 0.24,
        seed: f.seed,
        dark: initialDark,
        flattenTop: true,
        cleavageCount: 7,
      });
      const mesh = new THREE.Mesh(fGeo, icebergMat);
      mesh.position.set(f.x, -0.02, f.z);
      mesh.rotation.y = idx * 1.35 + 0.4;
      scene.add(mesh);
      floeMeshes.push({ mesh, baseY: -0.02, phase: idx * 1.5 });
    });

    // 7. Distant Polar Horizon Icebergs for monumental real-world scale & fog-based depth
    const distantSpecs = [
      { x: -16.5, z: -24.0, r: 3.6, topH: 1.05, seed: 31.2 },
      { x: 18.0, z: -29.0, r: 4.2, topH: 0.88, seed: 44.7 },
    ];
    const distantMeshes: THREE.Mesh[] = [];
    distantSpecs.forEach((d) => {
      const dGeo = buildVolumetricIcebergPart(d.r, 16, 12, {
        topHeight: d.topH,
        bottomDepth: 0.8,
        xStretch: 1.75,
        zStretch: 0.9,
        peakShiftX: 0.4,
        ridgeAmp: 0.95,
        seed: d.seed,
        dark: initialDark,
        cleavageCount: 8,
      });
      const mesh = new THREE.Mesh(dGeo, icebergMat);
      mesh.position.set(d.x, -0.15, d.z);
      scene.add(mesh);
      distantMeshes.push(mesh);
    });

    // 8. Soft Volumetric Underwater God-Ray Shafts (edge-faded GLSL so zero hard geometric cone edges!)
    const rayUniforms = {
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(0x5ecfff) },
    };
    const rayMat = new THREE.ShaderMaterial({
      uniforms: rayUniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vNormalView = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        uniform vec3 uColor;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          vec3 N = normalize(vNormalView);
          vec3 V = normalize(vViewPos);
          // Smooth radial falloff toward silhouette edges eliminates hard trapezoid seams
          float edgeFade = pow(max(0.0, dot(N, V)), 2.2);
          float topFade = smoothstep(1.0, 0.72, vUv.y);
          float botFade = smoothstep(0.0, 0.55, vUv.y);
          float alpha = edgeFade * topFade * botFade * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
    const rayGroup = new THREE.Group();
    const raySpecs = [
      { x: -2.4, z: 1.8, rTop: 0.7, rBot: 2.8, h: 10.2, rz: -0.22 },
      { x: 1.9, z: -1.6, rTop: 0.85, rBot: 3.1, h: 11.2, rz: -0.18 },
      { x: 4.5, z: 0.9, rTop: 0.65, rBot: 2.5, h: 9.4, rz: -0.25 },
    ];
    raySpecs.forEach((rs) => {
      const rGeo = new THREE.CylinderGeometry(rs.rTop, rs.rBot, rs.h, 24, 1, true);
      const mesh = new THREE.Mesh(rGeo, rayMat);
      mesh.position.set(rs.x, -rs.h * 0.44, rs.z);
      mesh.rotation.z = rs.rz;
      rayGroup.add(mesh);
    });
    scene.add(rayGroup);

    // 9. Crisp Underwater Floating Ice-Crystal / Plankton Motes (strictly submerged y < -0.35)
    const moteCount = 90;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (hash3(i, 1, 2) - 0.5) * 18;
      motePos[i * 3 + 1] = -0.5 - hash3(i, 3, 4) * 7.5;
      motePos[i * 3 + 2] = (hash3(i, 5, 6) - 0.5) * 16;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteTex = createMoteTexture();
    const moteMat = new THREE.PointsMaterial({
      map: moteTex,
      size: 0.14,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const motePoints = new THREE.Points(moteGeo, moteMat);
    scene.add(motePoints);

    // 10. Deep Choppy Arctic Ocean (subdivided animated waves + moving RGB normal map)
    const oceanNormal = createOceanNormalTexture();
    oceanNormal.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const oceanSegs = isSoftwareGl ? 36 : 64;
    const oceanGeo = new THREE.PlaneGeometry(180, 180, oceanSegs, oceanSegs);
    const oceanBaseZ = new Float32Array(oceanGeo.attributes.position.count);
    for (let i = 0; i < oceanBaseZ.length; i++) {
      oceanBaseZ[i] = oceanGeo.attributes.position.getZ(i);
    }

    const oceanMat = new THREE.MeshPhysicalMaterial({
      color: initialDark ? 0x05182e : 0x1e537d,
      normalMap: oceanNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.34,
      metalness: 0.05,
      clearcoat: 0.28,
      clearcoatRoughness: 0.35,
      envMapIntensity: initialDark ? 0.28 : 0.44,
      transparent: true,
      opacity: 0.88,
      side: THREE.FrontSide,
      depthWrite: false,
    });
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.rotation.x = -Math.PI / 2;
    oceanMesh.position.y = 0;
    oceanMesh.renderOrder = 2;
    scene.add(oceanMesh);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // True Spherical 3D Camera Orbit driven by cursor parallax, drag-to-orbit, and scroll dive!
    let pointerTargetX = 0;
    let pointerTargetY = 0;
    let dragAzimuth = 0;
    let dragElevation = 0;
    let isDragging = false;
    let lastClientX = 0;
    let lastClientY = 0;

    let curAzimuth = -0.14;
    let curElevation = 0.14;
    let curCamY = 1.55;
    let curRadius = 11.4;
    let curLookY = 0.55;
    let curScroll = 0;
    let lastThemeDark = initialDark;

    const handlePointerMove = (e: PointerEvent) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      pointerTargetX = (e.clientX / w) * 2 - 1;
      pointerTargetY = (e.clientY / h) * 2 - 1;
      if (isDragging) {
        dragAzimuth -= (e.clientX - lastClientX) * 0.0085;
        dragElevation = THREE.MathUtils.clamp(
          dragElevation + (e.clientY - lastClientY) * 0.005,
          -0.36,
          0.55
        );
        lastClientX = e.clientX;
        lastClientY = e.clientY;
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastClientX = e.clientX;
      lastClientY = e.clientY;
    };

    const handlePointerUp = () => {
      isDragging = false;
    };

    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    let disposed = false;
    const startTime = performance.now();
    let prevTime = startTime;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const delta = Math.min((now - prevTime) / 1000, 0.1);
      const elapsed = (now - startTime) / 1000;
      prevTime = now;

      const dark = themeRef.current === 'dark';
      if (dark !== lastThemeDark) {
        lastThemeDark = dark;
        const nextSky = createSkyGradientTexture(dark);
        skyMat.map = nextSky;
        skyMat.needsUpdate = true;
        skyTex.dispose();
        skyTex = nextSky;

        scene.environmentIntensity = dark ? 0.16 : 0.44;
        renderer.toneMappingExposure = dark ? 1.08 : 1.02;

        updateIcebergVertexColors(mainGeo, dark, 2.4);
        updateIcebergVertexColors(fgSpireGeo, dark, 14.2);
        updateIcebergVertexColors(shelfGeo, dark, 6.1);
        updateIcebergVertexColors(rearRidgeGeo, dark, 19.6);
        floeMeshes.forEach(({ mesh }, idx) =>
          updateIcebergVertexColors(mesh.geometry, dark, floeSpecs[idx].seed)
        );
        distantMeshes.forEach((mesh, idx) =>
          updateIcebergVertexColors(mesh.geometry, dark, distantSpecs[idx].seed)
        );
      }

      const targetScroll = THREE.MathUtils.clamp(scrollProgressRef.current, 0, 1);
      curScroll = THREE.MathUtils.damp(curScroll, targetScroll, isSoftwareGl ? 14 : 6.5, delta);

      const underwater = THREE.MathUtils.clamp((curScroll - 0.22) / 0.24, 0, 1);

      // Update custom GLSL uniforms
      iceUniforms.uTime.value = elapsed;
      iceUniforms.uUnderwater.value = underwater;
      iceUniforms.uDark.value = dark ? 1.0 : 0.0;
      _sunViewDir.copy(_sunWorldDir).transformDirection(camera.matrixWorldInverse);
      iceUniforms.uSunDirView.value.copy(_sunViewDir);

      // Smooth atmospheric underwater fog blend
      _targetFog.setHex(dark ? 0x071529 : 0xc6daee);
      if (underwater > 0) {
        _tmpColor.setHex(dark ? 0x031329 : 0x0b3c66);
        _targetFog.lerp(_tmpColor, underwater * 0.96);
      }
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.lerp(_targetFog, 1 - Math.exp(-8 * delta));
        scene.fog.density = THREE.MathUtils.lerp(dark ? 0.021 : 0.018, 0.046, underwater);
      }

      _targetWater.setHex(dark ? 0x05182e : 0x1e537d);
      oceanMat.color.lerp(_targetWater, 1 - Math.exp(-8 * delta));
      oceanMat.opacity = THREE.MathUtils.lerp(0.88, 0.0, underwater);
      oceanMesh.visible = underwater < 0.96;
      foamMat.opacity = (dark ? 0.44 : 0.64) * (1 - underwater * 0.92);

      // Fade volumetric god rays & drifting underwater crystal motes in below the waterline
      rayUniforms.uOpacity.value = underwater * (dark ? 0.34 : 0.24);
      rayGroup.visible = underwater > 0.02;
      rayGroup.rotation.y = elapsed * 0.04;
      moteMat.opacity = underwater * (dark ? 0.58 : 0.42);
      motePoints.visible = underwater > 0.02;
      motePoints.rotation.y = -elapsed * 0.025;

      sunLight.intensity = dark ? 3.5 : 2.75;
      hemiLight.intensity = dark ? 0.44 : 0.88;
      subGlow.intensity = THREE.MathUtils.lerp(dark ? 11 : 7, dark ? 16 : 10, underwater);

      // Gentle buoyant heave & slow tilt on the floating iceberg mass
      icebergGroup.position.y = Math.sin(elapsed * 0.52) * 0.065;
      icebergGroup.rotation.z = Math.sin(elapsed * 0.38) * 0.012;

      // True 3D spherical camera orbit driven by cursor parallax + drag + scroll dive
      const targetAzimuth =
        -0.14 + Math.sin(elapsed * 0.14) * 0.08 + pointerTargetX * 0.68 + dragAzimuth + curScroll * Math.PI * 0.62;
      const targetElevation = 0.14 - pointerTargetY * 0.22 + dragElevation;
      const targetRadius = THREE.MathUtils.lerp(11.4, 10.6, Math.sin(curScroll * Math.PI * 0.78));
      const targetCamY = THREE.MathUtils.lerp(
        1.55 + Math.sin(targetElevation) * 2.2,
        -3.25 + dragElevation * 1.4,
        curScroll
      );
      const targetLookY = THREE.MathUtils.lerp(0.55, -1.8, curScroll);

      curAzimuth = THREE.MathUtils.damp(curAzimuth, targetAzimuth, isSoftwareGl ? 11 : 5.2, delta);
      curElevation = THREE.MathUtils.damp(curElevation, targetElevation, isSoftwareGl ? 11 : 5.2, delta);
      curRadius = THREE.MathUtils.damp(curRadius, targetRadius, isSoftwareGl ? 12 : 5.2, delta);
      curCamY = THREE.MathUtils.damp(curCamY, targetCamY, isSoftwareGl ? 14 : 5.2, delta);
      curLookY = THREE.MathUtils.damp(curLookY, targetLookY, isSoftwareGl ? 14 : 5.2, delta);

      const horizR = curRadius * Math.cos(Math.min(0.45, Math.max(-0.25, curElevation * 0.5)));
      // Offset target slightly left so the hero iceberg commands center-right and lower-left copy stays crisp
      _lookTarget.set(THREE.MathUtils.lerp(0.15, 0.45, curScroll), curLookY, 0.1);
      _camTarget.set(
        _lookTarget.x + Math.sin(curAzimuth) * horizR,
        curCamY,
        _lookTarget.z + Math.cos(curAzimuth) * horizR
      );
      camera.position.copy(_camTarget);
      camera.lookAt(_lookTarget);

      // Animated 3D wave swell + moving RGB normal ripples
      const oPos = oceanGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < oPos.count; i++) {
        const vx = oPos.getX(i);
        const vy = oPos.getY(i);
        const swell =
          Math.sin(vx * 0.22 + elapsed * 0.88) * 0.09 +
          Math.cos(vy * 0.18 - elapsed * 0.7) * 0.075;
        oPos.setZ(i, oceanBaseZ[i] + swell);
      }
      oPos.needsUpdate = true;

      oceanNormal.offset.x = elapsed * 0.022;
      oceanNormal.offset.y = elapsed * 0.015;
      floeMeshes.forEach(({ mesh, baseY, phase }) => {
        mesh.position.y = baseY + Math.sin(elapsed * 0.72 + phase) * 0.055;
        mesh.rotation.z = Math.sin(elapsed * 0.44 + phase) * 0.028;
      });

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('resize', handleResize);

      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      normalMap.dispose();
      roughnessMap.dispose();
      oceanNormal.dispose();
      foamTex.dispose();
      moteTex.dispose();
      skyTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [scrollProgressRef]);

  return (
    <div
      ref={mountRef}
      aria-label="Interactive volumetric 3D glacial iceberg — move cursor or drag to orbit 360 degrees"
      className={`cursor-grab active:cursor-grabbing select-none ${className}`}
    />
  );
}
