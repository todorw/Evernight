/**
 * Inhabited buildings: Hollowmere cottages and tavern, the wizard's tower,
 * Witchwood tree-houses and the haunted chapel. Solid shells — not enterable.
 */
import * as THREE from 'three';
import { Builder, M4 } from './geo';
import { barrelPart, chimney, cratePart, door, fireBasket, GREEN, ringFrame, TAU, wallFrames, WARM, win } from './parts';

const PI = Math.PI;
const H = PI / 2;

/** Half-timber framing over a wall face. m = wall frame at the face's bottom centre. */
function timberFace(b: Builder, m: THREE.Matrix4, w: number, h: number, posts: number, brace = true, tint = 0xa89888): void {
  const wood = b.m('woodDark');
  const t = 0.18;
  const pd = 0.09;
  b.box(wood, w, t, pd, { m, z: pd / 2, tint, swap: true, tile: 1.5 });
  b.box(wood, w, t, pd, { m, y: h - t, z: pd / 2, tint, swap: true, tile: 1.5 });
  for (let i = 0; i <= posts; i++) {
    b.box(wood, t, h, pd, { m, x: -w / 2 + t / 2 + ((w - t) * i) / posts, z: pd / 2, tint, tile: 1.5 });
  }
  if (brace) {
    const pw = (w - t) / posts;
    for (const s of [-1, 1]) {
      b.boxC(wood, t * 0.8, Math.hypot(pw, h) * 0.92, pd * 0.8, { m, x: s * (w / 2 - pw / 2 - t / 2), y: h / 2, z: pd / 2, rz: s * Math.atan2(pw, h), tint, tile: 1.5 });
    }
  }
}

// ───────────────────────────── cottages ─────────────────────────────

export function house(b: Builder, variant: number): void {
  const v = ((variant % 4) + 4) % 4;
  const w = [7, 8.2, 6.4, 7.6][v];
  const d = [5.6, 6, 5.4, 6.2][v];
  const wallH = [3.2, 3.0, 3.6, 3.3][v];
  const thatch = v === 1;
  const roofH = [3.3, 3.9, 3.7, 3.1][v];
  const over = thatch ? 0.7 : 0.5;
  const hw = w / 2;
  const hd = d / 2;
  const wall = b.m(v === 2 ? 'stoneWall' : 'stoneWallMoss');
  const stone = b.m('stoneWall');
  const roofM = b.m(thatch ? 'thatch' : 'roofSlate');
  const F = wallFrames(0, 0, hw, hd);

  b.box(stone, w + 0.3, 0.45, d + 0.3, { tint: 0x6c6c64, ao: 0.5 });
  b.box(wall, w, wallH, d, { ao: 0.45, aoTop: 0.3, uvo: [0, 0] });
  b.gable(wall, d, roofH, { x: hw, y: wallH, ry: H, aoTop: 0.35 });
  b.gable(wall, d, roofH, { x: -hw, y: wallH, ry: -H, aoTop: 0.35 });
  b.roof(roofM, w, d, roofH, over, { y: wallH }, thatch ? 0.36 : 0.16);
  // wall plate + barge beams under the eaves
  const beam = b.m('woodDark');
  b.box(beam, w + over * 1.6, 0.16, 0.16, { y: wallH - 0.16, z: hd + 0.08, tint: 0x9a8a7a, swap: true });
  b.box(beam, w + over * 1.6, 0.16, 0.16, { y: wallH - 0.16, z: -hd - 0.08, tint: 0x9a8a7a, swap: true });

  // chimney on a gable end, outside the wall, rising past the ridge
  const cs = v % 2 === 0 ? 1 : -1;
  const cz = v === 3 ? -1.2 : 0;
  b.box(stone, 0.9, wallH * 0.95, 1.5, { x: cs * (hw + 0.4), z: cz, tint: 0xa8a89c, ao: 0.4 });
  chimney(b, cs * (hw + 0.3), cz, 0.75, 0.95, wallH * 0.95, wallH + roofH + 0.9, stone);
  b.rect(cs * (hw + 0.45), cz, 0.5, 0.8);

  // door + windows
  const dx = [-1.9, 2.2, 0, -2.4][v];
  door(b, F.front(dx, 0.08), 1.15, 2.1, v === 1 ? 'round' : 'rect');
  const fx = [[0.5, 2.3], [-2.7, -0.6], [-2.1, 2.1], [-0.3, 1.8]][v];
  const kind = v === 1 ? 'round' : 'rect';
  for (const x of fx) win(b, F.front(x, 1.25), 0.85, 1.15, kind, { shutters: v !== 1, dark: b.rng() < 0.2 });
  for (const x of [-w / 4, w / 4]) win(b, F.back(x, 1.3), 0.8, 1.1, kind, { dark: b.rng() < 0.45 });
  win(b, F[cs > 0 ? 'left' : 'right'](0.2, 1.3), 0.8, 1.1, kind, { dark: b.rng() < 0.3 });
  win(b, M4(-cs * (hw + 0.01), wallH + roofH * 0.28, 0, 0, -cs * H, 0), 0.6, 0.6, 'circle', { dark: b.rng() < 0.4 });

  if (v === 2) {
    // plank lean-to on the far side from the chimney
    const lx = -cs * (hw + 1.2);
    b.box(b.m('wood'), 2.4, 2.1, 3.2, { x: lx, z: -0.6, tint: 0x9a8a78, ao: 0.4 });
    b.box(roofM, 3.0, 0.14, 3.8, { x: lx - cs * 0.1, y: 2.3, z: -0.6, rz: -cs * 0.32, bottom: true });
    b.rect(lx, -0.6, 1.25, 1.65);
  }
  if (v === 3) {
    // dormer on the front slope
    const m = M4(1.2, wallH + 0.75, hd - 1.25);
    b.box(wall, 1.4, 1.2, 1.5, { m });
    b.gable(wall, 1.4, 0.75, { m, y: 1.2, z: 0.75 });
    b.roof(roofM, 1.7, 1.4, 0.75, 0.18, { m, y: 1.2, ry: H }, 0.12);
    win(b, M4(1.2, wallH + 0.95, hd - 0.49), 0.7, 0.85, 'rect', {});
  }

  const ivy = b.m('foliageLeaf', { alphaTest: 0.5, doubleSide: true });
  b.ivy(ivy, 3, wallH + 0.8, 9, { m: F.front(-Math.sign(dx || 1) * (hw - 1.3), 0) });
  b.ivy(ivy, 3.4, wallH + roofH * 0.6, 9, { m: F[cs > 0 ? 'left' : 'right'](-1.2, 0) });

  b.rect(0, 0, hw + 0.2, hd + 0.2);
  b.light(fx[0], 2.0, hd + 1.0, WARM, 1.1, 10);
  b.anchor('door', dx, 0, hd + 1.4);
}

