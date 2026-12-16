/**
 * Texture toolkit: tileable noise primitives, colour ramps and a float pixel
 * buffer that bakes into a THREE.DataTexture. Everything here wraps seamlessly
 * at the [0,1) boundary so the results tile.
 */
import * as THREE from 'three';
import { hash2 } from '../core/rng';

export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const sstep = (e0: number, e1: number, x: number): number => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
/** Contrast around a pivot, clamped. */
export const punch = (x: number, gain: number, pivot = 0.5): number => clamp01((x - pivot) * gain + pivot);

const fade = (t: number): number => t * t * (3 - 2 * t);
const wrap = (a: number, n: number): number => {
  const m = a % n;
  return m < 0 ? m + n : m;
};

/** Tileable value noise; x,y in lattice units, repeating every px,py cells. */
export function tnoise(x: number, y: number, px: number, py: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = fade(x - xi);
  const v = fade(y - yi);
  const x0 = wrap(xi, px);
  const x1 = wrap(xi + 1, px);
  const y0 = wrap(yi, py);
  const y1 = wrap(yi + 1, py);
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Tileable fractal noise in [0,1]; u,v in [0,1), fx/fy integer base frequencies (anisotropic allowed). */
export function tfbm(u: number, v: number, fx: number, fy: number, oct: number, seed: number, gain = 0.5): number {
  let amp = 0.5;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += amp * tnoise(u * fx, v * fy, fx, fy, seed + i * 19);
    norm += amp;
    amp *= gain;
    fx *= 2;
    fy *= 2;
  }
  return sum / norm;
}

/** Tileable ridged noise in [0,1] — bright thin crests. */
export function tridge(u: number, v: number, fx: number, fy: number, oct: number, seed: number): number {
  let amp = 0.5;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < oct; i++) {
    const n = 1 - Math.abs(tnoise(u * fx, v * fy, fx, fy, seed + i * 23) * 2 - 1);
    sum += amp * n * n;
    norm += amp;
    amp *= 0.5;
    fx *= 2;
    fy *= 2;
  }
  return sum / norm;
}

/** Result slots of tworley(): nearest distance, second nearest, cell id hash, offset to the nearest point. */
export const W = { f1: 0, f2: 0, id: 0, dx: 0, dy: 0 };

/** Tileable cellular noise with nx × ny cells. Writes into W. Distances are in cell units. */
export function tworley(u: number, v: number, nx: number, ny: number, seed: number, jitter = 0.9): void {
  const x = u * nx;
  const y = v * ny;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let f1 = 9;
  let f2 = 9;
  let id = 0;
  let bx = 0;
  let by = 0;
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const cx = xi + ox;
      const cy = yi + oy;
      const wx = wrap(cx, nx);
      const wy = wrap(cy, ny);
      const px = cx + 0.5 + (hash2(wx, wy, seed) - 0.5) * jitter - x;
      const py = cy + 0.5 + (hash2(wx, wy, seed + 7) - 0.5) * jitter - y;
      const d = Math.sqrt(px * px + py * py);
      if (d < f1) {
        f2 = f1;
        f1 = d;
        id = hash2(wx, wy, seed + 13);
        bx = px;
        by = py;
      } else if (d < f2) {
        f2 = d;
      }
    }
  }
  W.f1 = f1;
  W.f2 = f2;
  W.id = id;
  W.dx = bx;
  W.dy = by;
}

/** Result slots of a brick layout: distance to the nearest joint (uv units), brick id hash, local 0..1 coords. */
export const B = { edge: 0, id: 0, lx: 0, ly: 0 };

/**
 * Coursed masonry / plank / shingle layout. rows = relative heights of the courses,
 * cols = stones per course, jit = how irregular the vertical joints are (0..0.9).
 */
export function makeBrick(rows: number[], cols: number, seed: number, jit: number, stagger = 0.5): (u: number, v: number) => void {
  const total = rows.reduce((a, b) => a + b, 0);
  const edges: number[] = [0];
  for (const r of rows) edges.push(edges[edges.length - 1] + r / total);
  const nRows = rows.length;
  return (u: number, v: number): void => {
    v = v - Math.floor(v);
    let row = 0;
    while (row < nRows - 1 && v >= edges[row + 1]) row++;
    const y0 = edges[row];
    const y1 = edges[row + 1];
    const off = (row * stagger + hash2(row, 91, seed) * 0.6 * jit) % 1;
    const x = (u - Math.floor(u)) * cols + off * 1;
    const i = Math.floor(x);
    const bnd = (k: number): number => k + (hash2(wrap(k, cols), row, seed) - 0.5) * jit;
    let left: number;
    let right: number;
    let idx: number;
    const bi = bnd(i);
    if (x < bi) {
      left = bnd(i - 1);
      right = bi;
      idx = i - 1;
    } else {
      const bn = bnd(i + 1);
      if (x >= bn) {
        left = bn;
        right = bnd(i + 2);
        idx = i + 1;
      } else {
        left = bi;
        right = bn;
        idx = i;
      }
    }
    const ex = Math.min(x - left, right - x) / cols;
    const ey = Math.min(v - y0, y1 - v);
    B.edge = Math.min(ex, ey);
    B.id = hash2(wrap(idx, cols), row, seed + 5);
    B.lx = (x - left) / (right - left);
    B.ly = (v - y0) / (y1 - y0);
  };
}

