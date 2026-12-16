/**
 * Every texture in the game, painted procedurally: grainy, high-contrast,
 * saturated — the early-2000s hand-tiled look. Generated lazily and cached.
 */
import * as THREE from 'three';
import type { TexName } from '../core/contracts';
import { hash2, mulberry32 } from '../core/rng';
import { B, C, Canvas, W, clamp01, hexB, hexG, hexR, makeBrick, mix, punch, ramp, sstep, tfbm, tnoise, tridge, tworley } from './texkit';

/** Internal-only textures used by props and fx on top of the public TexName set. */
export type AnyTex = TexName | 'flame' | 'flameBlue' | 'swirl' | 'beam' | 'ember';

const TAU = Math.PI * 2;
const fract = (x: number): number => x - Math.floor(x);

interface MottleOpts {
  f?: number;
  sx?: number;
  sy?: number;
  oct?: number;
  gain?: number;
  con?: number;
  fine?: number;
  grain?: number;
  size?: number;
}

/** Blotchy fbm pushed through a colour ramp: the base of most natural surfaces. */
function mottle(seed: number, stops: number[], o: MottleOpts = {}, extra?: (cv: Canvas, u: number, v: number, x: number, y: number, k: number) => void): Canvas {
  const R = ramp(stops);
  const f = o.f ?? 4;
  const fx = Math.max(1, Math.round(f * (o.sx ?? 1)));
  const fy = Math.max(1, Math.round(f * (o.sy ?? 1)));
  const fine = o.fine ?? 0.3;
  const con = o.con ?? 2.6;
  const cv = new Canvas(o.size ?? 128);
  cv.each((u, v, x, y) => {
    const a = tfbm(u, v, fx, fy, o.oct ?? 5, seed, o.gain ?? 0.55);
    const b = tfbm(u, v, fx * 8, fy * 8, 2, seed + 101);
    const k = punch(a * (1 - fine) + b * fine, con);
    R(k);
    cv.c();
    if (extra) extra(cv, u, v, x, y, k);
  });
  return cv.grain(o.grain ?? 0.2, seed + 7);
}

// ───────────────────────────── ground ─────────────────────────────

function grassTex(seed: number, stops: number[]): Canvas {
  const R = ramp(stops);
  const cv = new Canvas(128);
  cv.each((u, v, x, y) => {
    const a = tfbm(u, v, 4, 4, 4, seed);
    const blades = tfbm(u, v, 40, 10, 2, seed + 1);
    const tuft = tridge(u, v, 12, 12, 2, seed + 2);
    R(punch(a * 0.5 + blades * 0.3 + tuft * 0.2, 2.8));
    cv.c();
    const s = hash2(x, y, seed + 3);
    if (s > 0.97) cv.mul(1.55);
    else if (s < 0.05) cv.mul(0.55);
  });
  return cv.grain(0.24, seed + 4);
}

function leavesTex(): Canvas {
  const cv = mottle(301, [0x0c0603, 0x1e1006, 0x3a200c, 0x5a3412], { f: 5, con: 2.4, grain: 0.25 });
  cv.wrapMode = true;
  const rnd = mulberry32(302);
  const pal = [0x7a240a, 0xb04a10, 0xd87a18, 0xe8a424, 0x5a2c10, 0x9a1a0a, 0xf0c848, 0x8a5a1a];
  for (let i = 0; i < 620; i++) {
    const c = pal[(rnd() * pal.length) | 0];
    const k = 0.65 + rnd() * 0.6;
    const s = 0.016 + rnd() * 0.022;
    cv.leaf(rnd(), rnd(), s, s * (0.45 + rnd() * 0.25), rnd() * TAU, hexR(c) * k, hexG(c) * k, hexB(c) * k, 0.5);
  }
  return cv.grain(0.2, 303);
}

/** Cobbles: cellular stones with dark gaps. moss > 0 grows green in the joints and in patches. */
function cobbleTex(seed: number, moss: number): Canvas {
  const R = ramp([0x1c1a18, 0x4a453e, 0x857d70, 0xb8ae9c, 0xe8dfcc]);
  const M = ramp([0x0c1c06, 0x2a4a0c, 0x5a8412, 0x9ab822, 0xd4dc50]);
  const cv = new Canvas(256);
  cv.each((u, v, x, y) => {
    const wu = u + (tfbm(u, v, 4, 4, 2, seed) - 0.5) * 0.07;
    const wv = v + (tfbm(u, v, 4, 4, 2, seed + 3) - 0.5) * 0.07;
    tworley(wu, wv, 7, 7, seed + 5, 0.95);
    const e = W.f2 - W.f1;
    const gap = sstep(0.025, 0.11, e);
    const dome = sstep(0, 0.55, e);
    const id = W.id;
    const blot = tfbm(u, v, 12, 12, 3, seed + 9);
    const fine = tfbm(u, v, 40, 40, 2, seed + 10);
    const k = punch(0.18 + id * 0.34 + dome * 0.22 + (blot - 0.5) * 0.9 + (fine - 0.5) * 0.35, 1.5);
    R(k);
    cv.c();
    if (moss > 0) {
      const mm = tfbm(u, v, 3, 3, 4, seed + 20) * 0.65 + tfbm(u, v, 20, 20, 2, seed + 21) * 0.35;
      const patch = sstep(0.5, 0.62, mm) * moss;
      const joint = (1 - sstep(0.06, 0.2, e)) * moss;
      const amt = clamp01(Math.max(patch * 0.85, joint * 0.9));
      if (amt > 0) {
        M(punch(fine * 0.6 + blot * 0.4, 3));
        cv.over(amt);
      }
      cv.mul(mix(mix(0.1, 0.45, moss * joint), 1, gap));
    } else {
      cv.mul(mix(0.1, 1, gap));
    }
    if (hash2(x, y, seed + 30) > 0.985) cv.mul(1.4);
  });
  return cv.grain(0.2, seed + 31);
}