export function houseTall(b: Builder, variant: number): void {
  const v = ((variant % 3) + 3) % 3;
  const w = [5.2, 5.6, 4.8][v];
  const d = [5.8, 6.2, 5.4][v];
  const h1 = 3.0;
  const h2 = [2.8, 3.0, 2.7][v];
  const roofH = [4.2, 3.8, 4.6][v];
  const jet = 0.35;
  const hw = w / 2;
  const hd = d / 2;
  const stoneM = b.m('stoneWallMoss');
  const stone = b.m('stoneWall');
  const plaster = b.m('plaster');
  const roofM = b.m('roofSlate');
  const F = wallFrames(0, 0, hw, hd);
  const uw = w + 0.12;
  const ud = d + jet * 2;
  const U = wallFrames(0, 0, uw / 2, ud / 2);
  const pt = [0xc8c0a8, 0xb8b094, 0xd0c4a0][v];

  b.box(stone, w + 0.3, 0.45, d + 0.3, { tint: 0x6c6c64, ao: 0.5 });
  b.box(stoneM, w, h1, d, { ao: 0.45, uvo: [0, 0] });
  // jetty joists
  const beam = b.m('woodDark');
  for (let i = 0; i < 6; i++) b.box(beam, 0.18, 0.2, ud + 0.2, { x: -hw + 0.2 + ((w - 0.4) * i) / 5, y: h1 - 0.2, tint: 0xa09080 });
  b.box(plaster, uw, h2, ud, { y: h1, tint: pt, aoTop: 0.3, ao: 0.15 });
  // gable faces front (+Z) and back
  b.gable(plaster, uw, roofH, { y: h1 + h2, z: ud / 2, tint: pt, aoTop: 0.3 });
  b.gable(plaster, uw, roofH, { y: h1 + h2, z: -ud / 2, ry: PI, tint: pt, aoTop: 0.3 });
  b.roof(roofM, ud, uw, roofH, 0.45, { y: h1 + h2, ry: H });
  timberFace(b, U.front(0, h1), uw, h2, 3);
  timberFace(b, U.back(0, h1), uw, h2, 3);
  timberFace(b, U.right(0, h1), ud, h2, 4);
  timberFace(b, U.left(0, h1), ud, h2, 4);
  // gable timbers: collar + king post
  for (const s of [1, -1]) {
    const m = M4(0, h1 + h2, s * (ud / 2), 0, s > 0 ? 0 : PI, 0);
    b.box(beam, uw * 0.55, 0.16, 0.08, { m, y: roofH * 0.42, z: 0.04, tint: 0xa89888, swap: true });
    b.box(beam, 0.16, roofH * 0.9, 0.08, { m, z: 0.04, tint: 0xa89888 });
    for (const q of [-1, 1]) b.boxC(beam, 0.16, Math.hypot(uw / 2, roofH) * 0.98, 0.1, { m, x: q * uw * 0.25, y: roofH * 0.5, z: 0.06, rz: q * Math.atan2(uw / 2, roofH), tint: 0x8a7a6a });
  }

  const cs = v === 1 ? -1 : 1;
  chimney(b, cs * (hw - 0.7), -hd * 0.3, 0.8, 0.8, h1 + h2 + roofH * 0.35, h1 + h2 + roofH + 1.2, stone);

  const dx = [-1.1, 1.2, 0][v];
  door(b, F.front(dx, 0.08), 1.1, 2.1, 'rect');
  if (v !== 2) win(b, F.front(-dx * 1.05, 1.25), 0.8, 1.1, 'rect', { shutters: true });
  for (const x of [-uw * 0.22, uw * 0.22]) win(b, U.front(x, h1 + 0.75), 0.75, 1.2, 'rect', { dark: b.rng() < 0.25 });
  win(b, U.front(0, h1 + h2 + roofH * 0.2), 0.7, 0.7, 'circle', { dark: b.rng() < 0.3 });
  win(b, U.back(0, h1 + 0.8), 0.75, 1.2, 'rect', { dark: b.rng() < 0.5 });
  win(b, U.right(0.6, h1 + 0.8), 0.75, 1.2, 'rect', { dark: b.rng() < 0.4 });
  win(b, U.left(-0.6, h1 + 0.8), 0.75, 1.2, 'rect', { dark: b.rng() < 0.4 });
  win(b, F.right(-0.8, 1.3), 0.7, 1.0, 'rect', { dark: b.rng() < 0.5 });

  const ivy = b.m('foliageLeaf', { alphaTest: 0.5, doubleSide: true });
  b.ivy(ivy, 2.6, h1 + 0.4, 7, { m: F.left(0.5, 0) });
  b.ivy(ivy, 2.0, h1, 5, { m: F.front(hw - 0.9, 0) });

  b.rect(0, 0, hw + 0.2, hd + 0.25);
  b.light(0, h1 + 1.4, ud / 2 + 1.0, WARM, 1.1, 10);
  b.anchor('door', dx, 0, hd + 1.4);
}

