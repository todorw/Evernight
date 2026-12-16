/**
 * Interactive panels: the dialog box, the shop, and the tabbed pause menu
 * (pack, character, journal, map, spellbook, system).
 */
import type { Attribute, DialogView, EquipSlot, ItemDef, ItemType, MenuTab, QuestView, ShopView } from '../core/contracts';
import { add, capitalize, div, el, esc, fmtInt, fmtTime } from './dom';
import { GLYPH, icon } from './icons';
import { portrait } from './portraits';
import {
  DAMAGE_LABEL, applyResolution, button, controlsElement, itemDef, itemSlot, itemTipHtml, kvHtml, panel, saveSettings, spellDef,
  statRows, typeLabel, type Shared,
} from './shared';

// ───────────────────────────── dialog ─────────────────────────────

export class DialogBox {
  active = false;
  private node: HTMLDivElement;
  private name: HTMLElement;
  private face: HTMLElement;
  private text: HTMLElement;
  private opts: HTMLUListElement;
  private hint: HTMLElement;
  private view: DialogView | null = null;
  private shown = 0;
  private sel = 0;
  private fresh = false;

  constructor(private s: Shared) {
    this.node = div('en-dialog');
    this.name = div('en-nameplate');
    const box = panel('en-dlg-box', false);
    this.face = div('en-portrait');
    const parch = div('en-dlg-parch en-parch');
    this.text = div('en-dlg-text');
    this.opts = el('ul', 'en-dlg-opts');
    this.hint = div('en-dlg-hint');
    add(parch, this.text, this.opts, this.hint);
    add(box, this.face, parch);
    add(this.node, this.name, box);
    this.node.style.display = 'none';
    s.root.appendChild(this.node);
    parch.addEventListener('click', () => this.finishText());

    const ev = s.ctx.events;
    ev.on('dialog:opened', ({ view }) => this.set(view));
    ev.on('dialog:changed', ({ view }) => this.set(view));
    ev.on('dialog:closed', () => this.hide());
  }

  private set(view: DialogView): void {
    this.view = view;
    this.active = true;
    this.fresh = true;
    this.shown = 0;
    this.sel = Math.max(0, view.options.findIndex((o) => !o.disabled));
    this.node.style.display = '';
    this.name.textContent = view.speaker;
    this.face.innerHTML = portrait(view.speakerKind);
    this.opts.innerHTML = '';
    view.options.forEach((o, i) => {
      const li = el('li', o.disabled ? 'dis' : '', `<b>${i + 1}.</b>${esc(o.text)}`);
      li.addEventListener('mouseenter', () => this.select(i));
      li.addEventListener('click', (e) => {
        e.stopPropagation();
        this.choose(i);
      });
      this.opts.appendChild(li);
    });
    this.opts.classList.remove('on');
    this.paint();
    requestAnimationFrame(() => this.node.classList.add('on'));
  }

  private hide(): void {
    this.active = false;
    this.view = null;
    this.node.classList.remove('on');
    this.node.style.display = 'none';
  }

  private get done(): boolean {
    return !!this.view && this.shown >= this.view.text.length;
  }

  private paint(): void {
    const v = this.view;
    if (!v) return;
    const n = Math.floor(this.shown);
    this.text.innerHTML = `${esc(v.text.slice(0, n))}<span class="rest">${esc(v.text.slice(n))}</span>`;
    const done = this.done;
    this.opts.classList.toggle('on', done);
    this.hint.className = `en-dlg-hint${done ? '' : ' more'}`;
    this.hint.textContent = done ? '' : 'Space';
    [...this.opts.children].forEach((li, i) => li.classList.toggle('sel', done && i === this.sel));
  }

  private finishText(): void {
    if (!this.view || this.done) return;
    this.shown = this.view.text.length;
    this.paint();
  }

  private select(i: number): void {
    if (!this.view || this.view.options[i]?.disabled || i === this.sel) return;
    this.sel = i;
    this.s.sound('uiMove');
    this.paint();
  }

  private choose(i: number): void {
    const v = this.view;
    if (!v) return;
    if (!this.done) {
      this.finishText();
      return;
    }
    if (!v.options[i] || v.options[i].disabled) return;
    this.s.sound('uiSelect');
    this.s.ctx.game.chooseDialog(i);
  }

