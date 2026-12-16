/**
 * Graveyard and sacred set-pieces: gravestones, crosses, crypts, the stone
 * throne, altars, checkpoint shrines, statues and portals.
 */
import * as THREE from 'three';
import { archPts, Builder, M4, type ArchKind } from './geo';
import { brokenTop, GREEN, rubble, TAU, WARM } from './parts';

const PI = Math.PI;
const H = PI / 2;
const SQ = Math.SQRT2;

function slabShape(pts: [number, number][]): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return s;
}

/** Dark chiselled lines on the face of a stone — an inscription nobody can read any more. */
function inscription(b: Builder, m: THREE.Matrix4, w: number, y: number, lines: number, z: number): void {
  const ink = b.m('rock');
  for (let i = 0; i < lines; i++) {
    b.quad(ink, w * b.r(0.5, 0.95), 0.035, { m, y: y - i * 0.11, z, tint: 0x16181a }, true);
  }
}

export function gravestone(b: Builder, variant: number): void {
  const v = ((variant % 7) + 7) % 7;
  const stone = b.m('rock');
  const tints = [0x9aa69a, 0x8a9a94, 0xa8a8a0, 0x7e8e86, 0x94a08c, 0xa0a0aa, 0x8a968a];
  const tint = tints[(v + (variant >> 3)) % tints.length];
  const lean = v === 4 ? 0.32 : b.r(-0.14, 0.14);
  const m = M4(0, -0.06, 0, b.r(-0.1, 0.06), b.r(-0.12, 0.12), lean);
  const base = (w: number, d: number): void => b.box(stone, w, 0.16, d, { m, tint: 0x6a746c, ao: 0.4, tile: 1.6 });
  const slab = (kind: ArchKind, w: number, h: number, t: number): void => {
    b.extrude(stone, slabShape(archPts(w, h, kind, 5)), t, { m, y: 0.12, z: -t / 2, tint, ao: 0.45, tile: 1.6, wob: 0.015, wobF: 3 });
  };
  let top = 1.2;
  if (v === 0) {
    base(0.95, 0.42);
    slab('round', 0.72, 1.15, 0.18);
    inscription(b, m, 0.5, 0.95, 4, 0.1);
  } else if (v === 1) {
    base(0.85, 0.42);
    slab('rect', 0.62, 0.7, 0.2);
    b.box(stone, 0.17, 0.75, 0.16, { m, y: 0.8, tint, tile: 1.6 });
    b.box(stone, 0.56, 0.17, 0.16, { m, y: 1.12, tint, tile: 1.6 });
    inscription(b, m, 0.42, 0.66, 3, 0.11);
    top = 1.55;
  } else if (v === 2) {
    base(0.9, 0.42);
    slab('gothic', 0.66, 1.35, 0.17);
    inscription(b, m, 0.44, 0.9, 4, 0.095);
    top = 1.4;
  } else if (v === 3) {
    base(1.2, 0.5);
    slab('rect', 0.98, 0.62, 0.26);
    b.box(stone, 0.7, 0.2, 0.2, { m, y: 0.74, tint: 0x7a8680, tile: 1.6 });
    b.sphere(stone, 0.13, 6, 5, { m, y: 1.04, tint, tile: 1 });
    inscription(b, m, 0.74, 0.6, 3, 0.14);
    top = 1.1;
  } else if (v === 4) {
    // snapped off on a slant
    base(0.9, 0.42);
    b.extrude(stone, slabShape([[-0.34, 0], [-0.34, 0.95], [-0.1, 0.78], [0.08, 0.92], [0.34, 0.5], [0.34, 0]]), 0.18, { m, y: 0.12, z: -0.09, tint, ao: 0.45, tile: 1.6 });
    b.box(stone, 0.6, 0.18, 0.45, { x: 0.75, y: -0.02, z: 0.35, ry: 0.6, rz: 0.2, tint, tile: 1.6, bottom: true });
    inscription(b, m, 0.44, 0.6, 2, 0.1);
    top = 1.0;
  } else if (v === 5) {
    base(0.8, 0.8);
    b.box(stone, 0.56, 0.3, 0.56, { m, y: 0.14, tint: 0x7a8680, tile: 1.6 });
    b.cyl(stone, 0.16 * SQ, 0.24 * SQ, 1.25, 4, { m, y: 0.44, ry: PI / 4, tint, tile: 1.6 }, 'none');
    b.cone(stone, 0.165 * SQ, 0.28, 4, { m, y: 1.69, ry: PI / 4, tint, tile: 1.6 });
    top = 1.9;
  } else {
    // low ledger stone with a headpiece
    b.box(stone, 0.8, 0.2, 1.7, { m, z: 0.7, tint: 0x7a8680, ao: 0.4, tile: 1.6 });
    base(0.9, 0.42);
    slab('round', 0.7, 0.8, 0.2);
    inscription(b, m, 0.46, 0.66, 2, 0.11);
    top = 0.95;
  }
  b.circle(0, 0, 0.42, top);
}

