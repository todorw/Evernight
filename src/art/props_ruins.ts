/**
 * The dark teal-grey ruin kit (King's Rest) and the indigo crystal spikes of
 * the Obsidian Spires.
 */
import * as THREE from 'three';
import { archPts, Builder, M4, type ArchKind } from './geo';
import { brokenTop, door, fireBasket, ringFrame, rubble, TAU, WARM, win } from './parts';
import { noise2 } from '../core/rng';

const PI = Math.PI;
const H = PI / 2;
const SQ = Math.SQRT2;

/**
 * A ruined wall from (x0,z0) to (x1,z1): a run of masonry columns whose heights follow
 * heightAt(t) (t = 0..1 along the wall), giving a stepped, broken skyline.
 */
function ruinWall(b: Builder, mat: THREE.Material, x0: number, z0: number, x1: number, z1: number, thick: number, heightAt: (t: number) => number, tint = 0xffffff, collide = true): void {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const ry = -Math.atan2(z1 - z0, x1 - x0);
  const n = Math.max(1, Math.round(len / 1.15));
  const k = b.S / b.tile;
  let maxH = 0;
  for (let i = 0; i < n; i++) {
    const t0 = i / n;
    const t1 = (i + 1) / n;
    const tm = (t0 + t1) / 2;
    const h = heightAt(tm);
    if (h <= 0.15) continue;
    maxH = Math.max(maxH, h);
    const seg = len / n;
    const cx = x0 + (x1 - x0) * tm;
    const cz = z0 + (z1 - z0) * tm;
    b.box(mat, seg + 0.02, h, thick * (0.94 + b.rng() * 0.1), { x: cx, z: cz, ry, tint, ao: 0.45, uvo: [t0 * len * k, 0], wob: 0.03, wobF: 1.1 });
    // a jagged stub on some columns
    if (b.rng() < 0.45) b.cyl(mat, seg * 0.12, seg * 0.55, b.r(0.3, 1.0), 4, { x: cx + b.r(-0.1, 0.1), y: h - 0.02, z: cz, ry: ry + PI / 4, tint, sz: thick / seg * 0.8, wob: 0.04, wobF: 1.5 }, 'top');
  }
  if (collide && maxH > 0.8) b.rect((x0 + x1) / 2, (z0 + z1) / 2, len / 2, thick / 2 + 0.05, ry, maxH);
}

/** Square tapered monolith with a plinth; top is pronged when broken. */
function squarePillar(b: Builder, mat: THREE.Material, x: number, z: number, w: number, h: number, broken: boolean, tint = 0xffffff, lean: [number, number] = [0, 0]): void {
  const m = M4(x, 0, z, lean[0], b.r(-0.1, 0.1), lean[1]);
  b.box(mat, w * 1.35, 0.5, w * 1.35, { m, tint: 0x8a9a94, ao: 0.5 });
  b.cyl(mat, w * 0.43 * SQ, w * 0.5 * SQ, h - 0.5, 4, { m, y: 0.5, ry: PI / 4, tint, ao: 0.35, wob: 0.035, wobF: 0.9 }, 'top', 3);
  if (broken) brokenTop(b, mat, w * 0.82, w * 0.82, h - 0.03, 3, Math.max(0.7, h * 0.16), { m, tint });
  else {
    b.box(mat, w * 1.2, 0.35, w * 1.2, { m, y: h, tint: 0x9aaaa4 });
    b.box(mat, w * 1.0, 0.25, w * 1.0, { m, y: h - 0.25, tint: 0x8a9a94 });
  }
}

/** Crenellations along the top edges of a rectangular footprint. */
function merlons(b: Builder, mat: THREE.Material, cx: number, cz: number, w: number, d: number, y: number, tint = 0xffffff): void {
  const mw = 0.8;
  const place = (x: number, z: number, ry: number): void => b.box(mat, mw, 0.9, 0.45, { x, y, z, ry, tint });
  const nx = Math.max(2, Math.floor(w / 1.5));
  const nz = Math.max(2, Math.floor(d / 1.5));
  for (let i = 0; i < nx; i++) {
    const x = cx - w / 2 + mw / 2 + ((w - mw) * i) / (nx - 1);
    place(x, cz + d / 2 - 0.225, 0);
    place(x, cz - d / 2 + 0.225, 0);
  }
  for (let i = 1; i < nz - 1; i++) {
    const z = cz - d / 2 + mw / 2 + ((d - mw) * i) / (nz - 1);
    place(cx + w / 2 - 0.225, z, H);
    place(cx - w / 2 + 0.225, z, H);
  }
}