function flagstoneTex(): Canvas {
  const R = ramp([0x121014, 0x45414c, 0x7c7786, 0xb2adbe, 0xeeeaf6]);
  const lay = makeBrick([1, 0.8, 1.1, 0.9], 3, 401, 0.6);
  const cv = new Canvas(256);
  cv.each((u, v) => {
    const w1 = tfbm(u, v, 3, 3, 3, 402) - 0.5;
    const w2 = tfbm(u, v, 3, 3, 3, 403) - 0.5;
    lay(u + w1 * 0.025, v + w2 * 0.025);
    const seam = sstep(0.004, 0.016, B.edge);
    const bevel = sstep(0, 0.06, B.edge);
    const marble = tfbm(u + w1 * 0.3, v + w2 * 0.3, 6, 6, 5, 404, 0.6);
    const vein = tridge(u + w2 * 0.2, v + w1 * 0.2, 5, 5, 3, 405);
    tworley(u, v, 22, 22, 406);
    const pit = W.f1 < 0.16 && W.id > 0.55 ? 0.6 : 1;
    const k = punch(0.2 + B.id * 0.22 + (marble - 0.5) * 1.5 + sstep(0.75, 0.98, vein) * 0.3 + bevel * 0.12 + (0.5 - B.ly) * 0.06, 1.35);
    R(k);
    cv.c(pit * mix(0.08, 1, seam));
  });
  return cv.grain(0.2, 407);
}

/** Coursed fieldstone wall; moss adds acid yellow-green lichen blotches. */
function stoneWallTex(seed: number, stops: number[], moss: number): Canvas {
  const R = ramp(stops);
  const M = ramp([0x1a2406, 0x4a5a0c, 0x8a9a18, 0xc4c832, 0xf0ec70]);
  const lay = makeBrick([1, 0.8, 1.15, 0.7, 1, 0.9, 1.2, 0.75], 4, seed, 0.8);
  const cv = new Canvas(256);
  cv.each((u, v, x, y) => {
    const w1 = tfbm(u, v, 5, 5, 2, seed + 1) - 0.5;
    const w2 = tfbm(u, v, 5, 5, 2, seed + 2) - 0.5;
    lay(u + w1 * 0.03, v + w2 * 0.03);
    const mortar = sstep(0.004, 0.02, B.edge);
    const bevel = sstep(0, 0.05, B.edge);
    const blot = tfbm(u, v, 10, 10, 4, seed + 3, 0.6);
    const fine = tfbm(u, v, 48, 48, 2, seed + 4);
    const k = punch(0.2 + B.id * 0.36 + bevel * 0.16 + (blot - 0.5) * 1.0 + (fine - 0.5) * 0.4 + (0.5 - B.ly) * 0.14, 1.4);
    R(k);
    cv.c();
    if (moss > 0) {
      const mm = tfbm(u, v, 3, 3, 4, seed + 20, 0.6) * 0.6 + tfbm(u, v, 22, 22, 2, seed + 21) * 0.4;
      const amt = sstep(0.46, 0.6, mm) * moss;
      if (amt > 0) {
        M(punch(fine * 0.55 + blot * 0.45 + B.id * 0.2 - 0.1, 3.2));
        cv.over(amt * 0.9);
      }
    }
    cv.mul(mix(0.1, 1, mortar));
    if (hash2(x, y, seed + 30) > 0.985) cv.mul(1.35);
  });
  return cv.grain(0.22, seed + 31);
}

function darkStoneTex(): Canvas {
  const R = ramp([0x030607, 0x0c1a1a, 0x1e3a37, 0x38625a, 0x6a9a8a]);
  const lay = makeBrick([1, 1.25, 0.9], 2, 501, 0.5);
  const cv = new Canvas(256);
  cv.each((u, v) => {
    const w1 = tfbm(u, v, 4, 4, 3, 502) - 0.5;
    const w2 = tfbm(u, v, 4, 4, 3, 503) - 0.5;
    lay(u + w1 * 0.03, v + w2 * 0.03);
    const seam = sstep(0.003, 0.014, B.edge);
    const blot = tfbm(u + w1 * 0.2, v + w2 * 0.2, 5, 5, 5, 504, 0.62);
    const fine = tfbm(u, v, 40, 40, 2, 505);
    tworley(u, v, 20, 20, 506);
    const pit = W.f1 < 0.12 + W.id * 0.16 ? 0.55 : 1;
    tworley(u + w1 * 0.1, v + w2 * 0.1, 5, 5, 507);
    const crack = W.f2 - W.f1 < 0.03 && blot > 0.5 ? 0.35 : 1;
    const k = punch(0.22 + B.id * 0.18 + (blot - 0.5) * 1.6 + (fine - 0.5) * 0.45 + (0.5 - B.ly) * 0.08, 1.4);
    R(k);
    cv.c(pit * crack * mix(0.15, 1, seam));
  });
  return cv.grain(0.24, 508);
}

