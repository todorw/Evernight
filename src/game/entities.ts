/**
 * Who lives where. Builds spawn slots from the world's points of interest, materialises
 * entities near the player (and disposes them far away), runs friendly NPC behaviour and
 * hands hostile ones to the AI.
 */
import type { ActorKind, ActorModel, PointOfInterest } from '../core/contracts';
import { REGION_BY_ID } from '../core/regions';
import type { RegionId } from '../core/regions';
import { angleDelta, clamp, hash2 } from '../core/rng';
import {
  BOSS_IDS, BOSS_REGION, ENEMIES, FALLBACK_SPAWNS, SPAWN_ALIASES, scaleDamage, scaleHp, scaleXp,
} from './data/enemies';
import type { BossId, EnemyDef } from './data/enemies';
import { ELITES } from './data/missions';
import { GENERIC_NPCS, NAMED_NPCS } from './data/npcs';
import type { NpcDef } from './data/npcs';
import type { Ent, Hub, Slot } from './hub';
import { dist2, hashStr, setAnim, warnOnce, yawTo } from './hub';

const SPAWN_DIST = 150;
const DESPAWN_DIST = 188;
const SHOW_DIST = 132;
const HIDE_DIST = 142;
export const THINK_DIST = 90;

const FRIENDLY_KINDS: ActorKind[] = ['knight', 'wizard', 'villager', 'monk', 'maiden', 'gnome', 'merchant'];
const GENERIC_ORDER = ['gnome', 'wizard', 'monk', 'merchant', 'guard', 'knight', 'villager'];

export class Entities {
  slots: Slot[] = [];
  /** The live list — the same array as GameAPI.entities. */
  list: Ent[];
  anyAggro = false;

  private byId = new Map<number, Ent>();
  private nextId = 1;
  private scanT = 0;
  private scanIndex = 0;
  private npcSlots = new Map<string, Slot>();
  private bossSlots = new Map<string, Slot>();
  private keyed = new Map<string, Slot>();
  private active: Ent[] = [];

  constructor(private h: Hub) {
    this.list = h.api.entities as Ent[];
  }

  // ───────────────────────── lookups ─────────────────────────

  get(id: number): Ent | undefined {
    return this.byId.get(id);
  }
  npcSlot(role: string): Slot | undefined {
    return this.npcSlots.get(role);
  }
  bossSlot(id: string): Slot | undefined {
    return this.bossSlots.get(id);
  }
  slotByKey(key: string): Slot | undefined {
    return this.keyed.get(key);
  }

  // ───────────────────────── slot construction ─────────────────────────

  private newSlot(key: string, role: 'enemy' | 'npc', kind: ActorKind, name: string, x: number, z: number, yaw: number, region: RegionId): Slot {
    const s: Slot = {
      key, role, def: null, npc: null, npcRole: null, bossId: null, kind, name, x, z, yaw,
      radius: 0, arenaX: x, arenaZ: z, arenaR: 0, level: 1, region, variant: 0, scale: 1, hpMult: 1,
      ent: null, deadUntil: 0, fresh: true, cond: null, deathFlag: null, seed: hashStr(key),
    };
    this.slots.push(s);
    this.keyed.set(key, s);
    return s;
  }

  private enemySlot(key: string, def: EnemyDef, x: number, z: number, yaw: number, region: RegionId, level: number, radius: number): Slot {
    const s = this.newSlot(key, 'enemy', def.kind, def.name, x, z, yaw, region);
    s.def = def;
    s.level = level;
    s.radius = radius;
    s.scale = def.scale ?? 1;
    s.variant = def.variant ?? (s.seed % 3);
    return s;
  }