export function cross(b: Builder, variant: number): void {
  const v = ((variant % 3) + 3) % 3;
  const m = M4(0, -0.05, 0, b.r(-0.06, 0.06), b.r(-0.2, 0.2), b.r(-0.12, 0.12));
  if (v === 1) {
    const wood = b.m('woodDark');
    b.box(wood, 0.16, 2.2, 0.1, { m, tint: 0xb0a898, tile: 1.3 });
    b.box(wood, 1.1, 0.15, 0.09, { m, y: 1.45, z: 0.06, rz: 0.07, tint: 0xa09888, tile: 1.3, swap: true });
    rubble(b, b.m('rock'), 0, 0.1, 0.35, 4, 0.22, 0x8a968a);
    b.circle(0, 0, 0.25, 2);
    return;
  }
  const stone = b.m('rock');
  const tint = 0x98a69c;
  b.box(stone, 1.1, 0.22, 0.8, { m, tint: 0x6a746c, ao: 0.4, tile: 1.6 });
  b.box(stone, 0.8, 0.22, 0.56, { m, y: 0.2, tint: 0x7a8680, tile: 1.6 });
  b.cyl(stone, 0.11 * SQ, 0.16 * SQ, 2.2, 4, { m, y: 0.42, ry: PI / 4, tint, ao: 0.3, tile: 1.6, sz: 0.8 }, 'top');
  b.boxC(stone, 1.15, 0.24, 0.2, { m, y: 1.95, tint, tile: 1.6 });
  if (v === 2) b.torus(stone, 0.42, 0.07, 14, 5, { m, y: 1.95, tint: 0x8a968c, tile: 1.6 });
  b.circle(0, 0, 0.5, 2.5);
}