export function tavern(b: Builder, variant: number): void {
  const v = ((variant % 2) + 2) % 2;
  const w = 12.5;
  const d = 7.6;
  const h1 = 3.1;
  const h2 = 2.7;
  const roofH = 4.2;
  const jet = 0.3;
  const hw = w / 2;
  const hd = d / 2;
  const stoneM = b.m('stoneWallMoss');
  const stone = b.m('stoneWall');
  const plaster = b.m('plaster');
  const roofM = b.m(v === 1 ? 'thatch' : 'roofSlate');
  const beam = b.m('woodDark');
  const wood = b.m('wood');
  const F = wallFrames(0, 0, hw, hd);
  const uw = w + 0.12;
  const ud = d + jet * 2;
  const U = wallFrames(0, 0, uw / 2, ud / 2);
  const top = h1 + h2;
  const thick = v === 1 ? 0.36 : 0.16;

  // main hall
  b.box(stone, w + 0.3, 0.45, d + 0.3, { tint: 0x6c6c64, ao: 0.5 });
  b.box(stoneM, w, h1, d, { ao: 0.45, uvo: [0, 0] });
  for (let i = 0; i < 11; i++) b.box(beam, 0.18, 0.2, ud + 0.2, { x: -hw + 0.25 + ((w - 0.5) * i) / 10, y: h1 - 0.2, tint: 0xa09080 });
  b.box(plaster, uw, h2, ud, { y: h1, tint: 0xc8bea4, aoTop: 0.3 });
  b.gable(plaster, ud, roofH, { x: uw / 2, y: top, ry: H, tint: 0xc8bea4, aoTop: 0.3 });
  b.gable(plaster, ud, roofH, { x: -uw / 2, y: top, ry: -H, tint: 0xc8bea4, aoTop: 0.3 });
  b.roof(roofM, uw, ud, roofH, 0.55, { y: top }, thick);
  timberFace(b, U.front(0, h1), uw, h2, 7);
  timberFace(b, U.back(0, h1), uw, h2, 7);
  timberFace(b, U.right(0, h1), ud, h2, 4);
  timberFace(b, U.left(0, h1), ud, h2, 4);

  // rear wing (ridge along Z) on the left
  const wx = -hw + 2.8;
  const wz = -hd - 2.4;
  const ww = 5.2;
  const wd = 5.2;
  b.box(stoneM, ww, h1 + 1.2, wd, { x: wx, z: wz, ao: 0.45 });
  b.gable(stoneM, ww, 3.2, { x: wx, y: h1 + 1.2, z: wz - wd / 2, ry: PI });
  b.roof(roofM, wd + 1.2, ww, 3.2, 0.45, { x: wx, y: h1 + 1.2, z: wz + 0.6, ry: H }, thick);
  const W = wallFrames(wx, wz, ww / 2, wd / 2);
  win(b, W.back(0, 1.4), 0.9, 1.2, 'rect', { dark: b.rng() < 0.4 });
  win(b, W.left(0, 1.4), 0.9, 1.2, 'rect', {});
  win(b, W.right(-0.6, 1.4), 0.9, 1.2, 'rect', { dark: true });
  b.rect(wx, wz, ww / 2 + 0.2, wd / 2 + 0.2);

  // chimneys
  b.box(stone, 1.0, h1, 1.8, { x: hw + 0.45, z: -0.4, tint: 0xa8a89c, ao: 0.4 });
  chimney(b, hw + 0.35, -0.4, 0.85, 1.25, h1, top + roofH + 1.0, stone);
  b.rect(hw + 0.5, -0.4, 0.55, 0.95);
  chimney(b, wx + 1.2, wz - 0.4, 0.8, 0.8, h1 + 2.2, h1 + 1.2 + 3.2 + 1.0, stone);

  // dormers on the front slope
  for (const x of [-3.6, 0, 3.6]) {
    const m = M4(x, top + 0.9, ud / 2 - 1.5);
    b.box(plaster, 1.5, 1.25, 1.7, { m, tint: 0xc8bea4 });
    b.gable(plaster, 1.5, 0.8, { m, y: 1.25, z: 0.85, tint: 0xc8bea4 });
    b.roof(roofM, 1.9, 1.5, 0.8, 0.2, { m, y: 1.25, ry: H }, 0.12);
    win(b, M4(x, top + 1.1, ud / 2 - 0.64), 0.75, 0.9, 'rect', { dark: b.rng() < 0.3 });
  }

  // door with a porch
  const dx = -1.4;
  door(b, F.front(dx, 0.08), 1.5, 2.3, 'round', { frameTint: 0x7a6a58 });
  for (const s of [-1, 1]) b.box(beam, 0.2, 2.7, 0.2, { x: dx + s * 1.3, z: hd + 1.5, tint: 0xa09080 });
  b.box(roofM, 3.3, 0.14, 2.0, { x: dx, y: 2.75, z: hd + 0.9, rx: 0.32, bottom: true });
  b.box(beam, 3.0, 0.16, 0.16, { x: dx, y: 2.55, z: hd + 1.5, tint: 0xa09080, swap: true });

  // ground-floor windows (big, shuttered) and upper windows
  for (const x of [-4.6, 1.3, 3.2, 5.0]) win(b, F.front(x, 1.2), 1.0, 1.25, 'rect', { shutters: x !== 3.2 });
  for (const x of [-5, -2.5, 0, 2.5, 5]) win(b, U.front(x, h1 + 0.75), 0.8, 1.2, 'rect', { dark: b.rng() < 0.2 });
  for (const x of [2.2, 5]) win(b, F.back(x, 1.25), 0.9, 1.2, 'rect', { dark: b.rng() < 0.4 });
  for (const x of [-3, 0.5, 4]) win(b, U.back(x, h1 + 0.75), 0.8, 1.2, 'rect', { dark: b.rng() < 0.4 });
  win(b, U.left(0.8, h1 + 0.75), 0.8, 1.2, 'rect', {});
  win(b, F.left(1.2, 1.25), 0.9, 1.2, 'rect', { shutters: true });
  win(b, U.right(1.9, h1 + 0.75), 0.8, 1.2, 'rect', { dark: b.rng() < 0.3 });
  win(b, M4(uw / 2 + 0.01, top + roofH * 0.3, 0, 0, H, 0), 0.8, 0.8, 'circle', {});
  win(b, M4(-uw / 2 - 0.01, top + roofH * 0.3, 0, 0, -H, 0), 0.8, 0.8, 'circle', { dark: b.rng() < 0.5 });

  // hanging sign on an iron bracket
  const iron = b.m('metalDark');
  const sx = dx + 2.6;
  const sz = ud / 2;
  b.box(iron, 0.07, 0.07, 1.6, { x: sx, y: h1 + 0.9, z: sz + 0.8 });
  b.boxC(iron, 0.05, 1.3, 0.05, { x: sx, y: h1 + 0.5, z: sz + 0.5, rx: 0.9 });
  for (const q of [0.55, 1.35]) b.box(iron, 0.03, 0.3, 0.03, { x: sx, y: h1 + 0.6, z: sz + q });
  b.box(wood, 0.08, 0.8, 1.05, { x: sx, y: h1 - 0.2, z: sz + 0.95, tint: 0xa89070, bottom: true, tile: 1.2 });
  const gold = b.m('gold');
  for (const s of [-1, 1]) {
    // a painted tankard
    b.box(gold, 0.02, 0.4, 0.34, { x: sx + s * 0.05, y: h1 - 0.02, z: sz + 0.9, tile: 1 });
    b.box(gold, 0.02, 0.08, 0.44, { x: sx + s * 0.05, y: h1 + 0.36, z: sz + 0.9, tint: 0xfff0d0, tile: 1 });
    b.box(gold, 0.02, 0.26, 0.07, { x: sx + s * 0.05, y: h1 + 0.05, z: sz + 1.17, tile: 1 });
  }

  // door lanterns
  for (const s of [-1, 1]) {
    const lx = dx + s * 1.25;
    b.box(iron, 0.05, 0.05, 0.45, { x: lx, y: 2.45, z: hd + 0.25 });
    b.box(iron, 0.26, 0.06, 0.26, { x: lx, y: 2.36, z: hd + 0.45 });
    b.box(b.m('windowGlow', { unlit: true, boost: 1.4 }), 0.2, 0.3, 0.2, { x: lx, y: 2.06, z: hd + 0.45, dirt: 0, tint: b.lit ? undefined : 0x202020 });
    b.box(iron, 0.26, 0.05, 0.26, { x: lx, y: 2.02, z: hd + 0.45 });
  }
  b.halo(dx, 2.2, hd + 0.6, 3.2, 0xff9a3a, 0.35);

  // barrels and crates stacked by the wall
  barrelPart(b, 3.6, 0, hd + 0.65, 0.44, 1.05);
  barrelPart(b, 4.5, 0, hd + 0.6, 0.4, 0.95);
  barrelPart(b, 4.05, 0.44, hd + 1.35, 0.4, 0.95, { rx: H, ry: 0.4 });
  cratePart(b, -5.2, 0, hd + 0.7, 0.9, 0.2);
  cratePart(b, -5.1, 0.9, hd + 0.65, 0.7, -0.3);
  b.rect(4.05, hd + 0.9, 0.95, 0.75, 0, 1.2);
  b.rect(-5.2, hd + 0.7, 0.55, 0.55, 0, 1.6);

  const ivy = b.m('foliageLeaf', { alphaTest: 0.5, doubleSide: true });
  b.ivy(ivy, 3.4, h1 + 1.2, 10, { m: F.front(hw - 1.4, 0) });
  b.ivy(ivy, 3.6, h1 + 0.8, 9, { m: F.right(1.6, 0) });

  b.rect(0, 0, hw + 0.2, hd + 0.25);
  b.light(dx, 2.3, hd + 1.4, WARM, 1.5, 13, true);
  b.light(4, 2.2, hd + 1.2, WARM, 0.9, 9);
  b.anchor('door', dx, 0, hd + 2.4);
  b.anchor('sign', sx, h1, sz + 1.0);
}

