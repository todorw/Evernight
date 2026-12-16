/** Damage in both directions: the player's swings, wounds to the player, deaths and their spoils. */
import * as THREE from 'three';
import type { DamageType, Entity, GameEvents } from '../core/contracts';
import { clamp } from '../core/rng';
import { ITEMS, WEAPON_FEEL, weaponClass } from './data/items';
import type { Ent, Hub } from './hub';
import { TMP_A, TMP_B, dirX, dirZ } from './hub';

export interface HitOpts {
  from?: THREE.Vector3;
  crit?: boolean;
  /** Struck with a mace. */
  blunt?: boolean;
  /** Multiplier on poise damage. */
  poise?: number;
  knock?: number;
  /** Extra fraction of the blow dealt as holy (blessed blade). */
  holy?: number;
}

const COMBO_MULT = [1, 1.1, 1.3, 1.35];

export class Combat {
  /** Knockback strength of the enemy blow currently being resolved. */
  pendingKnock = 0;
  private hurtCd = 0;
  private combatTimer = 0;
  private resistHint = 0;
  private dead = false;

  constructor(private h: Hub) {}

  reset(): void {
    this.hurtCd = 0;
    this.combatTimer = 0;
    this.dead = false;
    this.h.api.inCombat = false;
  }

  // ───────────────────────── the player strikes ─────────────────────────