export function crypt(b: Builder, variant: number): void {
  const v = ((variant % 2) + 2) % 2;
  const stone = b.m('darkStone');
  const slab = b.m('flagstone');
  const iron = b.m('metalDark');
  const w = 4.4;
  const d = 5.4;
  const wallH = 2.9;
  const roofH = 1.5;
  const hw = w / 2;
  const hd = d / 2;
  const porch = 1.3;

  b.box(stone, w + 0.9, 0.35, d + porch + 1.0, { z: porch / 2, tint: 0x7a8a84, ao: 0.5 });
  b.box(stone, w + 0.4, 0.3, d + porch + 0.4, { y: 0.3, z: porch / 2, tint: 0x8a9a94 });
  b.box(stone, w, wallH, d, { y: 0.55, ao: 0.4, aoTop: 0.25 });
  const top = 0.55 + wallH;
  // entablature + pediment over the porch
  b.box(stone, w + 0.5, 0.4, d + porch + 0.3, { y: top, z: porch / 2, tint: 0xa0b0ac });
  b.gable(stone, w + 0.5, roofH, { y: top + 0.4, z: hd + porch + 0.15, tint: 0xc0d0cc });
  b.gable(stone, w + 0.5, roofH, { y: top + 0.4, z: -hd - 0.15, ry: PI, tint: 0xc0d0cc });
  b.roof(slab, d + porch + 0.3, w + 0.5, roofH, 0.2, { y: top + 0.4, z: porch / 2, ry: H, tint: 0x5a6470 }, 0.2);
  // columns
  for (const sx of [-1, 1]) {
    const x = sx * (hw - 0.3);
    const z = hd + porch - 0.25;
    b.box(stone, 0.75, 0.2, 0.75, { x, y: 0.55, z, tint: 0x8a9a94 });
    b.cyl(stone, 0.24, 0.3, wallH - 0.4, 8, { x, y: 0.75, z, tint: 0xd0dcd8, ao: 0.3 }, 'none');
    b.box(stone, 0.7, 0.2, 0.7, { x, y: top - 0.2, z, tint: 0xa0b0ac });
  }
  // iron door with bars; a slit of grave-light over it
  const F = M4(0, 0.6, hd + 0.01);
  b.archPanel(iron, 1.3, 2.2, 'gothic', { m: F, z: 0.05, tint: 0x8a8a94, tile: 1.4 }, true);
  b.band(stone, archPts(1.3, 2.2, 'gothic'), 0.22, 0.2, { m: F, tint: 0xa0b0ac });
  for (const x of [-0.4, 0, 0.4]) b.box(iron, 0.05, 1.9 - Math.abs(x) * 0.9, 0.05, { m: F, x, y: 0.1, z: 0.1, tile: 1 });
  for (const y of [0.55, 1.2]) b.box(iron, 1.2, 0.06, 0.05, { m: F, y, z: 0.12, tile: 1 });
  b.torus(iron, 0.09, 0.022, 8, 5, { m: F, x: 0.38, y: 0.95, z: 0.16, tile: 1 });
  if (b.lit && v === 0) {
    b.disc(b.m('windowGreen', { unlit: true, boost: 1.4 }), 0.26, 10, { y: top + 0.4 + roofH * 0.42, z: hd + porch + 0.18 });
    b.light(0, 2, hd + porch + 1.2, GREEN, 0.7, 8);
  }
  // steps, finial cross, urns
  for (let i = 0; i < 2; i++) b.box(slab, 2.2 - i * 0.3, 0.2, 0.5, { y: 0.2 * i, z: hd + porch + 1.1 - i * 0.45, tint: 0x7a848c, bottom: false });
  b.box(stone, 0.14, 0.95, 0.14, { y: top + 0.4 + roofH, z: hd + porch });
  b.box(stone, 0.55, 0.14, 0.14, { y: top + 0.4 + roofH + 0.5, z: hd + porch });
  for (const sx of [-1, 1]) {
    b.lathe(stone, [[0.12, 0], [0.26, 0.12], [0.3, 0.38], [0.16, 0.6], [0.22, 0.72]], 8, { x: sx * (hw + 0.1), y: 0.6, z: hd + porch + 0.35, tint: 0xa0b0ac, tile: 1.4 });
  }
  if (v === 1) rubble(b, stone, hw + 0.8, -1, 1.2, 6, 0.4);

  b.rect(0, 0, hw + 0.25, hd + 0.25);
  for (const sx of [-1, 1]) b.circle(sx * (hw - 0.3), hd + porch - 0.25, 0.4);
  b.anchor('door', 0, 0, hd + porch + 2.0);
}