// ───────────────────────────── wizard tower ─────────────────────────────

export function wizardTower(b: Builder, variant: number): void {
  const v = ((variant % 2) + 2) % 2;
  const stoneM = b.m(v === 0 ? 'stoneWallMoss' : 'darkStone');
  const stone = b.m(v === 0 ? 'stoneWall' : 'darkStone');
  const roofM = b.m('roofSlate');
  const beam = b.m('woodDark');
  const shaftH = 15;
  const rAt = (y: number): number => (y < 3 ? 3.4 - (y - 0.6) * 0.125 : y < 9 ? 3.1 - ((y - 3) / 6) * 0.3 : 2.8 - ((y - 9) / 6) * 0.08);

  b.cyl(stone, 3.75, 4.05, 0.8, 16, { tint: 0x7a7a72, ao: 0.5 });
  b.lathe(stoneM, [[3.4, 0.6], [3.1, 3], [2.8, 9], [2.72, 14], [2.75, shaftH]], 18, { ao: 0.35, wob: 0.05, wobF: 0.4 });
  // corbelled top room
  b.lathe(stone, [[2.75, shaftH], [3.3, shaftH + 0.5], [3.65, shaftH + 1.3], [3.65, shaftH + 1.6]], 18, { tint: 0x9a9a90 });
  const roomY = shaftH + 1.6;
  const roomH = 3.3;
  b.cyl(stoneM, 3.55, 3.6, roomH, 18, { y: roomY, aoTop: 0.35 }, 'none');
  // witch-hat roof, crooked
  const ry0 = roomY + roomH;
  const bend: [number, number] = v === 0 ? [1.0, 0.5] : [-0.7, 0.8];
  b.lathe(roofM, [[4.45, -0.35], [4.1, 0], [2.7, 2.6], [1.35, 5.6], [0.5, 8.2], [0, 10.4]], 16, { y: ry0, bend, tile: 3 });
  b.disc(beam, 4.1, 16, { y: ry0, rx: H, tint: 0x8a7a6a, tile: 2 }, true);
  b.sphere(b.m('gold'), 0.22, 8, 6, { x: bend[0], y: ry0 + 10.4, z: bend[1], tile: 1 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    b.box(beam, 0.14, 0.14, 1.1, { x: Math.sin(a) * 3.75, y: ry0 - 0.22, z: Math.cos(a) * 3.75, ry: a, tint: 0x8a7a6a });
  }

  // top room windows all round
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.26;
    win(b, ringFrame(0, 0, 3.5, a, roomY + 0.8), 0.85, 1.7, 'gothic', { frame: 'stoneWall', frameTint: 0x6a6a64, depth: 0.22, t: 0.13, dark: i === 4 });
  }
  // shaft windows spiralling up
  const spiral: [number, number][] = [[1.9, 3.4], [3.4, 5.8], [4.9, 8.2], [0.5, 11.8], [5.6, 12.6]];
  for (const [a, y] of spiral) win(b, ringFrame(0, 0, rAt(y) - 0.08, a, y), 0.6, 1.3, 'gothic', { frame: 'stoneWall', frameTint: 0x6a6a64, depth: 0.26, t: 0.11, dark: b.rng() < 0.3 });

  // balcony
  const ba = 0.95;
  const by = 9.6;
  const br = rAt(by);
  const bx = Math.sin(ba) * (br + 0.7);
  const bz = Math.cos(ba) * (br + 0.7);
  b.cyl(stone, 1.55, 1.4, 0.28, 12, { x: bx, y: by, z: bz, tint: 0x9a9a90 }, 'both');
  b.cyl(stone, 1.3, 0.25, 1.5, 10, { x: bx - Math.sin(ba) * 0.4, y: by - 1.5, z: bz - Math.cos(ba) * 0.4, tint: 0x8a8a80 }, 'none');
  for (let i = 0; i < 11; i++) {
    const a = ba - 1.9 + (i / 10) * 3.8;
    b.cyl(stone, 0.06, 0.08, 0.85, 5, { x: bx + Math.sin(a) * 1.4, y: by + 0.28, z: bz + Math.cos(a) * 1.4, tint: 0xa0a096, tile: 1.2 }, 'none');
  }
  b.torus(stone, 1.4, 0.08, 14, 5, { x: bx, y: by + 1.15, z: bz, rx: H, ry: 0, rz: -ba + PI / 2 + 1.9 - PI, tint: 0xa0a096 }, 3.8);
  win(b, ringFrame(0, 0, br - 0.08, ba, by + 0.3), 0.9, 2.0, 'round', { frame: 'stoneWall', frameTint: 0x6a6a64, depth: 0.26, t: 0.13, sill: false });

  // side turret
  const ta = 3.9;
  const tx = Math.sin(ta) * 3.3;
  const tz = Math.cos(ta) * 3.3;
  b.cyl(stoneM, 1.15, 1.15, 6.2, 10, { x: tx, y: 8, z: tz, aoTop: 0.3 }, 'none');
  b.cyl(stone, 1.15, 0.2, 1.8, 10, { x: tx, y: 6.2, z: tz, tint: 0x8a8a80 }, 'none');
  b.lathe(roofM, [[1.55, -0.2], [1.35, 0], [0.7, 1.8], [0, 4.4]], 10, { x: tx, y: 14.2, z: tz, bend: [-0.3, -0.2], tile: 2.5 });
  win(b, ringFrame(tx, tz, 1.1, ta, 11), 0.5, 1.1, 'gothic', { frame: 'stoneWall', frameTint: 0x6a6a64, depth: 0.24 });

  // buttresses
  for (const a of [0.9, 2.4, 3.9, 5.4]) {
    b.box(stone, 1.0, 5.2, 1.7, { x: Math.sin(a) * 3.6, z: Math.cos(a) * 3.6, ry: a, rx: -0.16, tint: 0x8a8a80, ao: 0.4 });
  }

  // door, steps, wall torch
  for (let i = 0; i < 3; i++) b.box(b.m('flagstone'), 2.6 - i * 0.2, 0.26, 0.6, { y: i * 0.26, z: 4.9 - i * 0.55, tint: 0x8a8a84, bottom: false });
  door(b, ringFrame(0, 0, 3.28, 0, 0.78), 1.35, 2.5, 'gothic', { frame: 'stoneWall', frameTint: 0x6a6a64, step: false, t: 0.2 });
  const iron = b.m('metalDark');
  for (const s of [-1, 1]) {
    b.box(iron, 0.06, 0.06, 0.6, { x: s * 1.5, y: 2.5, z: 3.2 });
    fireBasket(b, s * 1.5, 2.5, 3.75, 0.2, 0, 11);
  }

  const ivy = b.m('foliageLeaf', { alphaTest: 0.5, doubleSide: true });
  b.ivy(ivy, 3.2, 6, 10, { m: ringFrame(0, 0, 3.15, 5.0, 0) });
  b.ivy(ivy, 2.6, 4.5, 7, { m: ringFrame(0, 0, 3.2, 2.2, 0) });

  b.circle(0, 0, 4.0);
  b.light(0, roomY + 1.6, 4.6, WARM, 1.3, 16);
  b.anchor('door', 0, 0, 6.2);
  b.anchor('top', 0, roomY, 0);
  b.anchor('balcony', bx, by + 0.3, bz);
}

