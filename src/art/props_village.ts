/**
 * Village and wayside dressing: wells, stalls, tents, lights, fences, bridges,
 * containers and camp fires.
 */
import * as THREE from 'three';
import { Builder, M4 } from './geo';
import { barrelPart, cratePart, fireBasket, rubble, TAU, WARM } from './parts';

const PI = Math.PI;
const H = PI / 2;

export function well(b: Builder, variant: number): void {
  const v = ((variant % 2) + 2) % 2;
  const stone = b.m('stoneWallMoss');
  const wood = b.m('wood');
  const iron = b.m('metalDark');
  b.cyl(b.m('cobbleMoss'), 1.75, 1.9, 0.14, 12, { tint: 0x9a9a8a, tile: 2 });
  b.lathe(stone, [[1.18, 0.1], [1.15, 0.9], [1.05, 1.0], [0.84, 1.0], [0.82, 0.3]], 12, { ao: 0.35, wob: 0.03, wobF: 1.2, tile: 1.8 });
  b.disc(b.m('water', { color: 0x0e3a36 }), 0.84, 12, { y: 0.42, rx: -H }, true);
  // frame
  for (const s of [-1, 1]) {
    b.box(wood, 0.17, 2.5, 0.17, { x: s * 1.02, y: 0.1, tint: 0x8a7860, rz: s * 0.02, tile: 1.4 });
    b.boxC(wood, 0.1, 0.9, 0.1, { x: s * 0.72, y: 2.25, rz: s * 0.75, tint: 0x7a6850, tile: 1.4 });
  }
  b.box(wood, 2.5, 0.15, 0.15, { y: 2.5, tint: 0x8a7860, swap: true, tile: 1.4 });
  b.roof(b.m(v === 0 ? 'roofSlate' : 'thatch'), 2.5, 1.7, 0.85, 0.3, { y: 2.62 }, v === 0 ? 0.1 : 0.22);
  // windlass, rope and bucket
  b.cyl(wood, 0.1, 0.1, 1.9, 7, { x: -0.95, y: 1.75, rz: -H, tint: 0xa08868, tile: 1.2 }, 'both');
  b.box(iron, 0.04, 0.04, 0.3, { x: 1.14, y: 1.73, z: 0.15, tile: 1 });
  b.box(iron, 0.3, 0.04, 0.04, { x: 1.27, y: 1.73, z: 0.3, tile: 1 });
  b.box(b.m('clothBrown'), 0.035, 0.75, 0.035, { x: 0.15, y: 1.0, tile: 0.6 });
  b.lathe(wood, [[0.15, 0], [0.19, 0.3]], 8, { x: 0.15, y: 0.72, tint: 0x9a8262, tile: 1 });
  b.cyl(iron, 0.195, 0.195, 0.04, 8, { x: 0.15, y: 0.96, tile: 1 }, 'none');
  b.circle(0, 0, 1.3);
  b.anchor('top', 0, 1.0, 0);
  b.anchor('front', 0, 0, 2.2);
}