function obsidianTex(): Canvas {
  const R = ramp([0x03020a, 0x0c0828, 0x1e1660, 0x4234b0, 0x9a8cf4]);
  const cv = new Canvas(128);
  cv.each((u, v, x, y) => {
    const w1 = tfbm(u, v, 3, 3, 3, 601) - 0.5;
    tworley(u + w1 * 0.1, v - w1 * 0.1, 5, 5, 602, 1);
    const a = W.id * TAU;
    const facet = fract(W.id * 7.31) * 0.45 + (W.dx * Math.cos(a) + W.dy * Math.sin(a)) * 0.55 + 0.25;
    const edge = W.f2 - W.f1 < 0.035 ? 0.35 : 0;
    const streak = sstep(0.7, 0.98, tridge(u + w1 * 0.3, v, 3, 9, 3, 603)) * 0.4;
    const k = punch(facet + edge + streak + (tfbm(u, v, 24, 24, 2, 604) - 0.5) * 0.3, 1.5, 0.45);
    R(k);
    cv.c();
    if (hash2(x, y, 605) > 0.99) cv.mul(1.8);
  });
  return cv.grain(0.18, 606);
}

function rockTex(seed: number, stops: number[], sx: number, sy: number): Canvas {
  const R = ramp(stops);
  const cv = new Canvas(128);
  const fx = Math.round(4 * sx);
  const fy = Math.round(4 * sy);
  cv.each((u, v) => {
    const w1 = tfbm(u, v, 3, 3, 3, seed) - 0.5;
    const base = tfbm(u + w1 * 0.1, v, fx, fy, 5, seed + 1, 0.6);
    const rid = tridge(u, v + w1 * 0.1, fx, fy, 4, seed + 2);
    const fine = tfbm(u, v, 40, 40, 2, seed + 3);
    const crack = sstep(0.86, 0.97, tridge(u + w1 * 0.2, v - w1 * 0.2, Math.max(2, fx >> 1), Math.max(2, fy >> 1), 3, seed + 4));
    R(punch(base * 0.55 + (1 - rid) * 0.3 + fine * 0.25 - 0.05, 2.6));
    cv.c(1 - crack * 0.7);
  });
  return cv.grain(0.22, seed + 5);
}

// ───────────────────────────── building materials ─────────────────────────────

function woodTex(seed: number, stops: number[]): Canvas {
  const R = ramp(stops);
  const cv = new Canvas(128);
  const planks = 4;
  cv.each((u, v, x, y) => {
    const pid = Math.floor(u * planks);
    const lu = u * planks - pid;
    const ps = seed + pid * 31;
    const wob = (tfbm(u, v, 4, 3, 2, ps) - 0.5) * 0.05;
    const grain = tfbm(u + wob, v, 48, 2, 3, ps + 1, 0.6);
    const wave = tfbm(u + wob, v, 12, 3, 3, ps + 2);
    tworley(u, v, 3, 2, ps + 3, 0.8);
    const knot = W.f1 < 0.11 && W.id > 0.45 ? 0.5 + 0.5 * Math.sin(W.f1 * 150) : 1;
    const tone = (hash2(pid, 3, seed) - 0.5) * 0.3;
    R(punch(grain * 0.6 + wave * 0.4 + tone, 2.8));
    cv.c(knot);
    const joint = hash2(pid, 9, seed);
    const seam = Math.min(lu, 1 - lu) < 0.045 || Math.abs(v - joint) < 0.012 ? 0.18 : 1;
    const nail = Math.abs(Math.abs(v - joint) - 0.04) < 0.012 && Math.abs(lu - 0.5) > 0.3 && Math.abs(lu - 0.5) < 0.38 ? 0.3 : 1;
    cv.mul(seam * nail);
    if (hash2(x, y, seed + 40) > 0.98) cv.mul(1.3);
  });
  return cv.grain(0.2, seed + 41);
}

function barkTex(seed: number, stops: number[]): Canvas {
  const R = ramp(stops);
  const cv = new Canvas(128);
  cv.each((u, v) => {
    const w = tfbm(u, v, 3, 2, 3, seed) - 0.5;
    const rid = tridge(u + w * 0.12, v, 9, 2, 4, seed + 1);
    const deep = tfbm(u + w * 0.2, v, 5, 2, 3, seed + 2);
    const fine = tfbm(u, v, 48, 12, 2, seed + 3);
    R(punch(rid * 0.6 + deep * 0.25 + fine * 0.25 - 0.08, 2.7));
    cv.c();
  });
  return cv.grain(0.24, seed + 4);
}

function thatchTex(): Canvas {
  const R = ramp([0x100703, 0x381c09, 0x764212, 0xb06c20, 0xdc9c3a]);
  const cv = new Canvas(128);
  const bands = 3;
  cv.each((u, v) => {
    const jit = tnoise(u * 32, 0, 32, 1, 701) * 0.16;
    const bv = fract(v * bands + jit);
    const strand = tfbm(u, v, 56, 3, 3, 702, 0.6);
    const clump = tfbm(u, v, 7, 5, 3, 703);
    R(punch(strand * 0.65 + clump * 0.35, 3));
    // Each course is shadowed where the one above overhangs it and frays bright at its lower edge.
    const shade = mix(0.35, 1, sstep(0, 0.22, bv)) * mix(1, 1.25, sstep(0.75, 1, bv));
    cv.c(shade);
  });
  return cv.grain(0.26, 704);
}

function slateTex(): Canvas {
  const R = ramp([0x04060a, 0x141a24, 0x283242, 0x445064, 0x6c7a90]);
  const lay = makeBrick([1, 1, 1, 1, 1, 1], 5, 801, 0.3);
  const cv = new Canvas(128);
  cv.each((u, v) => {
    lay(u, v);
    const blot = tfbm(u, v, 10, 10, 3, 802);
    const k = punch(0.18 + B.id * 0.34 + B.ly * 0.26 + (blot - 0.5) * 0.7, 1.5);
    R(k);
    const under = mix(0.3, 1, sstep(0, 0.2, B.ly));
    const lip = B.ly > 0.86 ? 1.35 : 1;
    const side = Math.min(B.lx, 1 - B.lx) < 0.05 ? 0.35 : 1;
    const moss = sstep(0.62, 0.75, tfbm(u, v, 4, 4, 4, 803));
    cv.c(under * lip * side);
    if (moss > 0) {
      C[0] = 0.16;
      C[1] = 0.3;
      C[2] = 0.08;
      cv.over(moss * 0.55);
    }
  });
  return cv.grain(0.22, 804);
}

