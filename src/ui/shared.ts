/**
 * Things every UI widget needs: the shared handle bundle, persisted settings,
 * the floating tooltip, item/spell presentation helpers, the controls sheet.
 */
import type { DamageType, GameContext, ItemDef, Rarity, SfxName, SpellDef } from '../core/contracts';
import { add, div, el, esc } from './dom';
import { cornerSvg, icon } from './icons';

// ───────── settings ─────────

export interface Settings {
  master: number;
  music: number;
  sfx: number;
  /** Vertical render resolution; 0 = native. */
  resolution: number;
}

const SETTINGS_KEY = 'evernight.settings.v1';
const DEFAULTS: Settings = { master: 0.8, music: 0.65, sfx: 0.85, resolution: 540 };

export function loadSettings(): { settings: Settings; stored: boolean } {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<Settings>;
      const num = (v: unknown, d: number, lo: number, hi: number) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
      return {
        stored: true,
        settings: {
          master: num(p.master, DEFAULTS.master, 0, 1),
          music: num(p.music, DEFAULTS.music, 0, 1),
          sfx: num(p.sfx, DEFAULTS.sfx, 0, 1),
          resolution: num(p.resolution, DEFAULTS.resolution, 0, 4320),
        },
      };
    }
  } catch {
    /* private mode / corrupt entry — fall through to defaults */
  }
  return { stored: false, settings: { ...DEFAULTS } };
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable */
  }
}

export function applyResolution(ctx: GameContext, res: number): void {
  try {
    ctx.art.pipeline.setResolution(res > 0 ? res : Math.max(360, window.innerHeight));
  } catch (err) {
    console.warn('[ui] setResolution failed', err);
  }
}

// ───────── shared bundle ─────────

export interface Shared {
  ctx: GameContext;
  /** The .en-ui element everything lives in. */
  root: HTMLElement;
  sound(name: SfxName): void;
  tip: Tooltip;
  settings: Settings;
}

/** A stone panel with the bevelled frame and four corner flourishes. */
export function panel(cls = '', flourish = true): HTMLDivElement {
  const p = div(`en-panel ${cls}`.trim());
  if (flourish) {
    const svg = cornerSvg();
    for (const c of ['tl', 'tr', 'bl', 'br']) p.appendChild(div(`en-corner ${c}`, svg));
  }
  return p;
}

export function button(label: string, onClick: () => void, cls = ''): HTMLButtonElement {
  const b = el('button', `en-btn ${cls}`.trim(), label);
  b.type = 'button';
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });
  return b;
}

// ───────── tooltip ─────────

export class Tooltip {
  private node: HTMLDivElement;
  private shown = false;

  constructor(root: HTMLElement) {
    this.node = div('en-tip en-parch');
    root.appendChild(this.node);
  }

  show(html: string, clientX: number, clientY: number): void {
    this.node.innerHTML = html;
    if (!this.shown) {
      this.shown = true;
      this.node.classList.add('on');
    }
    this.move(clientX, clientY);
  }

  move(clientX: number, clientY: number): void {
    if (!this.shown) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const r = this.node.getBoundingClientRect();
    let x = clientX + 18;
    let y = clientY + 18;
    if (x + r.width > w - 6) x = clientX - r.width - 12;
    if (y + r.height > h - 6) y = Math.max(6, h - r.height - 6);
    this.node.style.transform = `translate(${Math.round(Math.max(6, x))}px,${Math.round(y)}px)`;
  }

  hide(): void {
    if (!this.shown) return;
    this.shown = false;
    this.node.classList.remove('on');
  }

  /** Wires hover handlers on a node; html is evaluated lazily on enter. */
  attach(target: HTMLElement, html: () => string | null): void {
    target.addEventListener('mouseenter', (e) => {
      const h = html();
      if (h) this.show(h, e.clientX, e.clientY);
    });
    target.addEventListener('mousemove', (e) => this.move(e.clientX, e.clientY));
    target.addEventListener('mouseleave', () => this.hide());
  }
}

// ───────── items & spells ─────────

const UNKNOWN_ITEM: ItemDef = { id: '?', name: 'Unknown Thing', type: 'misc', rarity: 'common', desc: 'Its purpose is lost to time.', value: 0, icon: '' };

export function itemDef(ctx: GameContext, id: string): ItemDef {
  const d = ctx.game?.items?.[id];
  if (d) return d;
  return { ...UNKNOWN_ITEM, id, name: prettyId(id) };
}

export function spellDef(ctx: GameContext, id: string): SpellDef {
  const d = ctx.game?.spells?.[id];
  if (d) return d;
  return { id, name: prettyId(id), desc: '', icon: '', mpCost: 0, cooldown: 0, damageType: 'physical' };
}

