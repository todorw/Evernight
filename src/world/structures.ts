/**
 * The hand-authored content of Vael: every building, ruin, shrine, chest and
 * the points of interest the game module populates. Props come from ctx.art;
 * this file only decides where they stand.
 */
import * as THREE from 'three';
import type { BuiltProp, GameContext, LightSource, PointOfInterest, PropKind } from '../core/contracts';
import { REGIONS } from '../core/regions';
import type { RegionId } from '../core/regions';
import { hash2 } from '../core/rng';
import type { Atmosphere } from './atmosphere';
import type { CollisionWorld } from './collision';
import type { ShadowDecals } from './decals';
import {
  ARENA, BRIDGES, CAMP, CHAPEL, CLEARINGS, DRAGON, GRAVEYARD, KINGS, POOL, SKYFALL, TOWER_ISLET, TREEHOUSES, VILLAGE,
  WITCH_HUB, regionAtXZ, yawToFace,
} from './layout';
import type { Terrain } from './terrain';

interface PutOpts {
  variant?: number;
  scale?: number;
  lit?: boolean;
  /** Metres to sink into the ground (hides seams on slopes). */
  sink?: number;
  /** Explicit base height instead of the terrain. */
  y?: number;
  /** Skip the blob shadow. */
  noShadow?: boolean;
  /** Skip if it would stand on a road. */
  offRoad?: boolean;
}

interface Placed {
  prop: BuiltProp;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** World-space anchors. */
  anchors: Record<string, THREE.Vector3>;
}

export class Structures {
  readonly group = new THREE.Group();
  readonly pois: PointOfInterest[] = [];
  private fallMat: THREE.MeshBasicMaterial | null = null;
  private fallMat2: THREE.MeshBasicMaterial | null = null;
  private ids = new Set<string>();

  constructor(
    private ctx: GameContext,
    private terrain: Terrain,
    private collision: CollisionWorld,
    private decals: ShadowDecals,
    private atmosphere: Atmosphere,
  ) {
    this.group.name = 'structures';
    this.hollowmere();
    this.witchwood();
    this.emberwood();
    this.gravemoor();
    this.glasslake();
    this.kingsrest();
    this.spires();
    this.skyfall();
    this.wilds();
    this.spawns();
  }

  // ───────────────────────────── helpers ─────────────────────────────

  private put(kind: PropKind, x: number, z: number, yaw = 0, o: PutOpts = {}): Placed | null {
    const t = this.terrain;
    if (o.offRoad && t.roads.edgeDistance(x, z) < 1.2) return null;
    const prop = this.ctx.art.prop(kind, { variant: o.variant, scale: o.scale, lit: o.lit });
    const y = (o.y ?? t.groundAt(x, z)) - (o.sink ?? 0);
    prop.object.position.set(x, y, z);
    prop.object.rotation.y = yaw;
    prop.object.updateMatrixWorld(true);
    this.group.add(prop.object);

    const cs = Math.cos(yaw);
    const sn = Math.sin(yaw);
    const wx = (lx: number, lz: number): number => x + lx * cs + lz * sn;
    const wz = (lx: number, lz: number): number => z - lx * sn + lz * cs;

    let extent = 0;
    for (const c of prop.colliders) {
      const lx = c.x;
      const lz = c.z;
      c.x = wx(lx, lz);
      c.z = wz(lx, lz);
      if (c.type === 'box') c.rot = (c.rot ?? 0) + yaw;
      if (c.top !== undefined) c.top += y;
      this.collision.add(c);
      extent = Math.max(extent, Math.hypot(lx, lz) + (c.type === 'circle' ? (c.r ?? 0.5) : Math.max(c.hx ?? 0.5, c.hz ?? 0.5)));
    }
    for (const l of prop.lights) {
      const lx = l.position.x;
      const lz = l.position.z;
      l.position.set(wx(lx, lz), y + l.position.y, wz(lx, lz));
      this.atmosphere.addLight(l);
    }
    const anchors: Record<string, THREE.Vector3> = {};
    for (const k of Object.keys(prop.anchors)) {
      const a = prop.anchors[k];
      anchors[k] = new THREE.Vector3(wx(a.x, a.z), y + a.y, wz(a.x, a.z));
    }
    if (!o.noShadow && extent > 0.3) this.decals.blob(x, z, extent * 1.25, extent * 1.25, 0, 0.5);
    if (extent > 2.5) CLEARINGS.push({ x, z, r: extent + 1.5 });
    return { prop, x, y, z, yaw, anchors };
  }

  /** Front of a prop is +Z: yaw that turns it to face the point. */
  private face(x: number, z: number, tx: number, tz: number): number {
    return Math.atan2(tx - x, tz - z);
  }