function plasterTex(): Canvas {
  return mottle(901, [0x3c3528, 0x7c7058, 0xb0a482, 0xd6ccaa, 0xf0e8cc], { f: 4, con: 2.2, fine: 0.25 }, (cv, u, v) => {
    const drip = tfbm(u, v, 14, 2, 3, 902);
    cv.mul(mix(0.62, 1.05, sstep(0.3, 0.6, drip)));
    tworley(u + (tfbm(u, v, 4, 4, 2, 903) - 0.5) * 0.1, v, 4, 4, 904);
    if (W.f2 - W.f1 < 0.018 && W.id > 0.4) cv.mul(0.4);
  });
}

/** Streaky marbled cloth with bright highlights — the wizard-robe look. */
function clothTex(seed: number, stops: number[]): Canvas {
  const R = ramp(stops, [0, 0.3, 0.55, 0.8, 1]);
  const cv = new Canvas(128);
  cv.each((u, v, x, y) => {
    const w = tfbm(u, v, 3, 2, 4, seed) - 0.5;
    const w2 = tfbm(u, v, 2, 3, 3, seed + 1) - 0.5;
    const n = tfbm(u + w * 0.35, v + w2 * 0.1, 9, 2, 4, seed + 2, 0.55);
    const streak = Math.pow(1 - Math.abs(n * 2 - 1), 3);
    const body = tfbm(u + w2 * 0.2, v, 4, 3, 4, seed + 3, 0.6);
    const hot = Math.pow(tridge(u + w * 0.5, v, 6, 2, 3, seed + 4), 2.5);
    const weave = ((x + y) & 1) === 0 ? 0.96 : 1.04;
    R(punch(0.1 + body * 0.55 + streak * 0.3 + hot * 0.55, 1.9, 0.45));
    cv.c(weave);
  });
  return cv.grain(0.2, seed + 5);
}

function metalTex(seed: number, stops: number[], rust: number, gain = 2.5): Canvas {
  const R = ramp(stops);
  const cv = new Canvas(128);
  cv.each((u, v) => {
    const brushed = tfbm(u, v, 2, 48, 3, seed, 0.6);
    const blot = tfbm(u, v, 4, 4, 4, seed + 1, 0.6);
    const scratch = sstep(0.9, 0.98, tridge(u, v, 5, 7, 2, seed + 2));
    tworley(u, v, 9, 9, seed + 3);
    const dent = sstep(0.1, 0.5, W.f1) * 0.25;
    R(punch(brushed * 0.4 + blot * 0.5 + dent + scratch * 0.35 - 0.1, gain));
    cv.c();
    const r = sstep(0.56, 0.7, tfbm(u, v, 6, 6, 4, seed + 4, 0.6)) * rust;
    if (r > 0) {
      const t = tfbm(u, v, 30, 30, 2, seed + 5);
      C[0] = 0.34 + t * 0.2;
      C[1] = 0.15 + t * 0.08;
      C[2] = 0.05;
      cv.over(r);
    }
  });
  return cv.grain(0.18, seed + 6);
}

function boneTex(): Canvas {
  return mottle(1001, [0x2e3426, 0x76806a, 0xb2bc9c, 0xdae2c2, 0xf6faea], { f: 5, con: 2.0, fine: 0.35, grain: 0.14 }, (cv, u, v, x, y) => {
    const w = tfbm(u, v, 4, 4, 2, 1002) - 0.5;
    tworley(u + w * 0.12, v - w * 0.12, 4, 4, 1003);
    if (W.f2 - W.f1 < 0.022 && W.id > 0.3) cv.mul(0.35);
    if (hash2(x, y, 1004) > 0.96) cv.mul(0.6);
  });
}

function scalesTex(): Canvas {
  const R = ramp([0x020a08, 0x0a2a20, 0x1a5a40, 0x3a8c5e, 0x90d8a4]);
  const cv = new Canvas(128);
  const cols = 6;
  const rows = 8;
  cv.each((u, v) => {
    const su = u * cols;
    const sv = v * rows;
    const r0 = Math.floor(sv);
    let k = 0.05;
    let found = false;
    for (let dr = -1; dr <= 1 && !found; dr++) {
      const r = r0 + dr;
      const rr = ((r % rows) + rows) % rows;
      const off = (rr & 1) * 0.5;
      const cy = r + 0.2;
      for (let di = -1; di <= 1; di++) {
        const ci = Math.floor(su - off) + di;
        const cx = ci + 0.5 + off;
        const dx = (su - cx) / 0.56;
        const dy = (sv - cy) / 1.0;
        const q = dx * dx + dy * dy;
        if (q < 1 && dy > -0.45) {
          const id = hash2(((ci % cols) + cols) % cols, rr, 1101);
          const rim = sstep(0.72, 1, q);
          const ridge = Math.exp(-dx * dx * 14) * 0.25;
          k = 0.2 + id * 0.25 + sstep(-0.4, 0.9, dy) * 0.4 + ridge - rim * 0.55;
          found = true;
          break;
        }
      }
    }
    R(punch(k + (tfbm(u, v, 24, 24, 2, 1102) - 0.5) * 0.25, 1.4));
    cv.c();
  });
  return cv.grain(0.18, 1103);
}

