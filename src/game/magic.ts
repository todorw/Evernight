/** Spells and projectiles — the player's and the enemy's. */
import * as THREE from 'three';
import type { DamageType, GameEvents } from '../core/contracts';
import type { AttackDef } from './data/enemies';
import { SPELLS, SPELL_TUNING } from './data/spells';
import type { Ent, Hub } from './hub';
import { TMP_A, TMP_B, TMP_C, dirX, dirZ } from './hub';

interface Proj {
  obj: THREE.Object3D;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  radius: number;
  damage: number;
  type: DamageType;
  byPlayer: boolean;
  source: Ent | null;
  spell: string;
  color: number;
  pierce: boolean;
  hit: Set<number> | null;
  homing: number;
  trail: number;
}

const PREV = new THREE.Vector3();

export class Magic {
  private cooldowns: Record<string, number> = {};
  private pending: string | null = null;
  private projs: Proj[] = [];
  private warnCd = 0;

  constructor(private h: Hub) {}

  cooldown(id: string): number {
    return Math.max(0, this.cooldowns[id] ?? 0);
  }

  clear(): void {
    for (const p of this.projs) p.obj.parent?.remove(p.obj);
    this.projs.length = 0;
    this.cooldowns = {};
    this.pending = null;
  }

  select(id: string): void {
    const st = this.h.ctx.state;
    if (!st.spells.includes(id) || !SPELLS[id]) return;
    if (st.selectedSpell === id) return;
    st.selectedSpell = id;
    this.h.sfx('uiMove');
    this.h.ctx.events.emit('spell:selected', { id });
  }

  cycle(dir: number): void {
    const st = this.h.ctx.state;
    const n = st.spells.length;
    if (n === 0) return;
    const i = st.selectedSpell ? st.spells.indexOf(st.selectedSpell) : -1;
    const next = st.spells[(((i + (dir >= 0 ? 1 : -1)) % n) + n) % n];
    if (n === 1 && next === st.selectedSpell) return;
    this.select(next);
  }

  private warn(text: string): void {
    if (this.warnCd > 0) return;
    this.warnCd = 1.4;
    this.h.toast(text, 'warn');
    this.h.sfx('uiBack', undefined, 0.6);
  }

  /** requestAction('cast'): checks and spends mana, starts the cooldown, remembers what to fire. */
  reserve(): boolean {
    const st = this.h.ctx.state;
    const id = st.selectedSpell;
    const def = id ? SPELLS[id] : undefined;
    if (!id || !def || !st.spells.includes(id)) {
      this.warn('You have no spell prepared.');
      return false;
    }
    if (this.cooldown(id) > 0) return false;
    if (st.player.mp < def.mpCost) {
      this.warn('Not enough mana.');
      return false;
    }
    if (id === 'heal' && st.player.hp >= st.player.maxHp) {
      this.warn('You are not wounded.');
      return false;
    }
    st.player.mp -= def.mpCost;
    this.cooldowns[id] = def.cooldown;
    this.pending = id;
    return true;
  }

  private spawn(
    origin: THREE.Vector3, dir: THREE.Vector3, speed: number, life: number, radius: number, damage: number, type: DamageType,
    color: number, size: number, byPlayer: boolean, source: Ent | null, spell: string, pierce = false, homing = 0,
  ): void {
    const h = this.h;
    let obj: THREE.Object3D;
    try {
      obj = h.ctx.art.fx.orb(color, size);
    } catch {
      obj = new THREE.Object3D();
    }
    obj.position.copy(origin);
    h.ctx.scene.add(obj);
    this.projs.push({
      obj, pos: origin.clone(), vel: dir.clone().normalize().multiplyScalar(speed), life, radius, damage, type, byPlayer, source,
      spell, color, pierce, hit: pierce ? new Set<number>() : null, homing, trail: 0,
    });
  }

  // ───────────────────────── player casting ─────────────────────────

