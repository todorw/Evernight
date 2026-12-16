/** Dialog and shop runtime. */
import * as THREE from 'three';
import type { ActorKind, DialogView, ShopView } from '../core/contracts';
import { DIALOGS } from './data/dialogs';
import type { DA, DNode, DOption, DQ, DTree } from './data/dialogs';
import { ITEMS } from './data/items';
import { SHOPS } from './data/npcs';
import type { Ent, Hub } from './hub';
import { warnOnce } from './hub';

export class Dialogs {
  private tree: DTree | null = null;
  private node: DNode | null = null;
  private visible: DOption[] = [];
  private speaker: Ent | null = null;
  private speakerName = '';
  private speakerKind: ActorKind = 'villager';
  private pendingShop: string | null = null;
  private seed = 0;
  private focus = new THREE.Vector3();
  /** Remaining stock per shop for this session. */
  private stock: Record<string, Record<string, number>> = {};
  private shopId: string | null = null;

  private q: DQ;
  private a: DA;

  constructor(private h: Hub) {
    const self = this;
    this.q = {
      flag: (n) => h.flag(n),
      num: (n) => h.num(n),
      has: (item, n = 1) => h.inv.count(item) >= n,
      count: (item) => h.inv.count(item),
      notStarted: (id) => h.quests.notStarted(id),
      active: (id) => h.quests.active(id),
      at: (id, stage) => h.quests.at(id, stage),
      ready: (id) => h.quests.ready(id),
      done: (id) => h.quests.done(id),
      attr: (a) => h.stats.attr(a),
      get level() {
        return h.ctx.state.player.level;
      },
      get gold() {
        return h.ctx.state.player.gold;
      },
      get seed() {
        return self.seed;
      },
      get loreStones() {
        return h.quests.loreStones;
      },
    };
    this.a = {
      start: (id) => h.quests.start(id),
      advance: (id) => h.quests.advance(id),
      turnIn: (id) => h.quests.turnIn(id),
      give: (item, n = 1) => h.inv.add(item, n),
      take: (item, n = 1) => {
        h.inv.remove(item, Math.min(n, h.inv.count(item)));
      },
      gold: (n) => h.stats.addGold(n),
      xp: (n) => h.stats.gainXp(n),
      flag: (name, value = true) => h.setFlag(name, value),
      heal: () => {
        h.stats.restoreAll();
        h.sfx('castHeal', undefined, 0.7);
        h.ring(h.ctx.actors.player.position, 0x9affa0, 2.2, 0.8);
      },
      shop: (id) => {
        this.pendingShop = id;
      },
      toast: (text) => h.toast(text, 'info'),
    };
  }

  reset(): void {
    this.stock = {};
    this.endDialog(false);
    this.shopId = null;
    this.h.api.shop = null;
  }

  get query(): DQ {
    return this.q;
  }

  // ───────────────────────── dialog ─────────────────────────

  open(e: Ent): void {
    const id = e.npc?.dialog;
    const tree = id ? DIALOGS[id] : undefined;
    if (!tree) {
      warnOnce(`no dialog tree "${id}"`);
      return;
    }
    this.speaker = e;
    e.talking = true;
    this.seed = e.seed;
    this.focus.copy(e.position);
    this.focus.y += e.model.height * 0.88;
    this.begin(tree, e.name, e.kind);
  }

  /** A carved stone, read as a one-node dialog. */
  openText(title: string, text: string, at: THREE.Vector3): void {
    const tree: DTree = { entry: () => 'only', nodes: { only: { text, options: [{ text: 'Step away.' }] } } };
    this.speaker = null;
    this.focus.copy(at);
    this.begin(tree, title, 'monk');
  }

  private begin(tree: DTree, name: string, kind: ActorKind): void {
    const h = this.h;
    this.tree = tree;
    this.speakerName = name;
    this.speakerKind = kind;
    this.pendingShop = null;
    if (!this.goto(tree.entry(this.q))) {
      this.endDialog(false);
      return;
    }
    h.ctx.setMode('dialog');
    try {
      h.ctx.actors.player.setFocus(this.focus);
    } catch {
      /* camera focus is cosmetic */
    }
    h.sfx('talk');
    if (h.api.dialog) h.ctx.events.emit('dialog:opened', { view: h.api.dialog });
  }

  private goto(nodeId: string): boolean {
    const node = this.tree?.nodes[nodeId];
    if (!node) {
      warnOnce(`dialog node "${nodeId}" missing`);
      return false;
    }
    this.node = node;
    this.h.api.dialog = this.buildView(node);
    return true;
  }

