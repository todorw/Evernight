/**
 * Player numbers: fresh state, derived stats, XP and levelling, stamina/mana economy
 * and the requestAction gate the player controller calls before every action.
 */
import type { Attribute, GameState, PlayerActionKind } from '../core/contracts';
import { clamp } from '../core/rng';
import { ITEMS, weaponClass } from './data/items';
import type { Hub } from './hub';
import { TMP_A } from './hub';

export const SAVE_VERSION = 1;

export const xpForLevel = (level: number) => Math.floor(60 * Math.pow(level, 1.55) + 40 * level);

export const STAMINA_COST = { attack: 12, heavy: 25, roll: 18, jump: 8, sprintPerSec: 9, blockPerSec: 1.5 } as const;

export function freshState(): GameState {
  return {
    version: SAVE_VERSION,
    player: {
      name: 'Nameless Knight',
      level: 1,
      xp: 0,
      xpNext: xpForLevel(1),
      hp: 104, maxHp: 104,
      mp: 50, maxMp: 50,
      stamina: 95, maxStamina: 95,
      attrs: { might: 5, vigor: 5, arcana: 5, grace: 5 },
      attrPoints: 0,
      gold: 15,
      attackPower: 14,
      spellPower: 18,
      armor: 2,
    },
    inventory: [
      { id: 'rusted_sword', qty: 1 },
      { id: 'wooden_shield', qty: 1 },
      { id: 'health_potion', qty: 3 },
      { id: 'red_apple', qty: 2 },
    ],
    equipment: { weapon: 'rusted_sword', offhand: 'wooden_shield', armor: null, trinket: null },
    spells: ['firebolt'],
    selectedSpell: 'firebolt',
    quests: {},
    flags: {},
    checkpoint: 'start',
    position: { x: 0, z: 150, yaw: 0 },
    discoveredRegions: [],
    playtime: 0,
  };
}

export class Stats {
  /** Seconds until stamina starts to return. */
  staminaDelay = 0;
  private exhausted = false;
  private warnCd = 0;

  constructor(private h: Hub) {}

  private get p() {
    return this.h.ctx.state.player;
  }

  /** Attribute including equipment bonuses. */
  attr(a: Attribute): number {
    const st = this.h.ctx.state;
    let v = st.player.attrs[a];
    for (const slot of ['weapon', 'offhand', 'armor', 'trinket'] as const) {
      const id = st.equipment[slot];
      const b = id ? ITEMS[id]?.bonus?.[a] : undefined;
      if (b) v += b;
    }
    return v;
  }

  private bonus(key: 'maxHp' | 'maxMp' | 'maxStamina'): number {
    const st = this.h.ctx.state;
    let v = 0;
    for (const slot of ['weapon', 'offhand', 'armor', 'trinket'] as const) {
      const id = st.equipment[slot];
      const b = id ? ITEMS[id]?.bonus?.[key] : undefined;
      if (b) v += b;
    }
    return v;
  }

  /** Recomputes every derived stat. Call after any attribute, level or equipment change. */
  recompute(): void {
    const st = this.h.ctx.state;
    const p = st.player;
    const might = this.attr('might');
    const vigor = this.attr('vigor');
    const arcana = this.attr('arcana');
    const grace = this.attr('grace');
    const lv = p.level - 1;

    p.maxHp = Math.round(60 + vigor * 8 + lv * 5 + this.bonus('maxHp'));
    p.maxMp = Math.round(20 + arcana * 6 + lv * 1 + this.bonus('maxMp'));
    p.maxStamina = Math.round(70 + vigor * 2 + grace * 3 + this.bonus('maxStamina'));

    const wid = st.equipment.weapon;
    const weapon = wid ? ITEMS[wid] : undefined;
    const wd = weapon?.damage ?? 3;
    p.attackPower = Math.round(wd + might * 1.2 + lv * 0.6);
    p.spellPower = Math.round(8 + arcana * 2 + lv * 0.8 + (weaponClass(wid) === 'staff' ? wd * 0.8 : 0));

    let armor = 0;
    for (const slot of ['offhand', 'armor'] as const) {
      const id = st.equipment[slot];
      if (id) armor += ITEMS[id]?.armor ?? 0;
    }
    p.armor = armor;

    p.hp = Math.min(p.hp, p.maxHp);
    p.mp = Math.min(p.mp, p.maxMp);
    p.stamina = Math.min(p.stamina, p.maxStamina);
    p.xpNext = xpForLevel(p.level);
  }

  critChance(): number {
    return clamp(0.04 + this.attr('grace') * 0.01, 0, 0.5);
  }

  restoreAll(): void {
    const p = this.p;
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    p.stamina = p.maxStamina;
    this.exhausted = false;
    this.staminaDelay = 0;
  }