  build(): void {
    this.clear();
    const h = this.h;
    const world = h.ctx.world;
    const pois: PointOfInterest[] = world.pois ?? [];
    const lower = pois.map((p) => (p.tag ?? '').toLowerCase());
    const claimed = new Set<number>();

    const matches = (i: number, tag: string) => lower[i] === tag || lower[i].startsWith(tag + ':');
    const claim = (tags: string[], region: RegionId): PointOfInterest | undefined => {
      for (let pass = 0; pass < 2; pass++) {
        for (const t of tags) {
          const tl = t.toLowerCase();
          for (let i = 0; i < pois.length; i++) {
            if (claimed.has(i) || !matches(i, tl)) continue;
            if (pass === 0 && pois[i].region !== region) continue;
            claimed.add(i);
            return pois[i];
          }
        }
      }
      return undefined;
    };

    // Named folk.
    for (const def of NAMED_NPCS) {
      const poi = claim(def.tags, def.region);
      let x: number;
      let z: number;
      let yaw = 0;
      if (poi) {
        x = poi.position.x;
        z = poi.position.z;
        yaw = poi.yaw;
      } else {
        const r = REGION_BY_ID[def.region];
        warnOnce(`no POI for ${def.tags[0]}; placing ${def.name} near the centre of ${r.name}`);
        const spot = h.findSpot(r.x + def.offset[0], r.z + def.offset[1], 0, 26, hashStr(def.role));
        x = spot.x;
        z = spot.z;
        yaw = yawTo(r.x - x, r.z - z);
      }
      const s = this.newSlot(`npc:${def.role}`, 'npc', def.kind, def.name, x, z, yaw, def.region);
      s.npc = def;
      s.npcRole = def.role;
      s.variant = typeof poi?.data?.variant === 'number' ? (poi.data.variant as number) : def.variant ?? 0;
      s.scale = def.scale ?? 1;
      s.radius = def.wander;
      this.npcSlots.set(def.role, s);
    }

    // Everyone else the world placed.
    for (let i = 0; i < pois.length; i++) {
      if (claimed.has(i) || !lower[i].startsWith('npc:')) continue;
      const poi = pois[i];
      const suffix = lower[i].slice(4).split(':')[0];
      const key = GENERIC_ORDER.find((k) => suffix.includes(k)) ?? 'villager';
      const tpl = GENERIC_NPCS[key];
      const data = poi.data ?? {};
      const kind = typeof data.kind === 'string' && FRIENDLY_KINDS.includes(data.kind as ActorKind) ? (data.kind as ActorKind) : tpl.kind;
      const def: NpcDef = {
        role: `generic:${poi.id}`, tags: [], region: poi.region, offset: [0, 0],
        kind, name: typeof data.name === 'string' ? data.name : tpl.name, dialog: tpl.dialog,
        wander: typeof data.wander === 'number' ? data.wander : tpl.wander,
      };
      const s = this.newSlot(`npc:${poi.id}:${i}`, 'npc', kind, def.name, poi.position.x, poi.position.z, poi.yaw, poi.region);
      s.npc = def;
      s.variant = typeof data.variant === 'number' ? data.variant : i % 4;
      s.radius = poi.radius !== undefined ? Math.min(poi.radius, def.wander) : def.wander;
      s.scale = typeof data.scale === 'number' ? data.scale : 1;
      claimed.add(i);
    }

    // Bosses.
    const inRegion = (prefix: string, region: RegionId): PointOfInterest | undefined => {
      for (let i = 0; i < pois.length; i++) if (pois[i].region === region && matches(i, prefix)) return pois[i];
      return undefined;
    };
    for (const id of BOSS_IDS) {
      const def = ENEMIES[`boss_${id}`];
      const regionId = BOSS_REGION[id];
      const region = REGION_BY_ID[regionId];
      const idl = id.toLowerCase();
      const bossPoi = h.findPoi([`boss:${idl}`]) ?? (id !== 'reaper' ? h.findPoi([`spawn:${idl}`]) : undefined) ?? inRegion('boss', regionId);
      const arenaPoi = h.findPoi([`arena:${idl}`, `arena:${regionId}`]) ?? inRegion('arena', regionId) ?? bossPoi;
      let x: number;
      let z: number;
      let yaw = 0;
      const src = bossPoi ?? arenaPoi;
      if (src) {
        x = src.position.x;
        z = src.position.z;
        yaw = src.yaw;
      } else {
        warnOnce(`no boss/arena POI for ${id}; using the centre of ${region.name}`);
        const spot = h.findSpot(region.x, region.z, 0, 40, hashStr(id));
        x = spot.x;
        z = spot.z;
        yaw = Math.PI; // faces south, toward the way most travellers arrive
      }
      const s = this.enemySlot(`boss:${id}`, def, x, z, yaw, regionId, region.level, 0);
      s.bossId = id;
      s.arenaX = arenaPoi ? arenaPoi.position.x : x;
      s.arenaZ = arenaPoi ? arenaPoi.position.z : z;
      s.arenaR = clamp(arenaPoi?.radius ?? 24, 14, 46);
      s.deathFlag = `boss_${id}_dead`;
      s.variant = 0;
      this.bossSlots.set(id, s);
    }
    for (let i = 0; i < pois.length; i++) {
      if (lower[i].startsWith('boss') || lower[i].startsWith('arena')) claimed.add(i);
    }

    // Hostile spawn areas.
    const bossKinds = ['skeletonking', 'dragon', 'darklord'];
    const regionsWithSpawns = new Set<RegionId>();
    for (let i = 0; i < pois.length; i++) {
      if (claimed.has(i) || !lower[i].startsWith('spawn:')) continue;
      const poi = pois[i];
      const suffix = lower[i].slice(6).split(':')[0];
      if (bossKinds.includes(suffix)) continue;
      let defId = SPAWN_ALIASES[suffix];
      if (!defId) {
        defId = FALLBACK_SPAWNS[poi.region]?.[0]?.def ?? 'skeleton';
        warnOnce(`unknown spawn kind "${suffix}"; using ${defId}`);
      }
      regionsWithSpawns.add(poi.region);
      const data = poi.data ?? {};
      const count = clamp(Math.round(typeof data.count === 'number' ? data.count : 3), 1, 8);
      const radius = clamp(poi.radius ?? 9, 3, 30);
      const level = typeof data.level === 'number' ? data.level : REGION_BY_ID[poi.region]?.level ?? 1;
      this.addGroup(`${poi.id}:${i}`, ENEMIES[defId], poi.position.x, poi.position.z, radius, count, level, poi.region);
    }

    // Regions the world left empty get a few groups of their own.
    for (const regionId of Object.keys(FALLBACK_SPAWNS) as RegionId[]) {
      if (regionsWithSpawns.has(regionId)) continue;
      const groups = FALLBACK_SPAWNS[regionId];
      const region = REGION_BY_ID[regionId];
      if (!groups || !region) continue;
      warnOnce(`no spawn areas in ${region.name}; scattering default groups`);
      const boss = [...this.bossSlots.values()].find((b) => b.region === regionId);
      for (let g = 0; g < groups.length; g++) {
        const seed = hashStr(`${regionId}${g}`);
        const ang = (g / groups.length) * Math.PI * 2 + hash2(seed, 1) * 0.9;
        const dist = region.radius * (regionId === 'hollowmere' ? 0.7 + hash2(seed, 2) * 0.12 : 0.34 + hash2(seed, 2) * 0.32);
        let cx = region.x + Math.cos(ang) * dist;
        let cz = region.z + Math.sin(ang) * dist;
        if (boss && dist2(cx, cz, boss.arenaX, boss.arenaZ) < boss.arenaR + 24) {
          cx = region.x + Math.cos(ang) * (dist + boss.arenaR + 30);
          cz = region.z + Math.sin(ang) * (dist + boss.arenaR + 30);
        }
        const c = h.findSpot(cx, cz, 0, 28, seed);
        this.addGroup(`fb:${regionId}:${g}`, ENEMIES[groups[g].def], c.x, c.z, 9, groups[g].count, region.level, regionId);
      }
    }

    // The thing from Orla's cellar.
    const inn = this.npcSlots.get('innkeeper');
    const hm = REGION_BY_ID.hollowmere;
    {
      let dx = inn ? inn.x - hm.x : 1;
      let dz = inn ? inn.z - hm.z : 0;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      const spot = h.findSpot(hm.x + dx * 78, hm.z + dz * 78, 0, 24, 771);
      const s = this.enemySlot('cellar_ghoul', ENEMIES.ghoul, spot.x, spot.z, 0, 'hollowmere', 2, 6);
      s.name = 'The Cellar Ghoul';
      s.scale = 1.3;
      s.hpMult = 2.4;
      s.deathFlag = 'cellar_ghoul_dead';
      s.cond = () => h.quests.active('sq_cellar');
    }

    // Named monsters hunted by the later missions.
    for (const el of ELITES) {
      const def = ENEMIES[el.def];
      if (!def) continue;
      const spot = h.findSpot(el.x, el.z, 0, 14, hashStr(el.key));
      const s = this.enemySlot(el.key, def, spot.x, spot.z, 0, el.region, el.level, 7);
      s.name = el.name;
      s.scale = (def.scale ?? 1) * el.scale;
      s.hpMult = el.hpMult;
      if (el.variant !== undefined) s.variant = el.variant;
      s.deathFlag = el.deathFlag;
      s.cond = () => h.quests.active(el.quest);
    }

    this.scanIndex = 0;
  }