  private buildView(node: DNode): DialogView {
    const q = this.q;
    const opts = (node.options ?? []).filter((o) => !o.when || o.when(q));
    if (opts.length === 0) opts.push({ text: 'Farewell.' });
    this.visible = opts;
    return {
      speaker: this.speakerName,
      speakerKind: this.speakerKind,
      text: typeof node.text === 'function' ? node.text(q) : node.text,
      options: opts.map((o) => ({ text: o.text, disabled: o.enabled ? !o.enabled(q) : false })),
    };
  }

  choose(index: number): void {
    const h = this.h;
    if (!this.node || !h.api.dialog) return;
    const opt = this.visible[index];
    if (!opt) return;
    if (opt.enabled && !opt.enabled(this.q)) {
      h.sfx('uiBack');
      return;
    }
    h.sfx('uiSelect');
    if (opt.do) {
      h.quests.suspend();
      try {
        opt.do(this.a, this.q);
      } finally {
        h.quests.resume();
      }
    }
    if (this.pendingShop) {
      const shop = this.pendingShop;
      const name = this.speakerName;
      this.endDialog(true);
      this.openShop(shop, name);
      return;
    }
    if (opt.to && this.goto(opt.to)) {
      if (h.api.dialog) h.ctx.events.emit('dialog:changed', { view: h.api.dialog });
      h.sfx('talk', undefined, 0.6);
      return;
    }
    this.endDialog(true);
  }

  private endDialog(emit: boolean): void {
    const h = this.h;
    const was = h.api.dialog !== null;
    if (this.speaker) this.speaker.talking = false;
    this.speaker = null;
    this.tree = null;
    this.node = null;
    this.visible = [];
    this.pendingShop = null;
    h.api.dialog = null;
    if (!was) return;
    try {
      h.ctx.actors.player.setFocus(null);
    } catch {
      /* cosmetic */
    }
    if (emit) {
      if (h.ctx.mode === 'dialog') h.ctx.setMode('playing');
      h.ctx.events.emit('dialog:closed', {});
    }
  }

  /** Force-close (death, load). */
  close(): void {
    this.endDialog(true);
  }

  // ───────────────────────── shop ─────────────────────────

  private price(id: string, markup: number): number {
    return Math.max(1, Math.round((ITEMS[id]?.value ?? 1) * markup));
  }

  private buildShop(id: string, merchant: string): ShopView | null {
    const def = SHOPS[id];
    if (!def) return null;
    const st = (this.stock[id] ??= Object.fromEntries(def.stock.map((s) => [s.id, s.qty])));
    const h = this.h;
    return {
      merchant,
      stock: def.stock
        .filter((s) => ITEMS[s.id] && (!s.flag || h.flag(s.flag)))
        .map((s) => ({ id: s.id, price: this.price(s.id, def.markup), qty: st[s.id] ?? 0 })),
      sellPrice: (item: string) => {
        const it = ITEMS[item];
        if (!it || it.type === 'quest') return 0;
        return Math.max(it.value > 0 ? 1 : 0, Math.floor(it.value * 0.4));
      },
    };
  }

  openShop(id: string, merchant: string): void {
    const view = this.buildShop(id, merchant);
    if (!view) {
      warnOnce(`no shop "${id}"`);
      return;
    }
    this.shopId = id;
    this.h.api.shop = view;
    this.h.sfx('uiOpen');
    this.h.ctx.events.emit('shop:opened', { view });
  }

  buy(id: string): boolean {
    const h = this.h;
    const view = h.api.shop;
    if (!view || !this.shopId) return false;
    const row = view.stock.find((s) => s.id === id);
    const p = h.ctx.state.player;
    if (!row || row.qty <= 0) return false;
    if (p.gold < row.price) {
      h.toast('You have not the gold.', 'warn');
      h.sfx('uiBack');
      return false;
    }
    row.qty -= 1;
    const st = this.stock[this.shopId];
    if (st) st[id] = row.qty;
    h.stats.addGold(-row.price);
    h.inv.add(id, 1, true);
    h.sfx('gold');
    return true;
  }

  sell(id: string): boolean {
    const h = this.h;
    const view = h.api.shop;
    if (!view) return false;
    const price = view.sellPrice(id);
    if (price <= 0 || h.inv.count(id) <= 0) {
      h.sfx('uiBack');
      return false;
    }
    if (!h.inv.remove(id, 1)) return false;
    h.stats.addGold(price);
    h.sfx('gold');
    return true;
  }

  closeShop(): void {
    const h = this.h;
    if (!h.api.shop) return;
    h.api.shop = null;
    this.shopId = null;
    h.sfx('uiBack');
    h.ctx.events.emit('shop:closed', {});
  }
}
