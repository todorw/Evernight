/**
 * Inventory and equipment. Equipped items stay in the inventory list; state.equipment
 * holds the id worn in each slot. Selling or dropping the last copy unequips it.
 */
import type { EquipSlot, ItemDef } from '../core/contracts';
import { ITEMS } from './data/items';
import { SPELLS } from './data/spells';
import type { Hub } from './hub';
import { warnOnce } from './hub';

const FOOD = ['red_apple', 'black_bread', 'hearth_stew', 'gnome_cider'];
const HEALTH = ['health_potion', 'greater_health_potion'];
const MANA = ['mana_potion', 'greater_mana_potion'];

export class Inventory {
  private useCd = 0;
  private quickIndex = 0;

  constructor(private h: Hub) {}

  private get st() {
    return this.h.ctx.state;
  }

  count(id: string): number {
    const inv = this.st.inventory;
    for (let i = 0; i < inv.length; i++) if (inv[i].id === id) return inv[i].qty;
    return 0;
  }

  /** Adds items. silent suppresses the toast/sound (used for bulk rewards that announce themselves). */
  add(id: string, qty = 1, silent = false): void {
    const def = ITEMS[id];
    if (!def) {
      warnOnce(`unknown item id "${id}"`);
      return;
    }
    if (qty <= 0) return;
    const inv = this.st.inventory;
    const entry = inv.find((e) => e.id === id);
    if (entry) entry.qty += qty;
    else inv.push({ id, qty });
    this.h.ctx.events.emit('item:added', { id, qty });
    if (!silent) {
      this.h.toast(qty > 1 ? `${def.name} ×${qty}` : def.name, 'item');
      this.h.sfx('pickup');
    }
    this.h.quests.onItemsChanged();
  }

  remove(id: string, qty = 1): boolean {
    const inv = this.st.inventory;
    const i = inv.findIndex((e) => e.id === id);
    if (i < 0 || inv[i].qty < qty) return false;
    inv[i].qty -= qty;
    if (inv[i].qty <= 0) {
      inv.splice(i, 1);
      const eq = this.st.equipment;
      let changed = false;
      for (const slot of ['weapon', 'offhand', 'armor', 'trinket'] as const) {
        if (eq[slot] === id) {
          eq[slot] = null;
          changed = true;
        }
      }
      if (changed) {
        this.h.stats.recompute();
        this.syncVisual();
      }
    }
    this.h.quests.onItemsChanged();
    return true;
  }

  syncVisual(): void {
    const eq = this.st.equipment;
    try {
      this.h.ctx.actors.player.setEquipmentVisual(eq.weapon, eq.offhand, eq.armor);
    } catch (err) {
      warnOnce(`setEquipmentVisual failed: ${String(err)}`);
    }
  }

  equip(id: string): boolean {
    const def = ITEMS[id];
    if (!def || !def.slot || this.count(id) <= 0) return false;
    const eq = this.st.equipment;
    if (eq[def.slot] === id) return true;
    eq[def.slot] = id;
    this.h.stats.recompute();
    this.syncVisual();
    this.h.sfx('equip');
    this.h.ctx.events.emit('item:equipped', { id, slot: def.slot });
    return true;
  }

  unequip(slot: EquipSlot): void {
    const eq = this.st.equipment;
    if (!eq[slot]) return;
    eq[slot] = null;
    this.h.stats.recompute();
    this.syncVisual();
    this.h.sfx('equip', undefined, 0.7, 0.85);
  }