// ───────────────────────────── Witchwood tree-house ─────────────────────────────

interface Trunk {
  x: number;
  z: number;
  r: number;
  h: number;
}

function trunkTower(b: Builder, t: Trunk, bend: [number, number], seedTint: number): void {
  const bark = b.m('bark');
  const { r, h } = t;
  b.lathe(bark, [[r * 1.7, -0.3], [r * 1.3, 0.5], [r * 1.06, 1.6], [r * 0.96, h * 0.35], [r * 1.0, h * 0.6], [r * 1.08, h * 0.85], [r * 1.14, h + 0.3]], 12, {
    x: t.x, z: t.z, wob: r * 0.1, wobF: 0.45, ao: 0.4, tint: seedTint, bend, tile: 2.2,
  });
  // buttress roots
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + b.r(-0.3, 0.3);
    b.cone(bark, r * 0.5, r * b.r(1.6, 2.4), 6, { x: t.x + Math.sin(a) * r * 0.85, y: 0.75, z: t.z + Math.cos(a) * r * 0.85, ry: a, rx: H + 0.32, tint: seedTint, wob: 0.08, wobF: 0.9, tile: 2.2 });
  }
}

function coneRoof(b: Builder, mat: THREE.Material, x: number, y: number, z: number, R: number, h: number, bend: [number, number], tint?: number): void {
  b.lathe(mat, [[R * 1.06, -0.32], [R * 0.95, 0], [R * 0.66, h * 0.26], [R * 0.36, h * 0.58], [R * 0.13, h * 0.86], [0, h]], 14, { x, y, z, bend, wob: 0.07, wobF: 0.8, tint, tile: 2.6 });
  b.disc(b.m('woodDark'), R * 0.96, 12, { x, y: y - 0.02, z, rx: H, tint: 0x7a6a5a, tile: 2 }, true);
}

