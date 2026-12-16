/**
 * Things in the world the knight can touch: folk to talk to, chests, shrines,
 * carved stones, and loot lying on the ground.
 */
import * as THREE from 'three';
import type { Interactable, PointOfInterest } from '../core/contracts';
import { CHEST_TIERS, ITEMS, RARITY_COLOR } from './data/items';
import { LORE } from './data/lore';
import type { Ent, Hub } from './hub';

interface Pickup {
  id: string;
  qty: number;
  pos: THREE.Vector3;
  orb: THREE.Object3D;
  age: number;
  /** Dropped by hand: stays until deliberately taken. */
  manual: boolean;
  baseY: number;
}

interface ChestRec {
  poi: PointOfInterest;
  lid: THREE.Object3D | null;
  open: boolean;
  /** Lid swing 0..1. */
  swing: number;
}

type Target =
  | { kind: 'npc'; ent: Ent }
  | { kind: 'chest'; chest: ChestRec }
  | { kind: 'shrine'; poi: PointOfInterest }
  | { kind: 'lore'; poi: PointOfInterest; index: number }
  | { kind: 'pickup'; pickup: Pickup };

const V = new THREE.Vector3();

export class Interactions {
  private pickups: Pickup[] = [];
  private chests: ChestRec[] = [];
  private shrines: PointOfInterest[] = [];
  private lore: PointOfInterest[] = [];
  private target: Target | null = null;
  private view: Interactable | null = null;
  private scanT = 0;

  constructor(private h: Hub) {}

  /** Call after ctx.state is in place (new game or load). */
  build(): void {
    const h = this.h;
    const world = h.ctx.world;
    for (const p of this.pickups) h.ctx.scene.remove(p.orb);
    this.pickups.length = 0;
    this.target = null;
    this.view = null;

    this.chests = world.poisByTag('chest').map((poi) => {
      const obj = poi.data?.object as THREE.Object3D | undefined;
      const lid = obj?.getObjectByName('lid') ?? null;
      const open = h.flag(`chest_${poi.id}`);
      if (lid) lid.rotation.x = open ? -1.25 : 0;
      return { poi, lid, open, swing: open ? 1 : 0 };
    });
    this.shrines = world.poisByTag('shrine');
    this.lore = world.poisByTag('lore');
    h.quests.loreStones = this.lore.length;
  }

  // ───────────────────────── loot on the ground ─────────────────────────

  drop(id: string, qty: number, at: THREE.Vector3, scatter = 1.1, manual = false): void {
    const h = this.h;
    const def = ITEMS[id];
    if (!def || qty <= 0) return;
    const a = h.rand() * Math.PI * 2;
    const r = scatter * (0.4 + h.rand() * 0.6);
    const x = at.x + Math.cos(a) * r;
    const z = at.z + Math.sin(a) * r;
    const y = h.ground(x, z) + 0.55;
    const color = RARITY_COLOR[def.rarity] ?? 0xd8d0b0;
    const orb = h.ctx.art.fx.orb(color, def.rarity === 'relic' ? 0.34 : def.rarity === 'rare' ? 0.28 : 0.22);
    orb.position.set(x, y, z);
    h.ctx.scene.add(orb);
    this.pickups.push({ id, qty, pos: orb.position, orb, age: 0, manual, baseY: y });
  }

  /** Number of an item lying on the ground, not yet picked up. */
  pendingCount(id: string): number {
    let n = 0;
    for (const p of this.pickups) if (p.id === id) n += p.qty;
    return n;
  }

  private take(p: Pickup): void {
    const h = this.h;
    h.ctx.scene.remove(p.orb);
    const i = this.pickups.indexOf(p);
    if (i >= 0) this.pickups.splice(i, 1);
    h.inv.add(p.id, p.qty);
    h.sfx('pickup', p.pos, 0.8);
  }

  // ───────────────────────── what is in reach ─────────────────────────

  private find(): Target | null {
    const h = this.h;
    const pp = h.ctx.actors.player.position;
    let best: Target | null = null;
    let bestD = Infinity;
    const offer = (t: Target, x: number, z: number, reach: number): void => {
      const d = Math.hypot(x - pp.x, z - pp.z);
      if (d <= reach && d < bestD) {
        bestD = d;
        best = t;
      }
    };
    for (const e of h.ents.list) {
      if (!e.alive || !e.inScene || e.faction !== 'friendly' || !e.npc) continue;
      offer({ kind: 'npc', ent: e }, e.position.x, e.position.z, 2.7 + e.radius);
    }
    for (const c of this.chests) {
      if (c.open) continue;
      const x = (c.poi.data?.x as number | undefined) ?? c.poi.position.x;
      const z = (c.poi.data?.z as number | undefined) ?? c.poi.position.z;
      offer({ kind: 'chest', chest: c }, x, z, 2.5);
    }
    for (const poi of this.shrines) {
      const x = (poi.data?.propX as number | undefined) ?? poi.position.x;
      const z = (poi.data?.propZ as number | undefined) ?? poi.position.z;
      offer({ kind: 'shrine', poi }, x, z, 3.4);
    }
    this.lore.forEach((poi, index) => offer({ kind: 'lore', poi, index }, poi.position.x, poi.position.z, 2.6));
    for (const p of this.pickups) {
      if (p.manual) offer({ kind: 'pickup', pickup: p }, p.pos.x, p.pos.z, 2.0);
    }
    return best;
  }