export function marketStall(b: Builder, variant: number): void {
  const v = ((variant % 3) + 3) % 3;
  const wood = b.m('wood');
  const clothA = b.m((['clothRed', 'clothGreen', 'clothBlue'] as const)[v], { doubleSide: true });
  const clothB = b.m((['clothOrange', 'clothBrown', 'clothPurple'] as const)[v], { doubleSide: true });
  const w = 3.4;
  const dpt = 2.2;
  // posts: tall at the back, shorter at the front so the awning pitches forward
  for (const sx of [-1, 1]) {
    b.box(wood, 0.13, 2.75, 0.13, { x: (sx * w) / 2, z: -dpt / 2, tint: 0x8a7860, tile: 1.4 });
    b.box(wood, 0.13, 2.1, 0.13, { x: (sx * w) / 2, z: dpt / 2, tint: 0x8a7860, tile: 1.4, rx: 0.02 });
    b.boxC(wood, 0.08, 0.08, Math.hypot(dpt, 0.65) + 0.3, { x: (sx * w) / 2, y: 2.42, rx: Math.atan2(0.65, dpt), tint: 0x7a6850, tile: 1.4 });
  }
  b.box(wood, w + 0.2, 0.1, 0.1, { y: 2.1, z: dpt / 2, tint: 0x7a6850, swap: true, tile: 1.4 });
  b.box(wood, w + 0.2, 0.1, 0.1, { y: 2.75, z: -dpt / 2, tint: 0x7a6850, swap: true, tile: 1.4 });
  // striped awning with a scalloped valance
  const strips = 6;
  const sw = (w + 0.5) / strips;
  const slope = Math.atan2(0.65, dpt);
  const len = Math.hypot(dpt + 0.7, 0.85);
  for (let i = 0; i < strips; i++) {
    const m = i % 2 === 0 ? clothA : clothB;
    const x = -(w + 0.5) / 2 + sw * (i + 0.5);
    b.boxC(m, sw, 0.03, len, { x, y: 2.52 + b.r(-0.02, 0.02), z: 0.1, rx: slope, tile: 1.6 });
    b.gable(m, sw, 0.34, { x, y: 2.08, z: dpt / 2 + 0.45, rx: PI, tile: 1.6 });
  }
  // counter and back shelf
  b.box(wood, w, 0.9, 0.85, { z: dpt / 2 - 0.4, tint: 0xa89070, ao: 0.4, tile: 1.4 });
  b.box(wood, w + 0.2, 0.07, 1.0, { y: 0.9, z: dpt / 2 - 0.4, tint: 0xc0a480, swap: true, tile: 1.4, bottom: true });
  b.box(wood, w - 0.2, 0.06, 0.45, { y: 1.3, z: -dpt / 2 + 0.2, tint: 0xa89070, swap: true, tile: 1.4, bottom: true });
  const top = 0.97;
  const cz = dpt / 2 - 0.4;
  // wares
  b.box(wood, 0.8, 0.22, 0.6, { x: -1.0, y: top, z: cz, tint: 0x9a8262, tile: 1.2 });
  const apple = b.m('clothRed');
  for (let i = 0; i < 9; i++) {
    b.sphere(apple, 0.09, 6, 5, { x: -1.0 + ((i % 3) - 1) * 0.2 + b.r(-0.03, 0.03), y: top + 0.24 + (i === 4 ? 0.1 : 0), z: cz + (Math.floor(i / 3) - 1) * 0.16, tint: 0xff5a4a, tile: 0.6, dirt: 0.3 });
  }
  const sack = b.m('clothBrown');
  b.sphere(sack, 0.26, 8, 6, { x: 0.1, y: top + 0.2, z: cz - 0.05, sy: 0.8, tint: 0xd8c0a0, tile: 1 });
  b.sphere(sack, 0.22, 8, 6, { x: 0.5, y: top + 0.17, z: cz + 0.1, sy: 0.8, tint: 0xc0a888, tile: 1 });
  const cheese = b.m('plaster');
  b.cyl(cheese, 0.2, 0.2, 0.12, 9, { x: 1.15, y: top, z: cz + 0.05, tint: 0xe0b040, tile: 1 });
  b.cyl(cheese, 0.16, 0.16, 0.1, 9, { x: 1.2, y: top + 0.12, z: cz, tint: 0xd8a030, tile: 1 });
  for (let i = 0; i < 3; i++) b.sphere(b.m('clothOrange'), 0.11, 7, 5, { x: -0.9 + i * 0.5, y: 1.42, z: -dpt / 2 + 0.2, sx: 1.5, sy: 0.7, tint: 0xb07840, tile: 0.8 });
  // hanging lamp
  const iron = b.m('metalDark');
  b.box(iron, 0.025, 0.35, 0.025, { x: 1.1, y: 1.72, z: dpt / 2 });
  b.box(b.m('windowGlow', { unlit: true, boost: 1.4 }), 0.16, 0.22, 0.16, { x: 1.1, y: 1.5, z: dpt / 2, dirt: 0, tint: b.lit ? undefined : 0x202020, bottom: true });
  b.box(iron, 0.2, 0.04, 0.2, { x: 1.1, y: 1.72, z: dpt / 2 });
  b.light(1.1, 1.6, dpt / 2 + 0.3, WARM, 0.9, 8, true);
  cratePart(b, -w / 2 - 0.6, 0, -0.2, 0.75, 0.3);
  b.rect(0, cz, w / 2 + 0.1, 0.5, 0, 1.1);
  b.rect(-w / 2 - 0.6, -0.2, 0.45, 0.45, 0, 0.8);
  b.anchor('vendor', 0, 0, -0.35);
  b.anchor('front', 0, 0, dpt / 2 + 1.3);
}