function prettyId(id: string): string {
  return id
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export const RARITY_LABEL: Record<Rarity, string> = { common: 'Common', fine: 'Fine', rare: 'Rare', relic: 'Relic' };

const TYPE_LABEL: Record<ItemDef['type'], string> = {
  weapon: 'Weapon', shield: 'Shield', armor: 'Armour', trinket: 'Trinket', consumable: 'Consumable', spell: 'Spell Scroll', quest: 'Quest Item', misc: 'Sundry',
};

export const DAMAGE_LABEL: Record<DamageType, string> = {
  physical: 'Physical', fire: 'Fire', frost: 'Frost', lightning: 'Lightning', shadow: 'Shadow', holy: 'Holy',
};

const BONUS_LABEL: Record<string, string> = {
  might: 'Might', vigor: 'Vigor', arcana: 'Arcana', grace: 'Grace', maxHp: 'Health', maxMp: 'Mana', maxStamina: 'Stamina',
};

export function typeLabel(def: ItemDef): string {
  return `${RARITY_LABEL[def.rarity] ?? 'Common'} ${TYPE_LABEL[def.type] ?? 'Item'}`;
}

/** Stat rows for the detail pane / tooltip. */
export function statRows(ctx: GameContext, def: ItemDef): [string, string][] {
  const rows: [string, string][] = [];
  if (def.damage) rows.push(['Damage', `${def.damage}${def.damageType && def.damageType !== 'physical' ? ` ${DAMAGE_LABEL[def.damageType]}` : ''}`]);
  if (def.armor) rows.push(['Armour', `+${def.armor}`]);
  if (def.bonus) {
    for (const k of Object.keys(def.bonus)) {
      const v = (def.bonus as Record<string, number | undefined>)[k];
      if (v) rows.push([BONUS_LABEL[k] ?? k, `${v > 0 ? '+' : ''}${v}`]);
    }
  }
  if (def.heal) rows.push(['Restores Health', `${def.heal}`]);
  if (def.restoreMp) rows.push(['Restores Mana', `${def.restoreMp}`]);
  if (def.spellId) rows.push(['Teaches', spellDef(ctx, def.spellId).name]);
  if (def.value > 0) rows.push(['Worth', `${def.value} gold`]);
  return rows;
}

export function kvHtml(rows: [string, string][]): string {
  let s = '';
  for (const [k, v] of rows) s += `<div class="en-kv"><span>${esc(k)}</span><b>${esc(v)}</b></div>`;
  return s;
}

export function itemTipHtml(ctx: GameContext, def: ItemDef, extra?: string): string {
  return (
    `<h5 class="c-${def.rarity}">${esc(def.name)}</h5><div class="ty">${esc(typeLabel(def))}</div>` +
    kvHtml(statRows(ctx, def)) +
    (def.desc ? `<div class="desc">${esc(def.desc)}</div>` : '') +
    (extra ? `<div class="en-div"></div>${extra}` : '')
  );
}

/** An item slot element. */
export function itemSlot(def: ItemDef | null, qty = 1, opts?: { equipped?: boolean; clickable?: boolean }): HTMLDivElement {
  const s = div('en-slot');
  fillSlot(s, def, qty, opts);
  return s;
}

export function fillSlot(s: HTMLElement, def: ItemDef | null, qty = 1, opts?: { equipped?: boolean; clickable?: boolean }): void {
  let cls = 'en-slot';
  let html = '';
  if (def) {
    cls += ` r-${def.rarity}`;
    html = icon(def.icon);
    if (qty > 1) html += `<span class="cnt">${qty}</span>`;
    if (opts?.equipped) html += `<span class="eq">E</span>`;
  }
  if (opts?.clickable) cls += ' click';
  s.className = cls;
  s.innerHTML = html;
}

// ───────── controls sheet ─────────

const CONTROLS: [string[], string][] = [
  [['W', 'A', 'S', 'D'], 'Walk'],
  [['Mouse'], 'Look about'],
  [['Shift'], 'Sprint'],
  [['Space'], 'Leap'],
  [['Ctrl', 'Alt'], 'Roll aside'],
  [['Left Click'], 'Strike'],
  [['Hold Click', 'F'], 'Heavy blow'],
  [['Right Click'], 'Raise guard'],
  [['R'], 'Cast the readied spell'],
  [['Q'], 'Ready the next spell'],
  [['Tab', 'Middle Click'], 'Fix thy gaze upon a foe'],
  [['E'], 'Speak, open, take, rest'],
  [['1', '2', '3', '4'], 'Draught, tonic, victuals, sundry'],
  [['I'], 'Pack'],
  [['C'], 'Character'],
  [['J'], 'Journal'],
  [['M'], 'Map'],
  [['K'], 'Spellbook'],
  [['Esc'], 'Pause'],
];

export function controlsElement(): HTMLElement {
  const dl = el('dl', 'en-ctl');
  for (const [keys, what] of CONTROLS) {
    const dt = el('dt');
    dt.innerHTML = keys.map((k) => `<span class="en-key">${esc(k)}</span>`).join('');
    add(dl, dt, el('dd', '', esc(what)));
  }
  return dl;
}