// ───────────────────────────── keep & walls ─────────────────────────────

export function keepRuin(b: Builder, variant: number): void {
  const stone = b.m('darkStone');
  const flag = b.m('flagstone');
  const R = 8.5;
  const T = 1.6;
  const sd = 900 + variant * 13;
  const jag = (t: number, s: number): number => noise2(t * 5.5, s, sd) * 2 - 1;

  // cracked court
  b.box(flag, R * 2 - 1, 0.3, R * 2 - 1, { y: -0.18, tint: 0x6a7480, uvo: [0, 0], tile: 3 });
  b.box(flag, 6.5, 0.26, 5, { y: 0.08, z: -R + 3.6, tint: 0x7a8490, tile: 3 });
  b.box(flag, 5.3, 0.26, 3.8, { y: 0.3, z: -R + 3.3, tint: 0x8a94a0, tile: 3 });

  // back wall: tall, with a great bite out of it
  ruinWall(b, stone, -R, -R, R, -R, T, (t) => 8.5 + jag(t, 1) * 2.2 - Math.max(0, 1 - Math.abs(t - 0.68) * 7) * 5.5);
  // left wall: marches down toward the front
  ruinWall(b, stone, -R, -R, -R, R, T, (t) => Math.max(0, 7.5 - t * 5 + jag(t, 2) * 1.8));
  // right wall: broken through in the middle
  ruinWall(b, stone, R, -R, R, -1.6, T, (t) => Math.max(0, 6.5 - t * 4.5 + jag(t, 3) * 1.6));
  ruinWall(b, stone, R, 1.8, R, R, T, (t) => Math.max(0, 1.2 + t * 2.6 + jag(t, 4) * 1.2));
  // front wall: two stubs either side of the way in
  ruinWall(b, stone, -R, R, -3, R, T, (t) => 3.2 + jag(t, 5) * 1.3 + t * 1.2);
  ruinWall(b, stone, 3, R, R, R, T, (t) => 4 + jag(t, 6) * 1.4 - t * 1.6);

  // gate pillars and corner towers — tall pronged monoliths as in the throne-room reference
  squarePillar(b, stone, -3, R, 2.0, 9.5, true, 0xffffff, [0, 0.015]);
  squarePillar(b, stone, 3, R, 2.0, 7.2, true, 0xffffff, [0.02, -0.02]);
  b.rect(-3, R, 1.35, 1.35);
  b.rect(3, R, 1.35, 1.35);
  squarePillar(b, stone, -R, -R, 4.2, 13.5, true, 0xe8f0f0);
  squarePillar(b, stone, R, -R, 4.0, 9.0, true, 0xe8f0f0, [0, 0.02]);
  b.rect(-R, -R, 2.9, 2.9);
  b.rect(R, -R, 2.8, 2.8);

  // inner colonnade flanking the dais
  const cols: [number, number, number][] = [[-4.4, -4.2, 8.2], [4.4, -4.2, 6.0], [-4.4, 1.2, 4.6], [4.4, 1.2, 7.4]];
  for (const [x, z, h] of cols) {
    squarePillar(b, stone, x, z, 1.35, h, true);
    b.rect(x, z, 0.95, 0.95);
  }
  // a fallen column drum and heaps of rubble
  b.cyl(stone, 0.62 * SQ, 0.66 * SQ, 3.4, 4, { x: 2.2, y: 0.55, z: 4.6, rx: H, ry: 0.7, rz: PI / 4, wob: 0.04, wobF: 1 }, 'both');
  b.rect(2.2, 4.6, 0.7, 1.8, 0.7, 1.2);
  rubble(b, stone, R - 0.3, 0, 2.2, 12, 0.6);
  rubble(b, stone, 3.6, -R + 1.4, 1.8, 9, 0.55);
  rubble(b, stone, -5.6, 5.6, 1.6, 7, 0.45);
  rubble(b, stone, 0.6, R + 1.2, 1.4, 5, 0.4);

  b.anchor('throne', 0, 0.56, -R + 3.0);
  b.anchor('center', 0, 0.12, 0);
  b.anchor('entrance', 0, 0, R + 2.5);
}

