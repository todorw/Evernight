/** Save / load to localStorage. */
import type { GameState } from '../core/contracts';
import type { Hub } from './hub';
import { SAVE_VERSION, freshState } from './stats';

const KEY = 'evernight.save.v1';

export class Saves {
  private pending = -1;

  constructor(private h: Hub) {}

  has(): boolean {
    try {
      return this.read() !== null;
    } catch {
      return false;
    }
  }

  private read(): GameState | null {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(KEY);
    } catch {
      return null;
    }
    if (!raw) return null;
    try {
      const data = JSON.parse(raw) as GameState;
      if (!data || data.version !== SAVE_VERSION || !data.player || !Array.isArray(data.inventory)) return null;
      // tolerate saves written before a field existed
      const base = freshState();
      return {
        ...base,
        ...data,
        player: { ...base.player, ...data.player, attrs: { ...base.player.attrs, ...data.player.attrs } },
        equipment: { ...base.equipment, ...data.equipment },
        quests: data.quests ?? {},
        flags: data.flags ?? {},
        discoveredRegions: data.discoveredRegions ?? [],
      };
    } catch {
      return null;
    }
  }

  /** Reads the save into ctx.state. The caller rebuilds the world's inhabitants. */
  load(): boolean {
    const data = this.read();
    if (!data) return false;
    this.h.ctx.state = data;
    return true;
  }

  save(): void {
    const ctx = this.h.ctx;
    const st = ctx.state;
    if (!st || st.player.hp <= 0) return;
    const pl = ctx.actors.player;
    st.position = { x: pl.position.x, z: pl.position.z, yaw: pl.yaw };
    try {
      localStorage.setItem(KEY, JSON.stringify(st));
      ctx.events.emit('game:saved', {});
    } catch (err) {
      console.warn('[game] could not save', err);
    }
    this.pending = -1;
  }

  /** Autosave soon, once things are calm. */
  requestSave(): void {
    if (this.pending < 0) this.pending = 1.5;
  }

  update(dt: number): void {
    if (this.pending < 0) return;
    this.pending -= dt;
    if (this.pending <= 0 && !this.h.api.inCombat && !this.h.api.boss && this.h.ctx.mode === 'playing') this.save();
  }
}