  update(dt: number): void {
    const v = this.view;
    if (!this.active || !v) return;
    if (this.fresh) {
      // the key that opened the dialog is still "pressed" this frame
      this.fresh = false;
      return;
    }
    if (!this.done) {
      this.shown = Math.min(v.text.length, this.shown + dt * 70);
      this.paint();
    }
    const input = this.s.ctx.input;
    const ok = input.keyPressed('Enter') || input.keyPressed('NumpadEnter') || input.keyPressed('Space') || input.keyPressed('KeyE');
    if (!this.done) {
      if (ok) this.finishText();
      return;
    }
    const n = v.options.length;
    const step = (d: number): void => {
      for (let k = 1; k <= n; k++) {
        const i = (this.sel + d * k + n * k) % n;
        if (!v.options[i].disabled) {
          this.select(i);
          return;
        }
      }
    };
    if (input.keyPressed('ArrowDown') || input.keyPressed('KeyS')) step(1);
    if (input.keyPressed('ArrowUp') || input.keyPressed('KeyW')) step(-1);
    for (let i = 0; i < Math.min(9, n); i++) {
      if (input.keyPressed(`Digit${i + 1}`)) {
        this.choose(i);
        return;
      }
    }
    if (ok) this.choose(this.sel);
    else if (input.keyPressed('Escape')) {
      // Esc takes the last option, which is always the way out.
      const last = n - 1;
      if (!v.options[last].disabled) this.choose(last);
    }
  }
}

// ───────────────────────────── shop ─────────────────────────────

export class ShopScreen {
  active = false;
  private node: HTMLDivElement;
  private title: HTMLElement;
  private gold: HTMLElement;
  private buyList: HTMLDivElement;
  private sellList: HTMLDivElement;
  private detail: HTMLDivElement;
  private view: ShopView | null = null;
  private sel: { id: string; mode: 'buy' | 'sell' } | null = null;
  private fresh = false;

  constructor(private s: Shared) {
    this.node = div('en-shop en-hidden');
    const frame = panel('en-shop-frame');
    const head = div('en-shop-head');
    this.title = el('h2');
    const gd = div('gd', `<span>${icon('coin')}</span>`);
    this.gold = el('b');
    gd.appendChild(this.gold);
    add(head, this.title, div('en-sub', 'Click to choose &nbsp;&middot;&nbsp; double-click to trade &nbsp;&middot;&nbsp; Esc to leave'), gd);
    const cols = div('en-shop-cols');
    const mk = (label: string): [HTMLDivElement, HTMLDivElement] => {
      const col = div('en-shop-col');
      const list = div('en-list en-inset en-scroll');
      add(col, div('hd', label), list);
      return [col, list];
    };
    const [bc, bl] = mk('Their Wares');
    const [sc, sl] = mk('Thy Pack');
    this.buyList = bl;
    this.sellList = sl;
    this.detail = div('en-detail en-parch');
    add(cols, bc, sc, this.detail);
    add(frame, head, cols);
    this.node.appendChild(frame);
    s.root.appendChild(this.node);

    s.ctx.events.on('shop:opened', ({ view }) => this.open(view));
    s.ctx.events.on('shop:closed', () => this.hide());
  }

  private open(view: ShopView): void {
    this.view = view;
    this.sel = null;
    this.active = true;
    this.fresh = true;
    this.node.classList.remove('en-hidden');
    this.s.ctx.setMode('menu');
    this.s.sound('uiOpen');
    this.render();
  }

  private hide(): void {
    if (!this.active) return;
    this.active = false;
    this.view = null;
    this.node.classList.add('en-hidden');
    this.s.tip.hide();
    if (this.s.ctx.mode === 'menu') this.s.ctx.setMode('playing');
  }

  close(): void {
    if (!this.active) return;
    this.s.sound('uiBack');
    this.s.ctx.game.closeShop();
    this.hide();
  }

  private trade(id: string, mode: 'buy' | 'sell'): void {
    const game = this.s.ctx.game;
    const ok = mode === 'buy' ? game.buy(id) : game.sell(id);
    this.s.sound(ok ? 'gold' : 'uiBack');
    this.view = game.shop ?? this.view;
    this.render();
  }