export function castleGate(b: Builder, variant: number): void {
  const v = ((variant % 2) + 2) % 2;
  const stone = b.m('darkStone');
  const iron = b.m('metalDark');
  const tw = 4.6;
  const tx = 5.4;
  const th = v === 0 ? 11 : 9.5;
  const wallH = 8;
  const thick = 2.6;
  const ow = 4.2;
  const oh = 5.4;
  const span = tx * 2 - tw + 0.4;

  // curtain between the towers with the gate arch cut through it
  const s = new THREE.Shape();
  s.moveTo(-span / 2, 0);
  s.lineTo(-span / 2, wallH);
  s.lineTo(span / 2, wallH);
  s.lineTo(span / 2, 0);
  const pts = archPts(ow, oh, v === 0 ? 'gothic' : 'round', 6);
  for (let i = pts.length - 1; i >= 0; i--) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  b.extrude(stone, s, thick, { z: -thick / 2, ao: 0.3 });
  merlons(b, stone, 0, 0, span, thick, wallH);
  // arch ring stones
  b.band(stone, pts, 0.35, 0.18, { z: thick / 2, tint: 0xa8b8b4 });
  b.band(stone, pts.slice().reverse().map(([x, y]) => [-x, y] as [number, number]), 0.35, 0.18, { z: -thick / 2, ry: PI, tint: 0xa8b8b4 });

  for (const sx of [-1, 1]) {
    const h = sx < 0 ? th : th - (v === 1 ? 2.5 : 0);
    b.box(stone, tw + 0.5, 0.8, tw + 0.5, { x: sx * tx, tint: 0x8a9a94, ao: 0.5 });
    b.box(stone, tw, h, tw, { x: sx * tx, ao: 0.4, aoTop: 0.15 });
    if (v === 1 && sx > 0) brokenTop(b, stone, tw * 0.9, tw * 0.9, h - 0.05, 4, 2.4, { m: M4(sx * tx, 0, 0) });
    else {
      b.box(stone, tw + 0.5, 0.5, tw + 0.5, { x: sx * tx, y: h - 0.5, tint: 0xa0b0ac });
      merlons(b, stone, sx * tx, 0, tw + 0.5, tw + 0.5, h);
    }
    // arrow slits
    for (const y of [3.2, 6.6]) {
      b.quad(iron, 0.22, 1.3, { x: sx * tx, y, z: tw / 2 + 0.02, tint: 0x101010 });
      b.quad(iron, 0.22, 1.3, { x: sx * tx, y, z: -tw / 2 - 0.02, ry: PI, tint: 0x101010 });
    }
    b.rect(sx * tx, 0, tw / 2 + 0.3, tw / 2 + 0.3);
    // gate torches
    b.box(iron, 0.07, 0.07, 0.7, { x: sx * (ow / 2 + 0.85), y: 3.3, z: thick / 2 + 0.3 });
    fireBasket(b, sx * (ow / 2 + 0.85), 3.3, thick / 2 + 0.75, 0.24, 0, 13);
  }

  // raised portcullis showing its teeth
  for (let i = 0; i < 8; i++) {
    const x = -ow / 2 + 0.3 + (i * (ow - 0.6)) / 7;
    b.box(iron, 0.1, 2.2, 0.1, { x, y: oh - 2.0 - (v === 0 ? Math.abs(x) * 0.35 : 0), tile: 1 });
    b.cone(iron, 0.09, 0.3, 4, { x, y: oh - 2.0 - (v === 0 ? Math.abs(x) * 0.35 : 0), rx: PI, tile: 1 });
  }
  for (const y of [oh - 1.5, oh - 0.9]) b.box(iron, ow - 0.2, 0.1, 0.08, { y, tile: 1 });

  // tattered banner over the arch
  b.quad(b.m(v === 0 ? 'clothRed' : 'clothBlack', { doubleSide: true }), 1.6, 2.4, { y: wallH - 1.5, z: thick / 2 + 0.22, tint: 0x9a8a8a }, true);

  rubble(b, stone, -tx - 2.4, 2.4, 1.5, 6, 0.5);
  b.anchor('gate', 0, 0, 0);
  b.anchor('front', 0, 0, thick / 2 + 3.5);
  b.anchor('back', 0, 0, -thick / 2 - 3.5);
}