  private addGroup(key: string, def: EnemyDef, x: number, z: number, radius: number, count: number, level: number, region: RegionId): void {
    if (!def) return;
    const seed = hashStr(key);
    for (let n = 0; n < count; n++) {
      const spot = this.h.findSpot(x, z, 0, radius, seed + n * 7919);
      const s = this.enemySlot(`${key}#${n}`, def, spot.x, spot.z, hash2(seed, n) * Math.PI * 2, region, level, Math.max(4, radius));
      s.arenaX = x;
      s.arenaZ = z;
    }
  }

  // ───────────────────────── life cycle ─────────────────────────

  private makeEnt(
    slot: Slot | null, kind: ActorKind, name: string, def: EnemyDef | null, npc: NpcDef | null,
    x: number, z: number, yaw: number, level: number, variant: number, scale: number, hpMult: number, seed: number,
  ): Ent | null {
    const ctx = this.h.ctx;
    let model: ActorModel;
    try {
      model = ctx.actors.create(kind, { variant, scale });
    } catch (err) {
      warnOnce(`actors.create("${kind}") failed: ${String(err)}`);
      return null;
    }
    const hover = def?.hover ?? 0;
    model.root.position.set(x, this.h.ground(x, z) + hover, z);
    model.root.rotation.y = yaw;
    const maxHp = def ? Math.round((def.boss ? def.hp : scaleHp(def.hp, level)) * hpMult) : 100;
    const e: Ent = {
      id: this.nextId++,
      kind, name,
      faction: def ? 'hostile' : 'friendly',
      model,
      position: model.root.position,
      yaw,
      hp: maxHp, maxHp, level,
      alive: true,
      isBoss: !!def?.boss,
      slot, def, npc,
      radius: model.radius > 0 ? model.radius : 0.45,
      damage: def ? (def.boss ? def.damage : scaleDamage(def.damage, level)) * (hpMult > 1 ? 1.25 : 1) : 0,
      xp: def ? Math.round((def.boss ? def.xp : scaleXp(def.xp, level)) * (hpMult > 1 ? 2 : 1)) : 0,
      home: model.root.position.clone(),
      homeYaw: yaw,
      homeRadius: slot ? slot.radius : 6,
      ai: 'idle', aiTime: 0, aggro: false,
      attack: null, attackDur: 0, hitDone: false, lungeLeft: 0, cooldown: 0, attackReady: {},
      tx: x, tz: z, wait: 1 + (seed % 100) / 25,
      kx: 0, kz: 0, poiseDmg: 0, slowUntil: 0, flashTime: 0,
      losTimer: (seed % 10) / 30, los: false,
      stuck: 0, sidestep: 0, sideDir: seed % 2 ? 1 : -1, strafeDir: seed % 2 ? 1 : -1,
      deadTime: 0, opacity: 1, inScene: true, summoned: false, lift: 0, lastHitId: 0,
      phase: 1, brain: {}, talking: false, seed, invulnerable: false,
    };
    ctx.scene.add(model.root);
    this.list.push(e);
    this.byId.set(e.id, e);
    return e;
  }