  private render(): void {
    const v = this.view;
    const ctx = this.s.ctx;
    if (!v) return;
    const gold = ctx.state.player.gold;
    this.title.textContent = v.merchant;
    this.gold.textContent = fmtInt(gold);

    const row = (def: ItemDef, qty: number, price: number, mode: 'buy' | 'sell', afford: boolean): HTMLDivElement => {
      const li = div(`en-li${this.sel && this.sel.id === def.id && this.sel.mode === mode ? ' sel' : ''}`);
      add(li, itemSlot(def, 1), el('span', `nm c-${def.rarity}`, esc(def.name)), el('span', 'q', qty > 1 ? `×${qty}` : ''), el('span', `pr${afford ? '' : ' no'}`, `${price} g`));
      li.addEventListener('click', () => {
        this.sel = { id: def.id, mode };
        this.s.sound('uiMove');
        this.render();
      });
      li.addEventListener('dblclick', () => this.trade(def.id, mode));
      return li;
    };
    this.buyList.innerHTML = '';
    for (const st of v.stock) {
      if (st.qty <= 0) continue;
      this.buyList.appendChild(row(itemDef(ctx, st.id), st.qty, st.price, 'buy', gold >= st.price));
    }
    if (!this.buyList.children.length) this.buyList.appendChild(div('en-group', 'Nothing left to sell'));
    this.sellList.innerHTML = '';
    for (const e of ctx.state.inventory) {
      const def = itemDef(ctx, e.id);
      if (def.type === 'quest') continue;
      const price = v.sellPrice(e.id);
      if (price <= 0) continue;
      this.sellList.appendChild(row(def, e.qty, price, 'sell', true));
    }
    if (!this.sellList.children.length) this.sellList.appendChild(div('en-group', 'Nothing they want'));

    this.detail.innerHTML = '';
    const sel = this.sel;
    if (!sel) {
      this.detail.appendChild(div('empty', 'Choose a thing to look it over.'));
      return;
    }
    const def = itemDef(ctx, sel.id);
    const price = sel.mode === 'buy' ? (v.stock.find((x) => x.id === sel.id)?.price ?? 0) : v.sellPrice(sel.id);
    const top = div('top');
    add(top, itemSlot(def, 1), div('', `<h3 class="c-${def.rarity}">${esc(def.name)}</h3><div class="ty">${esc(typeLabel(def))}</div>`));
    const acts = div('acts');
    const b = button(sel.mode === 'buy' ? `Buy · ${price} g` : `Sell · ${price} g`, () => this.trade(sel.id, sel.mode));
    if (sel.mode === 'buy' && gold < price) b.classList.add('dis');
    acts.appendChild(b);
    add(this.detail, top, div('en-div'), div('stats', kvHtml(statRows(ctx, def))), div('desc', esc(def.desc)), acts);
  }

  update(): void {
    if (!this.active) return;
    if (this.fresh) {
      this.fresh = false;
      return;
    }
    const input = this.s.ctx.input;
    if (input.keyPressed('Escape') || input.keyPressed('KeyE')) this.close();
    else if (this.sel && (input.keyPressed('Enter') || input.keyPressed('NumpadEnter'))) this.trade(this.sel.id, this.sel.mode);
  }
}

// ───────────────────────────── pause menu ─────────────────────────────

const TABS: { id: MenuTab; label: string; key: string; code: string }[] = [
  { id: 'inventory', label: 'Pack', key: 'I', code: 'KeyI' },
  { id: 'character', label: 'Character', key: 'C', code: 'KeyC' },
  { id: 'quests', label: 'Journal', key: 'J', code: 'KeyJ' },
  { id: 'map', label: 'Map', key: 'M', code: 'KeyM' },
  { id: 'spells', label: 'Spellbook', key: 'K', code: 'KeyK' },
  { id: 'system', label: 'System', key: 'Esc', code: 'Escape' },
];

const FILTERS: [string, ItemType[] | null][] = [
  ['All', null], ['Arms', ['weapon', 'shield']], ['Armour', ['armor', 'trinket']], ['Draughts', ['consumable', 'spell']], ['Sundries', ['quest', 'misc']],
];