  private describe(t: Target): Interactable {
    switch (t.kind) {
      case 'npc':
        return { verb: 'Talk', label: t.ent.name, position: t.ent.position };
      case 'chest':
        return { verb: 'Open', label: 'Chest', position: t.chest.poi.position };
      case 'shrine':
        return { verb: 'Rest', label: 'Wayshrine', position: t.poi.position };
      case 'lore':
        return { verb: 'Read', label: LORE[t.index % LORE.length]?.title ?? 'Old Stone', position: t.poi.position };
      case 'pickup':
        return { verb: 'Take', label: ITEMS[t.pickup.id]?.name ?? 'Item', position: t.pickup.pos };
    }
  }

  current(): Interactable | null {
    return this.view;
  }

  interact(): void {
    const h = this.h;
    const t = this.find();
    if (!t) return;
    switch (t.kind) {
      case 'npc':
        h.talk.open(t.ent);
        break;
      case 'chest':
        this.openChest(t.chest);
        break;
      case 'shrine':
        this.rest(t.poi);
        break;
      case 'lore': {
        const text = LORE[t.index % LORE.length];
        if (!text) break;
        if (!h.flag(`lore_${t.poi.id}`)) {
          h.setFlag(`lore_${t.poi.id}`, true);
          h.setFlag('lore_read', h.num('lore_read') + 1);
          h.stats.gainXp(25);
        }
        V.copy(t.poi.position).setY(t.poi.position.y + 1.4);
        h.talk.openText(text.title, text.text, V);
        break;
      }
      case 'pickup':
        this.take(t.pickup);
        break;
    }
    this.target = null;
    this.view = null;
    this.scanT = 0;
  }

  private openChest(c: ChestRec): void {
    const h = this.h;
    c.open = true;
    h.setFlag(`chest_${c.poi.id}`, true);
    h.setFlag('chests_opened', h.num('chests_opened') + 1);
    h.sfx('chest', c.poi.position);
    const tierN = Math.max(1, Math.min(CHEST_TIERS.length, Math.round((c.poi.data?.tier as number | undefined) ?? 1)));
    const tier = CHEST_TIERS[tierN - 1];
    const gold = Math.round(tier.gold[0] + h.rand() * (tier.gold[1] - tier.gold[0]));
    h.stats.addGold(gold);
    const total = tier.pool.reduce((s, [, w]) => s + w, 0);
    const got = new Set<string>();
    for (let n = 0; n < tier.picks; n++) {
      let roll = h.rand() * total;
      for (const [id, w] of tier.pool) {
        roll -= w;
        if (roll > 0) continue;
        if (!ITEMS[id]) break;
        // gear only once per chest; consumables may repeat
        if (ITEMS[id].stackable || !got.has(id)) h.inv.add(id, 1);
        got.add(id);
        break;
      }
    }
    V.copy(c.poi.position).setY(c.poi.position.y + 0.8);
    h.burst(V, 0xffd870, 26, 3, 0.9, 0.18, 3, 'spark');
    h.stats.gainXp(10 * tierN);
  }

  private rest(poi: PointOfInterest): void {
    const h = this.h;
    const ctx = h.ctx;
    h.stats.restoreAll();
    ctx.state.checkpoint = poi.id;
    if (!h.flag(`lit_${poi.id}`)) {
      h.setFlag(`lit_${poi.id}`, true);
      h.setFlag('shrines_lit', h.num('shrines_lit') + 1);
    }
    h.bosses.reset();
    h.api.boss = null;
    h.ents.resetEnemies();
    h.sfx('shrine', poi.position);
    h.ring(poi.position, 0x8ac0ff, 5, 1.2);
    h.flash(0xb0d0ff, 0.25, 0.7);
    h.toast('You rest at the wayshrine. The flame remembers you.', 'info');
    ctx.events.emit('checkpoint:rested', { poiId: poi.id });
    h.saves.save();
  }

  update(dt: number): void {
    const h = this.h;
    const pp = h.ctx.actors.player.position;
    const t = h.ctx.time.elapsed;

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.age += dt;
      p.orb.position.y = p.baseY + Math.sin(t * 2.4 + i) * 0.1;
      if (p.manual || p.age < 0.6) continue;
      const dx = pp.x - p.pos.x;
      const dz = pp.z - p.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 1.1) this.take(p);
      else if (d < 4.5) {
        // drawn to the hand
        const k = Math.min(1, (9 * dt) / d);
        p.pos.x += dx * k;
        p.pos.z += dz * k;
      } else if (p.age > 240) {
        h.ctx.scene.remove(p.orb);
        this.pickups.splice(i, 1);
      }
    }

    for (const c of this.chests) {
      if (c.open && c.swing < 1) {
        c.swing = Math.min(1, c.swing + dt * 2.5);
        if (c.lid) c.lid.rotation.x = -1.25 * (1 - (1 - c.swing) * (1 - c.swing));
      }
    }

    this.scanT -= dt;
    if (this.scanT <= 0) {
      this.scanT = 0.1;
      this.target = this.find();
      this.view = this.target ? this.describe(this.target) : null;
    }
  }
}