  private materialise(s: Slot): void {
    const h = this.h;
    const e = this.makeEnt(s, s.kind, s.name, s.def, s.npc, s.x, s.z, s.yaw, s.level, s.variant, s.scale, s.hpMult, s.seed);
    s.fresh = false;
    if (!e) {
      s.deadUntil = Infinity;
      return;
    }
    s.ent = e;
    if (s.def?.boss) {
      if (s.bossId === 'dragon' && h.flag('dragon_asleep')) {
        e.ai = 'asleep';
        e.faction = 'friendly';
        e.name = 'Vharuun, Sleeping';
        e.model.play('die', { once: true, speed: 3, force: true });
      } else {
        e.ai = 'dormant';
        e.model.play(s.def.seated ? 'sit' : 'idle', { force: true });
      }
    } else {
      e.model.play('idle', { force: true });
    }
    h.ctx.events.emit('entity:spawned', { entity: e });
  }

  /** Conjures a hostile with no home (boss summons). */
  summon(defId: string, x: number, z: number, level: number): Ent | null {
    const def = ENEMIES[defId];
    if (!def) return null;
    const pp = this.h.ctx.actors.player.position;
    const e = this.makeEnt(null, def.kind, def.name, def, null, x, z, yawTo(pp.x - x, pp.z - z), level, 0, def.scale ?? 1, 1, (this.nextId * 2654435761) >>> 0);
    if (!e) return null;
    e.summoned = true;
    e.xp = Math.round(e.xp * 0.3);
    e.ai = 'chase';
    e.aggro = true;
    e.cooldown = 1.1;
    e.model.play('rise', { once: true, force: true });
    this.h.ctx.events.emit('entity:spawned', { entity: e });
    return e;
  }