const ATTRS: [Attribute, string][] = [
  ['might', 'Weight behind every blow.'],
  ['vigor', 'Health, and the wind to keep fighting.'],
  ['arcana', 'Mana, and the force of thy spells.'],
  ['grace', 'Quick recovery, keen strikes, light feet.'],
];

const SLOT_LABEL: Record<EquipSlot, string> = { weapon: 'Weapon', offhand: 'Off Hand', armor: 'Armour', trinket: 'Trinket' };
const MAP_SPAN = 1240;

export class Menu {
  active = false;
  private node: HTMLDivElement;
  private tabs = new Map<MenuTab, HTMLButtonElement>();
  private pages = new Map<MenuTab, HTMLDivElement>();
  private tab: MenuTab = 'inventory';
  private filter = 0;
  private selItem: string | null = null;
  private selQuest: string | null = null;
  private selSpell: string | null = null;
  private mapCanvas: HTMLCanvasElement | null = null;
  private mapKey = '';
  private fresh = false;

  constructor(private s: Shared) {
    this.node = div('en-menu en-hidden');
    const frame = div('en-menu-frame');
    const tabs = div('en-tabs');
    for (const t of TABS) {
      const b = el('button', 'en-tab', `${t.label}<span class="en-key">${t.key}</span>`);
      b.type = 'button';
      b.addEventListener('click', () => this.show(t.id));
      this.tabs.set(t.id, b);
      tabs.appendChild(b);
    }
    tabs.appendChild(div('en-menu-title', 'Evernight'));
    const body = panel('en-menu-body');
    for (const t of TABS) {
      const p = div('en-page');
      this.pages.set(t.id, p);
      body.appendChild(p);
    }
    add(frame, tabs, body);
    this.node.appendChild(frame);
    s.root.appendChild(this.node);
  }

  open(tab: MenuTab = 'inventory'): void {
    const ctx = this.s.ctx;
    if (ctx.mode !== 'playing' && !this.active) return;
    if (!this.active) {
      this.active = true;
      this.fresh = true;
      this.node.classList.remove('en-hidden');
      ctx.setMode('menu');
      this.s.sound('uiOpen');
    }
    this.show(tab);
  }

  close(): void {
    if (!this.active) return;
    this.active = false;
    this.node.classList.add('en-hidden');
    this.s.tip.hide();
    this.s.sound('uiBack');
    if (this.s.ctx.mode === 'menu') this.s.ctx.setMode('playing');
  }

  private show(tab: MenuTab): void {
    if (this.tab !== tab) this.s.sound('uiMove');
    this.tab = tab;
    for (const t of TABS) {
      this.tabs.get(t.id)!.classList.toggle('sel', t.id === tab);
      this.pages.get(t.id)!.classList.toggle('on', t.id === tab);
    }
    this.s.tip.hide();
    this.render();
  }

  private render(): void {
    const page = this.pages.get(this.tab)!;
    page.innerHTML = '';
    switch (this.tab) {
      case 'inventory':
        this.inventory(page);
        break;
      case 'character':
        this.character(page);
        break;
      case 'quests':
        this.journal(page);
        break;
      case 'map':
        this.map(page);
        break;
      case 'spells':
        this.spellbook(page);
        break;
      case 'system':
        this.system(page);
        break;
    }
  }

  // ── pack ──

