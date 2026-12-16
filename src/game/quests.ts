/** Quest runtime: progress tracking, rewards, HUD views and markers. */
import type { QuestState, QuestView } from '../core/contracts';
import { REGION_BY_ID } from '../core/regions';
import { ITEMS } from './data/items';
import { QUESTS, QUEST_BY_ID, QUEST_DROPS } from './data/quests';
import type { MarkerSpec, ObjectiveDef, QuestDef } from './data/quests';
import type { Ent, Hub } from './hub';

export class Quests {
  private cache: QuestView[] = [];
  private dirty = true;
  private evaluating = false;
  private again = new Set<'item' | 'flag'>();
  private suspended = false;
  private pendingItems = false;
  /** Number of lore stones the world holds (set by Interactions.build). */
  loreStones = 0;

  constructor(private h: Hub) {}

  markDirty(): void {
    this.dirty = true;
  }

  state(id: string): QuestState {
    const qs = this.h.ctx.state.quests;
    let s = qs[id];
    if (!s) s = qs[id] = { status: 'inactive', stage: 0, progress: 0 };
    return s;
  }

  private peek(id: string): QuestState | undefined {
    return this.h.ctx.state.quests[id];
  }

  notStarted(id: string): boolean {
    const s = this.peek(id);
    return !s || s.status === 'inactive';
  }
  active(id: string): boolean {
    return this.peek(id)?.status === 'active';
  }
  at(id: string, stage: number): boolean {
    const s = this.peek(id);
    return !!s && s.status === 'active' && s.stage === stage;
  }
  ready(id: string): boolean {
    return this.peek(id)?.status === 'complete';
  }
  done(id: string): boolean {
    return this.peek(id)?.status === 'turnedIn';
  }

  /** How many of an objective are needed (lore adapts to what the world actually holds). */
  need(o: ObjectiveDef): number {
    const n = o.count ?? 1;
    if (o.flag === 'lore_read') return Math.max(1, Math.min(n, this.loreStones || n));
    return n;
  }

  objectiveText(def: QuestDef, s: QuestState): string {
    if (s.status === 'turnedIn') return 'Completed';
    if (s.status === 'complete') return def.turnIn?.text ?? 'Completed';
    const o = def.objectives[Math.min(s.stage, def.objectives.length - 1)];
    const n = this.need(o);
    return n > 1 ? `${o.text} (${Math.min(s.progress, n)}/${n})` : o.text;
  }

  start(id: string): void {
    const def = QUEST_BY_ID[id];
    if (!def) return;
    const s = this.state(id);
    if (s.status !== 'inactive') return;
    s.status = 'active';
    s.stage = 0;
    s.progress = 0;
    this.dirty = true;
    this.h.ctx.events.emit('quest:started', { id, title: def.title });
    this.h.toast(`${def.main ? 'Quest' : 'Task'} begun: ${def.title}`, 'quest');
    this.h.sfx('uiOpen', undefined, 0.8);
    this.evaluate(id);
  }

  /** Completes the current objective. */
  advance(id: string): void {
    const def = QUEST_BY_ID[id];
    const s = this.peek(id);
    if (!def || !s || s.status !== 'active') return;
    s.stage += 1;
    s.progress = 0;
    this.dirty = true;
    if (s.stage >= def.objectives.length) {
      if (def.turnIn) {
        s.status = 'complete';
        s.stage = def.objectives.length - 1;
        s.progress = this.need(def.objectives[s.stage]);
        this.h.ctx.events.emit('quest:updated', { id, objective: this.objectiveText(def, s) });
        this.h.toast(`${def.title}: ${def.turnIn.text}`, 'quest');
      } else {
        this.finish(id);
      }
      return;
    }
    this.h.ctx.events.emit('quest:updated', { id, objective: this.objectiveText(def, s) });
    this.h.toast(this.objectiveText(def, s), 'quest');
    this.evaluate(id);
  }

  /** Dialog turn-in. */
  turnIn(id: string): void {
    const s = this.peek(id);
    if (!s || s.status !== 'complete') return;
    this.finish(id);
  }