  private poi(id: string, tag: string, x: number, z: number, yaw = 0, extra: Partial<PointOfInterest> = {}): PointOfInterest {
    let uid = id;
    for (let n = 2; this.ids.has(uid); n++) uid = `${id}_${n}`;
    this.ids.add(uid);
    const p: PointOfInterest = {
      id: uid,
      tag,
      region: regionAtXZ(x, z).id,
      position: new THREE.Vector3(x, this.terrain.heightAt(x, z), z),
      yaw,
      ...extra,
    };
    this.pois.push(p);
    return p;
  }

  /** Nearest walkable, collider-free spot to x,z (spiral search). */
  private spot(x: number, z: number, clearance = 0.8): { x: number; z: number } | null {
    for (let ring = 0; ring < 14; ring++) {
      const n = ring === 0 ? 1 : ring * 6;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + ring * 0.7;
        const px = x + Math.cos(a) * ring * 1.6;
        const pz = z + Math.sin(a) * ring * 1.6;
        if (this.terrain.isWalkable(px, pz) && !this.collision.overlaps(px, pz, clearance)) return { x: px, z: pz };
      }
    }
    return null;
  }

  private shrine(region: RegionId, x: number, z: number, faceX: number, faceZ: number): void {
    const p = this.put('shrine', x, z, this.face(x, z, faceX, faceZ));
    if (!p) return;
    const rest = p.anchors.rest ?? new THREE.Vector3(x, 0, z + 2);
    this.poi(`shrine_${region}`, 'shrine', rest.x, rest.z, yawToFace(x - rest.x, z - rest.z), { region, data: { propX: x, propZ: z } });
    if (p.anchors.flame) this.ctx.art.fx.emitter(p.anchors.flame, { color: 0x7ab4ff, rate: 5, life: 1.4, size: 0.16, rise: 0.9, spread: 0.12 });
  }

  private chest(x: number, z: number, tier: number, yaw?: number): void {
    const s = this.spot(x, z, 1.2);
    if (!s) return;
    const p = this.put('chest', s.x, s.z, yaw ?? hash2(Math.round(x), Math.round(z), 91) * 6.28, { variant: tier - 1 });
    if (!p) return;
    const front = this.spot(s.x + Math.sin(p.yaw) * 1.3, s.z + Math.cos(p.yaw) * 1.3, 0.3) ?? s;
    this.poi(`chest_${this.pois.length}`, 'chest', front.x, front.z, 0, { data: { tier, object: p.prop.object, x: s.x, z: s.z } });
  }

  private lore(n: number, x: number, z: number, kind: PropKind, yaw = 0, variant = 0): void {
    const s = this.spot(x, z, 1);
    if (!s) return;
    const p = this.put(kind, s.x, s.z, yaw, { variant });
    if (!p) return;
    const f = p.anchors.front ?? new THREE.Vector3(s.x + Math.sin(yaw) * 1.5, 0, s.z + Math.cos(yaw) * 1.5);
    this.poi(`lore_${n}`, 'lore', f.x, f.z, 0, { data: { textId: `lore_${n}` } });
  }

  private npc(tag: string, x: number, z: number, lookX: number, lookZ: number, data?: Record<string, unknown>, radius?: number): void {
    const s = this.spot(x, z, 0.6) ?? { x, z };
    this.poi(tag.replace(/[:]/g, '_') + '_' + this.pois.length, tag, s.x, s.z, yawToFace(lookX - s.x, lookZ - s.z), { data, radius });
  }

  private spawn(kind: string, x: number, z: number, count: number, radius = 9, level?: number): boolean {
    const s = this.spot(x, z, 1.5);
    if (!s) return false;
    this.poi(`spawn_${kind}_${this.pois.length}`, `spawn:${kind}`, s.x, s.z, 0, { radius, data: level !== undefined ? { count, level } : { count } });
    return true;
  }

  // ───────────────────────────── Hollowmere ─────────────────────────────

  private hollowmere(): void {
    const { x: cx, z: cz } = VILLAGE;
    const at = (deg: number, r: number): [number, number] => [cx + Math.cos((deg * Math.PI) / 180) * r, cz + Math.sin((deg * Math.PI) / 180) * r];

    this.poi('start', 'playerStart', cx + 1, cz + 7, 0);

    const well = this.put('well', cx - 5, cz - 3, 0.4);
    void well;
    this.shrine('hollowmere', cx - 15, cz - 12, cx, cz);

    // inner ring: the notable houses, all facing the square
    const inner: [number, PropKind, number, string | null][] = [
      [26, 'tavern', 0, 'npc:innkeeper'],
      [96, 'house', 0, 'npc:villager'],
      [124, 'houseTall', 1, 'npc:villager'],
      [150, 'house', 2, 'npc:blacksmith'],
      [208, 'houseTall', 0, 'npc:villager'],
      [238, 'wizardTower', 0, null],
      [300, 'house', 1, 'npc:villager'],
      [330, 'houseTall', 2, 'npc:villager'],
    ];
    for (const [deg, kind, variant, tag] of inner) {
      const [x, z] = at(deg, kind === 'tavern' ? 41 : kind === 'wizardTower' ? 39 : 36);
      const p = this.put(kind, x, z, this.face(x, z, cx, cz), { variant });
      if (!p || !tag) continue;
      const d = p.anchors.door ?? new THREE.Vector3(x, 0, z);
      this.npc(tag, d.x + (cx - d.x) * 0.08, d.z + (cz - d.z) * 0.08, cx, cz);
      if (kind === 'tavern') {
        this.put('barrel', d.x + 3.2, d.z + 0.6, 0.3);
        this.put('barrel', d.x + 4.1, d.z - 0.4, 1.3, { variant: 1 });
        this.put('crate', d.x - 3.4, d.z + 0.2, 0.5);
      }
      if (tag === 'npc:blacksmith') {
        this.put('brazier', d.x + 2.6, d.z + 1.2, 0);
        this.put('crate', d.x - 2.6, d.z + 0.6, 0.9, { variant: 1 });
      }
    }
    // outer ring: cottages
    const outer = [42, 80, 108, 136, 162, 196, 222, 250, 288, 314, 344];
    outer.forEach((deg, i) => {
      const [x, z] = at(deg + (hash2(i, 3, 7) - 0.5) * 6, 55 + hash2(i, 4, 7) * 5);
      if (this.terrain.roads.edgeDistance(x, z) < 7) return;
      const p = this.put(i % 3 === 1 ? 'houseTall' : 'house', x, z, this.face(x, z, cx, cz) + (hash2(i, 5, 7) - 0.5) * 0.5, { variant: i });
      if (p && i % 4 === 0) {
        const d = p.anchors.door ?? new THREE.Vector3(x, 0, z);
        this.npc('npc:villager', d.x, d.z, cx, cz);
      }
      if (p && i % 3 === 0) this.put('fence', x + Math.cos((deg * Math.PI) / 180) * -7, z + Math.sin((deg * Math.PI) / 180) * -7 + 5, hash2(i, 6, 7) * 3, { offRoad: true });
    });

    // the market: stall, the apple tub and the two brothers haggling over it
    const stall = this.put('marketStall', cx + 11, cz + 9, this.face(cx + 11, cz + 9, cx, cz));
    if (stall) this.npc('npc:merchant', cx + 12.4, cz + 10.4, cx, cz);
    this.put('appleBasket', cx + 6.5, cz + 12.5, 0.6);
    this.npc('npc:monk', cx + 5.2, cz + 12.2, cx + 6.5, cz + 12.5, { variant: 0, wander: 0 });
    this.npc('npc:monk', cx + 7.9, cz + 12.9, cx + 6.5, cz + 12.5, { variant: 1, wander: 0 });
    this.put('barrel', cx + 14.2, cz + 7.2, 0.2);
    this.put('crate', cx + 14.6, cz + 9.0, 0.4);

    // the wizards' circle under its braziers
    const wx = cx - 13;
    const wz = cz + 12;
    this.put('brazier', wx, wz, 0);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.5;
      this.npc('npc:wizard', wx + Math.cos(a) * 3.1, wz + Math.sin(a) * 3.1, wx, wz, { variant: i, wander: 0 });
    }
    this.npc('npc:elder', cx - 3.2, cz + 1.2, cx + 1, cz + 7);

    // lights round the square
    for (let i = 0; i < 8; i++) {
      const [x, z] = at(i * 45 + 22, 22.5);
      this.put('lanternPost', x, z, this.face(x, z, cx, cz), { variant: i, offRoad: true });
    }
    for (const deg of [70, 250]) {
      const [x, z] = at(deg, 14);
      this.put('brazier', x, z, 0, { variant: 1 });
    }
    // signposts where the roads leave
    const exits: [number, number][] = [[12, 3], [168, 4], [278, 5], [52, 6]];
    exits.forEach(([deg, n], i) => {
      const [x, z] = at(deg, 30);
      if (i < 2) this.lore(i + 1, x, z, 'signpost', this.face(x, z, cx, cz), n);
      else this.put('signpost', x, z, this.face(x, z, cx, cz), { variant: n, offRoad: true });
    });
    // lanterns along the roads out of town
    for (const [x, z] of [[-70, 149], [-125, 139], [78, 146], [135, 136], [-4, 78], [-8, 20], [40, 222], [72, 268]] as [number, number][]) {
      const s = this.offRoadSpot(x, z, 4.2);
      if (s) this.put('lanternPost', s.x, s.z, hash2(x, z, 3) * 6.28, { variant: Math.round(x) });
    }
    this.put('statue', cx + 18, cz - 16, this.face(cx + 18, cz - 16, cx, cz));
    this.chest(cx + 44, cz + 62, 1);
    this.chest(-58, 200, 1);
  }

  /** A spot beside a road, d metres from its edge. */
  private offRoadSpot(x: number, z: number, d: number): { x: number; z: number } | null {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const px = x + Math.cos(a) * d;
      const pz = z + Math.sin(a) * d;
      const e = this.terrain.roads.edgeDistance(px, pz);
      if (e > 1 && e < d + 1.5 && this.terrain.isWalkable(px, pz) && !this.collision.overlaps(px, pz, 1)) return { x: px, z: pz };
    }
    return null;
  }

  // ───────────────────────────── The Witchwood ─────────────────────────────

  private witchwood(): void {
    TREEHOUSES.forEach((t, i) => {
      this.put('treehouse', t.x, t.z, this.face(t.x, t.z, t.ax, t.az), { variant: i, sink: 0.15 });
      if (i % 2 === 0) {
        const s = this.offRoadSpot((t.x + t.ax) / 2, (t.z + t.az) / 2, 2.8);
        if (s) this.put('lanternPost', s.x, s.z, 0, { variant: i });
      }
    });
    const hx = WITCH_HUB.x;
    const hz = WITCH_HUB.z;
    this.shrine('witchwood', hx + 4.5, hz - 4.5, hx, hz);
    this.put('brazier', hx - 4.5, hz + 4.2, 0);
    this.put('campfire', hx - 3.6, hz - 4.6, 0);
    this.npc('npc:witch', hx - 2.4, hz - 2.6, hx + 2, hz + 2);
    this.put('barrel', hx + 5.6, hz + 3.6, 0.5);
    this.bridges();
    for (const [x, z] of [[-240, 113], [-292, 103], [-349, 40], [-340, -10], [-360, 120]] as [number, number][]) {
      const s = this.offRoadSpot(x, z, 3.4);
      if (s) this.put('lanternPost', s.x, s.z, 0, { variant: Math.round(z) });
    }
    this.lore(3, -262, 110, 'signpost', 1.2, 1);
    this.chest(-412, 54, 2);
    this.chest(-369, 160, 2);
    this.chest(-322, 15, 2);
    this.chest(-296, 128, 1);
  }

  private bridges(): void {
    const t = this.terrain;
    for (const b of BRIDGES) {
      const dx = b.bx - b.ax;
      const dz = b.bz - b.az;
      const len = Math.hypot(dx, dz);
      const ux = dx / len;
      const uz = dz / len;
      // overlap the banks a little so the deck meets the ground
      const total = len + 3;
      const variant = total <= 9 ? 0 : total <= 13 ? 1 : 2;
      const L = [8, 12, 16][variant];
      const n = Math.max(1, Math.ceil(total / L));
      const scale = total / (n * L);
      const ya = t.groundAt(b.ax, b.az);
      const yb = t.groundAt(b.bx, b.bz);
      const y = Math.max(ya, yb) + 0.05;
      const yaw = Math.atan2(ux, uz);
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n;
        const x = b.ax - ux * 1.5 + ux * total * f;
        const z = b.az - uz * 1.5 + uz * total * f;
        this.put('bridge', x, z, yaw, { variant, scale, y, noShadow: true });
      }
      t.addDeck({
        x: (b.ax + b.bx) / 2, z: (b.az + b.bz) / 2, ux, uz,
        halfLen: total / 2, halfWid: 1.25 * scale, heights: new Float32Array([y + 0.12, y + 0.12]),
      });
    }
  }

  // ───────────────────────────── Emberwood ─────────────────────────────

  private emberwood(): void {
    const { x: cx, z: cz } = CAMP;
    const fire = this.put('campfire', cx, cz, 0);
    if (fire?.anchors.flame) this.ctx.art.fx.emitter(fire.anchors.flame, { color: 0xff7a20, rate: 9, life: 1.3, size: 0.14, rise: 1.6, spread: 0.25 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      const x = cx + Math.cos(a) * 12.5;
      const z = cz + Math.sin(a) * 12.5;
      if (this.terrain.roads.edgeDistance(x, z) < 3 || !this.terrain.isWalkable(x, z)) continue;
      this.put('tent', x, z, this.face(x, z, cx, cz), { variant: i });
    }
    this.npc('npc:gnomeChief', cx + 2.6, cz - 2.2, cx, cz, { variant: 1 });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 1.1;
      this.npc('npc:gnome', cx + Math.cos(a) * 6, cz + Math.sin(a) * 6, cx, cz, { variant: i % 2, wander: 6 }, 7);
    }
    this.put('barrel', cx - 4.2, cz + 4.4, 0.2);
    this.put('crate', cx - 5.3, cz + 3.2, 0.8);
    this.put('appleBasket', cx + 4.6, cz + 4.2, 0);
    this.shrine('emberwood', cx - 14, cz - 6, cx, cz);
    this.lore(4, 300, 116, 'signpost', 0.3, 2);
    for (const [x, z] of [[205, 123], [262, 114], [372, 116], [425, 134], [346, 30]] as [number, number][]) {
      const s = this.offRoadSpot(x, z, 3.6);
      if (s) this.put('lanternPost', s.x, s.z, 0, { variant: Math.round(x) });
    }
    this.chest(318, 168, 1);
    this.chest(392, 62, 2);
    this.chest(270, 60, 1);
    this.chest(436, 214, 2);
  }

  // ───────────────────────────── Gravemoor ─────────────────────────────

  private gravemoor(): void {
    const chapel = this.put('chapel', CHAPEL.x, CHAPEL.z, 0);
    const door = chapel?.anchors.door ?? new THREE.Vector3(CHAPEL.x, 0, CHAPEL.z + 12);
    this.poi('boss_reaper', 'boss:reaper', door.x, door.z + 1.5, Math.PI);
    this.poi('arena_reaper', 'arena:reaper', CHAPEL.x, CHAPEL.z + 19, 0, { radius: 22 });
    this.atmosphere.addLight({ position: new THREE.Vector3(door.x, this.terrain.groundAt(door.x, door.z) + 2.2, door.z - 1), color: 0x60ff50, intensity: 1.4, range: 22, flicker: true });

    // rows of the dead either side of the path
    const gx = GRAVEYARD.x;
    let n = 0;
    for (let row = 0; row < 13; row++) {
      const z = -200 - row * 4.6;
      for (let col = -9; col <= 9; col++) {
        if (col === 0) continue;
        const x = gx + col * 4.4 + (hash2(row, col, 21) - 0.5) * 1.2;
        const zz = z + (hash2(row, col, 22) - 0.5) * 1.4;
        if (Math.abs(col) < 2 && row > 1) continue;
        if (hash2(row, col, 23) < 0.52) continue;
        if (this.terrain.roads.edgeDistance(x, zz) < 2.2) continue;
        if ((x - CHAPEL.x) ** 2 + (zz - CHAPEL.z - 15) ** 2 < 15 * 15) continue;
        if (this.collision.overlaps(x, zz, 1.2)) continue;
        const r = hash2(row, col, 24);
        const kind: PropKind = r > 0.9 ? 'cross' : 'gravestone';
        this.put(kind, x, zz, (hash2(row, col, 25) - 0.5) * 0.5, { variant: Math.floor(r * 40), sink: 0.05, noShadow: n % 2 === 0 });
        this.decals.streak(x, zz, 3.5, 0.35, 0.4);
        n++;
      }
    }
    for (const [x, z, yaw] of [[-312, -214, 1.4], [-228, -222, -1.5], [-318, -258, 1.2], [-226, -262, -1.3]] as [number, number, number][]) {
      this.put('crypt', x, z, yaw, { variant: Math.round(x) });
    }
    for (const sx of [-1, 1]) {
      this.put('lanternPost', gx + sx * 5, -196, 0, { variant: 3 });
      this.put('brazier', CHAPEL.x + sx * 7, CHAPEL.z + 22, 0, { variant: 1 });
      this.put('statue', CHAPEL.x + sx * 11, CHAPEL.z + 30, sx * -0.6, { variant: 1 });
    }
    // a broken fence along the south edge
    for (let i = -8; i <= 8; i++) {
      if (Math.abs(i) < 2 || hash2(i, 1, 31) < 0.25) continue;
      this.put('fence', gx + i * 5, -191 + (hash2(i, 2, 31) - 0.5), (hash2(i, 3, 31) - 0.5) * 0.25, { variant: i + 9, offRoad: true, noShadow: true });
    }
    this.shrine('gravemoor', gx + 9, -186, gx, -180);
    this.lore(5, gx - 8, -192, 'gravestone', 0.2, 7);
    this.lore(6, CHAPEL.x + 16, CHAPEL.z + 14, 'statue', -0.8, 2);
    this.put('altar', CHAPEL.x - 14, CHAPEL.z + 10, 0.7);
    this.chest(-318, -250, 3);
    this.chest(-224, -240, 2);
    this.chest(-340, -180, 2);
    this.chest(-200, -300, 3);
  }

  // ───────────────────────────── Glasslake ─────────────────────────────

  private glasslake(): void {
    const { x: tx, z: tz } = TOWER_ISLET;
    this.put('towerRound', tx, tz - 1, 0, { variant: 1, scale: 1.25 });
    this.chest(tx + 5.5, tz + 4, 3);
    this.lore(7, tx - 5.5, tz + 4.5, 'statue', 0.6, 0);
    // the hermit's shore camp
    this.put('tent', 349, -128, this.face(349, -128, 344, -122), { variant: 3 });
    const fire = this.put('campfire', 343, -121.5, 0);
    if (fire?.anchors.flame) this.ctx.art.fx.emitter(fire.anchors.flame, { color: 0xff7a20, rate: 7, life: 1.2, size: 0.13, rise: 1.5, spread: 0.2 });
    this.npc('npc:hermit', 345.4, -123.4, 343, -121.5);
    this.shrine('glasslake', 337, -127, 342, -123);
    for (const sx of [-1, 1]) this.put('lanternPost', 330 + sx * 3.4, -151, 0, { variant: 5 });

    this.poi('boss_dragon', 'boss:dragon', DRAGON.x, DRAGON.z, Math.PI);
    this.poi('arena_dragon', 'arena:dragon', DRAGON.x, DRAGON.z, 0, { radius: 27 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      const x = DRAGON.x + Math.cos(a) * 29;
      const z = DRAGON.z + Math.sin(a) * 29;
      if (i % 3 === 0) this.put('wallSegment', x, z, a, { variant: i });
      else this.put(i % 2 ? 'brokenPillar' : 'pillar', x, z, a, { variant: i });
    }
    this.chest(DRAGON.x + 8, DRAGON.z - 18, 4);
    this.chest(402, -150, 3);
    this.chest(262, -150, 2);
    this.chest(410, -280, 3);
  }

  // ───────────────────────────── King's Rest ─────────────────────────────

  private kingsrest(): void {
    const { x: cx, z: cz } = KINGS;
    const throne = this.put('throne', 0, -194, 0, { scale: 1.3 });
    const seat = throne?.anchors.seat;
    this.poi('boss_skeletonKing', 'boss:skeletonKing', 0, -194 + 0.45, Math.PI, { data: { seat: true, seatY: seat ? seat.y : undefined } });
    this.poi('arena_skeletonKing', 'arena:skeletonKing', cx, cz, 0, { radius: 30 });

    // the broken court
    const gate = this.put('castleGate', cx, cz + 33, 0);
    void gate;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.22;
      const x = cx + Math.sin(a) * 25;
      const z = cz + Math.cos(a) * 25;
      if (this.terrain.roads.edgeDistance(x, z) < 3.2) continue;
      if (Math.hypot(x, z + 194) < 7) continue;
      this.put(hash2(i, 1, 41) > 0.45 ? 'brokenPillar' : 'pillar', x, z, a, { variant: i });
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.1;
      const x = cx + Math.sin(a) * 35;
      const z = cz + Math.cos(a) * 35;
      if (this.terrain.roads.edgeDistance(x, z) < 6 || hash2(i, 2, 41) < 0.3) continue;
      if (Math.abs(x) < 9 && z > cz + 25) continue;
      this.put('wallSegment', x, z, a, { variant: i, sink: 0.2 });
    }
    this.put('towerRound', cx - 30, cz - 22, 0.9, { variant: 2 });
    this.put('keepRuin', cx + 46, cz - 6, -1.3, { variant: 0 });
    for (const sx of [-1, 1]) {
      this.put('brazier', sx * 5.5, -188, 0, { variant: 1 });
      this.put('statue', cx + sx * 7, cz + 27, sx * -0.3, { variant: 1 });
      this.put('arch', cx + sx * 17, cz + 14, sx * 0.9, { variant: sx + 1 });
    }
    this.shrine('kingsrest', 24, -124, 30, -128);
    this.lore(8, 8, -136, 'statue', 2.6, 2);
    this.chest(cx - 26, cz - 16, 3);
    this.chest(cx + 44, cz - 2, 3);
    this.chest(-40, -120, 2);
    this.chest(50, -210, 3);
  }

  // ───────────────────────────── The Obsidian Spires ─────────────────────────────

  private spires(): void {
    const { x: cx, z: cz } = ARENA;
    this.put('throne', 0, -485, 0, { scale: 1.7 });
    this.poi('boss_darkLord', 'boss:darkLord', 0, -485 + 0.6, Math.PI, { data: { seat: true } });
    this.poi('arena_darkLord', 'arena:darkLord', cx, cz, 0, { radius: 40 });
    this.poi('gate_spires', 'gate:spires', 0, -334, 0, { radius: 8 });
    this.put('portal', 0, -338, 0, { scale: 1.5 });

    // obelisks flanking the causeway
    for (let z = -348; z >= -416; z -= 11) {
      for (const sx of [-1, 1]) this.put('obelisk', sx * 8.5, z, sx * 0.3, { variant: Math.abs(z) + sx, scale: 1.2 + hash2(z, sx, 51) * 0.8 });
    }
    // the ring of giants round the arena
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const r = 50 + hash2(i, 1, 52) * 14;
      const x = cx + Math.sin(a) * r;
      const z = cz + Math.cos(a) * r;
      if (Math.abs(x) < 10 && z > cz) continue;
      this.put('spire', x, z, a, { variant: i, scale: 1 + hash2(i, 2, 52) * 1.6, sink: 1.5 });
    }
    for (let i = 0; i < 26; i++) {
      const a = hash2(i, 3, 53) * Math.PI * 2;
      const r = 80 + hash2(i, 4, 53) * 70;
      const x = cx + Math.sin(a) * r;
      const z = cz + 40 + Math.cos(a) * r;
      if (Math.abs(x) > 560 || z < -590 || this.terrain.roads.edgeDistance(x, z) < 10 || this.terrain.groundAt(x, z) < 1) continue;
      this.put('spire', x, z, a, { variant: i + 30, scale: 0.7 + hash2(i, 5, 53) * 2.2, sink: 1.5 });
    }
    for (const sx of [-1, 1]) {
      this.put('brazier', sx * 7, -476, 0, { variant: 1 });
      this.put('brazier', sx * 16, -446, 0, { variant: 1 });
    }
    this.shrine('spires', 9, -326, 2, -328);
    this.lore(9, -8, -328, 'statue', 0.4, 1);
    this.chest(22, -372, 4);
    this.chest(-26, -404, 4);
    this.chest(cx + 30, cz - 22, 4);
  }

  // ───────────────────────────── Skyfall ─────────────────────────────

  private skyfall(): void {
    const { x: cx, z: cz } = SKYFALL;
    const y0 = POOL.level;

    // the column of falling water
    const tex = this.ctx.art.tex('water').clone();
    tex.repeat.set(3, 14);
    tex.needsUpdate = true;
    const tex2 = tex.clone();
    tex2.repeat.set(2, 9);
    tex2.needsUpdate = true;
    const mk = (map: THREE.Texture, color: number, opacity: number): THREE.MeshBasicMaterial =>
      new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.fallMat = mk(tex, 0x3a6cff, 0.95);
    this.fallMat2 = mk(tex2, 0x9ad0ff, 0.6);
    const H = 240;
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 3.0, H, 20, 1, true), this.fallMat);
    outer.position.set(POOL.x, y0 + H / 2, POOL.z);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 1.9, H, 14, 1, true), this.fallMat2);
    inner.position.copy(outer.position);
    outer.renderOrder = 4;
    inner.renderOrder = 4;
    this.group.add(outer, inner);
    // the pale ring of cloud it pours from
    const glow = this.ctx.art.tex('smoke');
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: i % 2 ? 0xc8e8a0 : 0x9ac8b0, transparent: true, opacity: 0.5, depthWrite: false, fog: false }));
      const r = 26 + hash2(i, 1, 61) * 10;
      s.position.set(POOL.x + Math.cos(a) * r, y0 + H - 4 + (hash2(i, 2, 61) - 0.5) * 8, POOL.z + Math.sin(a) * r);
      s.scale.set(34 + hash2(i, 3, 61) * 16, 15, 1);
      this.group.add(s);
    }
    const base = new THREE.Vector3(POOL.x, y0 + 0.6, POOL.z);
    this.ctx.art.fx.emitter(base, { color: 0x86b8ff, rate: 26, speed: 2.4, life: 1.6, size: 0.55, rise: 1.2, spread: 2.6 });
    this.atmosphere.addLight({ position: new THREE.Vector3(POOL.x, y0 + 5, POOL.z), color: 0x4a80ff, intensity: 1.6, range: 38 });

    // standing stones round the pool
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.2;
      const x = POOL.x + Math.cos(a) * 19;
      const z = POOL.z + Math.sin(a) * 19;
      if (this.terrain.roads.edgeDistance(x, z) < 3) continue;
      this.put(i % 3 === 0 ? 'pillar' : 'obelisk', x, z, a, { variant: i, scale: 1 + hash2(i, 4, 61) * 0.5 });
    }
    this.shrine('skyfall', cx - 9, cz - 6, cx, cz);
    this.npc('npc:maiden', POOL.x - 14.5, POOL.z - 3, POOL.x, POOL.z);
    this.put('altar', POOL.x - 12, POOL.z + 9, 2.2);
    this.lore(10, cx - 14, cz + 10, 'statue', 1.2, 0);
    this.chest(cx + 34, cz - 22, 2);
    this.chest(cx - 30, cz + 30, 2);
  }

  // ───────────────────────────── the wilds between ─────────────────────────────

  private wilds(): void {
    // wayside shrine on the west road, where the coast region is at its widest
    this.shrine('coast', -150, 124, -150, 131);
    // scattered ruins and standing stones: things to find off the roads
    const sites: [number, number, number][] = [
      [-120, 40, 1], [130, 30, 2], [-150, -80, 2], [150, -60, 2], [-90, 300, 1], [250, 280, 2], [-200, 240, 1], [120, -300, 3],
      [-140, -360, 3], [220, -60, 2], [-440, -80, 3], [470, -30, 3], [60, 60, 1], [-60, -60, 2],
    ];
    sites.forEach(([x, z, tier], i) => {
      const s = this.spot(x, z, 4);
      if (!s || this.terrain.roads.edgeDistance(s.x, s.z) < 8) return;
      const kind = i % 4;
      if (kind === 0) {
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 + i;
          this.put(k % 2 ? 'brokenPillar' : 'obelisk', s.x + Math.cos(a) * 6, s.z + Math.sin(a) * 6, a, { variant: i * 5 + k });
        }
      } else if (kind === 1) {
        this.put('arch', s.x, s.z, i * 1.3, { variant: i });
        this.put('wallSegment', s.x + 7, s.z + 2, i * 1.3 + 0.4, { variant: i + 1, sink: 0.2 });
        this.put('brokenPillar', s.x - 6, s.z - 3, i, { variant: i });
      } else if (kind === 2) {
        this.put('tent', s.x + 3, s.z, -1.2, { variant: i });
        this.put('campfire', s.x - 1.5, s.z + 1, 0, { lit: false });
        this.put('crate', s.x + 0.5, s.z - 3, 0.6);
      } else {
        this.put('crypt', s.x, s.z, i * 0.9, { variant: i });
        this.put('cross', s.x + 5, s.z + 3, 0.2, { variant: i });
        this.put('gravestone', s.x - 4, s.z + 4, -0.2, { variant: i * 3 });
      }
      this.chest(s.x + 2.5, s.z + 3.5, tier);
    });
  }

  // ───────────────────────────── hostile spawn areas ─────────────────────────────

  private spawns(): void {
    // the restless dead that trouble the village outskirts (the first quest)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.7;
      this.spawn('skeleton', VILLAGE.x + Math.cos(a) * 108, VILLAGE.z + Math.sin(a) * 108, 2 + (i % 2), 9, 1);
    }

    const table: Partial<Record<RegionId, { kinds: [string, number][]; groups: number }>> = {
      witchwood: { kinds: [['ghoul', 3], ['wraith', 2], ['ghoul', 2]], groups: 12 },
      emberwood: { kinds: [['skeleton', 3], ['ghoul', 2], ['skeleton', 2]], groups: 11 },
      gravemoor: { kinds: [['skeleton', 3], ['skeletonRobed', 2], ['wraith', 2], ['skeleton', 4]], groups: 13 },
      glasslake: { kinds: [['wraith', 2], ['skeletonRobed', 2], ['darkKnight', 1]], groups: 11 },
      kingsrest: { kinds: [['darkKnight', 2], ['skeleton', 4], ['skeletonRobed', 2]], groups: 12 },
      spires: { kinds: [['darkKnight', 2], ['reaper', 1], ['wraith', 3]], groups: 12 },
      skyfall: { kinds: [['wraith', 2]], groups: 3 },
    };
    const safe: [number, number, number][] = [
      [VILLAGE.x, VILLAGE.z, 82], [CAMP.x, CAMP.z, 34], [SKYFALL.x, SKYFALL.z, 46], [WITCH_HUB.x, WITCH_HUB.z, 20],
      [CHAPEL.x, CHAPEL.z + 19, 30], [KINGS.x, KINGS.z, 38], [ARENA.x, ARENA.z, 48], [DRAGON.x, DRAGON.z, 36], [344, -124, 22],
    ];
    for (const region of REGIONS) {
      const cfg = table[region.id];
      if (!cfg) continue;
      let made = 0;
      for (let i = 0; i < cfg.groups * 6 && made < cfg.groups; i++) {
        const a = hash2(i, 1, region.x + 700) * Math.PI * 2;
        const r = region.radius * (0.18 + 0.72 * Math.sqrt(hash2(i, 2, region.z + 700)));
        const x = region.x + Math.cos(a) * r;
        const z = region.z + Math.sin(a) * r;
        if (regionAtXZ(x, z).id !== region.id) continue;
        if (safe.some(([sx, sz, sr]) => (x - sx) ** 2 + (z - sz) ** 2 < sr * sr)) continue;
        if (this.pois.some((p) => p.tag.startsWith('spawn:') && (p.position.x - x) ** 2 + (p.position.z - z) ** 2 < 26 * 26)) continue;
        const [kind, count] = cfg.kinds[made % cfg.kinds.length];
        if (this.spawn(kind, x, z, count)) made++;
      }
    }
    // a few on the roads between
    for (const [x, z, kind, n] of [[-180, 128, 'skeleton', 2], [200, 124, 'skeleton', 2], [-6, 30, 'skeleton', 3], [22, -80, 'skeletonRobed', 2], [-330, -60, 'ghoul', 3], [336, -20, 'wraith', 2], [-12, -280, 'darkKnight', 2]] as [number, number, string, number][]) {
      const s = this.offRoadSpot(x, z, 9) ?? { x, z };
      this.spawn(kind, s.x, s.z, n);
    }
  }

  update(dt: number): void {
    if (this.fallMat?.map) this.fallMat.map.offset.y += dt * 0.55;
    if (this.fallMat2?.map) {
      this.fallMat2.map.offset.y += dt * 0.9;
      this.fallMat2.map.offset.x += dt * 0.03;
    }
  }
}

export type { LightSource };
