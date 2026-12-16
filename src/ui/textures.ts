/**
 * Procedural interface textures, painted once into small canvases and handed
 * to CSS as data URLs: mottled stone for panels, blotchy parchment for text
 * areas, a bevelled iron-and-gold frame for border-image, and a grain overlay.
 * All tileable, all deliberately coarse so they scale up crunchy.
 */
import { mulberry32 } from '../core/rng';

type Rand = () => number;

/** Periodic value-noise lattice sampler (smooth, wraps at the tile edge). */
function lattice(cells: number, rand: Rand): (u: number, v: number) => number {
  const g = new Float32Array(cells * cells);
  for (let i = 0; i < g.length; i++) g[i] = rand();
  return (u: number, v: number) => {
    const x = u * cells;
    const y = v * cells;
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    let fx = x - xi;
    let fy = y - yi;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const x0 = ((xi % cells) + cells) % cells;
    const y0 = ((yi % cells) + cells) % cells;
    const x1 = (x0 + 1) % cells;
    const y1 = (y0 + 1) % cells;
    const a = g[y0 * cells + x0];
    const b = g[y0 * cells + x1];
    const c = g[y1 * cells + x0];
    const d = g[y1 * cells + x1];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}

function paint(size: number, fn: (x: number, y: number, out: number[]) => void): string {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) return '';
  const img = g.createImageData(size, size);
  const px = [0, 0, 0, 255];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      px[3] = 255;
      fn(x, y, px);
      const i = (y * size + x) * 4;
      img.data[i] = px[0];
      img.data[i + 1] = px[1];
      img.data[i + 2] = px[2];
      img.data[i + 3] = px[3];
    }
  }
  g.putImageData(img, 0, 0);
  try {
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

function stone(seed: number, base: number, tint: [number, number, number]): string {
  const rand = mulberry32(seed);
  const size = 128;
  const a = lattice(5, rand);
  const b = lattice(11, rand);
  const c = lattice(27, rand);
  const crack = lattice(7, rand);
  const vein = lattice(15, rand);
  return paint(size, (x, y, out) => {
    const u = x / size;
    const v = y / size;
    const n = a(u, v) * 0.5 + b(u, v) * 0.3 + c(u, v) * 0.2;
    let val = base + (n - 0.5) * 78 + (rand() - 0.5) * 30;
    // Dark hairline cracks along iso-lines of a coarse field, pale mineral veins along a finer one.
    const ck = Math.abs(crack(u + 0.37, v + 0.11) - 0.5);
    if (ck < 0.016) val -= 26 * (1 - ck / 0.016);
    const vn = Math.abs(vein(u, v) - 0.5);
    if (vn < 0.01) val += 16;
    if (rand() < 0.012) val += 34;
    if (rand() < 0.02) val -= 22;
    out[0] = clampByte(val * tint[0]);
    out[1] = clampByte(val * tint[1]);
    out[2] = clampByte(val * tint[2]);
  });
}

function parchment(seed: number): string {
  const rand = mulberry32(seed);
  const size = 128;
  const a = lattice(4, rand);
  const b = lattice(9, rand);
  const fibre = lattice(40, rand);
  const stain = lattice(3, rand);
  return paint(size, (x, y, out) => {
    const u = x / size;
    const v = y / size;
    const n = a(u, v) * 0.6 + b(u, v) * 0.4;
    let l = 1 + (n - 0.5) * 0.36 + (rand() - 0.5) * 0.1;
    if (Math.abs(fibre(u, v * 0.35) - 0.5) < 0.03) l += 0.05;
    const st = stain(u + 0.5, v + 0.25);
    if (st > 0.66) l -= (st - 0.66) * 0.8;
    if (rand() < 0.006) l -= 0.3;
    out[0] = clampByte(204 * l);
    out[1] = clampByte(180 * l);
    out[2] = clampByte(134 * l * (0.94 + (n - 0.5) * 0.2));
  });
}

/** 48×48 frame for border-image with a 12px slice: gold lip, riveted iron band, inner bevel, gold corner bosses. */
function frame(seed: number): string {
  const rand = mulberry32(seed);
  const size = 48;
  const last = size - 1;
  const iron = lattice(9, rand);
  return paint(size, (x, y, out) => {
    const dl = x;
    const dr = last - x;
    const dt = y;
    const db = last - y;
    const d = Math.min(dl, dr, dt, db);
    // Lit from the top-left like every interface of the era.
    const lit = d === dt || d === dl;
    if (d >= 12) {
      out[0] = out[1] = out[2] = 0;
      out[3] = 0;
      return;
    }
    let r: number;
    let g: number;
    let b: number;
    if (d === 0) {
      r = 6; g = 4; b = 8;
    } else if (d === 1) {
      if (lit) { r = 236; g = 204; b = 124; } else { r = 96; g = 66; b = 26; }
    } else if (d === 2) {
      const n = 0.85 + rand() * 0.3;
      r = 168 * n; g = 126 * n; b = 58 * n;
    } else if (d === 3) {
      r = 18; g = 12; b = 10;
    } else if (d <= 8) {
      const n = 46 + (iron(x / size, y / size) - 0.5) * 34 + (rand() - 0.5) * 20 + (d === 4 && lit ? 22 : 0) - (d === 8 && lit ? 12 : 0);
      r = n * 0.95; g = n * 0.9; b = n * 1.1;
    } else if (d === 9) {
      r = 12; g = 8; b = 12;
    } else if (d === 10) {
      if (lit) { r = 40; g = 30; b = 24; } else { r = 150; g = 116; b = 60; }
    } else {
      r = 8; g = 6; b = 10;
    }

    // Rivet in the middle of each edge tile.
    const along = d === dt || d === db ? x : y;
    const ra = along - 24;
    const rd = d - 6;
    if (along >= 12 && along < 36) {
      if ((ra === 0 || ra === -1) && (rd === 0 || rd === -1)) {
        const hi = ra === -1 && rd === -1;
        r = hi ? 232 : 150; g = hi ? 214 : 122; b = hi ? 160 : 70;
      } else if ((ra === 1 && (rd === 0 || rd === 1)) || (rd === 1 && (ra === 0 || ra === 1))) {
        r = 6; g = 4; b = 8;
      }
    }

    // Corner boss: a faceted gold stud filling most of the 12×12 corner.
    const cx = x < 12 ? x : x > last - 12 ? last - x : -1;
    const cy = y < 12 ? y : y > last - 12 ? last - y : -1;
    if (cx >= 0 && cy >= 0) {
      const mx = Math.abs(cx - 5.5);
      const my = Math.abs(cy - 5.5);
      const dia = mx + my;
      if (dia <= 5.2) {
        // Which facet (relative to the real top-left light, not the mirrored corner coords).
        const realX = x < 24 ? cx : 11 - cx;
        const realY = y < 24 ? cy : 11 - cy;
        const facetLit = realX + realY < 11;
        if (dia > 4.2) {
          r = 10; g = 6; b = 6;
        } else if (dia < 1.2) {
          r = 255; g = 240; b = 190;
        } else if (facetLit) {
          const n = 0.9 + rand() * 0.2;
          r = 226 * n; g = 186 * n; b = 98 * n;
        } else {
          const n = 0.9 + rand() * 0.2;
          r = 128 * n; g = 90 * n; b = 36 * n;
        }
      }
    }
    out[0] = clampByte(r);
    out[1] = clampByte(g);
    out[2] = clampByte(b);
  });
}

/** Translucent speckle laid over jewel bars and buttons so nothing is ever flat. */
function grain(seed: number): string {
  const rand = mulberry32(seed);
  return paint(64, (_x, _y, out) => {
    const r = rand();
    if (r < 0.5) {
      out[0] = out[1] = out[2] = 0;
      out[3] = Math.floor(rand() * 70);
    } else {
      out[0] = out[1] = out[2] = 255;
      out[3] = Math.floor(rand() * 46);
    }
  });
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

export interface UiTextures {
  stone: string;
  stoneDark: string;
  parchment: string;
  frame: string;
  grain: string;
}

export function makeUiTextures(): UiTextures {
  return {
    stone: stone(1107, 44, [0.96, 0.9, 1.1]),
    stoneDark: stone(2213, 24, [0.95, 0.9, 1.14]),
    parchment: parchment(3301),
    frame: frame(4409),
    grain: grain(5519),
  };
}
