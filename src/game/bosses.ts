/**
 * Boss fights: arenas, phases, special attacks, telegraphed ground hazards and shockwaves,
 * the wall of night before the Spires, the dragon's draught, and the ending.
 */
import * as THREE from 'three';
import type { DamageType } from '../core/contracts';
import { clamp } from '../core/rng';
import type { AttackDef, BossId } from './data/enemies';
import { ENDING_LINES } from './data/lore';
import type { Ent, Hub } from './hub';
import { dirX, dirZ, dist2, setAnim, warnOnce, yawTo } from './hub';

const MODE_NONE = 0;
const MODE_RISE = 1;
const MODE_BLINK = 2;
const MODE_SUMMON = 3;
const MODE_FLY = 4;
const MODE_BREATH = 5;
const MODE_SLAM = 6;
const MODE_ROAR = 7;

interface Hazard {
  x: number;
  y: number;
  z: number;
  radius: number;
  delay: number;
  damage: number;
  type: DamageType;
  kind: 'bolt' | 'fire' | 'slam';
  source: Ent | null;
}

interface Wave {
  x: number;
  y: number;
  z: number;
  r: number;
  speed: number;
  max: number;
  damage: number;
  type: DamageType;
  hit: boolean;
  source: Ent | null;
}

const V1 = new THREE.Vector3();
const V2 = new THREE.Vector3();
const V3 = new THREE.Vector3();

export class Bosses {
  private hazards: Hazard[] = [];
  private waves: Wave[] = [];
  private endingT = -1;
  private gate = { x: 0, z: -450, r: 62, ok: false };
  private gateToast = 0;
  private gateFx = 0;
  private breathFx: { stop(): void; position: THREE.Vector3 } | null = null;

  constructor(private h: Hub) {}

  /** Call after Entities.build(). */
  build(): void {
    this.reset();
    const h = this.h;
    const s = h.ents.bossSlot('darkLord');
    if (!s) {
      this.gate.ok = false;
      return;
    }
    const gatePoi = h.findPoi(['gate:spires', 'gate', 'barrier', 'portal'], 'spires');
    let r = 62;
    if (gatePoi && gatePoi.region === 'spires') {
      r = dist2(gatePoi.position.x, gatePoi.position.z, s.arenaX, s.arenaZ);
    }
    this.gate.x = s.arenaX;
    this.gate.z = s.arenaZ;
    this.gate.r = clamp(r, s.arenaR + 10, 130);
    this.gate.ok = true;
  }

  reset(): void {
    this.hazards.length = 0;
    this.waves.length = 0;
    this.endingT = -1;
    this.stopBreath();
  }

  private stopBreath(): void {
    if (this.breathFx) {
      try {
        this.breathFx.stop();
      } catch {
        /* cosmetic */
      }
      this.breathFx = null;
    }
  }

  private music(cue: 'boss' | 'region' | 'ending'): void {
    const ctx = this.h.ctx;
    try {
      if (cue === 'region') ctx.audio.setMusic(ctx.world.currentRegion?.id ?? 'coast');
      else ctx.audio.setMusic(cue);
    } catch {
      /* music is the audio module's business */
    }
  }

  // ───────────────────────── fight flow ─────────────────────────

  startFight(e: Ent): void {
    const h = this.h;
    const def = e.def;
    if (!def?.boss || !e.alive || e.ai !== 'dormant') return;
    e.aggro = true;
    e.phase = 1;
    e.brain = { mode: MODE_NONE, t: 0, step: 0, summons: 0, flights: 0 };
    h.api.boss = e;
    h.ctx.events.emit('boss:started', { entity: e });
    h.sfx('bossRoar', e.position);
    this.music('boss');
    if (def.seated) {
      e.ai = 'special';
      e.brain.mode = MODE_RISE;
      e.brain.dur = clamp(e.model.duration('rise') || 1.8, 0.8, 4);
      e.model.play('rise', { once: true, force: true });
    } else {
      e.ai = 'chase';
      e.cooldown = 1.3;
      e.model.play('idle', { force: true });
    }
  }