export function treehouse(b: Builder, variant: number): void {
  const v = ((variant % 3) + 3) % 3;
  const thatch = b.m('thatch');
  const mossM = b.m('moss');
  const bark = b.m('bark');
  const wood = b.m('wood');
  const dark = b.m('woodDark');
  const frame = { frame: 'bark' as const, frameTint: 0x8a6a4a, depth: 0.34, t: 0.16, sill: false, boost: 1.45 };

  const A: Trunk = { x: 0, z: 0, r: 2.3, h: [6.4, 5.8, 7][v] };
  const B_: Trunk = { x: 2.7, z: -1.9, r: 1.7, h: [11.5, 12.5, 10.5][v] };
  const C_: Trunk = { x: -2.5, z: -1.1, r: 1.5, h: [8.4, 7.6, 9][v] };
  const bendA: [number, number] = [0.25, 0.1];
  const bendB: [number, number] = [0.5, -0.3];
  const bendC: [number, number] = [-0.4, 0.15];
  trunkTower(b, A, bendA, 0xffffff);
  trunkTower(b, B_, bendB, 0x9ab08a);
  trunkTower(b, C_, bendC, 0xd8c8a8);

  // roofs: thatch hat on the main trunk, tall mossy cone on the high one, double thatch on the third
  coneRoof(b, thatch, A.x + bendA[0], A.h, A.z + bendA[1], 3.3, 4.4, [0.6, 0.3]);
  coneRoof(b, mossM, B_.x + bendB[0], B_.h, B_.z + bendB[1], 2.5, 6.8, [0.9, -0.5], 0x7a9a5a);
  coneRoof(b, thatch, C_.x + bendC[0], C_.h, C_.z + bendC[1], 2.3, 3.6, [-0.6, 0.2], 0xd8b890);
  // skirt roof half-way up the third trunk
  const sk = C_.h * 0.55;
  b.lathe(thatch, [[2.45, -0.3], [2.2, 0], [1.75, 0.6], [1.5, 1.25]], 12, { x: C_.x + bendC[0] * 0.3, y: sk, z: C_.z, wob: 0.06, wobF: 0.8, tint: 0xd8b890, tile: 2.6 });
  b.disc(dark, 2.2, 12, { x: C_.x + bendC[0] * 0.3, y: sk - 0.02, z: C_.z, rx: H, tint: 0x7a6a5a, tile: 2 }, true);

  // door: gothic arch at the foot of the main trunk, deep bark frame, lantern orbs
  door(b, ringFrame(A.x, A.z, A.r * 1.02, 0.15, 0.1), 1.3, 2.5, 'gothic', { frame: 'bark', frameTint: 0x8a6a4a, t: 0.24, step: true });
  if (b.lit) {
    const orb = b.m('windowGlow', { unlit: true, boost: 1.6 });
    for (const s of [-1, 1]) {
      const a = 0.15 + s * 0.52;
      b.sphere(orb, 0.14, 7, 5, { x: A.x + Math.sin(a) * (A.r + 0.25), y: 2.25, z: A.z + Math.cos(a) * (A.r + 0.25), dirt: 0 });
    }
    b.halo(A.x + 0.35, 2.25, A.z + A.r + 0.5, 2.6, 0xffb040, 0.4);
  }

  // windows — round and gothic, glowing warm
  win(b, ringFrame(A.x + 0.1, A.z, A.r * 0.93, 0.25, A.h * 0.56), 1.15, 1.15, 'circle', frame);
  win(b, ringFrame(A.x, A.z, A.r * 0.94, -1.25, 1.5), 0.6, 1.2, 'gothic', frame);
  win(b, ringFrame(A.x, A.z, A.r * 0.94, 1.75, A.h * 0.5), 0.8, 0.8, 'circle', { ...frame, dark: b.rng() < 0.3 });
  win(b, ringFrame(B_.x + 0.3, B_.z, B_.r * 0.97, 0.1, B_.h * 0.52), 1.0, 1.5, 'round', frame);
  win(b, ringFrame(B_.x + 0.42, B_.z - 0.1, B_.r * 1.03, 0.2, B_.h * 0.78), 1.1, 1.1, 'circle', frame);
  win(b, ringFrame(B_.x + 0.2, B_.z, B_.r * 0.96, 1.9, B_.h * 0.4), 0.6, 1.1, 'gothic', { ...frame, dark: b.rng() < 0.4 });
  win(b, ringFrame(C_.x - 0.3, C_.z, C_.r * 1.04, -0.3, C_.h * 0.76), 0.75, 1.25, 'gothic', frame);
  win(b, ringFrame(C_.x, C_.z, C_.r * 0.96, -2.2, 2.0), 0.55, 0.9, 'gothic', { ...frame, dark: b.rng() < 0.5 });

  // round balcony off the third trunk, propped on crooked struts
  const ba = -0.85;
  const by = C_.h * 0.36;
  const bx = C_.x + Math.sin(ba) * (C_.r + 1.0);
  const bz = C_.z + Math.cos(ba) * (C_.r + 1.0);
  b.cyl(wood, 1.6, 1.25, 0.3, 12, { x: bx, y: by, z: bz, tint: 0xa08868, tile: 1.6 }, 'both');
  b.cyl(bark, 1.2, 0.5, 0.7, 10, { x: bx, y: by - 0.7, z: bz, tint: 0x8a6a4a }, 'none');
  for (let i = 0; i < 12; i++) {
    const a = ba - 2.0 + (i / 11) * 4.0;
    b.cyl(wood, 0.07, 0.1, 0.8, 5, { x: bx + Math.sin(a) * 1.45, y: by + 0.3, z: bz + Math.cos(a) * 1.45, tint: 0x9a8060, tile: 1.2, rz: b.r(-0.06, 0.06) }, 'none');
  }
  for (let i = 0; i < 11; i++) {
    const a0 = ba - 2.0 + (i / 11) * 4.0;
    const a1 = ba - 2.0 + ((i + 1) / 11) * 4.0;
    const x0 = bx + Math.sin(a0) * 1.45;
    const z0 = bz + Math.cos(a0) * 1.45;
    const x1 = bx + Math.sin(a1) * 1.45;
    const z1 = bz + Math.cos(a1) * 1.45;
    b.boxC(wood, 0.12, 0.1, Math.hypot(x1 - x0, z1 - z0) + 0.08, { x: (x0 + x1) / 2, y: by + 1.12, z: (z0 + z1) / 2, ry: Math.atan2(x1 - x0, z1 - z0), tint: 0x8a7050, tile: 1.2 });
  }
  for (const s of [-0.7, 0.7]) {
    const a = ba + s;
    b.cyl(bark, 0.1, 0.16, by + 0.2, 6, { x: bx + Math.sin(a) * 1.2, y: -0.2, z: bz + Math.cos(a) * 1.2, rz: s * 0.12, rx: 0.06, tint: 0x8a6a4a, wob: 0.05, wobF: 1.2 }, 'none');
    b.circle(bx + Math.sin(a) * 1.2, bz + Math.cos(a) * 1.2, 0.2);
  }
  win(b, ringFrame(C_.x, C_.z, C_.r * 0.95, ba, by + 0.3), 0.9, 1.9, 'gothic', frame);

  // a plank walkway joining the two rear trunks, and a signboard arm
  const wy = Math.min(B_.h, C_.h) * 0.62;
  const wl = Math.hypot(B_.x - C_.x, B_.z - C_.z);
  b.boxC(wood, 0.9, 0.12, wl, { x: (B_.x + C_.x) / 2, y: wy, z: (B_.z + C_.z) / 2 - 0.9, ry: Math.atan2(B_.x - C_.x, B_.z - C_.z), tint: 0x9a8060, tile: 1.4 });
  b.box(dark, 1.3, 0.1, 0.1, { x: A.x + A.r + 0.5, y: 3.6, z: A.z + 0.6, swap: true });
  b.box(wood, 0.9, 0.7, 0.07, { x: A.x + A.r + 0.6, y: 2.8, z: A.z + 0.6, tint: 0xa08868, tile: 1.3, bottom: true });

  b.circle(A.x, A.z, A.r + 0.35);
  b.circle(B_.x, B_.z, B_.r + 0.3);
  b.circle(C_.x, C_.z, C_.r + 0.3);
  b.light(A.x + 0.4, 2.4, A.z + A.r + 1.2, WARM, 1.4, 12, true);
  b.light(B_.x + 0.6, B_.h * 0.6, B_.z + B_.r + 1.4, WARM, 1.0, 12);
  b.anchor('door', 0.4, 0, A.r + 1.6);
  b.anchor('balcony', bx, by + 0.3, bz);
}