  use(id: string): boolean {
    const def = ITEMS[id];
    if (!def || this.count(id) <= 0) return false;
    const st = this.st;
    const p = st.player;
    if (p.hp <= 0) return false;
    switch (def.type) {
      case 'consumable':
        return this.consume(def);
      case 'spell': {
        const sid = def.spellId;
        if (!sid || !SPELLS[sid]) return false;
        if (st.spells.includes(sid)) {
          this.h.toast(`You already know ${SPELLS[sid].name}.`, 'info');
          return false;
        }
        st.spells.push(sid);
        if (!st.selectedSpell) st.selectedSpell = sid;
        this.remove(id, 1);
        this.h.sfx('castHeal', undefined, 0.8, 1.2);
        this.h.toast(`Spell learned: ${SPELLS[sid].name}`, 'quest');
        this.h.ctx.events.emit('item:used', { id });
        this.h.ctx.events.emit('spell:selected', { id: st.selectedSpell });
        return true;
      }
      case 'weapon':
      case 'shield':
      case 'armor':
      case 'trinket':
        if (def.slot && st.equipment[def.slot] === id) {
          this.unequip(def.slot);
          return true;
        }
        return this.equip(id);
      case 'quest':
        if (id === 'still_water_draught') {
          const ok = this.h.bosses.useDraught();
          if (ok) this.h.ctx.events.emit('item:used', { id });
          return ok;
        }
        this.h.toast('This is not a thing to be used. It is a thing to be carried.', 'info');
        return false;
      default:
        return false;
    }
  }

  private consume(def: ItemDef): boolean {
    const p = this.st.player;
    if (this.useCd > 0) return false;
    const wantsHp = (def.heal ?? 0) > 0 && p.hp < p.maxHp;
    const wantsMp = (def.restoreMp ?? 0) > 0 && p.mp < p.maxMp;
    if (!wantsHp && !wantsMp) {
      this.h.toast('You have no need of that now.', 'info');
      return false;
    }
    this.remove(def.id, 1);
    if (def.heal) this.h.stats.heal(def.heal);
    if (def.restoreMp) this.h.stats.restoreMp(def.restoreMp);
    this.useCd = 0.7;
    this.h.sfx('potion');
    const pos = this.h.ctx.actors.player.position;
    this.h.ring(pos, def.restoreMp && !def.heal ? 0x6aa8ff : 0xff6a6a, 1.4, 0.5);
    this.h.ctx.events.emit('item:used', { id: def.id });
    return true;
  }

  drop(id: string): void {
    const def = ITEMS[id];
    if (!def || this.count(id) <= 0) return;
    if (def.type === 'quest') {
      this.h.toast('You cannot bring yourself to leave that behind.', 'warn');
      return;
    }
    if (!this.remove(id, 1)) return;
    const pl = this.h.ctx.actors.player;
    this.h.world.drop(id, 1, pl.position, 1.4, true);
  }

  /** Number keys: 1 health potion, 2 mana potion, 3 food, 4 cycles through every other consumable. */
  quickUse(n: number): void {
    if (this.useCd > 0) return;
    const firstOwned = (ids: string[]) => ids.find((id) => this.count(id) > 0);
    let id: string | undefined;
    if (n === 1) {
      const p = this.st.player;
      const missing = p.maxHp - p.hp;
      // Do not waste the strong draught on a scratch.
      id = missing > 90 ? firstOwned([HEALTH[1], HEALTH[0]]) : firstOwned(HEALTH);
    } else if (n === 2) {
      const p = this.st.player;
      id = p.maxMp - p.mp > 60 ? firstOwned([MANA[1], MANA[0]]) : firstOwned(MANA);
    } else if (n === 3) {
      id = firstOwned(FOOD);
    } else {
      const others = this.st.inventory
        .filter((e) => ITEMS[e.id]?.type === 'consumable' && !HEALTH.includes(e.id) && !MANA.includes(e.id) && !FOOD.includes(e.id))
        .map((e) => e.id);
      const all = others.length ? others : this.st.inventory.filter((e) => ITEMS[e.id]?.type === 'consumable').map((e) => e.id);
      if (all.length) id = all[this.quickIndex++ % all.length];
    }
    if (!id) {
      this.h.toast(n === 1 ? 'No healing draughts.' : n === 2 ? 'No mana draughts.' : n === 3 ? 'No food.' : 'Nothing to use.', 'warn');
      this.useCd = 0.4;
      return;
    }
    this.use(id);
  }

  update(dt: number): void {
    if (this.useCd > 0) this.useCd -= dt;
  }
}