export function throne(b: Builder, variant: number): void {
  const v = ((variant % 2) + 2) % 2;
  const stone = b.m(v === 0 ? 'darkStone' : 'obsidian', v === 0 ? {} : { flat: true });
  const tintHi = v === 0 ? 0xd8e8e4 : 0xb0a8e0;
  const tintLo = v === 0 ? 0x8a9a94 : 0x7068a0;
  const rough = { wob: 0.05, wobF: 0.9 };

  // low dais
  b.box(stone, 5.4, 0.25, 4.6, { z: 0.2, tint: tintLo, ao: 0.5, ...rough });
  const y0 = 0.25;
  // seat block
  b.box(stone, 2.1, 1.05, 1.8, { y: y0, z: 0.1, tint: tintHi, ao: 0.4, ...rough });
  // armrests, rough blocks with raised front knuckles
  for (const s of [-1, 1]) {
    b.box(stone, 0.7, 1.85, 2.1, { x: s * 1.4, y: y0, z: 0.15, tint: tintHi, ao: 0.4, ...rough });
    b.box(stone, 0.8, 0.45, 0.6, { x: s * 1.4, y: y0 + 1.8, z: 0.95, tint: tintLo, ...rough });
    // flanking monoliths
    b.cyl(stone, 0.3 * SQ, 0.48 * SQ, 4.6 - (s > 0 ? 1.1 : 0), 4, { x: s * 2.15, y: 0.2, z: -0.95, ry: PI / 4, rz: -s * 0.05, tint: tintLo, ao: 0.4, ...rough }, 'top', 2);
    brokenTop(b, stone, 0.5, 0.5, 4.75 - (s > 0 ? 1.1 : 0), 2, 0.8, { m: M4(s * 2.15 + (s > 0 ? -0.2 : 0.22), 0, -0.95), tint: tintLo });
  }
  // the high cracked back, tapering, with a shattered crest
  const backH = 5.6;
  b.cyl(stone, 0.95 * SQ, 1.4 * SQ, backH, 4, { y: y0, z: -1.0, ry: PI / 4, sz: 0.36, tint: tintHi, ao: 0.35, ...rough }, 'top', 4);
  brokenTop(b, stone, 1.8, 0.6, y0 + backH - 0.05, 5, 1.7, { m: M4(0, 0, -1.0), tint: tintHi });
  // head-rest boss and a seam down the middle
  b.box(stone, 1.3, 1.5, 0.22, { y: y0 + 2.5, z: -0.56, tint: tintLo, ...rough });
  b.box(stone, 0.12, 2.4, 0.06, { y: y0 + 1.1, z: -0.6, tint: 0x202828 });
  rubble(b, stone, 2.4, 1.6, 0.9, 4, 0.35, tintLo);
  rubble(b, stone, -2.5, 1.2, 0.8, 3, 0.3, tintLo);

  b.rect(0, -1.0, 1.9, 0.65);
  b.rect(-1.4, 0.15, 0.4, 1.1, 0, 2.1);
  b.rect(1.4, 0.15, 0.4, 1.1, 0, 2.1);
  b.rect(0, 0.1, 1.05, 0.95, 0, 1.25);
  b.circle(-2.15, -0.95, 0.5);
  b.circle(2.15, -0.95, 0.5);
  b.anchor('seat', 0, y0 + 1.05, 0.35);
  b.anchor('front', 0, 0, 3.6);
}