export function wallSegment(b: Builder, variant: number): void {
  const v = ((variant % 4) + 4) % 4;
  const stone = b.m('darkStone');
  const L = 8;
  const T = 1.4;
  const sd = 1200 + variant * 7;
  const jag = (t: number): number => noise2(t * 6, 3.3, sd) * 2 - 1;
  if (v === 0) {
    b.box(stone, L, 5.2, T, { ao: 0.4, uvo: [0, 0] });
    b.box(stone, L, 0.6, T + 0.4, { tint: 0x8a9a94, ao: 0.5 });
    b.box(stone, L, 0.3, T + 0.3, { y: 5.2, tint: 0xa0b0ac });
    merlons(b, stone, 0, 0, L, T + 0.3, 5.5);
    b.rect(0, 0, L / 2, T / 2 + 0.2);
  } else if (v === 1) {
    ruinWall(b, stone, -L / 2, 0, L / 2, 0, T, (t) => Math.max(0.6, 5.6 - t * 4.2 + jag(t) * 1.3));
    rubble(b, stone, L / 2 - 0.5, 0.9, 1.3, 6, 0.45);
  } else if (v === 2) {
    ruinWall(b, stone, -L / 2, 0, -1.3, 0, T, (t) => 5 - t * t * 3 + jag(t) * 0.9);
    ruinWall(b, stone, 1.5, 0, L / 2, 0, T, (t) => 2.2 + t * 2.6 + jag(t + 2) * 0.9);
    rubble(b, stone, 0.1, 0.3, 1.5, 9, 0.5);
  } else {
    ruinWall(b, stone, -L / 2, 0, L / 2, 0, T, (t) => Math.max(0.3, 1.6 + jag(t) * 1.3), 0xffffff);
    rubble(b, stone, -1, -0.8, 1.6, 5, 0.4);
  }
  b.anchor('left', -L / 2, 0, 0);
  b.anchor('right', L / 2, 0, 0);
}