  onCast(ev: GameEvents['player:cast']): void {
    const h = this.h;
    const st = h.ctx.state;
    if (st.player.hp <= 0) return;
    if (!this.pending && !this.reserve()) return;
    const id = this.pending!;
    this.pending = null;
    const def = SPELLS[id];
    const tune = SPELL_TUNING[id];
    if (!def || !tune) return;
    const pl = h.ctx.actors.player;
    const sp = st.player.spellPower;
    const origin = TMP_A.copy(ev.origin);
    const dir = TMP_B.copy(ev.dir);
    if (dir.lengthSq() < 1e-6) dir.set(dirX(pl.yaw), 0, dirZ(pl.yaw));
    dir.normalize();

    let target: Ent | null = ev.targetId !== null ? h.ents.get(ev.targetId) ?? null : null;
    if (target && (!target.alive || target.faction !== 'hostile')) target = null;
    if (!target && tune.range > 0) target = h.combat.findTarget(pl.position, dir, Math.min(tune.range, 30));
    if (target && tune.speed > 0) {
      // Aim at the chest of what we are looking at.
      const aim = TMP_C.copy(target.position);
      aim.y += target.model.height * 0.55;
      const flat = Math.hypot(aim.x - origin.x, aim.z - origin.z);
      const want = aim.sub(origin).normalize();
      // Only bend the shot if the target is roughly where the caster is facing.
      if (want.dot(dir) > 0.5 || ev.targetId !== null) {
        dir.copy(want);
      } else if (flat > 0) {
        dir.y = want.y;
        dir.normalize();
      }
    }

    h.sfx(tune.sfx, pl.position);
    h.ctx.events.emit('spell:cast', { id });
    const homeId = target ? target.id : 0;

    switch (id) {
      case 'firebolt':
        this.spawn(origin, dir, tune.speed, tune.range / tune.speed, 0.45, sp * tune.power, 'fire', tune.color, 0.45, true, null, id, false, homeId);
        h.burst(origin, tune.color, 8, 2, 0.3, 0.14, 0, 'spark');
        break;

      case 'frost_shard': {
        const yaw = Math.atan2(dir.x, dir.z);
        const flat = Math.hypot(dir.x, dir.z);
        for (let i = -1; i <= 1; i++) {
          const a = yaw + i * 0.13;
          const d = TMP_C.set(Math.sin(a) * flat, dir.y, Math.cos(a) * flat);
          this.spawn(origin, d, tune.speed, tune.range / tune.speed, 0.35, sp * tune.power, 'frost', tune.color, 0.28, true, null, id, false, i === 0 ? homeId : 0);
        }
        h.burst(origin, tune.color, 10, 2.5, 0.35, 0.12, 2, 'spark');
        break;
      }

      case 'chain_lightning':
        this.chainLightning(origin, dir, target, sp * tune.power, tune.color);
        break;

      case 'heal': {
        const got = h.stats.heal(25 + sp * tune.power);
        const at = pl.position;
        h.ring(at, tune.color, 2.6, 0.9);
        h.burst(TMP_C.copy(at).setY(at.y + 0.4), tune.color, 22, 1.6, 1.1, 0.16, -2.5, 'glow');
        if (got <= 0) h.toast('The prayer finds nothing to mend.', 'info');
        break;
      }

      case 'shadow_lance':
        this.spawn(origin, dir, tune.speed, tune.range / tune.speed, 0.6, sp * tune.power, 'shadow', tune.color, 0.5, true, null, id, true);
        h.burst(origin, tune.color, 12, 3, 0.35, 0.15, 0, 'spark');
        break;

      case 'holy_nova':
        this.holyNova(sp * tune.power, tune.range, tune.color);
        break;

      default:
        this.spawn(origin, dir, 28, 1.5, 0.45, sp, def.damageType, 0xffffff, 0.4, true, null, id);
    }
  }

  private chainLightning(origin: THREE.Vector3, dir: THREE.Vector3, first: Ent | null, damage: number, color: number): void {
    const h = this.h;
    h.flash(0x9ab8ff, 0.14, 0.15);
    h.sfx('thunder', origin, 0.45, 1.5);
    if (!first) {
      // Nothing to strike: the bolt grounds itself ahead.
      const end = new THREE.Vector3().copy(origin).addScaledVector(dir, 14);
      end.y = Math.max(end.y - 1.2, h.ground(end.x, end.z));
      h.lightning(origin, end, color, 0.25);
      h.burst(end, color, 10, 3, 0.3, 0.12, 4, 'spark');
      return;
    }
    const from = new THREE.Vector3().copy(origin);
    const to = new THREE.Vector3();
    const struck = new Set<number>();
    let cur: Ent | null = first;
    let dmg = damage;
    for (let jump = 0; jump < 4 && cur; jump++) {
      const e: Ent = cur;
      struck.add(e.id);
      to.copy(e.position);
      to.y += e.model.height * 0.6;
      h.lightning(from, to, color, 0.28);
      h.burst(to, color, 10, 3.5, 0.3, 0.12, 2, 'spark');
      h.combat.hitEnt(e, dmg, 'lightning', { from, poise: 2.2, knock: 1.5 });
      from.copy(to);
      dmg *= 0.75;
      // Leap to the nearest unstruck foe.
      cur = null;
      let best = 9.5;
      const list = h.ents.list;
      for (let i = 0; i < list.length; i++) {
        const o = list[i];
        if (!o.alive || o.faction !== 'hostile' || !o.inScene || struck.has(o.id)) continue;
        const d = Math.hypot(o.position.x - e.position.x, o.position.z - e.position.z) - o.radius;
        if (d < best) {
          best = d;
          cur = o;
        }
      }
    }
  }