export function altar(b: Builder, variant: number): void {
  const v = ((variant % 3) + 3) % 3;
  const stone = b.m('darkStone');
  const cloth = b.m((['clothRed', 'clothPurple', 'clothBlack'] as const)[v], { doubleSide: true });
  b.box(stone, 3.4, 0.2, 2.2, { tint: 0x8a9a94, ao: 0.4 });
  for (const s of [-1, 1]) b.box(stone, 0.55, 0.95, 1.1, { x: s * 0.95, y: 0.2, tint: 0xa8b8b4, ao: 0.4, wob: 0.03, wobF: 1.2 });
  b.box(stone, 2.8, 0.26, 1.4, { y: 1.15, tint: 0xd0e0dc, wob: 0.02, wobF: 1.4, bottom: true });
  const top = 1.41;
  b.box(cloth, 1.0, 0.025, 1.44, { y: top, tile: 1.6 });
  b.quad(cloth, 1.0, 0.7, { y: top - 0.35, z: 0.725, tile: 1.6 }, true);
  b.quad(cloth, 1.0, 0.5, { y: top - 0.25, z: -0.725, ry: PI, tile: 1.6 }, true);
  // candles
  const wax = b.m('bone');
  const spots: [number, number, number][] = [[-1.1, 0.3, 0.42], [-0.85, -0.2, 0.3], [1.05, 0.15, 0.36]];
  for (const [x, z, h] of spots) {
    b.cyl(wax, 0.045, 0.055, h, 6, { x, y: top, z, tint: 0xf0e8c8, tile: 0.8 });
    b.flame(x, top + h, z, 0.2, v === 2);
  }
  // chalice, skull, book
  b.lathe(b.m('gold'), [[0.09, 0], [0.03, 0.05], [0.03, 0.16], [0.1, 0.22], [0.12, 0.34]], 8, { x: 0.25, y: top + 0.025, z: 0.1, tile: 0.8 });
  b.sphere(wax, 0.13, 8, 6, { x: -0.3, y: top + 0.15, z: -0.2, sz: 1.15, tile: 0.8 });
  b.box(wax, 0.14, 0.07, 0.12, { x: -0.3, y: top + 0.025, z: -0.1, tile: 0.8 });
  b.box(b.m('clothBrown'), 0.4, 0.09, 0.3, { x: 0.75, y: 1.41, z: -0.25, ry: 0.4, tile: 0.8 });
  b.light(0, top + 0.7, 0.3, v === 2 ? 0x6090ff : WARM, 0.9, 7, true);
  b.rect(0, 0, 1.5, 0.8, 0, 1.45);
  b.anchor('top', 0, top + 0.03, 0);
  b.anchor('front', 0, 0, 1.9);
}

/** Checkpoint shrine: carved stone, rune bands and a bowl of blue-white fire. */
export function shrine(b: Builder, variant: number): void {
  const v = ((variant % 2) + 2) % 2;
  const stone = b.m('stoneWall');
  const pale = 0xb8c8dc;
  const rune = b.m('water', { unlit: true, boost: 1.7, color: 0x70b0ff });
  b.cyl(stone, 1.55, 1.7, 0.26, 8, { tint: 0x8a94a8, ao: 0.4, wob: 0.03, wobF: 1.2 });
  b.cyl(stone, 1.1, 1.18, 0.26, 8, { y: 0.26, ry: PI / 8, tint: 0xa0acc0 });
  b.cyl(stone, 0.3, 0.4, 1.15, 8, { y: 0.52, tint: pale, ao: 0.25, tile: 1.6 }, 'none');
  b.cyl(stone, 0.52, 0.32, 0.2, 8, { y: 1.67, tint: 0xa0acc0, tile: 1.6 });
  if (b.lit) {
    for (const y of [0.8, 1.42]) b.cyl(rune, 0.375 - (y - 0.52) * 0.087, 0.38 - (y - 0.52) * 0.087, 0.06, 8, { y, dirt: 0 }, 'none');
    b.cyl(rune, 1.115, 1.12, 0.05, 8, { y: 0.4, ry: PI / 8, dirt: 0 }, 'none');
  }
  // the bowl
  const bowlY = 1.87;
  b.lathe(b.m('metalDark', { doubleSide: true }), [[0.1, 0], [0.42, 0.08], [0.62, 0.26], [0.66, 0.4]], 10, { y: bowlY, tint: 0xa0a8c0, tile: 1.2 });
  b.torus(b.m('metalDark'), 0.66, 0.035, 12, 5, { y: bowlY + 0.4, rx: H, tint: 0xc0c8e0, tile: 1 });
  if (b.lit) b.disc(rune, 0.58, 10, { y: bowlY + 0.3, rx: -H });
  b.flame(0, bowlY + 0.28, 0, 0.95, true);
  // attendant stones with rune bands
  const n = v === 0 ? 4 : 3;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + PI / 4;
    const x = Math.sin(a) * 1.32;
    const z = Math.cos(a) * 1.32;
    const h = b.r(0.75, 1.1);
    b.cyl(stone, 0.1 * SQ, 0.19 * SQ, h, 4, { x, y: 0.2, z, ry: a + PI / 4, rz: b.r(-0.08, 0.08), tint: pale, wob: 0.02, wobF: 2, tile: 1.6 }, 'top');
    if (b.lit) b.quad(rune, 0.1, 0.24, { x: Math.sin(a) * 1.48, y: 0.2 + h * 0.55, z: Math.cos(a) * 1.48, ry: a });
  }
  b.light(0, bowlY + 0.9, 0, 0x80b8ff, 1.6, 13, true);
  b.circle(0, 0, 0.8);
  b.anchor('flame', 0, bowlY + 0.45, 0);
  b.anchor('rest', 0, 0, 2.1);
}

