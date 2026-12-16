/**
 * Hostile AI: idle/wander → notice → chase → telegraphed attack → recover, with leashing,
 * stagger, ranged kiting and simple obstacle sliding. Bosses add their own layer (bosses.ts)
 * through h.bosses.pre() and special attacks.
 */
import { angleDelta, clamp } from '../core/rng';
import type { AttackDef } from './data/enemies';
import type { Ent, Hub } from './hub';
import { TMP_A, TMP_B, dirX, dirZ, dist2, setAnim, yawTo } from './hub';

const PLAYER_RADIUS = 0.4;

export class AI {
  constructor(private h: Hub) {}

  private playerAlive(): boolean {
    return this.h.ctx.state.player.hp > 0;
  }

  /** Wake an enemy that was struck or whose packmate saw the player. */
  provoke(e: Ent): void {
    if (!e.alive || e.aggro || e.ai === 'dormant' || e.ai === 'special' || e.ai === 'asleep') return;
    e.aggro = true;
    if (e.ai === 'idle' || e.ai === 'wander' || e.ai === 'return') {
      e.ai = 'chase';
      e.cooldown = Math.max(e.cooldown, 0.3 + this.h.rand() * 0.4);
    }
  }

  stagger(e: Ent, time: number): void {
    if (!e.alive || e.ai === 'dormant' || e.ai === 'special' || e.ai === 'asleep') return;
    e.ai = 'stagger';
    e.aiTime = time;
    e.attack = null;
    e.aggro = true;
    e.model.play('hit', { once: true, force: true });
  }

  /** Starts a telegraphed attack. */
  begin(e: Ent, a: AttackDef): void {
    const now = this.h.ctx.time.elapsed;
    const speed = (a.animSpeed ?? 1) * (e.phase >= 2 ? 1.15 : 1);
    const base = clamp(e.model.duration(a.anim) || 0.9, 0.35, 4);
    e.attack = a;
    e.ai = 'windup';
    e.aiTime = 0;
    e.hitDone = false;
    e.attackDur = base / speed;
    e.lungeLeft = a.lunge ?? 0;
    if (a.every) e.attackReady[a.id] = now + a.every;
    e.model.play(a.anim, { once: true, speed, force: true });
    this.h.bosses.onWindup(e, a);
  }

  attackById(e: Ent, id: string): AttackDef | undefined {
    return e.def?.attacks.find((a) => a.id === id);
  }