  private inventory(page: HTMLElement): void {
    const ctx = this.s.ctx;
    const st = ctx.state;
    const game = ctx.game;
    const equipped = new Set(Object.values(st.equipment).filter((x): x is string => !!x));

    const doll = div('en-col en-doll en-inset en-box');
    doll.appendChild(div('en-h', 'Borne'));
    for (const slot of Object.keys(SLOT_LABEL) as EquipSlot[]) {
      const id = st.equipment[slot];
      const def = id ? itemDef(ctx, id) : null;
      const li = div(`en-li${id && id === this.selItem ? ' sel' : ''}`);
      li.style.width = '100%';
      add(li, itemSlot(def, 1), el('span', 'nm', def ? `<span class="c-${def.rarity}">${esc(def.name)}</span>` : `<i class="en-sub">${SLOT_LABEL[slot]} — empty</i>`));
      if (id) {
        li.addEventListener('click', () => {
          this.selItem = id;
          this.render();
        });
      }
      doll.appendChild(li);
    }
    const p = st.player;
    doll.appendChild(div('en-stats-mini', kvHtml([['Attack', fmtInt(p.attackPower)], ['Spell Power', fmtInt(p.spellPower)], ['Armour', fmtInt(p.armor)], ['Gold', fmtInt(p.gold)]])));

    const mid = div('en-col');
    mid.style.flex = '1';
    const filters = div('en-filters');
    FILTERS.forEach(([label], i) => {
      filters.appendChild(button(label, () => {
        this.filter = i;
        this.render();
      }, `small${i === this.filter ? ' sel' : ''}`));
    });
    const grid = div('en-grid en-inset en-scroll');
    const types = FILTERS[this.filter][1];
    const entries = st.inventory.filter((e) => !types || types.includes(itemDef(ctx, e.id).type));
    if (this.selItem && !st.inventory.some((e) => e.id === this.selItem)) this.selItem = null;
    for (const e of entries) {
      const def = itemDef(ctx, e.id);
      const slot = itemSlot(def, e.qty, { equipped: equipped.has(e.id), clickable: true });
      if (e.id === this.selItem) slot.classList.add('sel');
      slot.style.pointerEvents = 'auto';
      slot.addEventListener('click', () => {
        this.selItem = e.id;
        this.s.sound('uiMove');
        this.render();
      });
      slot.addEventListener('dblclick', () => this.act(e.id, 'primary'));
      this.s.tip.attach(slot, () => itemTipHtml(ctx, def));
      grid.appendChild(slot);
    }
    if (!entries.length) grid.appendChild(div('en-sub', 'Nothing of that kind.'));
    add(mid, filters, grid);

    const detail = div('en-detail en-parch');
    const id = this.selItem;
    if (!id) {
      detail.appendChild(div('empty', 'Thy pack. Choose a thing to look it over.'));
    } else {
      const def = itemDef(ctx, id);
      const top = div('top');
      add(top, itemSlot(def, game.itemCount(id)), div('', `<h3 class="c-${def.rarity}">${esc(def.name)}</h3><div class="ty">${esc(typeLabel(def))}</div>`));
      const acts = div('acts');
      const isEquipped = equipped.has(id);
      if (def.slot) acts.appendChild(button(isEquipped ? 'Unequip' : 'Equip', () => this.act(id, 'primary')));
      else if (def.type === 'consumable' || def.type === 'spell') acts.appendChild(button(def.type === 'spell' ? 'Study' : 'Use', () => this.act(id, 'primary')));
      if (def.type !== 'quest') acts.appendChild(button('Drop', () => this.act(id, 'drop'), 'danger'));
      add(detail, top, div('en-div'), div('stats', kvHtml(statRows(ctx, def))), div('desc', esc(def.desc)), acts);
    }
    add(page, doll, mid, detail);
  }

  private act(id: string, what: 'primary' | 'drop'): void {
    const ctx = this.s.ctx;
    const game = ctx.game;
    const def = itemDef(ctx, id);
    if (what === 'drop') game.dropItem(id);
    else if (def.slot) {
      if (ctx.state.equipment[def.slot] === id) game.unequip(def.slot);
      else game.equip(id);
      this.s.sound('equip');
    } else game.useItem(id);
    this.render();
  }

  // ── character ──