// ───────────────────────────── haunted chapel ─────────────────────────────

export function chapel(b: Builder, variant: number): void {
  const v = ((variant % 2) + 2) % 2;
  const plank = b.m('woodDark');
  const stone = b.m('darkStone');
  const roofM = b.m('roofSlate');
  const iron = b.m('metalDark');
  const wallTint = 0xb8c8b0;
  const roofTint = 0x8088a0;
  const w = 6.4;
  const hw = w / 2;
  const z0 = -8;
  const z1 = 2;
  const cz = (z0 + z1) / 2;
  const dn = z1 - z0;
  const floor = 1.2;
  const wallH = 4.8;
  const roofH = 5.4;
  const gw: Parameters<typeof win>[5] = { green: true, frame: 'woodDark', frameTint: 0x707a68, depth: 0.2, t: 0.1, sill: false, boost: 1.5 };

  // nave
  b.box(stone, w + 0.5, floor + 0.2, dn + 0.5, { z: cz, tint: 0x9aa8a0, ao: 0.5 });
  b.box(plank, w, wallH, dn, { y: floor, z: cz, tint: wallTint, aoTop: 0.35, tile: 2 });
  b.gable(plank, w, roofH, { y: floor + wallH, z: z1, tint: wallTint, aoTop: 0.3, tile: 2 });
  b.gable(plank, w, roofH, { y: floor + wallH, z: z0, ry: PI, tint: wallTint, aoTop: 0.3, tile: 2 });
  b.roof(roofM, dn, w, roofH, 0.5, { y: floor + wallH, z: cz, ry: H, tint: roofTint }, 0.18);
  const N = wallFrames(0, cz, hw, dn / 2);
  // corner posts + battens
  for (const sx of [-1, 1]) {
    for (let i = 0; i <= 5; i++) {
      const z = z0 + (dn * i) / 5;
      b.box(plank, 0.24, wallH, 0.24, { x: sx * hw, y: floor, z, tint: 0x7a8474 });
    }
    // slit windows between the posts
    for (let i = 0; i < 5; i++) {
      if (i === 2 && sx > 0) continue;
      const z = z0 + (dn * (i + 0.5)) / 5 - cz;
      win(b, sx > 0 ? N.right(z, floor + 1.3) : N.left(z, floor + 1.3), 0.42, 2.5, 'gothic', gw);
    }
    // leaning stone buttresses
    for (const z of [z0 + 0.5, cz]) b.box(stone, 0.6, 3.6, 1.0, { x: sx * (hw + 0.35), z, rz: sx * 0.12, tint: 0x8a9890, ao: 0.4 });
  }
  win(b, N.back(0, floor + 1.6), 1.1, 3.4, 'gothic', gw);
  b.box(iron, 0.07, 1.3, 0.07, { y: floor + wallH + roofH + 0.1, z: z0 + 0.1 });
  b.box(iron, 0.6, 0.07, 0.07, { y: floor + wallH + roofH + 0.9, z: z0 + 0.1 });

  // tower at the front, a touch out of true
  const T = M4(0, 0, 3.7, 0, 0, v === 0 ? 0.022 : -0.03);
  const tw = 3.7;
  const th = 11.2;
  b.box(stone, tw + 0.4, floor + 0.2, tw + 0.4, { m: T, tint: 0x9aa8a0, ao: 0.5 });
  b.box(plank, tw, th - floor, tw, { m: T, y: floor, tint: wallTint, aoTop: 0.3, tile: 2 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(plank, 0.28, th - floor, 0.28, { m: T, x: (sx * tw) / 2, y: floor, z: (sz * tw) / 2, tint: 0x7a8474 });
  b.cyl(roofM, 1.45 * 1.414, 2.6 * 1.414, 1.7, 4, { m: T, y: th, ry: PI / 4, tint: roofTint }, 'none');
  const belfryY = th + 1.5;
  b.box(plank, 2.7, 3.1, 2.7, { m: T, y: belfryY, tint: wallTint, aoTop: 0.3, tile: 2 });
  const BF = wallFrames(0, 0, 1.35, 1.35);
  for (const f of [BF.front(0, belfryY + 0.45), BF.back(0, belfryY + 0.45), BF.right(0, belfryY + 0.45), BF.left(0, belfryY + 0.45)]) {
    for (const x of [-0.55, 0.55]) win(b, T.clone().multiply(f).multiply(M4(x, 0, 0)), 0.34, 2.0, 'gothic', gw);
  }
  // needle spire with a flared eave
  const sy = belfryY + 3.1;
  b.cyl(roofM, 1.3 * 1.414, 2.1 * 1.414, 0.8, 4, { m: T, y: sy, ry: PI / 4, tint: roofTint }, 'none');
  b.cone(roofM, 1.32 * 1.414, 10.5, 4, { m: T, y: sy + 0.8, ry: PI / 4, tint: roofTint, bend: v === 0 ? [0.45, -0.35] : [-0.5, 0.2] }, 5);
  // three tall slits above the door, like the reference
  const TF = wallFrames(0, 0, tw / 2, tw / 2);
  for (const x of [-0.95, 0, 0.95]) win(b, T.clone().multiply(TF.front(x, 5.6)), 0.34, 3.0 - Math.abs(x) * 0.4, 'gothic', gw);
  for (const side of [TF.left(0.3, 6.2), TF.right(-0.3, 6.2)]) win(b, T.clone().multiply(side), 0.34, 2.4, 'gothic', gw);

  // stair up to a glowing gothic door
  const fz = 3.7 + tw / 2;
  const steps = 5;
  for (let i = 0; i < steps; i++) {
    b.box(stone, 3.2, floor - (i * floor) / steps, 0.52, { z: fz + 0.26 + i * 0.5, tint: 0xa8b8ac, ao: 0.3, uvo: [i * 0.13, 0] });
  }
  for (const s of [-1, 1]) {
    b.box(stone, 0.45, floor + 0.7, 1.3, { x: s * 1.85, z: fz + 0.65, tint: 0x8a9890, ao: 0.4 });
    b.box(stone, 0.45, floor * 0.55 + 0.4, 1.3, { x: s * 1.85, z: fz + 1.95, tint: 0x8a9890, ao: 0.4 });
    b.cyl(stone, 0.12, 0.3, 0.7, 4, { x: s * 1.85, y: floor + 0.7, z: fz + 0.65, ry: PI / 4, tint: 0x8a9890 }, 'top');
    b.rect(s * 1.85, fz + 1.3, 0.3, 1.35, 0, 2);
  }
  door(b, T.clone().multiply(TF.front(0, floor)), 1.75, 3.3, 'gothic', { glow: 'green', frame: 'woodDark', frameTint: 0x586050, t: 0.3, step: false });

  // side annex with a round-headed window and a rickety balcony
  const ax = hw + 1.5;
  const az = 0.2;
  b.box(stone, 3.2, floor + 0.2, 3.4, { x: ax, z: az, tint: 0x9aa8a0, ao: 0.5 });
  b.box(plank, 3.0, 3.0, 3.2, { x: ax, y: floor, z: az, tint: wallTint, aoTop: 0.3, tile: 2 });
  b.box(roofM, 3.7, 0.16, 3.9, { x: ax + 0.1, y: floor + 3.25, z: az, rz: -0.5, tint: roofTint, bottom: true });
  const AX = wallFrames(ax, az, 1.5, 1.6);
  win(b, AX.front(0, floor + 0.7), 1.0, 1.7, 'round', { ...gw, t: 0.16 });
  win(b, AX.right(0, floor + 0.9), 0.4, 1.5, 'gothic', gw);
  b.box(plank, 3.0, 0.12, 0.8, { x: ax, y: floor - 0.1, z: az + 2.0, tint: 0x7a8474, bottom: true });
  for (let i = 0; i < 7; i++) b.box(plank, 0.07, 0.75, 0.07, { x: ax - 1.4 + i * 0.466, y: floor, z: az + 2.35, tint: 0x7a8474, rz: b.r(-0.08, 0.08) });
  b.box(plank, 3.0, 0.08, 0.1, { x: ax, y: floor + 0.75, z: az + 2.35, tint: 0x7a8474, swap: true });
  for (const sx of [-1.35, 1.35]) b.box(plank, 0.14, floor, 0.14, { x: ax + sx, z: az + 2.3, tint: 0x6a7464 });

  if (b.lit) {
    b.halo(0, floor + 1.8, fz + 0.5, 6.5, 0x58ff40, 0.4);
    b.halo(ax, floor + 1.6, az + 1.8, 3.2, 0x58ff40, 0.3);
  }

  b.rect(0, cz, hw + 0.4, dn / 2 + 0.3);
  b.rect(0, 3.7, tw / 2 + 0.25, tw / 2 + 0.25);
  b.rect(ax, az + 0.4, 1.65, 2.2);
  b.rect(0, fz + 1.3, 1.6, 1.35, 0, floor);
  b.light(0, floor + 1.8, fz + 2.2, GREEN, 2.2, 20, true);
  b.light(-hw - 1.6, floor + 2.4, cz, GREEN, 1.0, 11);
  b.light(ax + 0.2, floor + 1.6, az + 3.2, GREEN, 1.0, 10);
  b.anchor('door', 0, 0, fz + 3.6);
  b.anchor('spire', 0, sy + 11, 3.7);
}