/** Scratch colour written by ramps. */
export const C = new Float32Array(3);

export const hexR = (h: number): number => ((h >> 16) & 255) / 255;
export const hexG = (h: number): number => ((h >> 8) & 255) / 255;
export const hexB = (h: number): number => (h & 255) / 255;

/** Builds a gradient-map function: t in [0,1] → colour into C. Stops are sRGB hex, evenly spaced unless pos given. */
export function ramp(stops: number[], pos?: number[]): (t: number) => void {
  const N = 256;
  const lut = new Float32Array(N * 3);
  const n = stops.length;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    let k = 0;
    let f = 0;
    if (pos) {
      while (k < n - 2 && t > pos[k + 1]) k++;
      f = clamp01((t - pos[k]) / Math.max(1e-6, pos[k + 1] - pos[k]));
    } else {
      const s = t * (n - 1);
      k = Math.min(n - 2, Math.floor(s));
      f = s - k;
    }
    const a = stops[k];
    const b = stops[k + 1];
    lut[i * 3] = mix(hexR(a), hexR(b), f);
    lut[i * 3 + 1] = mix(hexG(a), hexG(b), f);
    lut[i * 3 + 2] = mix(hexB(a), hexB(b), f);
  }
  return (t: number): void => {
    const i = (clamp01(t) * (N - 1)) | 0;
    C[0] = lut[i * 3];
    C[1] = lut[i * 3 + 1];
    C[2] = lut[i * 3 + 2];
  };
}

/** Float RGBA pixel buffer. Row 0 is the TOP of the image; u right, v down while painting. */
export class Canvas {
  readonly n: number;
  readonly d: Float32Array;
  private i = 0;
  /** When true, stamped shapes (plot/stroke/leaf) wrap around the edges so they tile. */
  wrapMode = false;

  constructor(n: number, transparent = false) {
    this.n = n;
    this.d = new Float32Array(n * n * 4);
    if (!transparent) for (let k = 3; k < this.d.length; k += 4) this.d[k] = 1;
  }