export function tent(b: Builder, variant: number): void {
  const v = ((variant % 3) + 3) % 3;
  const k = [1, 0.85, 1.2][v];
  const red = b.m('clothRed', { doubleSide: true });
  const green = b.m('clothGreen', { doubleSide: true });
  const pole = b.m('wood');
  const R = 2.0 * k;
  const hgt = 3.1 * k;
  const band = 0.62 * k;
  const topTint = [0xffb098, 0xffc880, 0xff9a90][v];
  // sagging red cone over a green skirt
  b.lathe(red, [[R * 0.97, band], [R * 0.72, band + (hgt - band) * 0.3], [R * 0.4, band + (hgt - band) * 0.64], [R * 0.14, band + (hgt - band) * 0.9], [0.03, hgt]], 9, { tint: topTint, wob: 0.07 * k, wobF: 1.1, tile: 2.2, dirt: 0.3 });
  b.lathe(green, [[R * 1.07, 0], [R * 1.02, band * 0.5], [R * 0.97, band]], 9, { tint: 0xa0d890, wob: 0.07 * k, wobF: 1.1, tile: 2.2, ao: 0.4 });
  // door flap: a dark slit with one side folded back
  b.gable(b.m('clothBlack'), 0.85 * k, 1.75 * k, { y: 0.02, z: R * 0.93, rx: -0.5, tint: 0x404040 });
  b.gable(red, 0.5 * k, 1.5 * k, { x: 0.52 * k, y: 0.05, z: R * 0.9, rx: -0.48, ry: 0.5, rz: -0.18, tint: 0xd89080 });
  // centre pole tip and crossed guy poles
  b.cyl(pole, 0.03, 0.045, 0.5 * k, 5, { y: hgt - 0.1, tint: 0xc09060, tile: 1 }, 'top');
  for (const a of [0.75, -0.75, PI]) {
    for (const s of [-1, 1]) {
      const x = Math.sin(a) * R * 1.12 + Math.cos(a) * s * 0.3 * k;
      const z = Math.cos(a) * R * 1.12 - Math.sin(a) * s * 0.3 * k;
      b.cyl(pole, 0.025, 0.035, 1.7 * k, 5, { x, z, ry: a, rx: -0.42, rz: s * 0.36, tint: 0xd0884a, tile: 1 }, 'none');
    }
  }
  b.circle(0, 0, R * 0.95);
  b.anchor('door', 0, 0, R + 1.0);
}