  onSwing(ev: GameEvents['player:swing']): void {
    const h = this.h;
    const st = h.ctx.state;
    const pl = h.ctx.actors.player;
    if (st.player.hp <= 0) return;
    const wid = st.equipment.weapon;
    const cls = weaponClass(wid);
    const feel = WEAPON_FEEL[cls];
    const weapon = wid ? ITEMS[wid] : undefined;
    const type: DamageType = weapon?.damageType ?? 'physical';
    const reach = feel.reach * (ev.heavy ? 1.25 : 1);
    const cosHalf = Math.cos(Math.min(Math.PI, feel.arc * (ev.heavy ? 1.3 : 1)) * 0.5);
    const base = st.player.attackPower * COMBO_MULT[clamp(ev.combo | 0, 0, 3)] * (ev.heavy ? 1.8 : 1);
    const critChance = h.stats.critChance() + feel.crit;
    const blessed = h.flag('blessed');

    let fx = ev.dir.x;
    let fz = ev.dir.z;
    const fl = Math.hypot(fx, fz);
    if (fl < 1e-3) {
      fx = dirX(pl.yaw);
      fz = dirZ(pl.yaw);
    } else {
      fx /= fl;
      fz /= fl;
    }
    const ox = pl.position.x;
    const oz = pl.position.z;
    const oy = pl.position.y;

    const list = h.ents.list;
    let hits = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i];
      if (!e || !e.alive || e.faction !== 'hostile' || !e.inScene) continue;
      const dx = e.position.x - ox;
      const dz = e.position.z - oz;
      const d = Math.hypot(dx, dz);
      if (d - e.radius > reach) continue;
      const dy = e.position.y - oy;
      if (dy > 2.6 || dy < -(e.model.height + 1)) continue;
      if (d > e.radius + 0.5 && (dx * fx + dz * fz) / d < cosHalf) continue;
      const crit = h.rand() < critChance;
      const dmg = base * (0.92 + h.rand() * 0.16) * (crit ? 1.75 : 1);
      this.hitEnt(e, dmg, type, {
        from: pl.position, crit, blunt: cls === 'mace', poise: feel.poise * (ev.heavy ? 2 : 1), knock: ev.heavy ? 5.5 : 2.6,
        holy: blessed ? 0.25 : 0,
      });
      hits++;
    }
    if (hits > 0) this.combatTimer = Math.max(this.combatTimer, 4);
  }

  /** Applies damage to a hostile with resistances, feedback, stagger and death. Returns damage dealt. */
  hitEnt(e: Ent, amount: number, type: DamageType, o: HitOpts = {}): number {
    const h = this.h;
    if (!e.alive || e.faction !== 'hostile' || e.invulnerable || !e.def || amount <= 0) return 0;
    const def = e.def;
    let mult = def.resist[type] ?? 1;
    // A blessed blade bites what plain steel cannot.
    if (type === 'physical' && mult < 1 && h.flag('blessed')) mult = 1;
    if (o.blunt && def.blunt) mult *= def.blunt;
    let dmg = amount * mult;
    if (o.holy) dmg += amount * o.holy * (def.resist.holy ?? 1);
    dmg = Math.max(1, Math.round(dmg));
    e.hp -= dmg;

    // Feedback.
    e.model.flash(0xffffff);
    e.flashTime = 0.09;
    const chest = TMP_A.copy(e.position);
    chest.y += e.model.height * 0.6;
    const top = TMP_B.copy(e.position);
    top.y += e.model.height + 0.3;
    h.ctx.ui?.damageNumber(top, dmg, o.crit ? 'crit' : mult <= 0.5 ? 'block' : 'damage');
    h.sfx(def.hitSfx, e.position, o.crit ? 1 : 0.85, 0.92 + h.rand() * 0.16);
    h.burst(chest, def.dust, o.crit ? 14 : 8, 3.2, 0.45, 0.14, 6, 'spark');
    if (mult <= 0.5 && this.resistHint <= 0) {
      this.resistHint = 14;
      h.toast(def.kind === 'wraith' ? 'Your blade passes through it like smoke. It needs fire, light, or a blessing.' : 'It shrugs off the blow. Something else may serve better.', 'warn');
    }
    h.ctx.events.emit('entity:damaged', { entity: e, amount: dmg, type, crit: !!o.crit });
    this.combatTimer = Math.max(this.combatTimer, 4);

    if (e.ai === 'dormant') h.bosses.startFight(e);
    else h.ai.provoke(e);

    if (e.hp <= 0) {
      this.kill(e);
      return dmg;
    }

    // Knockback, lighter against the heavy.
    if (o.from) {
      const dx = e.position.x - o.from.x;
      const dz = e.position.z - o.from.z;
      const d = Math.hypot(dx, dz) || 1;
      const k = (o.knock ?? 2.5) / (1 + def.poise / 45);
      e.kx += (dx / d) * k;
      e.kz += (dz / d) * k;
    }

    // Poise: enough punishment interrupts whatever it was doing.
    e.poiseDmg += dmg * (o.poise ?? 1);
    if (e.poiseDmg >= def.poise) {
      e.poiseDmg = 0;
      h.ai.stagger(e, def.staggerTime);
    }
    return dmg;
  }

  kill(e: Ent): void {
    const h = this.h;
    const def = e.def;
    if (!e.alive) return;
    e.alive = false;
    e.hp = 0;
    e.ai = 'dead';
    e.aggro = false;
    e.attack = null;
    e.deadTime = 0;
    e.model.flash(null);
    e.model.play('die', { once: true, force: true });
    h.sfx('enemyDie', e.position, 0.9, e.isBoss ? 0.6 : 0.9 + h.rand() * 0.2);
    const pl = h.ctx.actors.player;
    if (pl.lockTargetId === e.id) pl.lockTargetId = null;

    if (def) {
      h.stats.gainXp(e.xp);
      if (!e.summoned) {
        const [g0, g1] = def.gold;
        const gold = Math.round((g0 + h.rand() * (g1 - g0)) * (1 + 0.12 * (e.level - 1)));
        if (gold > 0) {
          h.stats.addGold(gold);
          h.sfx('gold', e.position, 0.5);
        }
        for (const l of def.loot) {
          if (h.rand() >= l.chance) continue;
          const qty = (l.min ?? 1) + Math.floor(h.rand() * ((l.max ?? l.min ?? 1) - (l.min ?? 1) + 1));
          h.world.drop(l.id, qty, e.position);
        }
        const drops: string[] = [];
        h.quests.rollDrops(e, drops);
        for (const id of drops) h.world.drop(id, 1, e.position);
      }
    }

    const s = e.slot;
    if (s && def) {
      if (s.deathFlag) {
        s.deadUntil = Infinity;
        h.setFlag(s.deathFlag, true);
      } else {
        s.deadUntil = h.ctx.time.elapsed + def.respawn;
      }
    }
    h.ctx.events.emit('entity:died', { entity: e });
    h.quests.onKill(e);
    if (def?.boss && s?.bossId) h.bosses.onDeath(e, s.bossId);
  }

  /** Public API form. */
  damageEntity(entity: Entity, amount: number, type: DamageType, from?: THREE.Vector3): number {
    const e = this.h.ents.get(entity.id);
    if (!e) return 0;
    return this.hitEnt(e, amount, type, { from });
  }

  // ───────────────────────── the player is struck ─────────────────────────

  damagePlayer(amount: number, type: DamageType, from?: THREE.Vector3, _source?: Entity): void {
    const h = this.h;
    const ctx = h.ctx;
    const st = ctx.state;
    const p = st.player;
    const pl = ctx.actors.player;
    if (ctx.mode !== 'playing' || p.hp <= 0 || amount <= 0) return;
    if (pl.invulnerable || this.hurtCd > 0) return;

    let dmg = amount;
    let blocked = false;
    let broken = false;
    const pp = pl.position;
    let ux = 0;
    let uz = 0;
    if (from) {
      const dx = from.x - pp.x;
      const dz = from.z - pp.z;
      const d = Math.hypot(dx, dz) || 1;
      ux = dx / d;
      uz = dz / d;
    }

    if (pl.blocking && from && ux * dirX(pl.yaw) + uz * dirZ(pl.yaw) > 0.2) {
      const sid = st.equipment.offhand;
      const shield = sid ? ITEMS[sid] : undefined;
      let power = shield ? clamp(0.72 + (shield.armor ?? 0) * 0.03, 0, 0.95) : 0.5;
      if (type !== 'physical' && !(type === 'fire' && sid === 'dragonscale_shield')) power *= 0.65;
      const cost = amount * (shield ? 0.55 : 0.85);
      if (p.stamina >= cost * 0.5) {
        dmg *= 1 - power;
        p.stamina = Math.max(0, p.stamina - cost);
        blocked = true;
      } else {
        dmg *= 0.75;
        p.stamina = 0;
        broken = true;
      }
      h.stats.staminaDelay = Math.max(h.stats.staminaDelay, 1.0);
    }

    const armor = p.armor * (type === 'physical' ? 1 : 0.5);
    dmg *= 1 - armor / (armor + 45);
    dmg = Math.max(blocked ? 0 : 1, Math.round(dmg));
    p.hp = Math.max(0, p.hp - dmg);
    this.hurtCd = blocked ? 0.2 : 0.45;
    this.combatTimer = Math.max(this.combatTimer, 5);

    const chest = TMP_A.copy(pp);
    chest.y += 1.2;
    const top = TMP_B.copy(pp);
    top.y += 2.0;
    if (blocked) {
      h.sfx('block', pp);
      h.burst(chest.addScaledVector(TMP_B.set(ux, 0, uz), 0.5), 0xffe0a0, 10, 4, 0.3, 0.1, 8, 'spark');
      top.copy(pp).setY(pp.y + 2.0);
      h.ctx.ui?.damageNumber(top, dmg, 'block');
    } else {
      h.sfx('hurt', pp);
      if (broken) h.sfx('block', pp, 0.8, 0.7);
      h.flash(type === 'fire' ? 0xff5a10 : type === 'frost' ? 0x60a0ff : type === 'lightning' ? 0xc0d0ff : 0xff0000, clamp(0.2 + dmg / 80, 0.2, 0.55), 0.3);
      h.burst(chest, 0xb01010, 8, 3, 0.4, 0.13, 7, 'spark');
      h.ctx.ui?.damageNumber(top, dmg, 'player');
      if (p.hp > 0) {
        try {
          const away = from ? TMP_B.set(-ux, 0, -uz) : undefined;
          pl.stagger(away, clamp(amount / 22, 0.5, 2) + this.pendingKnock * 0.25 + (broken ? 0.8 : 0));
        } catch {
          /* stagger is feel, not rules */
        }
      }
    }
    ctx.events.emit('player:damaged', { amount: dmg, blocked, hp: p.hp });
    if (p.hp <= 0) this.die();
  }

  private die(): void {
    const h = this.h;
    const ctx = h.ctx;
    if (this.dead) return;
    this.dead = true;
    try {
      ctx.actors.player.kill();
    } catch {
      /* the controller may already be down */
    }
    h.sfx('death');
    ctx.events.emit('player:died', {});
    h.talk.close();
    ctx.setMode('dead');
    const again = () => h.api.respawn();
    if (ctx.ui && typeof ctx.ui.showDeath === 'function') ctx.ui.showDeath(again);
    else setTimeout(again, 3000);
  }

  get playerDead(): boolean {
    return this.dead;
  }

  clearDeath(): void {
    this.dead = false;
    this.hurtCd = 1.0;
  }

  // ───────────────────────── targeting ─────────────────────────

  findTarget(origin: THREE.Vector3, aimDir: THREE.Vector3, maxDist: number): Ent | null {
    const list = this.h.ents.list;
    let ax = aimDir.x;
    let az = aimDir.z;
    const al = Math.hypot(ax, az);
    if (al > 1e-4) {
      ax /= al;
      az /= al;
    }
    let best: Ent | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.alive || e.faction !== 'hostile' || !e.inScene) continue;
      const dx = e.position.x - origin.x;
      const dz = e.position.z - origin.z;
      const d = Math.hypot(dx, dz);
      if (d - e.radius > maxDist) continue;
      const dot = d > 0.01 ? (dx * ax + dz * az) / d : 1;
      if (dot < 0.25 && d > 4) continue;
      const score = d * (1 + (1 - dot) * 2.5);
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  update(dt: number): void {
    if (this.hurtCd > 0) this.hurtCd -= dt;
    if (this.resistHint > 0) this.resistHint -= dt;
    if (this.h.ents.anyAggro || this.h.api.boss) this.combatTimer = Math.max(this.combatTimer, 3.5);
    if (this.combatTimer > 0) this.combatTimer -= dt;
    this.h.api.inCombat = this.combatTimer > 0;
  }
}