export function statue(b: Builder, variant: number): void {
  const v = ((variant % 3) + 3) % 3;
  const stone = b.m('rock');
  const tint = [0xa8b4a8, 0xa0a8b4, 0xb0b0a4][v];
  const dark = 0x7a867c;
  b.box(stone, 1.5, 0.3, 1.5, { tint: dark, ao: 0.4 });
  b.box(stone, 1.15, 0.95, 1.15, { y: 0.3, tint, ao: 0.3, wob: 0.02, wobF: 1.5 });
  b.box(stone, 1.3, 0.14, 1.3, { y: 1.25, tint: dark });
  const y0 = 1.39;
  const m = M4(0, y0, 0, 0, b.r(-0.1, 0.1), 0);
  // robe — a smooth lathe, exactly how these figures were built
  b.lathe(stone, [[0.55, 0], [0.5, 0.25], [0.38, 0.95], [0.34, 1.35], [0.36, 1.55], [0.25, 1.68], [0.13, 1.74]], 10, { m, tint, ao: 0.3, tile: 1.6 });
  const headY = 1.92;
  if (v === 2) {
    // knight: helm, pauldrons, hands on a great sword point-down
    b.sphere(stone, 0.2, 8, 6, { m, y: headY, sy: 1.15, tint, tile: 1 });
    b.cone(stone, 0.2, 0.2, 8, { m, y: headY + 0.14, tint: dark, tile: 1 });
    for (const s of [-1, 1]) {
      b.sphere(stone, 0.2, 7, 5, { m, x: s * 0.4, y: 1.55, sy: 0.7, tint: dark, tile: 1 });
      b.cyl(stone, 0.1, 0.12, 0.72, 6, { m, x: s * 0.42, y: 1.5, z: 0.05, rz: s * (PI - 0.42), rx: -0.5, tint, tile: 1 }, 'none');
    }
    b.box(stone, 0.12, 1.5, 0.05, { m, y: -0.02, z: 0.5, tint: 0xc0c8c0, tile: 1 });
    b.boxC(stone, 0.5, 0.07, 0.08, { m, y: 1.02, z: 0.5, tint: dark, tile: 1 });
    b.box(stone, 0.07, 0.3, 0.07, { m, y: 1.05, z: 0.5, tint: dark, tile: 1 });
  } else {
    // folded sleeves meeting at the chest
    for (const s of [-1, 1]) {
      b.cyl(stone, 0.16, 0.13, 0.62, 7, { m, x: s * 0.37, y: 1.56, z: 0.04, rz: s * (PI - 0.75), rx: -0.75, tint, tile: 1 }, 'none');
    }
    b.sphere(stone, 0.13, 6, 5, { m, y: 1.15, z: 0.36, sx: 1.4, tint: dark, tile: 1 });
    b.sphere(stone, 0.19, 8, 6, { m, y: headY, tint, tile: 1 });
    if (v === 0) {
      // deep hood
      b.lathe(stone, [[0.3, 0], [0.27, 0.2], [0.2, 0.36], [0.06, 0.46]], 9, { m, y: headY - 0.14, z: -0.03, rx: 0.12, tint: dark, tile: 1 });
    } else {
      // wizard: brimmed pointed hat, beard, staff
      b.cyl(stone, 0.42, 0.44, 0.04, 10, { m, y: headY + 0.1, tint: dark, tile: 1 }, 'both');
      b.cone(stone, 0.24, 0.85, 9, { m, y: headY + 0.13, tint, bend: [0.12, -0.2], tile: 1 }, 3);
      b.cone(stone, 0.15, 0.6, 6, { m, y: headY - 0.02, z: 0.14, rx: PI - 0.12, tint: 0xc0c8c0, tile: 1 });
      b.cyl(stone, 0.035, 0.045, 2.5, 5, { m, x: 0.62, y: 0, z: 0.25, rz: 0.04, tint: dark, tile: 1 }, 'top');
      b.sphere(stone, 0.11, 6, 5, { m, x: 0.6, y: 2.55, z: 0.25, tint, tile: 1 });
    }
  }
  b.rect(0, 0, 0.78, 0.78, 0, 3.4);
  b.anchor('front', 0, 0, 1.6);
}