export function lanternPost(b: Builder, variant: number): void {
  const v = ((variant % 3) + 3) % 3;
  const iron = b.m('metalDark');
  let fy = 0;
  let fx = 0;
  if (v === 2) {
    // stone bollard carrying a caged lamp
    const stone = b.m('stoneWall');
    b.box(stone, 0.7, 0.3, 0.7, { tint: 0x8a8a80, ao: 0.4 });
    b.cyl(stone, 0.2 * Math.SQRT2, 0.27 * Math.SQRT2, 2.2, 4, { y: 0.3, ry: PI / 4, ao: 0.3, tile: 1.6 }, 'top');
    b.box(stone, 0.56, 0.12, 0.56, { y: 2.5, tint: 0xa0a094 });
    b.box(b.m('windowGlow', { unlit: true, boost: 1.5 }), 0.34, 0.5, 0.34, { y: 2.62, dirt: 0, tint: b.lit ? undefined : 0x202020 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(iron, 0.04, 0.52, 0.04, { x: sx * 0.18, y: 2.62, z: sz * 0.18 });
    b.cyl(iron, 0.04 * Math.SQRT2, 0.3 * Math.SQRT2, 0.3, 4, { y: 3.12, ry: PI / 4 }, 'none');
    b.sphere(iron, 0.05, 5, 4, { y: 3.45 });
    b.halo(0, 2.87, 0, 2.4, 0xff9a3a, 0.5);
    b.light(0, 2.9, 0, WARM, 1.4, 12, true);
    fy = 2.87;
  } else {
    // crooked timber post, iron arm, hanging fire basket
    const wood = b.m('woodDark');
    const lean = b.r(-0.04, 0.04);
    b.cyl(wood, 0.09, 0.13, 3.9, 6, { rz: lean, tint: 0xa89888, wob: 0.02, wobF: 1.5, tile: 1.4, ao: 0.3 }, 'top');
    rubble(b, b.m('rock'), 0, 0, 0.28, 4, 0.2);
    const arms = v === 1 ? [-1, 1] : [1];
    for (const s of arms) {
      b.box(iron, 1.05, 0.05, 0.05, { x: s * 0.5, y: 3.6, tile: 1 });
      b.boxC(iron, 0.04, 0.85, 0.04, { x: s * 0.35, y: 3.3, rz: s * 0.85, tile: 1 });
      b.torus(iron, 0.12, 0.02, 8, 4, { x: s * 0.98, y: 3.72, rz: 0, ry: H, tile: 1 }, PI);
      fy = fireBasket(b, s * 0.95, 2.55, 0, 0.27, 0.72, v === 1 ? 10 : 13);
    }
    fx = v === 1 ? 0 : 0.95;
  }
  b.circle(0, 0, 0.24);
  b.anchor('flame', fx, fy, 0);
}

export function brazier(b: Builder, variant: number): void {
  const v = ((variant % 3) + 3) % 3;
  const iron = b.m('metalDark');
  let fy = 0;
  if (v === 0) {
    // tripod
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      b.cyl(iron, 0.035, 0.045, 1.35, 5, { x: Math.sin(a) * 0.55, z: Math.cos(a) * 0.55, ry: a, rx: -0.36, tile: 1 }, 'none');
    }
    b.torus(iron, 0.3, 0.025, 10, 4, { y: 0.6, rx: H, tile: 1 });
    fy = fireBasket(b, 0, 1.05, 0, 0.46, 0, 14);
    b.circle(0, 0, 0.55);
  } else if (v === 1) {
    // stone pedestal bowl
    const stone = b.m('darkStone');
    b.box(stone, 0.95, 0.25, 0.95, { tint: 0x8a9a94, ao: 0.4 });
    b.cyl(stone, 0.26, 0.36, 0.85, 8, { y: 0.25, ao: 0.3, tile: 1.6 }, 'none');
    b.cyl(stone, 0.5, 0.28, 0.22, 8, { y: 1.1, tint: 0xa0b0ac, tile: 1.6 }, 'none');
    fy = fireBasket(b, 0, 1.26, 0, 0.52, 0, 14);
    b.circle(0, 0, 0.6);
  } else {
    // shepherd's-crook stand with the basket swinging from chains (as in the wizard court)
    b.cyl(iron, 0.05, 0.07, 3.5, 6, { tile: 1 }, 'top');
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.4;
      b.cyl(iron, 0.03, 0.04, 0.6, 4, { x: Math.sin(a) * 0.3, z: Math.cos(a) * 0.3, ry: a, rx: -0.9, tile: 1 }, 'none');
    }
    b.torus(iron, 0.42, 0.04, 10, 5, { x: 0.42, y: 3.5, tile: 1 }, PI);
    b.torus(iron, 0.14, 0.03, 8, 4, { x: 0.98, y: 3.5, rz: PI, tile: 1 }, PI * 0.8);
    fy = fireBasket(b, 0.84, 1.75, 0, 0.4, 1.3, 15);
    b.circle(0, 0, 0.3);
    b.anchor('flame', 0.84, fy, 0);
    return;
  }
  b.anchor('flame', 0, fy, 0);
}