  /** Visits every pixel; inside fn call rgb()/c()/rgba() to write the current pixel. */
  each(fn: (u: number, v: number, x: number, y: number) => void): this {
    const n = this.n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        this.i = (y * n + x) * 4;
        fn((x + 0.5) / n, (y + 0.5) / n, x, y);
      }
    }
    return this;
  }

  rgb(r: number, g: number, b: number): void {
    const d = this.d;
    const i = this.i;
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
  }

  rgba(r: number, g: number, b: number, a: number): void {
    const d = this.d;
    const i = this.i;
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
    d[i + 3] = a;
  }

  /** Writes scratch colour C scaled by k. */
  c(k = 1): void {
    this.rgb(C[0] * k, C[1] * k, C[2] * k);
  }

  /** Blends scratch colour C over the current pixel. */
  over(t: number): void {
    const d = this.d;
    const i = this.i;
    d[i] += (C[0] - d[i]) * t;
    d[i + 1] += (C[1] - d[i + 1]) * t;
    d[i + 2] += (C[2] - d[i + 2]) * t;
  }

  /** Multiplies current pixel. */
  mul(k: number): void {
    const d = this.d;
    const i = this.i;
    d[i] *= k;
    d[i + 1] *= k;
    d[i + 2] *= k;
  }

  /** Paints an opaque pixel at integer coords with wrapping (for stamped shapes). */
  plot(x: number, y: number, r: number, g: number, b: number, a = 1): void {
    const n = this.n;
    if (this.wrapMode) {
      x = wrap(x, n);
      y = wrap(y, n);
    } else if (x < 0 || y < 0 || x >= n || y >= n) return;
    const i = ((y | 0) * n + (x | 0)) * 4;
    const d = this.d;
    const ia = d[i + 3];
    if (a >= 1 || ia <= 0) {
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
      d[i + 3] = Math.max(ia, a);
    } else {
      d[i] += (r - d[i]) * a;
      d[i + 1] += (g - d[i + 1]) * a;
      d[i + 2] += (b - d[i + 2]) * a;
      d[i + 3] = Math.max(ia, a);
    }
  }

  /** Thick line in uv space (0..1), colour k-scaled along its length via shade(t). */
  stroke(u0: number, v0: number, u1: number, v1: number, width: number, r: number, g: number, b: number, shadeEnd = 1): void {
    const n = this.n;
    const x0 = u0 * n;
    const y0 = v0 * n;
    const x1 = u1 * n;
    const y1 = v1 * n;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(len * 1.5));
    const hw = Math.max(0.5, (width * n) / 2);
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const cx = x0 + (x1 - x0) * t;
      const cy = y0 + (y1 - y0) * t;
      const k = 1 + (shadeEnd - 1) * t;
      const w = hw * (1 - t * 0.5);
      for (let oy = -Math.ceil(w); oy <= Math.ceil(w); oy++) {
        for (let ox = -Math.ceil(w); ox <= Math.ceil(w); ox++) {
          if (ox * ox + oy * oy <= w * w + 0.3) this.plot(Math.floor(cx + ox), Math.floor(cy + oy), r * k, g * k, b * k);
        }
      }
    }
  }

  /** Filled rotated ellipse in uv space with simple top-left lighting and an optional midrib. */
  leaf(cu: number, cv: number, ru: number, rv: number, rot: number, r: number, g: number, b: number, light = 0.35): void {
    const n = this.n;
    const cx = cu * n;
    const cy = cv * n;
    const rx = Math.max(0.6, ru * n);
    const ry = Math.max(0.6, rv * n);
    const R = Math.ceil(Math.max(rx, ry)) + 1;
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    for (let oy = -R; oy <= R; oy++) {
      for (let ox = -R; ox <= R; ox++) {
        const lx = (ox * cs + oy * sn) / rx;
        const ly = (-ox * sn + oy * cs) / ry;
        // Pointed leaf: narrow the ellipse toward its tip.
        const q = lx * lx + ly * ly * (1 + 0.8 * Math.max(0, lx));
        if (q > 1) continue;
        const sh = 1 + light * (-ox - oy) / (R * 1.4) - 0.25 * q - (Math.abs(ly) < 0.12 ? 0.18 : 0);
        this.plot(Math.floor(cx + ox), Math.floor(cy + oy), r * sh, g * sh, b * sh);
      }
    }
  }

  /** Per-pixel multiplicative grain — the crunchy texel noise. */
  grain(amount: number, seed: number): this {
    const d = this.d;
    const n = this.n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const k = 1 + (hash2(x, y, seed) - 0.5) * 2 * amount;
        const i = (y * n + x) * 4;
        d[i] *= k;
        d[i + 1] *= k;
        d[i + 2] *= k;
      }
    }
    return this;
  }

  /** Global contrast / saturation push. */
  grade(contrast: number, saturation = 1, pivot = 0.4): this {
    const d = this.d;
    for (let i = 0; i < d.length; i += 4) {
      let r = (d[i] - pivot) * contrast + pivot;
      let g = (d[i + 1] - pivot) * contrast + pivot;
      let b = (d[i + 2] - pivot) * contrast + pivot;
      const l = r * 0.3 + g * 0.55 + b * 0.15;
      r = l + (r - l) * saturation;
      g = l + (g - l) * saturation;
      b = l + (b - l) * saturation;
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
    }
    return this;
  }

  /** Gives fully transparent pixels the average opaque colour so filtering/mips do not fringe dark. */
  bleed(): this {
    const d = this.d;
    let r = 0;
    let g = 0;
    let b = 0;
    let c = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 0.5) {
        r += d[i];
        g += d[i + 1];
        b += d[i + 2];
        c++;
      }
    }
    if (c === 0) return this;
    r /= c;
    g /= c;
    b /= c;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] <= 0.001) {
        d[i] = r;
        d[i + 1] = g;
        d[i + 2] = b;
      }
    }
    return this;
  }

  toTexture(name: string, anisotropy: number): THREE.DataTexture {
    const n = this.n;
    const src = this.d;
    const out = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) {
      const sy = n - 1 - y; // flip so painted "up" is +v
      for (let x = 0; x < n; x++) {
        const si = (sy * n + x) * 4;
        const di = (y * n + x) * 4;
        out[di] = clamp01(src[si]) * 255 + 0.5;
        out[di + 1] = clamp01(src[si + 1]) * 255 + 0.5;
        out[di + 2] = clamp01(src[si + 2]) * 255 + 0.5;
        out[di + 3] = clamp01(src[si + 3]) * 255 + 0.5;
      }
    }
    const tex = new THREE.DataTexture(out, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.name = name;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = anisotropy;
    tex.needsUpdate = true;
    return tex;
  }
}