  /** The player fled or fell: the boss goes back to waiting, whole again. */
  private resetFight(e: Ent): void {
    const h = this.h;
    const s = e.slot;
    this.reset();
    const list = h.ents.list;
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      if (o && o.summoned) h.ents.remove(o);
    }
    h.ents.remove(e);
    if (s) s.fresh = true;
    h.api.boss = null;
    this.music('region');
  }

  private enter(e: Ent, mode: number): void {
    e.ai = 'special';
    e.attack = null;
    e.brain.mode = mode;
    e.brain.t = 0;
    e.brain.step = 0;
  }

  private leave(e: Ent, cooldown: number): void {
    e.brain.mode = MODE_NONE;
    e.ai = 'chase';
    e.cooldown = cooldown;
    e.invulnerable = false;
  }

  /** Runs before the generic AI. Returns true when the boss layer handled this frame. */
  pre(e: Ent, dt: number, d: number): boolean {
    const def = e.def;
    if (!def) return false;
    if (!def.boss) {
      if (e.ai === 'special') {
        this.tickSpecial(e, dt);
        return true;
      }
      return false;
    }
    const s = e.slot;
    if (!s) return false;
    const h = this.h;
    const pp = h.ctx.actors.player.position;
    const alive = h.ctx.state.player.hp > 0;
    const pd = dist2(pp.x, pp.z, s.arenaX, s.arenaZ);

    if (e.ai === 'dormant') {
      if (alive && (pd < s.arenaR || d < 8) && Math.abs(pp.y - e.position.y) < 16) this.startFight(e);
      return true;
    }
    if (!alive || pd > s.arenaR + 38) {
      this.resetFight(e);
      return true;
    }
    if (e.ai === 'special') {
      this.tickSpecial(e, dt);
      return true;
    }
    if ((e.ai === 'chase' || e.ai === 'recover') && this.phaseCheck(e, s.bossId)) return true;
    return false;
  }

  private phaseCheck(e: Ent, id: BossId | null): boolean {
    const f = e.hp / e.maxHp;
    const b = e.brain;
    switch (id) {
      case 'reaper':
        if ((b.summons === 0 && f < 0.66) || (b.summons === 1 && f < 0.33)) {
          b.summons += 1;
          this.enter(e, MODE_SUMMON);
          return true;
        }
        break;
      case 'skeletonKing':
        if (b.summons === 0 && f < 0.5) {
          b.summons = 1;
          this.enter(e, MODE_SUMMON);
          return true;
        }
        break;
      case 'dragon':
        if ((b.flights === 0 && f < 0.7) || (b.flights === 1 && f < 0.35)) {
          b.flights += 1;
          this.enter(e, MODE_FLY);
          return true;
        }
        break;
      case 'darkLord':
        if (e.phase === 1 && f < 0.5) {
          this.enter(e, MODE_ROAR);
          return true;
        }
        break;
      default:
        break;
    }
    return false;
  }

  /** Extra telegraphs when certain attacks begin. */
  onWindup(e: Ent, a: AttackDef): void {
    const h = this.h;
    if (a.kind !== 'special') return;
    const hitT = e.attackDur * a.hitFrac;
    switch (a.special) {
      case 'shockwave':
        h.ring(e.position, 0xdfe6ff, 3.2, hitT);
        h.sfx('bossRoar', e.position, 0.5, 1.3);
        break;
      case 'breath':
        h.sfx('bossRoar', e.position, 0.7, 1.2);
        V1.copy(e.position);
        V1.y += e.model.height * 0.7;
        h.burst(V1, 0xffb040, 14, 1.5, hitT, 0.25, -1, 'glow');
        break;
      case 'storm':
        h.flash(0x9ab8ff, 0.12, 0.3);
        h.sfx('castLightning', e.position, 0.9, 0.6);
        break;
      case 'slam':
      case 'blink':
        h.sfx('castLightning', e.position, 0.7, 0.5);
        break;
      default:
        break;
    }
  }

  /** The hit frame of a special attack. */
  special(e: Ent, a: AttackDef): void {
    const h = this.h;
    const pp = h.ctx.actors.player.position;
    switch (a.special) {
      case 'blink':
        this.enter(e, MODE_BLINK);
        break;

      case 'shockwave': {
        this.addWave(e.position, 16, 9.5, e.damage * 1.1, 'physical', e);
        h.ring(e.position, 0xb8c8ff, 16, 16 / 9.5);
        h.sfx('explode', e.position, 1, 0.7);
        h.flash(0xb8c8ff, 0.12, 0.2);
        V1.copy(e.position);
        V1.y += 0.3;
        h.burst(V1, 0x8890a8, 30, 6, 0.7, 0.3, 6, 'smoke');
        break;
      }

      case 'breath':
        this.enter(e, MODE_BREATH);
        break;

      case 'lances': {
        const lance = h.ai.attackById(e, 'lance') ?? a;
        h.magic.enemyBolt(e, lance, -0.26);
        h.magic.enemyBolt(e, lance, 0);
        h.magic.enemyBolt(e, lance, 0.26);
        break;
      }

      case 'storm': {
        const n = 6;
        for (let i = 0; i < n; i++) {
          const ang = h.rand() * Math.PI * 2;
          const r = i === 0 ? 0 : 2.5 + h.rand() * 6.5;
          this.addHazard(pp.x + Math.cos(ang) * r, pp.z + Math.sin(ang) * r, 3, 1.0 + i * 0.22, e.damage * 0.9, 'lightning', 'bolt', e);
        }
        break;
      }

      case 'slam':
        this.enter(e, MODE_SLAM);
        break;

      default:
        warnOnce(`unknown special "${a.special}"`);
    }
  }

  // ───────────────────────── special modes ─────────────────────────

  private teleportNear(e: Ent, behind: boolean): void {
    const h = this.h;
    const pl = h.ctx.actors.player;
    const pp = pl.position;
    let x = pp.x - dirX(pl.yaw) * (behind ? 2.9 : -2.9);
    let z = pp.z - dirZ(pl.yaw) * (behind ? 2.9 : -2.9);
    if (!h.ctx.world.isWalkable(x, z)) {
      const spot = h.findSpot(pp.x, pp.z, 2.4, 4.5, (h.rand() * 1e6) | 0);
      x = spot.x;
      z = spot.z;
    }
    V1.copy(e.position);
    V1.y += e.model.height * 0.5;
    h.burst(V1, 0x6a40a0, 24, 3, 0.6, 0.3, -0.5, 'smoke');
    e.position.set(x, h.ground(x, z) + (e.def?.hover ?? 0), z);
    V1.copy(e.position);
    V1.y += e.model.height * 0.5;
    h.burst(V1, 0x6a40a0, 24, 3, 0.6, 0.3, -0.5, 'smoke');
    e.yaw = yawTo(pp.x - x, pp.z - z);
    e.kx = 0;
    e.kz = 0;
  }

  private tickSpecial(e: Ent, dt: number): void {
    const h = this.h;
    const b = e.brain;
    const pl = h.ctx.actors.player;
    const pp = pl.position;
    const s = e.slot;
    b.t = (b.t ?? 0) + dt;
    const t = b.t;

    switch (b.mode) {
      case MODE_RISE: {
        if (t >= (b.dur ?? 1.8)) this.leave(e, 0.7);
        break;
      }

      case MODE_BLINK: {
        if (b.step === 0) {
          e.invulnerable = true;
          e.model.setOpacity(Math.max(0, 1 - t / 0.4));
          if (t >= 0.4) {
            this.teleportNear(e, true);
            h.sfx('castLightning', e.position, 0.8, 0.5);
            b.step = 1;
          }
        } else {
          e.model.setOpacity(Math.min(1, (t - 0.4) / 0.4));
          if (t >= 0.85) {
            e.model.setOpacity(1);
            e.invulnerable = false;
            b.mode = MODE_NONE;
            const sweep = h.ai.attackById(e, 'sweep');
            if (sweep) h.ai.begin(e, sweep);
            else this.leave(e, 0.3);
          }
        }
        break;
      }

      case MODE_SUMMON: {
        if (b.step === 0) {
          b.step = 1;
          e.model.play('cast', { once: true, force: true });
          h.sfx('bossRoar', e.position, 0.9, 1.25);
          h.ring(e.position, 0x70ff60, 7, 0.7);
        } else if (b.step === 1 && t >= 0.7) {
          b.step = 2;
          this.raise(e);
        }
        if (t >= 1.5) this.leave(e, 0.6);
        break;
      }

      case MODE_ROAR: {
        if (b.step === 0) {
          b.step = 1;
          e.invulnerable = true;
          e.model.play('cheer', { once: true, force: true });
          h.sfx('bossRoar', e.position, 1, 0.7);
          h.sfx('thunder', e.position, 1, 0.8);
          h.flash(0xe030d0, 0.5, 0.9);
          h.ring(e.position, 0xe030d0, 15, 15 / 13);
          this.addWave(e.position, 15, 13, e.damage * 0.5, 'shadow', e);
          h.toast('The night itself answers him.', 'warn');
        }
        if (t >= 1.9) {
          e.phase = 2;
          this.leave(e, 0.4);
        }
        break;
      }

      case MODE_SLAM: {
        if (b.step === 0) {
          b.step = 1;
          b.tx = pp.x;
          b.tz = pp.z;
          e.invulnerable = true;
          V1.set(pp.x, h.ground(pp.x, pp.z), pp.z);
          h.ring(V1, 0xc040ff, 5.2, 1.25);
          this.addHazard(pp.x, pp.z, 5.2, 1.25, e.damage * 1.3, 'shadow', 'slam', e, true);
        }
        if (b.step === 1) {
          e.model.setOpacity(Math.max(0, 1 - t / 0.35));
          if (t >= 0.35) {
            b.step = 2;
            e.position.set(b.tx, h.ground(b.tx, b.tz), b.tz);
            e.kx = 0;
            e.kz = 0;
          }
        } else if (b.step === 2) {
          if (t >= 0.95) {
            b.step = 3;
            e.yaw = yawTo(pp.x - e.position.x, pp.z - e.position.z);
            e.model.play('heavy', { once: true, force: true, speed: 1.6 });
          }
        } else if (b.step === 3) {
          e.model.setOpacity(Math.min(1, (t - 0.95) / 0.3));
          if (t >= 1.25) {
            e.model.setOpacity(1);
            e.invulnerable = false;
            b.step = 4;
          }
        } else if (t >= 2.1) {
          this.leave(e, 0.5);
        }
        break;
      }

      case MODE_BREATH: {
        const mouth = V1;
        try {
          e.model.slotWorld('head', mouth);
          if (!Number.isFinite(mouth.x) || mouth.distanceToSquared(e.position) > 400) throw new Error('bad slot');
        } catch {
          mouth.copy(e.position);
          mouth.x += dirX(e.yaw) * (e.radius + 0.5);
          mouth.z += dirZ(e.yaw) * (e.radius + 0.5);
          mouth.y += e.model.height * 0.7;
        }
        if (b.step === 0) {
          b.step = 1;
          b.tick = 0.1;
          b.puff = 0;
          h.sfx('dragonBreath', e.position);
          this.stopBreath();
          try {
            this.breathFx = h.ctx.art.fx.emitter(mouth, { color: 0xffc040, rate: 50, speed: 5, life: 0.45, size: 0.55, rise: 0.5, spread: 0.6, tex: 'glow' });
          } catch {
            this.breathFx = null;
          }
        }
        h.ents.turnToward(e, pp.x, pp.z, 0.9, dt);
        setAnim(e, 'breath');
        if (this.breathFx) this.breathFx.position.copy(mouth);
        const fx = dirX(e.yaw);
        const fz = dirZ(e.yaw);
        b.puff -= dt;
        if (b.puff <= 0) {
          b.puff = 0.055;
          for (let k = 1; k <= 3; k++) {
            const dist = k * 4.4 + h.rand() * 2.5;
            V2.set(mouth.x + fx * dist + (h.rand() - 0.5) * k, 0, mouth.z + fz * dist + (h.rand() - 0.5) * k);
            const gy = h.ground(V2.x, V2.z) + 0.8;
            V2.y = mouth.y + (gy - mouth.y) * Math.min(1, dist / 10);
            h.burst(V2, k === 1 ? 0xffe070 : k === 2 ? 0xff9030 : 0xff5a18, 3, 2.5, 0.5, 0.45 + k * 0.22, -1.5, 'glow');
          }
        }
        b.tick -= dt;
        if (b.tick <= 0) {
          b.tick = 0.25;
          const dx = pp.x - e.position.x;
          const dz = pp.z - e.position.z;
          const d = Math.hypot(dx, dz);
          if (d - e.radius < 16.5 && d > 0.1 && (dx * fx + dz * fz) / d > 0.9 && Math.abs(pp.y - e.position.y) < 7) {
            h.api.damagePlayer(e.damage * 0.5, 'fire', e.position, e);
          }
        }
        if (t >= 2.1) {
          this.stopBreath();
          b.mode = MODE_NONE;
          e.ai = 'recover';
          e.aiTime = 0.7;
          e.cooldown = 1.6;
        }
        break;
      }

      case MODE_FLY: {
        if (!s) {
          this.leave(e, 0.5);
          break;
        }
        const HEIGHT = 9;
        setAnim(e, 'fly');
        if (b.step === 0) {
          const k = clamp(t / 1.6, 0, 1);
          e.lift = HEIGHT * k * k * (3 - 2 * k);
          if (t >= 1.6) {
            b.step = 1;
            b.t = 0;
            b.ang = Math.atan2(e.position.z - s.arenaZ, e.position.x - s.arenaX);
            b.drop = 0.5;
            h.sfx('bossRoar', e.position, 0.8, 1.1);
          }
        } else if (b.step === 1) {
          const R = Math.min(s.arenaR * 0.65, 15);
          b.ang += 0.55 * dt;
          const tx = s.arenaX + Math.cos(b.ang) * R;
          const tz = s.arenaZ + Math.sin(b.ang) * R;
          const dx = tx - e.position.x;
          const dz = tz - e.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.05) {
            const stepLen = Math.min(dist, 10 * dt);
            e.position.x += (dx / dist) * stepLen;
            e.position.z += (dz / dist) * stepLen;
            h.ents.turnToward(e, tx, tz, 3, dt);
          }
          e.lift = HEIGHT;
          b.drop -= dt;
          if (b.drop <= 0) {
            b.drop = 1.45;
            const gy = h.ground(pp.x, pp.z);
            V2.set(pp.x, gy, pp.z);
            h.ring(V2, 0xff7020, 4, 1.15);
            this.addHazard(pp.x, pp.z, 4, 1.15, e.damage * 0.9, 'fire', 'fire', e);
            h.sfx('dragonBreath', e.position, 0.55, 1.3);
          }
          if (t >= 9) {
            b.step = 2;
            b.t = 0;
          }
        } else {
          const dx = s.arenaX - e.position.x;
          const dz = s.arenaZ - e.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist > 0.3) {
            const stepLen = Math.min(dist, 7 * dt);
            e.position.x += (dx / dist) * stepLen;
            e.position.z += (dz / dist) * stepLen;
          }
          e.lift = HEIGHT * clamp(1 - t / 1.7, 0, 1);
          if (t >= 1.7) {
            e.lift = 0;
            e.position.y = h.ground(e.position.x, e.position.z);
            h.sfx('land', e.position, 1, 0.5);
            h.ring(e.position, 0xd8c8a0, 7, 7 / 12);
            this.addWave(e.position, 7, 12, e.damage * 0.6, 'physical', e);
            this.leave(e, 1.0);
          }
        }
        e.position.y = h.ground(e.position.x, e.position.z) + e.lift;
        break;
      }

      default:
        this.leave(e, 0.3);
    }
  }

  /** Calls up servants around the boss. */
  private raise(e: Ent): void {
    const h = this.h;
    const id = e.slot?.bossId;
    let live = 0;
    for (const o of h.ents.list) if (o.summoned && o.alive) live++;
    const want = id === 'reaper' ? (e.brain.summons >= 2 ? 3 : 2) : 2;
    const defId = id === 'skeletonKing' ? 'darkKnight' : 'skeleton';
    const level = id === 'skeletonKing' ? 5 : 4;
    for (let i = 0; i < want && live < 5; i++, live++) {
      const spot = h.findSpot(e.position.x, e.position.z, 3.5, 7.5, ((h.rand() * 1e6) | 0) + i);
      const m = h.ents.summon(defId, spot.x, spot.z, level);
      if (!m) continue;
      h.ring(m.position, 0x70ff60, 1.8, 0.7);
      V1.copy(m.position);
      V1.y += 0.4;
      h.burst(V1, 0x70ff60, 16, 2.5, 0.8, 0.2, -2, 'glow');
    }
    h.sfx('castLightning', e.position, 0.9, 0.6);
  }

  // ───────────────────────── hazards & waves ─────────────────────────

  private addHazard(x: number, z: number, radius: number, delay: number, damage: number, type: DamageType, kind: Hazard['kind'], source: Ent | null, silent = false): void {
    const h = this.h;
    const y = h.ground(x, z);
    this.hazards.push({ x, y, z, radius, delay, damage, type, kind, source });
    if (!silent && kind === 'bolt') {
      V3.set(x, y, z);
      h.ring(V3, 0x9ab8ff, radius, delay);
    }
  }

  private addWave(at: THREE.Vector3, max: number, speed: number, damage: number, type: DamageType, source: Ent | null): void {
    this.waves.push({ x: at.x, y: at.y, z: at.z, r: 0.5, speed, max, damage, type, hit: false, source });
  }

  private detonate(hz: Hazard): void {
    const h = this.h;
    const pl = h.ctx.actors.player;
    const P = V1.set(hz.x, hz.y, hz.z);
    if (hz.kind === 'bolt') {
      V2.set(hz.x + (h.rand() - 0.5) * 6, hz.y + 36, hz.z + (h.rand() - 0.5) * 6);
      h.lightning(V2, P, 0xc8d8ff, 0.35);
      h.flash(0xc0d0ff, 0.16, 0.18);
      h.sfx('thunder', P, 0.9, 0.9 + h.rand() * 0.3);
      V2.copy(P).setY(P.y + 0.4);
      h.burst(V2, 0xc8d8ff, 18, 6, 0.4, 0.16, 6, 'spark');
    } else if (hz.kind === 'fire') {
      V2.copy(P).setY(P.y + 0.6);
      h.burst(V2, 0xff8a2a, 30, 5, 0.7, 0.5, -1, 'glow');
      h.burst(V2, 0x302018, 10, 2, 1.2, 0.7, -1.5, 'smoke');
      h.ring(P, 0xff7020, hz.radius * 1.2, 0.3);
      h.sfx('explode', P, 0.9);
    } else {
      V2.copy(P).setY(P.y + 0.5);
      h.burst(V2, 0xc040ff, 36, 7, 0.7, 0.35, 3, 'glow');
      h.ring(P, 0xc040ff, hz.radius * 1.5, 0.4);
      h.sfx('explode', P, 1, 0.6);
      h.flash(0xc040ff, 0.2, 0.25);
    }
    const pp = pl.position;
    if (dist2(pp.x, pp.z, hz.x, hz.z) < hz.radius + 0.3 && Math.abs(pp.y - hz.y) < 3.5) {
      V3.set(hz.x, hz.y, hz.z);
      this.h.combat.pendingKnock = hz.kind === 'slam' ? 8 : 3;
      h.api.damagePlayer(hz.damage, hz.type, V3, hz.source ?? undefined);
      this.h.combat.pendingKnock = 0;
    }
  }

  update(dt: number): void {
    const h = this.h;
    const ctx = h.ctx;
    const pl = ctx.actors.player;
    const pp = pl.position;

    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      hz.delay -= dt;
      if (hz.delay <= 0) {
        this.hazards.splice(i, 1);
        this.detonate(hz);
      }
    }

    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      const before = w.r;
      w.r += w.speed * dt;
      if (!w.hit) {
        const pd = dist2(pp.x, pp.z, w.x, w.z);
        // The crest passes the player this frame (with a little thickness).
        if (pd >= before - 0.7 && pd <= w.r + 0.5) {
          const airborne = !pl.grounded && pp.y - h.ground(pp.x, pp.z) > 0.35;
          if (!airborne && !pl.invulnerable && Math.abs(pp.y - w.y) < 4) {
            V3.set(w.x, w.y, w.z);
            h.combat.pendingKnock = 6;
            h.api.damagePlayer(w.damage, w.type, V3, w.source ?? undefined);
            h.combat.pendingKnock = 0;
            w.hit = true;
          }
        }
      }
      if (w.r >= w.max) this.waves.splice(i, 1);
    }

    this.updateGate(dt);

    if (this.endingT > 0) {
      this.endingT -= dt;
      if (this.endingT <= 0) this.runEnding();
    }
  }

  // ───────────────────────── the wall of night ─────────────────────────

  private updateGate(dt: number): void {
    const h = this.h;
    const g = this.gate;
    if (!g.ok || h.flag('spires_open')) return;
    const pl = h.ctx.actors.player;
    const pp = pl.position;
    const dx = pp.x - g.x;
    const dz = pp.z - g.z;
    const pd = Math.hypot(dx, dz);
    if (this.gateToast > 0) this.gateToast -= dt;
    if (pd > g.r + 34) return;
    const ux = pd > 0.01 ? dx / pd : 0;
    const uz = pd > 0.01 ? dz / pd : 1;

    // Motes of darkness along the nearest stretch of the wall.
    this.gateFx -= dt;
    if (this.gateFx <= 0) {
      this.gateFx = 0.09;
      const base = Math.atan2(uz, ux);
      for (let i = 0; i < 2; i++) {
        const a = base + (h.rand() - 0.5) * (26 / g.r);
        const x = g.x + Math.cos(a) * g.r;
        const z = g.z + Math.sin(a) * g.r;
        V1.set(x, h.ground(x, z) + h.rand() * 5, z);
        h.burst(V1, i ? 0x7030c0 : 0x2a1060, 2, 0.5, 1.4, 0.55, -1.2, 'smoke');
      }
    }

    if (pd > g.r + 1) return;
    const hasKey = h.inv.count('spire_key') > 0;
    const blessed = h.flag('blessed');
    if (hasKey && blessed) {
      h.setFlag('spires_open', true);
      h.toast('The Key-Sigil burns in your hand. The wall of night parts.', 'quest');
      h.sfx('shrine');
      h.flash(0xe8d0ff, 0.4, 0.8);
      V1.set(pp.x, pp.y, pp.z);
      h.ring(V1, 0xe8d0ff, 12, 1.2);
      h.saves.requestSave();
      return;
    }
    // Pushed back.
    const out = g.r + 1.6;
    pp.x = g.x + ux * out;
    pp.z = g.z + uz * out;
    const vdot = pl.velocity.x * ux + pl.velocity.z * uz;
    if (vdot < 0) {
      pl.velocity.x -= ux * vdot;
      pl.velocity.z -= uz * vdot;
    }
    if (this.gateToast <= 0) {
      this.gateToast = 4;
      V1.set(pp.x - ux * 0.8, pp.y + 1.2, pp.z - uz * 0.8);
      h.burst(V1, 0x9050ff, 20, 4, 0.6, 0.25, 0, 'spark');
      h.sfx('block', pp, 0.9, 0.5);
      h.flash(0x4010a0, 0.25, 0.4);
      h.toast(
        !hasKey
          ? 'A wall of night bars the way. It answers only to the Key-Sigil: moon and crown, joined.'
          : 'The Key-Sigil stirs, but the dark presses back. Your blade is unblessed. Seek the Maiden at Skyfall Rise.',
        'warn',
      );
    }
  }

  // ───────────────────────── endings of things ─────────────────────────

  onDeath(e: Ent, id: BossId): void {
    const h = this.h;
    this.reset();
    h.api.boss = null;
    // Servants do not outlast their master.
    const list = h.ents.list;
    for (let i = list.length - 1; i >= 0; i--) {
      const o = list[i];
      if (o && o.summoned && o.alive) h.combat.kill(o);
    }
    h.ctx.events.emit('boss:defeated', { entity: e });
    h.flash(0xffffff, 0.5, 0.9);
    V1.copy(e.position);
    V1.y += e.model.height * 0.5;
    h.burst(V1, 0xfff0c0, 60, 8, 1.4, 0.3, -0.5, 'glow');

    switch (id) {
      case 'reaper':
        h.toast('The Reaper is unmade. His work, at last, is done.', 'quest');
        h.inv.add('chapel_relic', 1);
        h.inv.add('reapers_hourglass', 1);
        h.world.drop('gravewarden_axe', 1, e.position);
        h.world.drop('silver_candlestick', 2, e.position);
        break;
      case 'skeletonKing':
        h.toast('The crown falls. King Aldous lies down at last.', 'quest');
        h.inv.add('crown_shard', 1);
        h.world.drop('kingsbane_greatsword', 1, e.position);
        h.world.drop('greater_health_potion', 2, e.position);
        break;
      case 'dragon':
        h.toast('Vharuun is slain. The fire on the high shelf goes out.', 'quest');
        h.inv.add('wyrmfang_sword', 1);
        h.world.drop('dragonscale_shield', 1, e.position);
        h.world.drop('dragon_scale', 3, e.position);
        h.setFlag('dragon_resolved', true);
        break;
      case 'darkLord':
        h.setFlag('dawn', true);
        h.world.drop('obsidian_plate_armor', 1, e.position);
        this.endingT = 5;
        break;
    }
    if (id !== 'darkLord') this.music('region');
    h.saves.requestSave();
  }

  private runEnding(): void {
    const h = this.h;
    const ctx = h.ctx;
    h.saves.save();
    ctx.setMode('ending');
    ctx.events.emit('game:ending', {});
    this.music('ending');
    const done = () => {
      if (ctx.mode === 'ending') ctx.setMode('playing');
      this.music('region');
      h.toast('Dawn has come to Vael. The isle is yours to walk.', 'quest');
    };
    if (ctx.ui && typeof ctx.ui.showEnding === 'function') ctx.ui.showEnding(ENDING_LINES, done);
    else setTimeout(done, 9000);
  }

  /** The Hermit's draught, poured from the pack. */
  useDraught(): boolean {
    const h = this.h;
    const pp = h.ctx.actors.player.position;
    if (h.flag('dragon_resolved')) {
      h.toast('The wyrm is past caring.', 'info');
      return false;
    }
    const e = h.ents.bossSlot('dragon')?.ent;
    if (!e || !e.alive || dist2(pp.x, pp.z, e.position.x, e.position.z) > 60) {
      h.toast('There is no wyrm near enough to scent it.', 'info');
      return false;
    }
    if (e.ai !== 'dormant') {
      h.toast('The wyrm has seen you. It is too late for kindness.', 'warn');
      return false;
    }
    h.inv.remove('still_water_draught', 1);
    e.ai = 'asleep';
    e.aiTime = -4;
    e.faction = 'friendly';
    e.aggro = false;
    e.name = 'Vharuun, Sleeping';
    e.model.play('die', { once: true, speed: 0.5, force: true });
    const pl = h.ctx.actors.player;
    if (pl.lockTargetId === e.id) pl.lockTargetId = null;
    h.ring(pp, 0x8ad8ff, 10, 1.6);
    V1.copy(pp).setY(pp.y + 1);
    h.burst(V1, 0x8ad8ff, 40, 3, 2, 0.4, -0.6, 'smoke');
    h.sfx('castFrost', pp);
    h.toast('The draught spreads like mist. Above you the wyrm sighs — and is still.', 'quest');
    h.setFlag('dragon_asleep', true);
    h.setFlag('dragon_resolved', true);
    h.stats.addGold(200);
    h.inv.add('dragon_scale', 2);
    h.stats.gainXp(700);
    h.saves.requestSave();
    return true;
  }
}