  private pick(e: Ent, edge: number): AttackDef | null {
    const def = e.def!;
    const now = this.h.ctx.time.elapsed;
    let total = 0;
    const list = def.attacks;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!this.usable(e, a, edge, now)) continue;
      total += a.weight;
    }
    if (total <= 0) return null;
    let r = this.h.rand() * total;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!this.usable(e, a, edge, now)) continue;
      r -= a.weight;
      if (r <= 0) return a;
    }
    return null;
  }

  private usable(e: Ent, a: AttackDef, edge: number, now: number): boolean {
    if (a.chainOnly) return false;
    if (e.phase < (a.minPhase ?? 1)) return false;
    if (edge > a.range || edge < (a.minRange ?? 0)) return false;
    if ((e.attackReady[a.id] ?? 0) > now) return false;
    if (a.kind === 'projectile' && !e.los) return false;
    return true;
  }

  /** Closest distance at which this creature is content to stop approaching. */
  private standoff(e: Ent): number {
    const list = e.def!.attacks;
    let best = 99;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.kind === 'melee' && !a.lunge && a.range < best) best = a.range;
    }
    return best === 99 ? 2 : best * 0.8;
  }

  private checkLos(e: Ent, dt: number): boolean {
    e.losTimer -= dt;
    if (e.losTimer <= 0) {
      e.losTimer = 0.3 + (e.seed % 7) * 0.01;
      const pp = this.h.ctx.actors.player.position;
      const a = TMP_A.copy(e.position);
      a.y += e.model.height * 0.75;
      const b = TMP_B.copy(pp);
      b.y += 1.2;
      e.los = !this.h.ctx.world.lineBlocked(a, b);
    }
    return e.los;
  }

  /** Moves toward a point with simple sidestepping when blocked. Returns false when stuck. */
  private moveToward(e: Ent, tx: number, tz: number, speed: number, dt: number): boolean {
    const ents = this.h.ents;
    let dx = tx - e.position.x;
    let dz = tz - e.position.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) return true;
    dx /= len;
    dz /= len;
    if (e.sidestep > 0) {
      // Slide around the obstacle: blend the wanted direction with its perpendicular.
      e.sidestep -= dt;
      const px = -dz * e.sideDir;
      const pz = dx * e.sideDir;
      dx = dx * 0.3 + px;
      dz = dz * 0.3 + pz;
      const l2 = Math.hypot(dx, dz) || 1;
      dx /= l2;
      dz /= l2;
    }
    const ok = ents.step(e, dx, dz, speed * dt);
    if (!ok) {
      e.stuck += dt;
      if (e.stuck > 0.25) {
        e.stuck = 0;
        e.sidestep = 0.7 + this.h.rand() * 0.5;
        e.sideDir = -e.sideDir;
      }
    } else {
      e.stuck = Math.max(0, e.stuck - dt * 0.5);
    }
    return ok;
  }

  update(e: Ent, dt: number, d: number): void {
    const h = this.h;
    const def = e.def;
    if (!def) return;
    const pp = h.ctx.actors.player.position;
    const now = h.ctx.time.elapsed;

    if (e.cooldown > 0) e.cooldown -= dt;

    // Knockback slides, decaying quickly.
    if (e.kx !== 0 || e.kz !== 0) {
      const k = Math.hypot(e.kx, e.kz);
      if (k < 0.3) {
        e.kx = 0;
        e.kz = 0;
      } else {
        h.ents.step(e, e.kx / k, e.kz / k, k * dt);
        const decay = Math.exp(-7 * dt);
        e.kx *= decay;
        e.kz *= decay;
      }
    }

    if (h.bosses.pre(e, dt, d)) return;

    const slow = now < e.slowUntil ? 0.5 : 1;
    const edge = d - e.radius - PLAYER_RADIUS;
    const alive = this.playerAlive();

    switch (e.ai) {
      case 'idle':
      case 'wander': {
        if (alive && d < def.sight && Math.abs(pp.y - e.position.y) < 9 && this.checkLos(e, dt)) {
          this.notice(e);
          break;
        }
        this.roam(e, dt);
        break;
      }

      case 'chase': {
        if (!alive) {
          this.giveUp(e);
          break;
        }
        const dh = dist2(e.position.x, e.position.z, e.home.x, e.home.z);
        if (!def.boss && !e.summoned && (dh > def.leash || d > def.sight * 2.4)) {
          this.giveUp(e);
          break;
        }
        const los = this.checkLos(e, dt);
        h.ents.turnToward(e, pp.x, pp.z, def.turn, dt);

        if (e.cooldown <= 0) {
          const a = this.pick(e, edge);
          if (a) {
            const facing = Math.abs(angleDelta(e.yaw, yawTo(pp.x - e.position.x, pp.z - e.position.z)));
            if (facing < 0.6 || a.kind !== 'melee' || a.arc > 5) {
              this.begin(e, a);
              break;
            }
          }
        }

        if (def.prefer !== undefined) {
          // Casters hold their distance.
          if (edge > def.prefer + 2.5 || !los) {
            this.moveToward(e, pp.x, pp.z, def.run * slow, dt);
            setAnim(e, 'walk');
          } else if (edge < def.prefer * 0.5) {
            const ux = (e.position.x - pp.x) / (d || 1);
            const uz = (e.position.z - pp.z) / (d || 1);
            if (h.ents.step(e, ux, uz, def.walk * 1.3 * slow * dt)) setAnim(e, 'walk');
            else setAnim(e, 'idle');
          } else {
            this.strafe(e, d, def.walk * 0.7 * slow, dt);
          }
        } else {
          const stop = this.standoff(e);
          if (edge > stop) {
            this.moveToward(e, pp.x, pp.z, def.run * slow, dt);
            setAnim(e, def.run > 3 ? 'run' : 'walk');
          } else if (e.cooldown > 0.35) {
            this.strafe(e, d, def.walk * 0.6 * slow, dt);
          } else {
            setAnim(e, 'idle');
          }
        }
        break;
      }

      case 'windup': {
        const a = e.attack;
        if (!a) {
          e.ai = 'chase';
          break;
        }
        e.aiTime += dt;
        const hitT = e.attackDur * a.hitFrac;
        if (!e.hitDone) {
          // Track the target for most of the wind-up, then commit — so a late roll escapes.
          if (e.aiTime < hitT * 0.72) h.ents.turnToward(e, pp.x, pp.z, def.turn * 0.85, dt);
          if (e.lungeLeft > 0 && e.aiTime > hitT * 0.4 && edge > 0.9) {
            const stepLen = Math.min(e.lungeLeft, ((a.lunge ?? 0) / Math.max(0.1, hitT * 0.6)) * dt);
            e.lungeLeft -= stepLen;
            h.ents.step(e, dirX(e.yaw), dirZ(e.yaw), stepLen);
          }
          if (e.aiTime >= hitT) {
            e.hitDone = true;
            this.resolve(e, a);
          }
        }
        if (e.ai === 'windup' && e.aiTime >= e.attackDur) {
          const next = a.chain && h.rand() < (a.chainChance ?? 0.5) ? this.attackById(e, a.chain) : undefined;
          if (next && alive && edge < next.range + 2.2) {
            this.begin(e, next);
          } else {
            e.attack = null;
            e.ai = 'recover';
            e.aiTime = Math.min(0.5, a.cooldown * 0.4);
            e.cooldown = a.cooldown * (0.8 + h.rand() * 0.4) * (e.phase >= 2 ? 0.8 : 1);
          }
        }
        break;
      }

      case 'recover': {
        e.aiTime -= dt;
        if (e.model.current !== 'idle' && e.aiTime < 0.2) setAnim(e, 'idle');
        if (e.aiTime <= 0) e.ai = 'chase';
        break;
      }

      case 'stagger': {
        e.aiTime -= dt;
        if (e.aiTime <= 0) {
          e.ai = 'chase';
          e.cooldown = Math.max(e.cooldown, 0.25);
        }
        break;
      }

      case 'return': {
        const dh = dist2(e.position.x, e.position.z, e.home.x, e.home.z);
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.25 * dt);
        if (dh < 1.2) {
          e.ai = 'idle';
          e.wait = 2 + h.rand() * 3;
          e.hp = e.maxHp;
          e.poiseDmg = 0;
          setAnim(e, 'idle');
          break;
        }
        if (alive && d < def.sight * 0.6 && dh < def.leash * 0.5 && this.checkLos(e, dt)) {
          this.notice(e);
          break;
        }
        h.ents.turnToward(e, e.home.x, e.home.z, def.turn, dt);
        if (!this.moveToward(e, e.home.x, e.home.z, def.run * 0.8, dt)) {
          e.aiTime += dt;
          // Hopelessly stuck on the way home: simply be home.
          if (e.aiTime > 6) {
            e.position.set(e.home.x, h.ground(e.home.x, e.home.z) + (def.hover ?? 0), e.home.z);
            e.aiTime = 0;
          }
        }
        setAnim(e, 'walk');
        break;
      }

      default:
        break;
    }
  }

  private notice(e: Ent): void {
    const h = this.h;
    e.aggro = true;
    e.ai = 'chase';
    e.cooldown = 0.35 + h.rand() * 0.5;
    e.aiTime = 0;
    // The pack wakes together.
    const list = h.ents.list;
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o === e || !o.alive || o.faction !== 'hostile' || o.aggro) continue;
      if (o.ai !== 'idle' && o.ai !== 'wander') continue;
      if (dist2(o.position.x, o.position.z, e.position.x, e.position.z) < 11) {
        o.aggro = true;
        o.ai = 'chase';
        o.cooldown = 0.5 + h.rand() * 0.8;
      }
    }
  }

  private giveUp(e: Ent): void {
    e.aggro = false;
    e.attack = null;
    e.aiTime = 0;
    if (e.summoned) {
      e.ai = 'idle';
      return;
    }
    e.ai = 'return';
  }

  private roam(e: Ent, dt: number): void {
    const h = this.h;
    const def = e.def!;
    if (e.ai === 'wander') {
      const dx = e.tx - e.position.x;
      const dz = e.tz - e.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.5) {
        e.ai = 'idle';
        e.wait = 2.5 + h.rand() * 6;
        setAnim(e, 'idle');
        return;
      }
      h.ents.turnToward(e, e.tx, e.tz, def.turn * 0.6, dt);
      setAnim(e, 'walk');
      if (!h.ents.step(e, dx / dist, dz / dist, Math.min(dist, def.walk * 0.6 * dt))) {
        e.ai = 'idle';
        e.wait = 1 + h.rand() * 2;
      }
      return;
    }
    setAnim(e, 'idle');
    e.wait -= dt;
    if (e.wait <= 0) {
      if (e.homeRadius < 1) {
        e.wait = 5;
        return;
      }
      const ang = h.rand() * Math.PI * 2;
      const r = (0.3 + h.rand() * 0.7) * e.homeRadius;
      const tx = e.home.x + Math.cos(ang) * r;
      const tz = e.home.z + Math.sin(ang) * r;
      if (def.hover !== undefined || h.ctx.world.isWalkable(tx, tz)) {
        e.tx = tx;
        e.tz = tz;
        e.ai = 'wander';
      } else {
        e.wait = 1;
      }
    }
  }

  private strafe(e: Ent, d: number, speed: number, dt: number): void {
    const pp = this.h.ctx.actors.player.position;
    const ux = (pp.x - e.position.x) / (d || 1);
    const uz = (pp.z - e.position.z) / (d || 1);
    e.wait -= dt;
    if (e.wait <= 0) {
      e.wait = 1.5 + this.h.rand() * 2.5;
      e.strafeDir = this.h.rand() < 0.5 ? -1 : 1;
    }
    if (this.h.ents.step(e, -uz * e.strafeDir, ux * e.strafeDir, speed * dt)) setAnim(e, 'walk');
    else {
      e.strafeDir = -e.strafeDir;
      setAnim(e, 'idle');
    }
  }

  /** The hit frame. */
  private resolve(e: Ent, a: AttackDef): void {
    const h = this.h;
    const def = e.def!;
    const pl = h.ctx.actors.player;
    const pp = pl.position;
    if (a.kind === 'special') {
      h.bosses.special(e, a);
      return;
    }
    if (a.kind === 'projectile') {
      h.magic.enemyBolt(e, a, 0);
      return;
    }
    const heavy = a.anim === 'heavy' || a.mult >= 1.4;
    h.sfx(heavy ? 'swingHeavy' : 'swing', e.position, 0.8, e.isBoss ? 0.75 : 1);
    const type = a.type ?? def.type;
    try {
      const sp = TMP_A.copy(e.position);
      sp.y += e.model.height * 0.55;
      h.ctx.art.fx.slash(sp, e.yaw, type === 'shadow' ? 0xb070ff : type === 'frost' ? 0x9adfff : 0xe8e0d0, (e.radius + a.reach) * 0.55);
    } catch {
      /* cosmetic */
    }
    const dx = pp.x - e.position.x;
    const dz = pp.z - e.position.z;
    const d = Math.hypot(dx, dz);
    const edge = d - e.radius - PLAYER_RADIUS;
    if (edge > a.reach) return;
    const dy = pp.y - e.position.y;
    if (dy > e.model.height + 0.6 || dy < -2.2) return;
    if (a.arc < Math.PI * 1.9 && d > 0.5) {
      const off = Math.abs(angleDelta(e.yaw, yawTo(dx, dz)));
      if (off > a.arc * 0.5) return;
    }
    h.combat.pendingKnock = a.knock ?? 0;
    h.api.damagePlayer(e.damage * a.mult, type, e.position, e);
    h.combat.pendingKnock = 0;
  }
}