  private character(page: HTMLElement): void {
    const ctx = this.s.ctx;
    const p = ctx.state.player;
    const left = div('en-col en-inset en-box');
    left.style.flex = '1';
    left.appendChild(div('en-h', esc(p.name)));
    left.appendChild(div('en-sub', `Level ${p.level} &nbsp;&middot;&nbsp; ${fmtInt(p.xp)} / ${fmtInt(p.xpNext)} experience &nbsp;&middot;&nbsp; ${fmtTime(ctx.state.playtime)} abroad`));
    if (p.attrPoints > 0) left.appendChild(div('en-pts', `${p.attrPoints} point${p.attrPoints > 1 ? 's' : ''} to spend`));
    for (const [attr, desc] of ATTRS) {
      const row = div('en-attr');
      add(row, div('nm', capitalize(attr)), div('val', String(p.attrs[attr])), div('ds', desc));
      const b = button('+', () => {
        if (ctx.game.spendAttrPoint(attr)) this.s.sound('uiSelect');
        this.render();
      });
      if (p.attrPoints <= 0) b.classList.add('dis');
      row.appendChild(b);
      left.appendChild(row);
    }
    const right = div('en-read en-parch');
    right.style.flex = '1';
    right.appendChild(el('h2', '', 'Standing'));
    const eq = ctx.state.equipment;
    const name = (id: string | null): string => (id ? itemDef(ctx, id).name : '—');
    right.appendChild(div('stats', kvHtml([
      ['Health', `${fmtInt(p.hp)} / ${fmtInt(p.maxHp)}`],
      ['Mana', `${fmtInt(p.mp)} / ${fmtInt(p.maxMp)}`],
      ['Stamina', `${fmtInt(p.stamina)} / ${fmtInt(p.maxStamina)}`],
      ['Attack Power', fmtInt(p.attackPower)],
      ['Spell Power', fmtInt(p.spellPower)],
      ['Armour', fmtInt(p.armor)],
      ['Gold', fmtInt(p.gold)],
      ['Weapon', name(eq.weapon)],
      ['Off Hand', name(eq.offhand)],
      ['Armour Worn', name(eq.armor)],
      ['Trinket', name(eq.trinket)],
      ['Regions Found', `${ctx.state.discoveredRegions.length} of ${ctx.world.regions.length}`],
    ])));
    add(page, left, right);
  }

  // ── journal ──

  private journal(page: HTMLElement): void {
    const quests = this.s.ctx.game.questViews();
    const list = div('en-list en-inset en-scroll');
    const read = div('en-read en-parch');
    if (!this.selQuest || !quests.some((q) => q.id === this.selQuest)) this.selQuest = quests.find((q) => q.status !== 'turnedIn')?.id ?? quests[0]?.id ?? null;
    const group = (label: string, items: QuestView[]): void => {
      if (!items.length) return;
      list.appendChild(div('en-group', label));
      for (const q of items) {
        const li = div(`en-li${q.id === this.selQuest ? ' sel' : ''}${q.status === 'turnedIn' ? ' done' : ''}`);
        add(li, el('span', 'gl', q.main ? GLYPH.star : ''), el('span', 'nm', esc(q.title)));
        if (q.status === 'complete') li.appendChild(el('span', 'tag', 'Return'));
        li.addEventListener('click', () => {
          this.selQuest = q.id;
          this.s.sound('uiMove');
          this.render();
        });
        list.appendChild(li);
      }
    };
    group('Underway', quests.filter((q) => q.status === 'active' || q.status === 'complete'));
    group('Done', quests.filter((q) => q.status === 'turnedIn'));
    const q = quests.find((x) => x.id === this.selQuest);
    if (!q) read.appendChild(div('sum', 'Nothing is written here yet.'));
    else {
      add(
        read,
        el('h2', '', esc(q.title)),
        div('gv', `<b>Given by</b> ${esc(q.giver)}${q.main ? ' &nbsp;&middot;&nbsp; <b>The main road</b>' : ''}`),
        div('obj', esc(q.objective)),
        div('sum', esc(q.summary)),
        div('rw', q.reward ? `<b>Reward</b> ${esc(q.reward)}` : ''),
      );
    }
    add(page, list, read);
  }

  // ── map ──