  private finish(id: string): void {
    const def = QUEST_BY_ID[id];
    const s = this.state(id);
    if (s.status === 'turnedIn') return;
    s.status = 'turnedIn';
    this.dirty = true;
    const r = def.rewards;
    this.h.sfx('questDone');
    this.h.toast(`${def.main ? 'Quest' : 'Task'} complete: ${def.title}`, 'quest');
    this.h.ctx.events.emit('quest:completed', { id, title: def.title });
    if (r.gold) {
      this.h.stats.addGold(r.gold);
      this.h.toast(`${r.gold} gold`, 'item');
    }
    if (r.items) for (const [item, qty] of r.items) this.h.inv.add(item, qty);
    if (r.xp) this.h.stats.gainXp(r.xp);
    if (def.next) this.start(def.next);
    this.h.saves.requestSave();
  }

  /** Re-checks item/flag objectives of one quest. */
  private evaluate(id: string): void {
    const def = QUEST_BY_ID[id];
    const s = this.peek(id);
    if (!def || !s) return;
    if (s.status === 'complete') {
      // An item quest waiting for turn-in falls back if the items were lost or sold.
      const last = def.objectives[def.objectives.length - 1];
      if (last.item && this.h.inv.count(last.item) < this.need(last)) {
        s.status = 'active';
        s.stage = def.objectives.length - 1;
        s.progress = this.h.inv.count(last.item);
        this.dirty = true;
        this.h.ctx.events.emit('quest:updated', { id, objective: this.objectiveText(def, s) });
      }
      return;
    }
    if (s.status !== 'active') return;
    const o = def.objectives[s.stage];
    if (!o) return;
    const n = this.need(o);
    let progress = s.progress;
    if (o.item) progress = Math.min(n, this.h.inv.count(o.item));
    else if (o.flag) {
      const v = this.h.ctx.state.flags[o.flag];
      progress = v === true ? n : Math.min(n, Number(v) || 0);
    } else return;
    if (progress !== s.progress) {
      s.progress = progress;
      this.dirty = true;
      if (progress < n) this.h.ctx.events.emit('quest:updated', { id, objective: this.objectiveText(def, s) });
    }
    if (progress >= n) this.advance(id);
  }

  private evaluateAll(kind: 'item' | 'flag'): void {
    // Rewards granted while evaluating can satisfy other quests; queue a further pass instead of recursing.
    if (this.evaluating) {
      this.again.add(kind);
      return;
    }
    this.evaluating = true;
    try {
      let k: 'item' | 'flag' | undefined = kind;
      for (let guard = 0; k && guard < 8; guard++) {
        const qs = this.h.ctx.state.quests;
        for (const def of QUESTS) {
          const s = qs[def.id];
          if (!s || (s.status !== 'active' && s.status !== 'complete')) continue;
          const o = def.objectives[Math.min(s.stage, def.objectives.length - 1)];
          if ((k === 'item' && o.item) || (k === 'flag' && o.flag)) this.evaluate(def.id);
        }
        k = this.again.values().next().value;
        if (k) this.again.delete(k);
      }
    } finally {
      this.evaluating = false;
      this.again.clear();
    }
  }

  onItemsChanged(): void {
    if (this.suspended) {
      this.pendingItems = true;
      return;
    }
    this.evaluateAll('item');
  }

  /** Dialog effects take and give items in one breath; item objectives are re-checked once they are done. */
  suspend(): void {
    this.suspended = true;
  }

  resume(): void {
    this.suspended = false;
    if (this.pendingItems) {
      this.pendingItems = false;
      this.evaluateAll('item');
    }
  }

  onFlag(_name: string): void {
    this.evaluateAll('flag');
    this.dirty = true;
  }

  onKill(e: Ent): void {
    const qs = this.h.ctx.state.quests;
    const region = this.h.ctx.world.regionAt(e.position.x, e.position.z).id;
    for (const def of QUESTS) {
      const s = qs[def.id];
      if (!s || s.status !== 'active') continue;
      const o = def.objectives[s.stage];
      if (!o?.kill || !o.kill.includes(e.kind)) continue;
      if (o.killRegions && !o.killRegions.includes(region)) continue;
      const n = this.need(o);
      s.progress = Math.min(n, s.progress + 1);
      this.dirty = true;
      if (s.progress >= n) this.advance(def.id);
      else this.h.ctx.events.emit('quest:updated', { id: def.id, objective: this.objectiveText(def, s) });
    }
  }