  heal(amount: number, show = true): number {
    const p = this.p;
    if (p.hp <= 0) return 0;
    const before = p.hp;
    p.hp = Math.min(p.maxHp, p.hp + amount);
    const got = Math.round(p.hp - before);
    if (show && got > 0) {
      const pos = TMP_A.copy(this.h.ctx.actors.player.position);
      pos.y += 1.9;
      this.h.ctx.ui?.damageNumber(pos, got, 'heal');
    }
    return got;
  }

  restoreMp(amount: number): void {
    const p = this.p;
    p.mp = Math.min(p.maxMp, p.mp + amount);
  }

  addGold(amount: number): void {
    if (!amount) return;
    const p = this.p;
    p.gold = Math.max(0, Math.round(p.gold + amount));
    this.h.ctx.events.emit('gold:changed', { amount, total: p.gold });
  }

  gainXp(amount: number): void {
    amount = Math.round(amount);
    if (amount <= 0) return;
    const p = this.p;
    p.xp += amount;
    this.h.ctx.events.emit('player:xp', { amount });
    let levelled = false;
    while (p.xp >= p.xpNext && p.level < 40) {
      p.xp -= p.xpNext;
      p.level += 1;
      p.attrPoints += 3;
      p.xpNext = xpForLevel(p.level);
      levelled = true;
    }
    if (levelled) {
      this.recompute();
      this.restoreAll();
      this.h.sfx('levelUp');
      this.h.toast(`You have reached level ${p.level}. Three points await in your character sheet.`, 'quest');
      const pos = this.h.ctx.actors.player.position;
      this.h.ring(pos, 0xffe28a, 3.5, 0.9);
      this.h.burst(TMP_A.copy(pos).setY(pos.y + 1), 0xffe28a, 26, 3, 1.1, 0.3, -1.5, 'spark');
      this.h.ctx.events.emit('player:levelup', { level: p.level });
    }
  }

  spendAttr(attr: Attribute): boolean {
    const p = this.p;
    if (p.attrPoints <= 0) return false;
    p.attrPoints -= 1;
    p.attrs[attr] += 1;
    const hpBefore = p.maxHp;
    const mpBefore = p.maxMp;
    this.recompute();
    // Growing a pool also fills the new part of it.
    p.hp = Math.min(p.maxHp, p.hp + Math.max(0, p.maxHp - hpBefore));
    p.mp = Math.min(p.maxMp, p.mp + Math.max(0, p.maxMp - mpBefore));
    this.h.sfx('uiSelect');
    return true;
  }

  /** Spends stamina for a one-off action; you may act on a sliver of stamina, but not on none. */
  private spend(cost: number): boolean {
    const p = this.p;
    if (p.stamina < Math.min(cost * 0.4, 6)) {
      this.tired();
      return false;
    }
    p.stamina = Math.max(0, p.stamina - cost);
    this.staminaDelay = 0.9;
    return true;
  }

  private tired(): void {
    if (this.warnCd > 0) return;
    this.warnCd = 1.5;
    this.h.sfx('uiBack', undefined, 0.5);
  }

  rollCost(): number {
    return Math.max(10, STAMINA_COST.roll - this.attr('grace') * 0.35);
  }

  request(kind: PlayerActionKind): boolean {
    const ctx = this.h.ctx;
    const p = this.p;
    if (p.hp <= 0 || ctx.mode !== 'playing') return false;
    const dt = ctx.time.dt || 1 / 60;
    switch (kind) {
      case 'attack':
        return this.spend(STAMINA_COST.attack);
      case 'heavy':
        return this.spend(STAMINA_COST.heavy);
      case 'roll':
        return this.spend(this.rollCost());
      case 'jump':
        return this.spend(STAMINA_COST.jump);
      case 'sprint':
        if (this.exhausted || p.stamina <= 0) return false;
        p.stamina -= STAMINA_COST.sprintPerSec * dt;
        this.staminaDelay = Math.max(this.staminaDelay, 0.45);
        if (p.stamina <= 0) {
          p.stamina = 0;
          this.exhausted = true;
          this.staminaDelay = 1.2;
          return false;
        }
        return true;
      case 'block':
        if (p.stamina <= 0) return false;
        p.stamina = Math.max(0, p.stamina - STAMINA_COST.blockPerSec * dt);
        this.staminaDelay = Math.max(this.staminaDelay, 0.15);
        return true;
      case 'cast':
        return this.h.magic.reserve();
    }
    return false;
  }

  update(dt: number): void {
    const p = this.p;
    if (this.warnCd > 0) this.warnCd -= dt;
    if (p.hp <= 0) return;
    if (this.staminaDelay > 0) {
      this.staminaDelay -= dt;
    } else if (p.stamina < p.maxStamina) {
      const rate = 17 + this.attr('grace') * 1.3;
      p.stamina = Math.min(p.maxStamina, p.stamina + rate * dt);
    }
    if (this.exhausted && p.stamina >= Math.min(22, p.maxStamina * 0.3)) this.exhausted = false;
    if (p.mp < p.maxMp) p.mp = Math.min(p.maxMp, p.mp + (0.55 + this.attr('arcana') * 0.07) * dt);
  }
}