export function towerRound(b: Builder, variant: number): void {
  const v = ((variant % 3) + 3) % 3;
  const stone = b.m('darkStone');
  const iron = b.m('metalDark');
  const r = 3;
  const h = [12, 8.5, 17][v];
  b.cyl(stone, r + 0.35, r + 0.6, 0.9, 16, { tint: 0x8a9a94, ao: 0.5 });
  b.lathe(stone, [[r + 0.15, 0.7], [r, 3], [r - 0.15, h * 0.7], [r - 0.12, h]], 16, { ao: 0.4, wob: 0.05, wobF: 0.4, tint: v === 2 ? 0x8088a0 : 0xffffff });
  if (v === 0) {
    b.lathe(stone, [[r - 0.12, h - 0.6], [r + 0.45, h], [r + 0.45, h + 0.5]], 16, { tint: 0xa0b0ac });
    b.disc(stone, r + 0.45, 16, { y: h + 0.5, rx: -H, tint: 0x70807c }, true);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      b.box(stone, 0.95, 1.0, 0.5, { x: Math.sin(a) * (r + 0.2), y: h + 0.5, z: Math.cos(a) * (r + 0.2), ry: a });
    }
  } else if (v === 1) {
    // shattered crown
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + b.r(-0.1, 0.1);
      if (i % 4 === 3) continue;
      b.cyl(stone, 0.12, 0.75, b.r(0.8, 3.2), 4, { x: Math.sin(a) * (r - 0.4), y: h - 0.1, z: Math.cos(a) * (r - 0.4), ry: a + PI / 4, sz: 0.6, wob: 0.05, wobF: 1.2 }, 'top');
    }
    b.disc(stone, r - 0.2, 14, { y: h - 0.4, rx: -H, tint: 0x506058 }, true);
    rubble(b, stone, r + 1.2, 0.6, 1.6, 8, 0.5);
  } else {
    // the black tower of Glasslake: corbelled crown and a needle roof
    const roofM = b.m('roofSlate');
    b.lathe(stone, [[r - 0.12, h - 0.8], [r + 0.5, h], [r + 0.5, h + 0.4]], 16, { tint: 0x7078a0 });
    b.lathe(roofM, [[r + 0.9, -0.3], [r + 0.55, 0], [r * 0.6, 2.4], [r * 0.28, 5.6], [0.08, 9.2], [0, 10]], 14, { y: h + 0.4, tint: 0x7080b0, tile: 3 });
    b.disc(b.m('woodDark'), r + 0.55, 14, { y: h + 0.38, rx: H, tint: 0x606060, tile: 2 }, true);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.4;
      win(b, ringFrame(0, 0, r - 0.2, a, h - 3.4), 0.7, 1.6, 'gothic', { frame: 'darkStone', depth: 0.24, t: 0.12, dark: i === 2 });
    }
    win(b, ringFrame(0, 0, r - 0.12, 1.2, h * 0.45), 0.6, 1.3, 'gothic', { frame: 'darkStone', depth: 0.24, t: 0.12 });
    b.light(0, h - 2.4, r + 1.6, WARM, 1.2, 16);
  }
  // arrow slits and a low door
  const slits = v === 2 ? [[2.6, 5], [4.4, 9.5]] : [[0.9, 4.2], [2.6, 7.4], [4.6, 5.2]];
  for (const [a, y] of slits) {
    if (y > h - 1.5) continue;
    b.quad(iron, 0.22, 1.3, { m: ringFrame(0, 0, r - 0.02, a, y), tint: 0x0c0c0c });
  }
  door(b, ringFrame(0, 0, r + 0.02, 0, 0.72), 1.2, 2.2, 'round', { frame: 'darkStone', frameTint: 0x9aaaa4, step: false });
  b.box(b.m('flagstone'), 2.0, 0.36, 0.9, { y: 0.36, z: r + 0.55, tint: 0x8a8a90, bottom: false });
  b.box(b.m('flagstone'), 2.4, 0.36, 1.5, { z: r + 0.85, tint: 0x8a8a90, bottom: false });

  b.circle(0, 0, r + 0.5);
  b.anchor('door', 0, 0, r + 2.4);
  b.anchor('top', 0, h + 0.5, 0);
}

// ───────────────────────────── pillars & arches ─────────────────────────────

export function pillar(b: Builder, variant: number): void {
  const v = ((variant % 4) + 4) % 4;
  const stone = b.m('darkStone');
  const h = [8, 6.6, 9.4, 7.2][v];
  const w = [1.45, 1.3, 1.6, 1.4][v];
  const lean: [number, number] = v === 3 ? [0.05, -0.07] : [b.r(-0.012, 0.012), b.r(-0.012, 0.012)];
  squarePillar(b, stone, 0, 0, w, h, v !== 1, 0xffffff, lean);
  if (v === 2) rubble(b, stone, 0.9, 0.9, 1.1, 4, 0.35);
  b.rect(0, 0, w * 0.7, w * 0.7);
  b.anchor('top', 0, h, 0);
}