function hairTex(): Canvas {
  const R = ramp([0x1e1e24, 0x60606c, 0xa4a4b2, 0xdcdce8, 0xffffff]);
  const cv = new Canvas(128);
  cv.each((u, v) => {
    const w = tfbm(u, v, 3, 2, 2, 1201) - 0.5;
    const strand = tfbm(u + w * 0.08, v, 64, 2, 3, 1202, 0.6);
    const lock = tfbm(u + w * 0.15, v, 8, 2, 3, 1203);
    R(punch(strand * 0.6 + lock * 0.4, 3.2));
    cv.c();
  });
  return cv.grain(0.14, 1204);
}

function waterTex(): Canvas {
  const R = ramp([0x3e5098, 0x5c74c0, 0x98b4ec, 0xffffff], [0, 0.4, 0.78, 1]);
  const cv = new Canvas(128);
  cv.each((u, v, x, y) => {
    const w1 = tfbm(u, v, 3, 3, 3, 1301) - 0.5;
    const w2 = tfbm(u, v, 3, 3, 3, 1302) - 0.5;
    const a = tridge(u + w1 * 0.16, v + w2 * 0.07, 3, 10, 3, 1303);
    const b = tridge(u - w2 * 0.1, v + w1 * 0.08, 5, 16, 2, 1304);
    const swell = tfbm(u, v, 2, 4, 3, 1305);
    const k = Math.pow(a * 0.6 + b * 0.4, 2.4) * 1.5 + (swell - 0.5) * 0.5 + 0.12;
    R(k);
    cv.c();
    if (hash2(x, y, 1306) > 0.992) cv.mul(1.5);
  });
  return cv.grain(0.1, 1307);
}

function windowTex(seed: number, glass: number[], frameHex: number): Canvas {
  const R = ramp(glass);
  const cv = new Canvas(128);
  const fr = 0.07;
  cv.each((u, v, x, y) => {
    const iu = (u - fr) / (1 - 2 * fr);
    const iv = (v - fr) / (1 - 2 * fr);
    const frame = u < fr || u > 1 - fr || v < fr || v > 1 - fr;
    const bar = Math.abs(iu - 0.5) < 0.04 || Math.abs(iv - 0.36) < 0.032 || Math.abs(iv - 0.69) < 0.032;
    if (frame || bar) {
      const g = 0.7 + tfbm(u, v, 30, 6, 2, seed + 9) * 0.6;
      cv.rgb(hexR(frameHex) * g, hexG(frameHex) * g, hexB(frameHex) * g);
      return;
    }
    const n = tfbm(u, v, 5, 5, 4, seed, 0.6);
    const drip = tfbm(u, v, 4, 14, 3, seed + 1);
    const cu = Math.abs(iu - 0.5) * 2;
    const cv2 = Math.abs(iv - 0.5) * 2;
    const centre = 1 - Math.max(cu, cv2);
    let k = punch(n * 0.6 + drip * 0.4, 3.2) * 0.75 + centre * 0.3 + 0.08;
    // Lead cames in a diamond lattice.
    const d1 = Math.abs(fract(iu * 3 + iv * 4.5) - 0.5);
    const d2 = Math.abs(fract(iu * 3 - iv * 4.5) - 0.5);
    if (d1 < 0.03 || d2 < 0.03) k *= 0.62;
    // Soot near the bars.
    const nb = Math.min(Math.abs(iu - 0.5), Math.abs(iv - 0.36), Math.abs(iv - 0.69), iu, 1 - iu, iv, 1 - iv);
    k *= mix(0.55, 1, sstep(0.03, 0.12, nb));
    R(k);
    cv.c();
    if (hash2(x, y, seed + 2) > 0.985) cv.mul(1.25);
  });
  return cv.grain(0.14, seed + 3);
}

// ───────────────────────────── foliage cut-outs ─────────────────────────────

function leafHex(cv: Canvas, x: number, y: number, rx: number, ry: number, rot: number, hex: number, k: number): void {
  cv.leaf(x, y, rx, ry, rot, hexR(hex) * k, hexG(hex) * k, hexB(hex) * k);
}

function foliagePine(): Canvas {
  const cv = new Canvas(128, true);
  const rnd = mulberry32(1401);
  const pal = [0x04180f, 0x0a2c1c, 0x12452a, 0x1e6238, 0x3a8a4c];
  const tiers = 9;
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1);
    const y = 0.05 + f * 0.8;
    const half = 0.05 + f * 0.43;
    const boughs = 5 + Math.floor(f * 9);
    for (let s = 0; s < boughs; s++) {
      const side = s / (boughs - 1) * 2 - 1;
      const bx = 0.5 + side * half;
      const by = y + Math.abs(side) * 0.1 + rnd() * 0.02;
      // needles along the bough from trunk to tip
      const steps = 4 + Math.floor(Math.abs(side) * half * 26);
      for (let j = 0; j <= steps; j++) {
        const q = j / steps;
        const px = 0.5 + (bx - 0.5) * q + (rnd() - 0.5) * 0.02;
        const py = y + (by - y) * q + (rnd() - 0.5) * 0.02;
        const c = pal[Math.min(pal.length - 1, ((rnd() * 3) | 0) + (rnd() < 0.3 + (1 - f) * 0.2 ? 2 : 0))];
        const len = 0.035 + rnd() * 0.045;
        const ang = Math.PI / 2 - side * 0.9 + (rnd() - 0.5) * 0.9;
        cv.stroke(px, py, px + Math.cos(ang) * len, py + Math.sin(ang) * len, 0.014, hexR(c), hexG(c), hexB(c), 1.25);
      }
    }
  }
  // trunk hint at the foot
  cv.stroke(0.5, 0.84, 0.5, 0.97, 0.03, 0.1, 0.06, 0.04, 1);
  return cv.bleed().grain(0.2, 1402);
}