  private holyNova(damage: number, radius: number, color: number): void {
    const h = this.h;
    const pl = h.ctx.actors.player;
    const at = pl.position;
    h.ring(at, color, radius, 0.55);
    h.ring(at, 0xffffff, radius * 0.6, 0.4);
    h.flash(0xfff0c0, 0.25, 0.35);
    h.burst(TMP_C.copy(at).setY(at.y + 1), color, 40, 7, 0.7, 0.2, 1, 'glow');
    h.sfx('explode', at, 0.6, 1.4);
    const list = h.ents.list;
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i];
      if (!e || !e.alive || e.faction !== 'hostile' || !e.inScene) continue;
      const d = Math.hypot(e.position.x - at.x, e.position.z - at.z) - e.radius;
      if (d > radius || Math.abs(e.position.y - at.y) > 6) continue;
      h.combat.hitEnt(e, damage * (1 - 0.35 * Math.max(0, d) / radius), 'holy', { from: at, poise: 3, knock: 8 });
    }
    h.stats.heal(h.ctx.state.player.maxHp * 0.1);
  }

  // ───────────────────────── enemy casting ─────────────────────────

  /** Fires a dodgeable bolt from an enemy at the player. yawOffset fans multiple bolts. */
  enemyBolt(e: Ent, a: AttackDef, yawOffset: number): void {
    const h = this.h;
    const pl = h.ctx.actors.player;
    const origin = TMP_A;
    try {
      e.model.slotWorld('handR', origin);
      if (!Number.isFinite(origin.x) || origin.distanceToSquared(e.position) > 100) throw new Error('bad slot');
    } catch {
      origin.copy(e.position);
      origin.y += e.model.height * 0.7;
    }
    const aim = TMP_B.copy(pl.position);
    aim.y += 1.1;
    const dir = aim.sub(origin);
    if (yawOffset !== 0) dir.applyAxisAngle(TMP_C.set(0, 1, 0), yawOffset);
    const type = a.type ?? e.def?.type ?? 'shadow';
    const speed = a.projSpeed ?? 13;
    const color = a.projColor ?? 0xa060ff;
    this.spawn(origin, dir, speed, a.range / speed + 0.8, 0.4, e.damage * a.mult, type, color, e.isBoss ? 0.5 : 0.36, false, e, a.id);
    h.sfx(type === 'frost' ? 'castFrost' : type === 'fire' ? 'castFire' : 'castLightning', e.position, 0.6, type === 'shadow' ? 0.7 : 1);
    h.burst(origin, color, 6, 1.5, 0.3, 0.12, 0, 'spark');
  }

  // ───────────────────────── simulation ─────────────────────────

  private impact(p: Proj, direct: Ent | null): void {
    const h = this.h;
    if (p.byPlayer && p.spell === 'firebolt') {
      // Burst: full to what it struck, half to the rest.
      h.burst(p.pos, 0xff8a2a, 22, 5, 0.5, 0.22, 3, 'glow');
      h.burst(p.pos, 0x402010, 8, 2, 0.9, 0.4, -1, 'smoke');
      h.ring(TMP_C.copy(p.pos).setY(h.ground(p.pos.x, p.pos.z)), 0xff8a2a, 2.4, 0.3);
      h.sfx('explode', p.pos, 0.7);
      const list = h.ents.list;
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i];
        if (!e || !e.alive || e.faction !== 'hostile' || !e.inScene) continue;
        if (e === direct) {
          h.combat.hitEnt(e, p.damage, 'fire', { from: p.pos, knock: 3 });
          continue;
        }
        const d = Math.hypot(e.position.x - p.pos.x, e.position.z - p.pos.z) - e.radius;
        if (d < 2.4 && Math.abs(e.position.y + e.model.height * 0.5 - p.pos.y) < 3) {
          h.combat.hitEnt(e, p.damage * 0.5, 'fire', { from: p.pos, knock: 2 });
        }
      }
      return;
    }
    h.burst(p.pos, p.color, 10, 3, 0.35, 0.14, 3, 'spark');
    if (direct) {
      if (p.spell === 'frost_shard') {
        direct.slowUntil = h.ctx.time.elapsed + 3.5;
        h.combat.hitEnt(direct, p.damage, 'frost', { from: p.pos, knock: 1.5 });
      } else {
        h.combat.hitEnt(direct, p.damage, p.type, { from: p.pos });
      }
    }
  }

  update(dt: number): void {
    const h = this.h;
    for (const k in this.cooldowns) {
      if (this.cooldowns[k] > 0) this.cooldowns[k] -= dt;
    }
    if (this.warnCd > 0) this.warnCd -= dt;
    if (this.projs.length === 0) return;

    const world = h.ctx.world;
    const pl = h.ctx.actors.player;
    const list = h.ents.list;

    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i];
      PREV.copy(p.pos);

      // Gentle homing for locked shots.
      if (p.homing) {
        const t = h.ents.get(p.homing);
        if (t && t.alive) {
          const want = TMP_A.copy(t.position);
          want.y += t.model.height * 0.55;
          want.sub(p.pos).normalize();
          const speed = p.vel.length();
          p.vel.normalize().lerp(want, Math.min(1, 3.5 * dt)).normalize().multiplyScalar(speed);
        } else {
          p.homing = 0;
        }
      }

      p.pos.addScaledVector(p.vel, dt);
      p.life -= dt;
      p.obj.position.copy(p.pos);

      p.trail -= dt;
      if (p.trail <= 0) {
        p.trail = 0.045;
        h.burst(p.pos, p.color, 1, 0.4, 0.3, p.radius * 0.35, 0, 'glow');
      }

      let done = p.life <= 0;
      let direct: Ent | null = null;
      let burstOnEnd = false;

      if (!done) {
        if (p.byPlayer) {
          for (let j = list.length - 1; j >= 0; j--) {
            const e = list[j];
            if (!e || !e.alive || e.faction !== 'hostile' || !e.inScene) continue;
            const dx = e.position.x - p.pos.x;
            const dz = e.position.z - p.pos.z;
            const r = e.radius + p.radius;
            if (dx * dx + dz * dz > r * r) continue;
            if (p.pos.y < e.position.y - 0.4 || p.pos.y > e.position.y + e.model.height + 0.5) continue;
            if (p.pierce) {
              if (p.hit!.has(e.id)) continue;
              p.hit!.add(e.id);
              const dealt = h.combat.hitEnt(e, p.damage, p.type, { from: PREV, knock: 2, poise: 1.4 });
              h.burst(p.pos, p.color, 8, 3, 0.3, 0.13, 0, 'spark');
              if (dealt > 0) h.stats.heal(Math.max(1, dealt * 0.08), false);
              continue;
            }
            direct = e;
            done = true;
            burstOnEnd = true;
            break;
          }
        } else if (h.ctx.state.player.hp > 0) {
          const pp = pl.position;
          const dx = pp.x - p.pos.x;
          const dz = pp.z - p.pos.z;
          const r = 0.45 + p.radius;
          if (dx * dx + dz * dz < r * r && p.pos.y > pp.y - 0.3 && p.pos.y < pp.y + 1.95) {
            if (!pl.invulnerable) {
              h.burst(p.pos, p.color, 10, 3, 0.35, 0.14, 3, 'spark');
              h.api.damagePlayer(p.damage, p.type, PREV, p.source ?? undefined);
              done = true;
            }
          }
        }
      }

      if (!done) {
        if (p.pos.y < world.heightAt(p.pos.x, p.pos.z) + 0.05 || world.lineBlocked(PREV, p.pos)) {
          done = true;
          burstOnEnd = true;
        }
      } else if (p.life <= 0 && !direct) {
        burstOnEnd = p.byPlayer && p.spell === 'firebolt';
        if (!burstOnEnd) h.burst(p.pos, p.color, 4, 1, 0.3, 0.1, 0, 'spark');
      }

      if (done) {
        if (burstOnEnd) this.impact(p, direct);
        p.obj.parent?.remove(p.obj);
        this.projs.splice(i, 1);
      }
    }
  }
}