export function brokenPillar(b: Builder, variant: number): void {
  const v = ((variant % 4) + 4) % 4;
  const stone = b.m('darkStone');
  const h = [2.6, 1.5, 3.6, 2.0][v];
  const w = 1.4;
  const m = M4(0, 0, 0, b.r(-0.03, 0.03), b.r(0, 1), b.r(-0.03, 0.03));
  b.box(stone, w * 1.35, 0.5, w * 1.35, { m, tint: 0x8a9a94, ao: 0.5 });
  b.cyl(stone, w * 0.46 * SQ, w * 0.5 * SQ, h - 0.5, 4, { m, y: 0.5, ry: PI / 4, ao: 0.35, wob: 0.04, wobF: 1 }, 'top', 2);
  brokenTop(b, stone, w * 0.85, w * 0.85, h - 0.03, v === 1 ? 2 : 3, 0.9, { m });
  // the fallen shaft, in pieces
  const a = b.r(0, TAU);
  const pieces = v === 1 ? 3 : 2;
  let dist = 1.7;
  for (let i = 0; i < pieces; i++) {
    const len = b.r(1.1, 2.4);
    b.cyl(stone, w * 0.44 * SQ, w * 0.46 * SQ, len, 4, { x: Math.sin(a) * (dist + len / 2), y: w * 0.46, z: Math.cos(a) * (dist + len / 2), ry: a + b.r(-0.25, 0.25), rx: H + b.r(-0.08, 0.08), rz: PI / 4 + b.r(-0.2, 0.2), wob: 0.05, wobF: 1.1 }, 'both');
    b.circle(Math.sin(a) * (dist + len / 2), Math.cos(a) * (dist + len / 2), 0.8, 1.1);
    dist += len + b.r(0.3, 0.8);
  }
  rubble(b, stone, Math.sin(a) * 1.1, Math.cos(a) * 1.1, 1.2, 6, 0.38);
  b.rect(0, 0, w * 0.7, w * 0.7, 0, h);
}

export function arch(b: Builder, variant: number): void {
  const v = ((variant % 3) + 3) % 3;
  const stone = b.m('darkStone');
  const span = v === 2 ? 4.4 : 5;
  const ph = v === 2 ? 5.6 : 4.4;
  const pw = 1.3;
  const kind: ArchKind = v === 2 ? 'gothic' : 'round';
  const rise = v === 2 ? 3.6 : span / 2;
  const half = v === 1;

  squarePillar(b, stone, -span / 2 - pw / 2, 0, pw, ph, false);
  b.rect(-span / 2 - pw / 2, 0, pw * 0.7, pw * 0.7);
  if (half) {
    squarePillar(b, stone, span / 2 + pw / 2, 0, pw, ph * 0.55, true, 0xffffff, [0.03, 0.04]);
    rubble(b, stone, span / 2 - 0.6, 0.5, 1.6, 9, 0.5);
  } else {
    squarePillar(b, stone, span / 2 + pw / 2, 0, pw, ph, false);
  }
  b.rect(span / 2 + pw / 2, 0, pw * 0.7, pw * 0.7);

  // voussoir ring, extruded
  const outline = archPts(span, rise, kind, 7);
  const use = half ? outline.slice(0, Math.floor(outline.length * 0.62)) : outline;
  const depth = pw * 0.86;
  const t = 0.85;
  const shape = new THREE.Shape();
  const outer: [number, number][] = [];
  for (let i = 0; i < use.length; i++) {
    const p0 = use[Math.max(0, i - 1)];
    const p1 = use[Math.min(use.length - 1, i + 1)];
    let tx = p1[0] - p0[0];
    let ty = p1[1] - p0[1];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    const jagT = half && i === use.length - 1 ? t * 0.5 : t;
    outer.push([use[i][0] - ty * jagT, use[i][1] + tx * jagT]);
  }
  shape.moveTo(use[0][0], use[0][1]);
  for (let i = 1; i < use.length; i++) shape.lineTo(use[i][0], use[i][1]);
  for (let i = outer.length - 1; i >= 0; i--) shape.lineTo(outer[i][0], outer[i][1]);
  shape.closePath();
  b.extrude(stone, shape, depth, { y: ph + 0.35, z: -depth / 2, tint: 0xd8e4e0, wob: 0.03, wobF: 1.2 });
  if (!half) b.box(stone, 0.7, 0.9, depth + 0.16, { y: ph + 0.35 + rise - 0.1, tint: 0xa0b0ac });

  b.anchor('center', 0, 0, 0);
}