  /** Items that should drop from this kill because a quest wants them. */
  rollDrops(e: Ent, out: string[]): void {
    const region = this.h.ctx.world.regionAt(e.position.x, e.position.z).id;
    for (const d of QUEST_DROPS) {
      if (!this.active(d.quest)) continue;
      if (d.kinds && !d.kinds.includes(e.kind)) continue;
      if (d.regions && !d.regions.includes(region)) continue;
      const carried = this.h.inv.count(d.item) + this.h.world.pendingCount(d.item);
      if (carried >= d.max) continue;
      const key = `dry_${d.quest}`;
      const dry = this.h.num(key);
      if (this.h.rand() < d.chance || (d.pity !== undefined && dry >= d.pity)) {
        out.push(d.item);
        this.h.ctx.state.flags[key] = 0;
      } else {
        this.h.ctx.state.flags[key] = dry + 1;
      }
    }
  }

  private marker(spec: MarkerSpec | undefined): { x: number; z: number } | null {
    if (!spec) return null;
    const h = this.h;
    if (spec.npc) {
      const s = h.ents.npcSlot(spec.npc);
      if (s) return { x: s.x, z: s.z };
    }
    if (spec.boss) {
      const s = h.ents.bossSlot(spec.boss);
      if (s) return { x: s.arenaX, z: s.arenaZ };
    }
    if (spec.slot) {
      const s = h.ents.slotByKey(spec.slot);
      if (s) return { x: s.x, z: s.z };
    }
    if (spec.poi) {
      const ref = spec.region ? REGION_BY_ID[spec.region] : null;
      const pp = h.ctx.actors.player.position;
      const rx = ref ? ref.x : pp.x;
      const rz = ref ? ref.z : pp.z;
      for (const tag of spec.poi) {
        let best: { x: number; z: number } | null = null;
        let bestD = Infinity;
        for (const poi of h.ctx.world.poisByTag(tag)) {
          if (tag === 'lore' && h.flag(`lore_${poi.id}`)) continue;
          const d = Math.hypot(poi.position.x - rx, poi.position.z - rz);
          if (d < bestD) {
            bestD = d;
            best = { x: poi.position.x, z: poi.position.z };
          }
        }
        if (best) return best;
      }
    }
    if (spec.region) {
      const r = REGION_BY_ID[spec.region];
      return { x: r.x, z: r.z };
    }
    return null;
  }

  private rewardText(def: QuestDef): string {
    const parts: string[] = [];
    const r = def.rewards;
    if (r.gold) parts.push(`${r.gold} gold`);
    if (r.xp) parts.push(`${r.xp} xp`);
    if (r.items) for (const [id, qty] of r.items) parts.push(qty > 1 ? `${ITEMS[id]?.name ?? id} ×${qty}` : ITEMS[id]?.name ?? id);
    return parts.join(' · ');
  }

  private build(): void {
    const out: QuestView[] = [];
    const qs = this.h.ctx.state.quests;
    for (const def of QUESTS) {
      const s = qs[def.id];
      if (!s || s.status === 'inactive') continue;
      let spec: MarkerSpec | undefined;
      if (s.status === 'complete') spec = def.turnIn ? { npc: def.turnIn.npc } : undefined;
      else if (s.status === 'active') spec = def.objectives[s.stage]?.marker;
      out.push({
        id: def.id,
        title: def.title,
        giver: def.giver,
        summary: def.summary,
        status: s.status,
        objective: this.objectiveText(def, s),
        marker: s.status === 'turnedIn' ? null : this.marker(spec),
        main: def.main,
        reward: this.rewardText(def),
      });
    }
    const rank = (v: QuestView) => (v.status === 'turnedIn' ? 2 : 0) + (v.main ? 0 : 1);
    out.sort((a, b) => rank(a) - rank(b));
    this.cache = out;
    this.dirty = false;
  }

  views(): QuestView[] {
    if (this.dirty) this.build();
    return this.cache;
  }

  tracked(): QuestView | null {
    const v = this.views();
    for (const q of v) if (q.main && q.status !== 'turnedIn') return q;
    for (const q of v) if (q.status === 'complete') return q;
    for (const q of v) if (q.status === 'active') return q;
    return null;
  }
}