function foliageCluster(seed: number, pal: number[], count: number, size: number, twigs: boolean, twigHex: number): Canvas {
  const cv = new Canvas(128, true);
  const rnd = mulberry32(seed);
  if (twigs) {
    const tr = hexR(twigHex);
    const tg = hexG(twigHex);
    const tb = hexB(twigHex);
    const branch = (x: number, y: number, ang: number, len: number, w: number, depth: number): void => {
      const x1 = x + Math.cos(ang) * len;
      const y1 = y + Math.sin(ang) * len;
      cv.stroke(x, y, x1, y1, w, tr, tg, tb, 1);
      if (depth <= 0) return;
      const kids = 2 + (rnd() < 0.4 ? 1 : 0);
      for (let i = 0; i < kids; i++) branch(x1, y1, ang + (rnd() - 0.5) * 1.5, len * (0.6 + rnd() * 0.25), Math.max(0.008, w * 0.65), depth - 1);
    };
    for (let i = 0; i < 5; i++) branch(0.5, 0.95, -Math.PI / 2 + (i - 2) * 0.42 + (rnd() - 0.5) * 0.2, 0.2 + rnd() * 0.06, 0.03, 3);
  }
  for (let i = 0; i < count; i++) {
    const a = rnd() * TAU;
    const r = Math.sqrt(rnd()) * 0.46;
    const x = 0.5 + Math.cos(a) * r;
    const y = 0.5 + Math.sin(a) * r * 0.95;
    // ragged silhouette + holes
    const m = tfbm(x, y, 5, 5, 3, seed + 1);
    if (m < 0.38 + r * 0.25) continue;
    const depth = i / count;
    const c = pal[Math.min(pal.length - 1, (depth * pal.length * 0.75 + rnd() * pal.length * 0.4) | 0)];
    const s = size * (0.7 + rnd() * 0.7);
    leafHex(cv, x, y, s, s * (0.5 + rnd() * 0.25), rnd() * TAU, c, 0.8 + rnd() * 0.45);
  }
  return cv.bleed().grain(0.18, seed + 2);
}

function foliageWillow(): Canvas {
  const cv = new Canvas(128, true);
  const rnd = mulberry32(1501);
  const pal = [0x16300a, 0x345c12, 0x5c8a1e, 0x8cb430, 0xc4dc58];
  for (let s = 0; s < 30; s++) {
    let x = 0.04 + (s / 29) * 0.92 + (rnd() - 0.5) * 0.03;
    const len = 0.55 + rnd() * 0.43;
    const sway = (rnd() - 0.5) * 0.004;
    const steps = Math.floor(len * 46);
    for (let j = 0; j < steps; j++) {
      const y = 0.02 + (j / 46) * 0.97;
      x += sway + (rnd() - 0.5) * 0.006;
      const c = pal[Math.min(4, ((rnd() * 3) | 0) + (j / steps > 0.6 ? 2 : 0))];
      cv.plot(Math.floor(x * 128), Math.floor(y * 128), hexR(0x1a2408), hexG(0x1a2408), hexB(0x1a2408));
      if (rnd() < 0.8) {
        const side = rnd() < 0.5 ? -1 : 1;
        leafHex(cv, x + side * 0.012, y + 0.008, 0.02, 0.007, Math.PI / 2 - side * 0.5, c, 0.8 + rnd() * 0.4);
      }
    }
  }
  return cv.bleed().grain(0.18, 1502);
}

function grassBlade(): Canvas {
  const cv = new Canvas(64, true);
  const rnd = mulberry32(1601);
  const pal = [0x0e2a0a, 0x1e4a12, 0x38701c, 0x5e962a];
  for (let i = 0; i < 26; i++) {
    const bx = 0.3 + rnd() * 0.4;
    const lean = (bx - 0.5) * 2.2 + (rnd() - 0.5) * 0.7;
    const h = 0.45 + rnd() * 0.52;
    const c = pal[(rnd() * pal.length) | 0];
    const r = hexR(c);
    const g = hexG(c);
    const b = hexB(c);
    let x = bx;
    let y = 1;
    const segs = 5;
    for (let s = 0; s < segs; s++) {
      const q = (s + 1) / segs;
      const nx = bx + lean * 0.3 * q * q;
      const ny = 1 - h * q;
      const k = 0.7 + q * 0.9;
      cv.stroke(x, y, nx, ny, 0.06 * (1 - q * 0.75), r * k, g * k, b * k, 1.15);
      x = nx;
      y = ny;
    }
  }
  return cv.bleed().grain(0.2, 1602);
}

// ───────────────────────────── fx sprites ─────────────────────────────

function glowTex(): Canvas {
  const cv = new Canvas(64, true);
  cv.each((u, v) => {
    const r = Math.hypot(u - 0.5, v - 0.5) * 2;
    const a = Math.pow(clamp01(1 - r), 2.2);
    cv.rgba(1, 1, 1, a);
  });
  return cv;
}

function sparkTex(): Canvas {
  const cv = new Canvas(32, true);
  cv.each((u, v) => {
    const dx = u - 0.5;
    const dy = v - 0.5;
    const r = Math.hypot(dx, dy) * 2;
    const core = Math.pow(clamp01(1 - r * 1.9), 1.4);
    const flare = clamp01(1 - r) * (Math.exp(-Math.abs(dx) * 46) + Math.exp(-Math.abs(dy) * 46)) * 0.7;
    cv.rgba(1, 1, 1, clamp01(core + flare));
  });
  return cv;
}