// ───────────────────────────── crystal ─────────────────────────────

function shard(b: Builder, mat: THREE.Material, x: number, y: number, z: number, r: number, h: number, ry: number, rx: number, rz: number, sides: number, tile: number, tint?: number): void {
  b.lathe(mat, [[r * 0.86, 0], [r, h * 0.1], [r * 0.84, h * 0.4], [r * 0.52, h * 0.72], [r * 0.2, h * 0.92], [0, h]], sides, {
    x, y, z, ry, rx, rz, wob: r * 0.2, wobF: 0.8 / Math.max(0.3, r), tile, tint, dirt: 0.3,
  });
}

export function obelisk(b: Builder, variant: number): void {
  const v = ((variant % 5) + 5) % 5;
  const crystal = b.m('obsidian', { flat: true, emissive: 0x2a1e80, emissiveIntensity: 0.3 });
  const h = [5.2, 4.2, 6.4, 3.4, 5.6][v];
  const r = [0.75, 0.9, 0.7, 0.8, 0.95][v];
  const lean = [0.06, -0.22, 0.14, 0.35, -0.1][v];
  shard(b, crystal, 0, -0.4, 0, r, h + 0.4, b.r(0, TAU), lean, b.r(-0.12, 0.12), 5, 2.4);
  const n = [3, 4, 2, 5, 3][v];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + b.r(-0.4, 0.4);
    const d = r * b.r(0.8, 1.5);
    const sh = h * b.r(0.22, 0.55);
    shard(b, crystal, Math.sin(a) * d, -0.3, Math.cos(a) * d, r * b.r(0.3, 0.55), sh, a, b.r(0.2, 0.6), b.r(-0.2, 0.2), 4, 2.4, 0xc8c0ff);
  }
  b.circle(0, 0, r * 1.15);
  b.anchor('top', Math.sin(0) * 0, h, 0);
}

/** Unit spire is 15 m tall; props.ts maps the requested size onto it. */
export function spire(b: Builder, variant: number): void {
  const v = ((variant % 5) + 5) % 5;
  const crystal = b.m('obsidian', { flat: true, emissive: 0x2a1e80, emissiveIntensity: 0.3 });
  const tile = 4.5;
  const h = 15;
  const r = [2.3, 2.7, 2.0, 2.5, 3.0][v];
  const lean = [0.03, -0.09, 0.07, 0.14, -0.04][v];
  const lz = [0.02, 0.05, -0.08, 0.03, 0.1][v];
  shard(b, crystal, 0, -1, 0, r, h + 1, b.r(0, TAU), lean, lz, 6, tile);
  // shoulder shards crowding the base
  const n = [4, 5, 3, 6, 5][v];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + b.r(-0.35, 0.35);
    const d = r * b.r(0.75, 1.25);
    shard(b, crystal, Math.sin(a) * d, -0.8, Math.cos(a) * d, r * b.r(0.3, 0.6), h * b.r(0.2, 0.62), a, b.r(0.1, 0.42), b.r(-0.15, 0.15), 5, tile, 0xd0c8ff);
  }
  // splinters higher up the flank
  for (let i = 0; i < 3; i++) {
    const a = b.r(0, TAU);
    const y = h * b.r(0.2, 0.45);
    const rr = r * (1 - y / h) * 0.75;
    shard(b, crystal, Math.sin(a) * rr, y, Math.cos(a) * rr, r * 0.22, h * b.r(0.14, 0.26), a, b.r(0.35, 0.7), 0, 4, tile, 0xe0d8ff);
  }
  // rock skirt
  b.lathe(crystal, [[r * 1.75, -0.8], [r * 1.5, 0.3], [r * 1.15, 1.1], [r * 0.9, 1.6]], 8, { wob: 0.45, wobF: 0.35, tile, tint: 0x9088c0 });
  b.circle(0, 0, r * 1.25);
  b.anchor('top', lean * h * -0 + lz * -h * 0, h, 0);
}