export function fence(b: Builder, variant: number): void {
  const v = ((variant % 3) + 3) % 3;
  const wood = b.m('wood');
  const L = 3;
  const posts = [-L / 2, 0, L / 2];
  const tops: number[] = [];
  for (let i = 0; i < posts.length; i++) {
    const h = b.r(1.05, 1.3);
    tops.push(h);
    b.cyl(wood, 0.06, 0.085, h, 5, { x: posts[i] * 0.96, y: -0.1, rz: b.r(-0.1, 0.1), rx: b.r(-0.08, 0.08), ry: b.r(0, 3), tint: 0x8a7256, wob: 0.015, wobF: 2, tile: 1.3 }, 'top');
  }
  if (v === 2) {
    // close-set pales
    for (let i = 0; i < 11; i++) {
      const x = -L / 2 + 0.15 + (i * (L - 0.3)) / 10;
      const h = b.r(0.8, 1.15);
      b.box(wood, 0.11, h, 0.03, { x, y: 0.02, z: 0.05, rz: b.r(-0.07, 0.07), tint: 0x9a8262 + (i % 2) * 0x080808, tile: 1.3 });
      b.cone(wood, 0.065, 0.12, 4, { x, y: 0.02 + h, z: 0.05, sz: 0.3, ry: PI / 4, tint: 0x9a8262, tile: 1.3 });
    }
  }
  for (let s = 0; s < 2; s++) {
    for (let r = 0; r < 2; r++) {
      if (v === 1 && s === 1 && r === 1) {
        // snapped rail hanging from one post
        b.boxC(wood, 1.0, 0.08, 0.06, { x: 0.45, y: 0.5, z: 0.06, rz: -0.55, tint: 0x7a6248, swap: true, tile: 1.3 });
        continue;
      }
      const x0 = posts[s] * 0.96;
      const x1 = posts[s + 1] * 0.96;
      const y = (r === 0 ? 0.4 : 0.85) + b.r(-0.05, 0.05);
      b.boxC(wood, x1 - x0 + 0.25, 0.085, 0.06, { x: (x0 + x1) / 2, y, z: r === 0 ? 0.06 : -0.06, rz: b.r(-0.07, 0.07), ry: b.r(-0.03, 0.03), tint: 0x9a8262, swap: true, tile: 1.3 });
    }
  }
  b.rect(0, 0, L / 2, 0.14, 0, 1.2);
  b.anchor('left', -L / 2, 0, 0);
  b.anchor('right', L / 2, 0, 0);
}

export function bridge(b: Builder, variant: number): void {
  const v = ((variant % 3) + 3) % 3;
  const wood = b.m('wood');
  const dark = b.m('woodDark');
  const L = [8, 12, 16][v];
  const w = 2.7;
  const deckY = 0.04;
  // stringers
  for (const sx of [-1, 1]) b.box(dark, 0.22, 0.26, L + 0.4, { x: sx * (w / 2 - 0.35), y: deckY - 0.26, tint: 0xa09080, tile: 1.6, bottom: true });
  // planks, none of them quite square
  const n = Math.round(L / 0.42);
  for (let i = 0; i < n; i++) {
    const z = -L / 2 + (L * (i + 0.5)) / n;
    const g = 0x80 + ((b.rng() * 0x38) | 0);
    b.box(wood, w + b.r(-0.12, 0.12), 0.08, (L / n) * 0.9, { y: deckY + b.r(-0.012, 0.012), z, ry: b.r(-0.03, 0.03), rz: b.r(-0.012, 0.012), tint: (g << 16) | ((g - 0x10) << 8) | (g - 0x26), swap: true, tile: 1.4, dirt: 0.1 });
  }
  // rails
  const np = Math.round(L / 2) + 1;
  for (const sx of [-1, 1]) {
    const x = sx * (w / 2 - 0.08);
    for (let i = 0; i < np; i++) {
      const z = -L / 2 + (L * i) / (np - 1);
      b.cyl(wood, 0.06, 0.08, 1.35, 5, { x, y: deckY - 0.2, z, rz: b.r(-0.07, 0.07), rx: b.r(-0.06, 0.06), tint: 0x8a7256, tile: 1.3 }, 'top');
      if (i < np - 1) {
        const seg = L / (np - 1);
        b.boxC(wood, 0.07, 0.09, seg + 0.2, { x: x + sx * 0.05, y: deckY + 1.0 + b.r(-0.05, 0.05), z: z + seg / 2, rx: b.r(-0.04, 0.04), tint: 0x9a8262, tile: 1.3 });
        b.boxC(wood, 0.06, 0.08, seg + 0.15, { x: x - sx * 0.05, y: deckY + 0.5 + b.r(-0.05, 0.05), z: z + seg / 2, rx: b.r(-0.05, 0.05), tint: 0x8a7256, tile: 1.3 });
      }
    }
    b.rect(x, 0, 0.12, L / 2, 0, 1.3);
  }
  // piles and cross-bracing reaching down into the water
  const bents = Math.max(2, Math.round(L / 4) + 1);
  for (let i = 0; i < bents; i++) {
    const z = -L / 2 + 0.3 + ((L - 0.6) * i) / (bents - 1);
    for (const sx of [-1, 1]) b.cyl(dark, 0.11, 0.14, 4.2, 6, { x: sx * (w / 2 - 0.3), y: -4.2 + deckY - 0.2, z, rz: sx * 0.04, tint: 0x908070, tile: 1.6 }, 'none');
    b.boxC(dark, 0.09, 0.14, w * 1.15, { y: -1.2, z, ry: H, rx: 0.5, tint: 0x807060, tile: 1.6 });
    b.boxC(dark, 0.09, 0.14, w * 1.15, { y: -1.2, z: z + 0.1, ry: H, rx: -0.5, tint: 0x807060, tile: 1.6 });
  }
  b.anchor('a', 0, 0, L / 2 + 0.8);
  b.anchor('b', 0, 0, -L / 2 - 0.8);
  b.anchor('center', 0, deckY + 0.08, 0);
}