function smokeTex(): Canvas {
  const cv = new Canvas(64, true);
  cv.each((u, v) => {
    const r = Math.hypot(u - 0.5, v - 0.5) * 2;
    const n = tfbm(u, v, 4, 4, 4, 1701, 0.6);
    const a = clamp01(Math.pow(clamp01(1 - r), 1.3) * (0.25 + n * 1.5) - 0.08) * 0.85;
    const g = 0.65 + n * 0.45;
    cv.rgba(g, g, g, a);
  });
  return cv;
}

function flameTex(seed: number, stops: number[]): Canvas {
  const R = ramp(stops);
  const cv = new Canvas(64, true);
  cv.each((u, v) => {
    const y = 1 - v;
    const wob = (tnoise(y * 5, 0.5, 64, 4, seed) - 0.5) * 0.22 * y;
    const lick = 0.75 + 0.25 * tnoise(u * 7, y * 3, 64, 64, seed + 1);
    const w = 0.44 * Math.pow(clamp01(1 - y), 0.75) * lick * sstep(0, 0.12, y + 0.04);
    const x = Math.abs(u - 0.5 + wob);
    const inside = w > 0.001 ? 1 - x / w : 0;
    if (inside <= 0) {
      cv.rgba(1, 0.4, 0.05, 0);
      return;
    }
    const n = tfbm(u, v, 6, 6, 3, seed + 2, 0.6);
    const heat = clamp01(inside * (1.15 - y * 0.75) + (n - 0.5) * 0.35);
    R(heat);
    cv.rgba(C[0], C[1], C[2], clamp01(sstep(0, 0.4, inside) * (0.55 + heat * 0.6)));
  });
  return cv;
}

function swirlTex(): Canvas {
  const cv = new Canvas(128, true);
  cv.each((u, v) => {
    const dx = u - 0.5;
    const dy = v - 0.5;
    const r = Math.hypot(dx, dy) * 2;
    if (r >= 1) {
      cv.rgba(1, 1, 1, 0);
      return;
    }
    const ang = Math.atan2(dy, dx);
    const n = tfbm(u, v, 6, 6, 3, 1801, 0.6);
    const arms = 0.5 + 0.5 * Math.sin(ang * 3 + r * 13 + n * 5);
    const arms2 = 0.5 + 0.5 * Math.sin(ang * 5 - r * 22 + n * 7);
    const core = Math.pow(1 - r, 2.5);
    const a = clamp01((Math.pow(arms, 2.2) * 0.75 + Math.pow(arms2, 4) * 0.35) * Math.pow(1 - r, 0.6) * sstep(1, 0.86, r) + core * 0.9);
    const w = 0.55 + arms * 0.45;
    cv.rgba(w, w, w, a);
  });
  return cv;
}

function beamTex(): Canvas {
  const cv = new Canvas(32, true);
  cv.each((_u, v) => {
    const d = 1 - Math.abs(v * 2 - 1);
    cv.rgba(1, 1, 1, clamp01(Math.pow(d, 2.4) + (d > 0.8 ? 0.5 : 0)));
  });
  return cv;
}

function emberTex(): Canvas {
  const R = ramp([0x0a0200, 0x5a0c00, 0xd83c00, 0xffa010, 0xfff0a0]);
  const cv = new Canvas(64);
  cv.each((u, v) => {
    tworley(u, v, 6, 6, 1901);
    const e = W.f2 - W.f1;
    const n = tfbm(u, v, 8, 8, 3, 1902, 0.6);
    R(punch(0.15 + W.id * 0.5 + (n - 0.5) * 0.9, 1.8) * sstep(0.02, 0.2, e) + (1 - sstep(0.0, 0.08, e)) * 0.75);
    cv.c();
  });
  return cv.grain(0.2, 1903);
}

// ───────────────────────────── registry ─────────────────────────────