  private drawMap(): HTMLCanvasElement {
    const ctx = this.s.ctx;
    const world = ctx.world;
    // the open moor between the named places is never a secret
    const known = new Set([...ctx.state.discoveredRegions, 'coast']);
    const key = [...known].sort().join(',');
    if (this.mapCanvas && key === this.mapKey) return this.mapCanvas;
    const N = 256;
    const cv = this.mapCanvas ?? document.createElement('canvas');
    cv.width = cv.height = N;
    const g = cv.getContext('2d')!;
    const img = g.createImageData(N, N);
    const d = img.data;
    const half = MAP_SPAN / 2;
    for (let j = 0; j < N; j++) {
      const z = -half + ((j + 0.5) / N) * MAP_SPAN;
      for (let i = 0; i < N; i++) {
        const x = -half + ((i + 0.5) / N) * MAP_SPAN;
        const h = world.heightAt(x, z);
        const o = (j * N + i) * 4;
        const grain = ((i * 7 + j * 13) % 5) * 2;
        if (h < world.seaLevel + 0.1) {
          d[o] = 122 + grain;
          d[o + 1] = 132 + grain;
          d[o + 2] = 124 + grain;
        } else if (!known.has(world.regionAt(x, z).id)) {
          d[o] = 150 + grain;
          d[o + 1] = 128 + grain;
          d[o + 2] = 90 + grain;
        } else {
          // parchment relief lit from the north-west
          const s = (world.heightAt(x + 5, z + 5) - world.heightAt(x - 5, z - 5)) * 6;
          const k = Math.max(-60, Math.min(50, -s)) + Math.min(40, h * 0.9);
          d[o] = Math.max(60, Math.min(250, 196 + k + grain));
          d[o + 1] = Math.max(48, Math.min(236, 172 + k + grain));
          d[o + 2] = Math.max(30, Math.min(190, 118 + k * 0.8 + grain));
        }
        d[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    g.textAlign = 'center';
    for (const r of world.regions) {
      if (!r.radius) continue;
      const px = ((r.x + half) / MAP_SPAN) * N;
      const py = ((r.z + half) / MAP_SPAN) * N;
      const label = known.has(r.id) ? r.name.replace(/^The /, '').toUpperCase() : '?';
      g.font = `${known.has(r.id) ? 'bold 8px' : 'italic 12px'} Georgia, serif`;
      g.fillStyle = 'rgba(250,235,200,.75)';
      g.fillText(label, px + 0.6, py - 9.4);
      g.fillStyle = known.has(r.id) ? '#4a1408' : '#6a5438';
      g.fillText(label, px, py - 10);
    }
    this.mapCanvas = cv;
    this.mapKey = key;
    return cv;
  }

  private map(page: HTMLElement): void {
    const ctx = this.s.ctx;
    const wrap = div('en-mapwrap');
    wrap.appendChild(this.drawMap());
    const half = MAP_SPAN / 2;
    const mark = (cls: string, svg: string, x: number, z: number, rot = 0): void => {
      const m = div(`en-mk ${cls}`, svg);
      m.style.left = `${((x + half) / MAP_SPAN) * 100}%`;
      m.style.top = `${((z + half) / MAP_SPAN) * 100}%`;
      if (rot) m.style.transform = `rotate(${rot}rad)`;
      wrap.appendChild(m);
    };
    const known = new Set(ctx.state.discoveredRegions);
    for (const poi of ctx.world.poisByTag('shrine')) {
      if (!known.has(poi.region)) continue;
      mark(`shr${poi.id === ctx.state.checkpoint ? ' cur' : ''}`, GLYPH.shrine, poi.position.x, poi.position.z);
    }
    const tracked = ctx.game.trackedQuest();
    if (tracked?.marker) mark('qm', GLYPH.quest, tracked.marker.x, tracked.marker.z);
    const pl = ctx.actors.player;
    mark('me', GLYPH.arrow, pl.position.x, pl.position.z, -pl.yaw);

    const legend = div('en-maplegend en-parch en-scroll');
    legend.appendChild(el('h2', 'en-h', 'The Isle of Vael'));
    add(
      legend,
      div('row', `<span>${GLYPH.arrow}</span>Thyself`),
      div('row', `<span>${GLYPH.quest}</span>${tracked ? esc(tracked.title) : 'No road is marked'}`),
      div('row', `<span>${GLYPH.shrine}</span>Wayshrines`),
      div('en-div'),
    );
    const here = ctx.world.currentRegion.id;
    for (const r of ctx.world.regions) {
      if (!r.radius) continue;
      const k = known.has(r.id);
      legend.appendChild(div(`reg${k ? '' : ' unk'}${r.id === here ? ' here' : ''}`, k ? `<b>${esc(r.name)}</b><i>${esc(r.subtitle)}</i>` : 'Unknown country'));
    }
    add(page, wrap, legend);
  }

  // ── spellbook ──

  private spellbook(page: HTMLElement): void {
    const ctx = this.s.ctx;
    const st = ctx.state;
    const list = div('en-list en-inset en-scroll');
    const read = div('en-read en-parch');
    if (!this.selSpell || !st.spells.includes(this.selSpell)) this.selSpell = st.selectedSpell ?? st.spells[0] ?? null;
    for (const id of st.spells) {
      const sp = spellDef(ctx, id);
      const li = div(`en-li${id === this.selSpell ? ' sel' : ''}`);
      const slot = div('en-slot', icon(sp.icon));
      add(li, slot, el('span', 'nm', esc(sp.name)));
      if (id === st.selectedSpell) li.appendChild(el('span', 'tag', 'Readied'));
      li.addEventListener('click', () => {
        this.selSpell = id;
        ctx.game.selectSpell(id);
        this.s.sound('uiSelect');
        this.render();
      });
      list.appendChild(li);
    }
    if (!st.spells.length) list.appendChild(div('en-group', 'No spells known'));
    const sp = this.selSpell ? spellDef(ctx, this.selSpell) : null;
    if (!sp) read.appendChild(div('sum', 'Tomes teach spells. Wizards and witches sell them; old chests hide them.'));
    else {
      add(
        read,
        el('h2', '', esc(sp.name)),
        div('obj', `Costs ${sp.mpCost} mana &nbsp;&middot;&nbsp; ${sp.cooldown}s between castings &nbsp;&middot;&nbsp; ${DAMAGE_LABEL[sp.damageType] ?? ''}`),
        div('sum', esc(sp.desc)),
        div('rw', 'Click a spell to ready it. <b>R</b> casts &nbsp;&middot;&nbsp; <b>Q</b> readies the next.'),
      );
    }
    add(page, list, read);
  }

  // ── system ──

  private system(page: HTMLElement): void {
    const ctx = this.s.ctx;
    const settings = this.s.settings;
    const sys = div('en-col en-sys en-inset');
    add(
      sys,
      button('Resume', () => this.close()),
      button('Save', () => {
        ctx.game.save();
        this.s.sound('uiSelect');
      }),
      button('Quit to Title', () => {
        ctx.game.save();
        location.reload();
      }, 'danger'),
      div('en-sub', 'The game also saves itself whenever thou restest at a wayshrine.'),
    );

    const opt = div('en-col en-opt en-inset');
    opt.appendChild(div('en-h', 'Settings'));
    const apply = (): void => {
      ctx.audio.setVolumes({ master: settings.master, music: settings.music, sfx: settings.sfx });
      saveSettings(settings);
    };
    for (const key of ['master', 'music', 'sfx'] as const) {
      const row = div('en-optrow');
      const range = el('input', 'en-range');
      range.type = 'range';
      range.min = '0';
      range.max = '100';
      range.value = String(Math.round(settings[key] * 100));
      const out = el('output', '', range.value);
      range.addEventListener('input', () => {
        settings[key] = Number(range.value) / 100;
        out.textContent = range.value;
        apply();
      });
      add(row, el('label', '', key === 'sfx' ? 'Sounds' : capitalize(key)), range, out);
      opt.appendChild(row);
    }
    const resRow = div('en-optrow');
    const seg = div('en-seg');
    for (const [label, res] of [['360', 360], ['540', 540], ['720', 720], ['Full', 0]] as [string, number][]) {
      seg.appendChild(button(label, () => {
        settings.resolution = res;
        applyResolution(ctx, res);
        saveSettings(settings);
        this.render();
      }, `small${settings.resolution === res ? ' sel' : ''}`));
    }
    add(resRow, el('label', '', 'Sharpness'), seg);
    add(opt, resRow, div('en-sub', 'Lower is crunchier and faster. 540 is how it was meant to be seen.'));

    const controls = div('en-controls en-parch en-scroll');
    add(controls, el('h2', 'en-h', 'Controls'), controlsElement());
    add(page, sys, opt, controls);
  }

  update(): void {
    const ctx = this.s.ctx;
    const input = ctx.input;
    if (!this.active) {
      if (ctx.mode !== 'playing') return;
      for (const t of TABS) {
        if (input.keyPressed(t.code)) {
          this.open(t.id);
          return;
        }
      }
      return;
    }
    if (this.fresh) {
      this.fresh = false;
      return;
    }
    if (input.keyPressed('Escape')) {
      this.close();
      return;
    }
    for (const t of TABS) {
      if (t.code !== 'Escape' && input.keyPressed(t.code)) {
        if (t.id === this.tab) this.close();
        else this.show(t.id);
        return;
      }
    }
  }
}