export function signpost(b: Builder, variant: number): void {
  const v = ((variant % 3) + 3) % 3;
  const wood = b.m('wood');
  const lean = b.r(-0.07, 0.07);
  b.cyl(wood, 0.065, 0.09, 2.7, 6, { y: -0.1, rz: lean, rx: b.r(-0.04, 0.04), tint: 0x8a7256, tile: 1.3 }, 'top');
  rubble(b, b.m('rock'), 0, 0, 0.25, 3, 0.2);
  const boards = [2, 3, 1][v];
  for (let i = 0; i < boards; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const y = 2.25 - i * 0.42;
    const ry = b.r(-0.5, 0.5) + (i === 2 ? H : 0);
    const len = b.r(0.85, 1.15);
    const s = new THREE.Shape();
    s.moveTo(-0.12 * dir, -0.13);
    s.lineTo((len - 0.2) * dir, -0.13);
    s.lineTo(len * dir, 0);
    s.lineTo((len - 0.2) * dir, 0.13);
    s.lineTo(-0.12 * dir, 0.13);
    s.closePath();
    const m = M4(-lean * y, y, 0.07, 0, ry, b.r(-0.08, 0.08));
    b.extrude(wood, s, 0.045, { m, tint: 0xb89a70, tile: 1.2 });
    // weathered lettering
    for (let l = 0; l < 2; l++) b.quad(b.m('woodDark'), len * b.r(0.4, 0.6), 0.03, { m, x: dir * len * 0.42, y: 0.04 - l * 0.08, z: 0.05, tint: 0x181410 }, true);
  }
  b.circle(0, 0, 0.2);
  b.anchor('read', 0, 0, 1.1);
}

export function chest(b: Builder, variant: number): void {
  const v = ((variant % 3) + 3) % 3;
  const wood = b.m(v === 2 ? 'woodDark' : 'wood');
  const metal = b.m(v === 1 ? 'gold' : 'metalDark');
  const woodTint = v === 2 ? 0xd0c0c0 : 0xb89a78;
  const w = 1.05;
  const d = 0.64;
  const h = 0.5;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(metal, 0.12, 0.08, 0.12, { x: sx * (w / 2 - 0.06), z: sz * (d / 2 - 0.06), tile: 0.8 });
  b.box(wood, w, h, d, { y: 0.06, tint: woodTint, ao: 0.35, tile: 1.2, swap: true });
  // iron straps and lock plate
  for (const x of [-0.36, 0, 0.36]) b.box(metal, 0.085, h + 0.01, d + 0.03, { x, y: 0.06, tile: 0.8 });
  for (const sx of [-1, 1]) b.box(metal, 0.03, h + 0.01, 0.09, { x: sx * (w / 2 + 0.005), y: 0.06, z: 0, tile: 0.8 });
  b.box(b.m('gold'), 0.17, 0.2, 0.04, { y: 0.33, z: d / 2 + 0.01, tile: 0.6 });
  b.box(b.m('metalDark'), 0.04, 0.08, 0.05, { y: 0.38, z: d / 2 + 0.012, tint: 0x101010, tile: 0.6 });
  // what glints inside once the lid is up
  b.sphere(b.m('gold'), 0.4, 9, 6, { y: h - 0.02, sx: 1.15, sy: 0.3, sz: 0.62, tile: 0.5, dirt: 0.35 });

  // lid: half-barrel shell hinged along the back edge. Open it with lid.rotation.x = -1.9 (0 = shut).
  const lb = new Builder(b.lib, 1, 77 + v, b.lit);
  const r = d / 2;
  const shell = new THREE.CylinderGeometry(r, r, w, 9, 1, false, 0, PI);
  shell.rotateZ(H);
  // CylinderGeometry's half arc spans +X → -X through +Z; after the roll it arches over +Y. Flatten it a little.
  shell.rotateX(-H);
  shell.scale(1, 0.72, 1);
  const uv = shell.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 0.9, uv.getX(i) * 0.8);
  lb.add(lb.m(v === 2 ? 'woodDark' : 'wood', { doubleSide: true }), shell, { z: r, tint: woodTint });
  const lm = lb.m(v === 1 ? 'gold' : 'metalDark', { doubleSide: true });
  for (const x of [-0.36, 0, 0.36]) {
    const strap = new THREE.CylinderGeometry(r + 0.012, r + 0.012, 0.085, 9, 1, true, 0, PI);
    strap.rotateZ(H);
    strap.rotateX(-H);
    strap.scale(1, 0.72, 1);
    lb.add(lm, strap, { x, z: r });
  }
  lb.box(lm, w + 0.02, 0.05, d + 0.02, { y: -0.01, z: r, tile: 0.8, bottom: true });
  const lid = lb.group('lid');
  lid.position.set(0, 0.06 + h, -d / 2);
  b.child(lid);

  b.rect(0, 0, w / 2 + 0.05, d / 2 + 0.05, 0, 0.9);
  b.anchor('open', 0, 0, 1.0);
}