  remove(e: Ent): void {
    const ctx = this.h.ctx;
    const i = this.list.indexOf(e);
    if (i >= 0) this.list.splice(i, 1);
    this.byId.delete(e.id);
    if (e.inScene) ctx.scene.remove(e.model.root);
    e.inScene = false;
    try {
      e.model.dispose();
    } catch {
      /* already gone */
    }
    if (e.slot && e.slot.ent === e) e.slot.ent = null;
    if (this.h.api.boss === e) this.h.api.boss = null;
    const pl = ctx.actors.player;
    if (pl.lockTargetId === e.id) pl.lockTargetId = null;
    e.alive = false;
    e.aggro = false;
  }

  /** Removes every entity and forgets all slots. */
  clear(): void {
    for (let i = this.list.length - 1; i >= 0; i--) this.remove(this.list[i]);
    this.slots.length = 0;
    this.npcSlots.clear();
    this.bossSlots.clear();
    this.keyed.clear();
    this.anyAggro = false;
  }

  /** Shrine rest / death: the dead walk again, bosses return to their seats. */
  resetEnemies(): void {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i];
      if (e.faction === 'hostile' || e.summoned) this.remove(e);
    }
    for (const s of this.slots) {
      if (s.role !== 'enemy') continue;
      if (s.deadUntil !== Infinity) s.deadUntil = 0;
      s.fresh = true;
    }
    this.anyAggro = false;
    this.scan(true);
  }

  /** Materialises / disposes slot occupants by distance. */
  scan(unlimited = false): void {
    const h = this.h;
    const pp = h.ctx.actors.player.position;
    const now = h.ctx.time.elapsed;
    let budget = unlimited ? 9999 : 3;
    const n = this.slots.length;
    for (let k = 0; k < n; k++) {
      const s = this.slots[(this.scanIndex + k) % n];
      const d = dist2(pp.x, pp.z, s.x, s.z);
      const e = s.ent;
      if (e) {
        const ed = dist2(pp.x, pp.z, e.position.x, e.position.z);
        if (ed > DESPAWN_DIST && d > DESPAWN_DIST && !e.aggro && h.api.boss !== e) this.remove(e);
        else if (s.cond && e.alive && !e.aggro && !s.cond()) this.remove(e);
        continue;
      }
      if (d > SPAWN_DIST || s.deadUntil > now) continue;
      if (s.deathFlag && h.flag(s.deathFlag)) continue;
      if (s.cond && !s.cond()) continue;
      if (!s.fresh && s.role === 'enemy' && d < 48) continue;
      if (budget <= 0) {
        this.scanIndex = (this.scanIndex + k) % n;
        return;
      }
      budget--;
      this.materialise(s);
    }
    this.scanIndex = 0;
  }

  // ───────────────────────── movement helpers ─────────────────────────

  /** Steps e along (dx,dz) (unit) by dist metres over terrain and around colliders. Returns false if blocked. */
  step(e: Ent, dx: number, dz: number, dist: number): boolean {
    const world = this.h.ctx.world;
    const p = e.position;
    const ox = p.x;
    const oz = p.z;
    let nx = ox + dx * dist;
    let nz = oz + dz * dist;
    const flies = e.def?.hover !== undefined || e.lift > 1;
    if (flies) {
      const half = world.size * 0.5 - 4;
      nx = clamp(nx, -half, half);
      nz = clamp(nz, -half, half);
    } else if (!world.isWalkable(nx, nz)) {
      if (world.isWalkable(nx, oz)) nz = oz;
      else if (world.isWalkable(ox, nz)) nx = ox;
      else return false;
    }
    p.x = nx;
    p.z = nz;
    if (e.lift < 3) {
      world.resolveCollision(p, e.radius);
      if (!flies && !world.isWalkable(p.x, p.z)) {
        p.x = ox;
        p.z = oz;
        return false;
      }
    }
    p.y = this.h.ground(p.x, p.z) + (e.def?.hover ?? 0) + e.lift;
    const moved = Math.hypot(p.x - ox, p.z - oz);
    return moved > dist * 0.35;
  }

  turnToward(e: Ent, tx: number, tz: number, rate: number, dt: number): number {
    const dx = tx - e.position.x;
    const dz = tz - e.position.z;
    if (dx * dx + dz * dz < 1e-4) return 0;
    const d = angleDelta(e.yaw, yawTo(dx, dz));
    const m = rate * dt;
    e.yaw += clamp(d, -m, m);
    return d;
  }

  // ───────────────────────── per-frame ─────────────────────────

  update(dt: number, playing: boolean): void {
    const h = this.h;
    const ctx = h.ctx;
    const pp = ctx.actors.player.position;

    this.scanT -= dt;
    if (this.scanT <= 0) {
      this.scanT = 0.12;
      this.scan(false);
    }

    let anyAggro = false;
    const active = this.active;
    active.length = 0;

    for (let i = this.list.length - 1; i >= 0; i--) {
      const e = this.list[i];
      if (!e) continue;
      const d = dist2(pp.x, pp.z, e.position.x, e.position.z);

      // Distance culling.
      if (e.inScene && d > HIDE_DIST) {
        ctx.scene.remove(e.model.root);
        e.inScene = false;
      } else if (!e.inScene && d < SHOW_DIST) {
        ctx.scene.add(e.model.root);
        e.inScene = true;
      }

      if (e.flashTime > 0) {
        e.flashTime -= dt;
        if (e.flashTime <= 0) e.model.flash(null);
      }

      if (!e.alive) {
        e.deadTime += dt;
        if (e.inScene) e.model.update(dt);
        const hold = e.isBoss ? 4.5 : 2.4;
        if (e.deadTime > hold) {
          e.opacity = Math.max(0, 1 - (e.deadTime - hold) / 1.3);
          e.model.setOpacity(e.opacity);
        }
        if (e.deadTime > hold + 1.3) this.remove(e);
        continue;
      }

      if (!e.inScene) {
        if (e.aggro) e.aggro = false;
        continue;
      }

      if (e.faction === 'hostile') {
        const near = d < THINK_DIST || e.aggro || h.api.boss === e;
        if (near) {
          if (playing) h.ai.update(e, dt, d);
          e.model.update(dt);
          active.push(e);
        }
        if (e.aggro) anyAggro = true;
      } else if (e.ai === 'asleep') {
        if (e.aiTime < 5) {
          e.aiTime += dt;
          e.model.update(dt);
        }
      } else if (d < THINK_DIST) {
        this.updateNpc(e, dt, d);
        e.model.update(dt);
      }
      e.model.root.rotation.y = e.yaw;
    }

    // Keep hostiles from standing inside one another.
    if (playing) {
      for (let i = 0; i < active.length; i++) {
        const a = active[i];
        if (!a.alive || a.ai === 'dormant' || a.ai === 'special') continue;
        for (let j = i + 1; j < active.length; j++) {
          const b = active[j];
          if (!b.alive || b.ai === 'dormant' || b.ai === 'special') continue;
          const dx = b.position.x - a.position.x;
          const dz = b.position.z - a.position.z;
          const min = a.radius + b.radius + 0.25;
          const d2 = dx * dx + dz * dz;
          if (d2 >= min * min || d2 < 1e-6) continue;
          const dd = Math.sqrt(d2);
          const push = Math.min((min - dd) * 0.5, 2.5 * dt);
          const ux = dx / dd;
          const uz = dz / dd;
          const wa = a.isBoss ? 0 : b.isBoss ? 2 : 1;
          const wb = b.isBoss ? 0 : a.isBoss ? 2 : 1;
          if (wa) this.step(a, -ux, -uz, push * wa);
          if (wb) this.step(b, ux, uz, push * wb);
        }
      }
    }
    this.anyAggro = anyAggro;
  }

  private updateNpc(e: Ent, dt: number, d: number): void {
    const pp = this.h.ctx.actors.player.position;
    if (e.talking) {
      this.turnToward(e, pp.x, pp.z, 5, dt);
      setAnim(e, 'talk');
      return;
    }
    if (d < 5.5) {
      this.turnToward(e, pp.x, pp.z, 3.5, dt);
      if (e.model.current === 'walk' || e.model.current === 'talk') e.model.play('idle');
      e.ai = 'idle';
      return;
    }
    if (e.homeRadius > 0.5) {
      if (e.ai === 'wander') {
        const dx = e.tx - e.position.x;
        const dz = e.tz - e.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.4) {
          e.ai = 'idle';
          e.wait = 3 + this.h.rand() * 7;
          setAnim(e, 'idle');
        } else {
          this.turnToward(e, e.tx, e.tz, 4, dt);
          setAnim(e, 'walk');
          if (!this.step(e, dx / dist, dz / dist, Math.min(dist, (e.kind === 'gnome' ? 1.3 : 1.0) * dt))) {
            e.ai = 'idle';
            e.wait = 1 + this.h.rand() * 2;
          }
        }
        return;
      }
      e.wait -= dt;
      if (e.wait <= 0) {
        const ang = this.h.rand() * Math.PI * 2;
        const r = this.h.rand() * e.homeRadius;
        const tx = e.home.x + Math.cos(ang) * r;
        const tz = e.home.z + Math.sin(ang) * r;
        if (this.h.ctx.world.isWalkable(tx, tz)) {
          e.tx = tx;
          e.tz = tz;
          e.ai = 'wander';
        } else {
          e.wait = 1;
        }
        return;
      }
      if (e.kind === 'gnome' && e.model.current === 'idle' && this.h.rand() < dt * 0.05) {
        e.model.play('cheer', { once: true });
      }
      if (e.model.current === 'walk') e.model.play('idle');
      return;
    }
    // Stationary folk settle back to their post and fidget now and then.
    const dy = angleDelta(e.yaw, e.homeYaw);
    e.yaw += clamp(dy, -1.5 * dt, 1.5 * dt);
    if (e.model.current === 'talk' || e.model.current === 'walk') e.model.play('idle');
    e.wait -= dt;
    if (e.wait <= 0) {
      e.wait = 9 + this.h.rand() * 14;
      if (e.kind === 'wizard' && d < 60) e.model.play('cast', { once: true, speed: 0.6 });
      else if (e.kind === 'merchant' && d < 30) e.model.play('talk', { once: true });
    }
  }
}

export type { BossId };