export function portal(b: Builder, variant: number): void {
  const v = ((variant % 3) + 3) % 3;
  const stone = b.m('darkStone', { flat: true });
  const colA = [0x9060ff, 0x30e0a0, 0xff4030][v];
  const colB = [0x40b0ff, 0xa0ff60, 0xffa030][v];
  const R = 2.3;
  const cy = 2.5;
  b.box(stone, 6.0, 0.3, 2.4, { tint: 0x8a9a94, ao: 0.4, wob: 0.03, wobF: 1 });
  b.box(stone, 4.6, 0.22, 1.7, { y: 0.3, tint: 0xa0b0ac });
  b.torus(stone, R, 0.46, 16, 6, { y: cy, wob: 0.05, wobF: 1.1, tile: 2 });
  // keystones proud of the ring, rune-lit
  const rune = b.m('water', { unlit: true, boost: 1.7, color: colB });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + PI / 8;
    const x = Math.sin(a) * R;
    const y = cy + Math.cos(a) * R;
    if (y < 0.6) continue;
    b.boxC(stone, 0.62, 1.12, 1.12, { x, y, rz: -a, tint: 0xc0d0cc, wob: 0.03, wobF: 1.5 });
    if (b.lit) {
      b.quad(rune, 0.16, 0.34, { x: Math.sin(a) * (R + 0.02), y: cy + Math.cos(a) * (R + 0.02), z: 0.57, rz: -a });
      b.quad(rune, 0.16, 0.34, { x: Math.sin(a) * (R + 0.02), y: cy + Math.cos(a) * (R + 0.02), z: -0.57, ry: PI, rz: a });
    }
  }
  for (const s of [-1, 1]) {
    b.box(stone, 1.2, 1.1, 1.5, { x: s * R, y: 0.3, tint: 0x9aaaa4, ao: 0.4, wob: 0.04, wobF: 1 });
    b.circle(s * R, 0, 0.85);
  }
  if (b.lit) {
    const clock = b.lib.clock;
    const geo = new THREE.CircleGeometry(R - 0.3, 24);
    const mk = (color: number, speed: number, z: number, scale: number): void => {
      const mesh = new THREE.Mesh(geo, b.lib.mat('swirl', { unlit: true, color }));
      mesh.position.set(0, cy, z);
      mesh.scale.setScalar(scale);
      mesh.renderOrder = 2;
      const ph = b.r(0, 10);
      mesh.onBeforeRender = () => {
        mesh.rotation.z = (clock.t + ph) * speed;
      };
      b.child(mesh);
    };
    mk(colA, 0.9, 0.02, 1);
    mk(colB, -0.6, -0.02, 0.92);
    mk(0xffffff, 1.7, 0, 0.45);
    b.halo(0, cy, 0, 7.5, colA, 0.4);
    b.light(0, cy, 1.2, colA, 1.8, 15, true);
  }
  b.anchor('center', 0, 0.5, 0);
  b.anchor('front', 0, 0, 2.6);
  b.anchor('back', 0, 0, -2.6);
}