export function barrel(b: Builder, variant: number): void {
  const v = ((variant % 3) + 3) % 3;
  if (v === 0) {
    barrelPart(b, 0, 0, 0);
    b.circle(0, 0, 0.46, 1.05);
  } else if (v === 1) {
    barrelPart(b, -0.45, 0, 0, 0.42, 1.0, { ry: 0.4 });
    barrelPart(b, 0.45, 0, 0.12, 0.38, 0.9, { ry: 1.7, tint: 0xb0a088 });
    b.circle(-0.45, 0, 0.46, 1.05);
    b.circle(0.45, 0.12, 0.42, 0.95);
  } else {
    barrelPart(b, 0.5, 0.41, 0, 0.42, 1.0, { rz: H, ry: 0.25 });
    b.box(b.m('wood'), 0.14, 0.12, 0.5, { x: -0.25, z: 0.3, ry: 0.25, tint: 0x7a6850 });
    b.box(b.m('wood'), 0.14, 0.12, 0.5, { x: 0.3, z: 0.25, ry: 0.25, tint: 0x7a6850 });
    b.rect(0, 0, 0.6, 0.46, -0.25, 0.85);
  }
}

export function crate(b: Builder, variant: number): void {
  const v = ((variant % 3) + 3) % 3;
  cratePart(b, 0, 0, 0, 0.9, b.r(-0.2, 0.2));
  if (v >= 1) cratePart(b, 0.08, 0.9, -0.04, 0.72, b.r(-0.5, 0.5), 0xa89878);
  if (v === 2) {
    cratePart(b, 1.0, 0, 0.15, 0.8, b.r(-0.4, 0.4), 0xc0a888);
    b.sphere(b.m('clothBrown'), 0.34, 8, 6, { x: 0.3, y: 0.24, z: 0.85, sy: 0.75, sx: 1.2, tint: 0xd0b898, tile: 1 });
    b.rect(1.0, 0.15, 0.48, 0.48, 0, 0.85);
  }
  b.rect(0, 0, 0.5, 0.5, 0, v >= 1 ? 1.65 : 0.95);
}