const GENERATORS: Record<AnyTex, () => Canvas> = {
  grass: () => grassTex(101, [0x0a1c08, 0x173810, 0x2e5c18, 0x5a8a22, 0x9cc040]),
  grassDark: () => grassTex(111, [0x040e0a, 0x0a2218, 0x143a2a, 0x24583a, 0x4a8050]),
  moss: () =>
    mottle(121, [0x0a1a06, 0x284a0c, 0x5a8810, 0xa4c41e, 0xe0e85c], { f: 5, con: 3, fine: 0.4, grain: 0.24 }, (cv, u, v, x, y) => {
      tworley(u, v, 11, 11, 122);
      cv.mul(mix(1.25, 0.7, sstep(0.1, 0.6, W.f1)));
      if (hash2(x, y, 123) > 0.97) cv.mul(1.5);
    }),
  dirt: () =>
    mottle(131, [0x160c06, 0x38220f, 0x684620, 0x987234, 0xc8a658], { f: 4, con: 2.9, fine: 0.35, grain: 0.24 }, (cv, u, v) => {
      tworley(u, v, 14, 14, 132);
      if (W.f1 < 0.1 + W.id * 0.14) cv.mul(W.id > 0.5 ? 1.5 : 0.5);
    }),
  leaves: leavesTex,
  sand: () =>
    mottle(141, [0x5e4e30, 0x988254, 0xc6b484, 0xe6dab0, 0xfaf2d0], { f: 4, con: 2.2, fine: 0.45, grain: 0.22 }, (cv, u, v) => {
      const w = tfbm(u, v, 3, 3, 3, 142);
      cv.mul(1 + Math.sin((v + w * 0.25) * TAU * 9) * 0.1);
    }),
  snow: () =>
    mottle(151, [0x5e76b4, 0x9cb2dc, 0xd4e2f6, 0xf6faff, 0xffffff], { f: 3, con: 2.2, fine: 0.2, grain: 0.1 }, (cv, _u, _v, x, y) => {
      if (hash2(x, y, 152) > 0.985) cv.rgb(1, 1, 1);
    }),
  swampMud: () =>
    mottle(161, [0x060805, 0x15180b, 0x2a2c14, 0x464822, 0x6c7a3c], { f: 4, con: 2.8, fine: 0.35, grain: 0.24 }, (cv, u, v) => {
      tworley(u + (tfbm(u, v, 4, 4, 2, 162) - 0.5) * 0.15, v, 6, 6, 163);
      const rim = sstep(0.32, 0.26, W.f1) * sstep(0.18, 0.26, W.f1);
      cv.mul(1 + rim * 0.9 - sstep(0.26, 0.1, W.f1) * 0.45);
    }),
  cobble: () => cobbleTex(201, 0),
  cobbleMoss: () => cobbleTex(201, 1),
  flagstone: flagstoneTex,
  stoneWall: () => stoneWallTex(211, [0x0e0e0c, 0x3a3830, 0x6c685a, 0x9a947e, 0xcac4aa], 0),
  stoneWallMoss: () => stoneWallTex(211, [0x0c0e0a, 0x30342a, 0x5c5e4c, 0x868670, 0xb4b296], 1),
  darkStone: darkStoneTex,
  obsidian: obsidianTex,
  rock: () => rockTex(221, [0x100e0b, 0x38332a, 0x686050, 0x988e76, 0xc6bea2], 1, 1),
  cliff: () => rockTex(231, [0x080503, 0x28180c, 0x583a1c, 0x88622e, 0xb88e50], 4, 0.75),
  wood: () => woodTex(241, [0x120803, 0x36200e, 0x66421e, 0x946836, 0xba8e52]),
  woodDark: () => woodTex(251, [0x020202, 0x0e0906, 0x20150d, 0x362519, 0x52402e]),
  bark: () => barkTex(261, [0x080402, 0x2a1408, 0x5a3010, 0x8c541e, 0xc48a3a]),
  barkDark: () => barkTex(271, [0x020303, 0x08100f, 0x142422, 0x26403c, 0x426458]),
  thatch: thatchTex,
  roofSlate: slateTex,
  plaster: plasterTex,
  clothPurple: () => clothTex(281, [0x0a0322, 0x26106c, 0x4a26bc, 0x7e56ee, 0xdcc8ff]),
  clothBlack: () => clothTex(282, [0x020203, 0x0a090e, 0x1a1820, 0x33303c, 0x5e5a6c]),
  clothRed: () => clothTex(283, [0x1a0204, 0x560809, 0x981810, 0xd83c18, 0xff9858]),
  clothGreen: () => clothTex(284, [0x021208, 0x093818, 0x18682a, 0x3a9c44, 0xa0dc84]),
  clothBrown: () => clothTex(285, [0x0a0503, 0x26160e, 0x462a1a, 0x6e482c, 0xb89270]),
  clothBlue: () => clothTex(286, [0x020726, 0x091a66, 0x1838ac, 0x3c6ce0, 0xb4d4ff]),
  clothOrange: () => clothTex(287, [0x260902, 0x742806, 0xc4500c, 0xf08a20, 0xffd478]),
  metal: () => metalTex(291, [0x585c68, 0x7a808c, 0x989eaa, 0xbcc2ce, 0xf0f3f8], 0.12, 1.5),
  metalDark: () => metalTex(292, [0x020203, 0x0b0c0f, 0x1a1c22, 0x2e3139, 0x5c606c], 0.3),
  gold: () => metalTex(293, [0x261402, 0x764608, 0xc48612, 0xf0c02e, 0xfff2a4], 0),
  bone: boneTex,
  skin: () => mottle(1011, [0x54301f, 0x946040, 0xc48c64, 0xdeae86, 0xf0cca8], { f: 5, con: 1.8, fine: 0.3, grain: 0.12 }),
  scales: scalesTex,
  hair: hairTex,
  water: waterTex,
  windowGlow: () => windowTex(1021, [0x6a1c02, 0xc8540a, 0xf49a1c, 0xffd24c, 0xfff6b8], 0x1c1008),
  windowGreen: () => windowTex(1031, [0x072e02, 0x248006, 0x5cc80e, 0xa6f62c, 0xecffa8], 0x060a05),
  foliagePine,
  foliageLeaf: () => foliageCluster(1411, [0x082c10, 0x12501c, 0x1e7a2a, 0x34a03c, 0x74d864], 520, 0.034, false, 0),
  foliageAutumn: () => foliageCluster(1421, [0x5e1406, 0x8e2408, 0xbc440e, 0xe07a1c, 0xf2b03a], 300, 0.024, true, 0x0c0705),
  foliageWillow,
  grassBlade,
  glow: glowTex,
  spark: sparkTex,
  smoke: smokeTex,
  flame: () => flameTex(2001, [0xa01400, 0xff5a00, 0xffb41e, 0xfff0a0, 0xffffff]),
  flameBlue: () => flameTex(2011, [0x1028c0, 0x2a6cff, 0x6cc0ff, 0xd0f0ff, 0xffffff]),
  swirl: swirlTex,
  beam: beamTex,
  ember: emberTex,
};

export class TextureLibrary {
  private cache = new Map<AnyTex, THREE.Texture>();
  private anisotropy: number;

  constructor(renderer: THREE.WebGLRenderer) {
    this.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  }

  get(name: AnyTex): THREE.Texture {
    let t = this.cache.get(name);
    if (t) return t;
    const gen = GENERATORS[name];
    if (!gen) throw new Error(`[art] unknown texture "${name}"`);
    t = gen().toTexture(name, this.anisotropy);
    // Internal fx strip: soft across, tiles along. Every public texture stays RepeatWrapping.
    if (name === 'beam') t.wrapT = THREE.ClampToEdgeWrapping;
    this.cache.set(name, t);
    return t;
  }
}