/** Terracotta tub heaped with red apples. */
export function appleBasket(b: Builder, variant: number): void {
  const v = ((variant % 2) + 2) % 2;
  const clay = b.m('plaster', { doubleSide: true });
  const terracotta = 0xb85a2e;
  const R = 0.78;
  const h = 0.74;
  b.lathe(clay, [[R * 0.7, 0], [R * 0.76, 0.06], [R * 0.9, h * 0.55], [R * 0.93, h * 0.74], [R * 1.04, h * 0.78], [R * 1.06, h * 0.96], [R * 1.0, h], [R * 0.9, h * 0.97]], 14, { tint: terracotta, ao: 0.35, tile: 1.6 });
  b.disc(clay, R * 0.92, 12, { y: h * 0.8, rx: -H, tint: 0x3a1a0c }, true);
  const apple = b.m('clothRed');
  const stem = b.m('woodDark');
  const put = (x: number, y: number, z: number, s: number): void => {
    const shade = b.rng();
    const tint = shade < 0.15 ? 0xd8a040 : shade < 0.5 ? 0xff4a40 : 0xe02a2a;
    b.sphere(apple, 0.13 * s, 7, 5, { x, y, z, sy: 0.92, ry: b.r(0, 6), rz: b.r(-0.5, 0.5), tint, tile: 0.7, dirt: 0.35 });
    b.box(stem, 0.012, 0.05, 0.012, { x, y: y + 0.11 * s, z, tint: 0x4a3a2a });
  };
  // heap in three tiers
  let count = 0;
  for (let tier = 0; tier < 3; tier++) {
    const rr = [R * 0.72, R * 0.45, R * 0.14][tier];
    const n = [11, 6, 2][tier];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + tier * 0.5 + b.r(-0.15, 0.15);
      put(Math.sin(a) * rr * b.r(0.85, 1.05), h * 0.86 + tier * 0.14 + b.r(-0.02, 0.03), Math.cos(a) * rr * b.r(0.85, 1.05), b.r(0.9, 1.15));
      count++;
    }
  }
  put(0, h * 0.86 + 0.14 * 2 + 0.1, 0, 1.1);
  // windfalls on the ground
  for (let i = 0; i < 2 + v * 2; i++) {
    const a = b.r(0, TAU);
    put(Math.sin(a) * R * b.r(1.4, 1.9), 0.11, Math.cos(a) * R * b.r(1.4, 1.9), 1);
  }
  void count;
  b.circle(0, 0, R * 1.08, 1.1);
  b.anchor('top', 0, h + 0.3, 0);
}

export function campfire(b: Builder, variant: number): void {
  const v = ((variant % 2) + 2) % 2;
  const stone = b.m('rock');
  const log = b.m('barkDark');
  // ring of stones
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + b.r(-0.1, 0.1);
    b.rock(stone, b.r(0.17, 0.25), { x: Math.sin(a) * 0.72, y: 0.08, z: Math.cos(a) * 0.72, sy: 0.75, tint: 0x8a8478 }, 0);
  }
  // ash bed and embers
  b.disc(stone, 0.66, 10, { y: 0.03, rx: -H, tint: 0x24201c }, true);
  if (b.lit) b.sphere(b.m('ember', { unlit: true, boost: 1.4 }), 0.42, 8, 5, { y: 0.06, sy: 0.3, dirt: 0 });
  // logs leaning together
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    b.cyl(log, 0.055, 0.075, 0.95, 6, { x: Math.sin(a) * 0.42, y: 0.05, z: Math.cos(a) * 0.42, ry: a + PI, rx: 0.78, tint: b.lit ? 0xb09080 : 0x9a9a90, tile: 1 }, 'both');
  }
  b.cyl(log, 0.08, 0.09, 1.2, 6, { x: -0.5, y: 0.09, z: -1.25, rz: H, ry: 0.3, tint: 0xc0b0a0, tile: 1 }, 'both');
  if (v === 1) {
    // cooking tripod and pot
    const iron = b.m('metalDark');
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.2;
      b.cyl(iron, 0.02, 0.028, 2.15, 4, { x: Math.sin(a) * 0.8, z: Math.cos(a) * 0.8, ry: a, rx: -0.385, tile: 1 }, 'none');
    }
    b.box(iron, 0.02, 0.7, 0.02, { y: 1.25, tile: 1 });
    b.lathe(b.m('metalDark', { doubleSide: true }), [[0.05, 0], [0.22, 0.05], [0.28, 0.2], [0.24, 0.36]], 9, { y: 0.9, tint: 0x9090a0, tile: 1 });
    b.torus(iron, 0.2, 0.012, 8, 4, { y: 1.26, tile: 1 }, PI);
  }
  b.flame(0, 0.12, 0, v === 1 ? 0.95 : 1.25);
  b.light(0, 0.9, 0, 0xff8030, 1.8, 13, true);
  b.circle(0, 0, 0.75, 0.6);
  b.anchor('flame', 0, 0.5, 0);
  b.anchor('seat', -0.5, 0, -1.6);
}
