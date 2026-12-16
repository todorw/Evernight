/**
 * In-play HUD: vitals, compass, quest tracker, interaction prompt, spell and
 * quick slots, boss bar, low-health vignette. Built once; per-frame work is
 * limited to transforms and text that actually changed.
 */
import type { GameContext, PointOfInterest, QuestView } from '../core/contracts';
import { add, div, el, Fill, Flag, Text } from './dom';
import { GLYPH, icon } from './icons';
import { itemDef, spellDef, type Shared } from './shared';

/** rem per compass degree (34rem strip shows 170°). */
const K = 0.2;
const RAD2DEG = 180 / Math.PI;
const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const MAX_SHRINE_TICKS = 4;
const SHRINE_RANGE = 240;

const FOODISH = new Set(['apple', 'food', 'bread', 'meat', 'cheese']);

/**
 * Which inventory item each quick slot (keys 1–4) resolves to:
 * 1 health draught · 2 mana tonic · 3 food · 4 any other consumable.
 */
export function resolveQuickSlots(ctx: GameContext, out: (string | null)[]): (string | null)[] {
  out[0] = out[1] = out[2] = out[3] = null;
  const inv = ctx.state?.inventory;
  const items = ctx.game?.items;
  if (!inv || !items) return out;
  for (let i = 0; i < inv.length; i++) {
    const e = inv[i];
    if (e.qty <= 0) continue;
    const d = items[e.id];
    if (!d || d.type !== 'consumable') continue;
    const heal = d.heal ?? 0;
    const mp = d.restoreMp ?? 0;
    let slot: number;
    if (FOODISH.has(d.icon)) slot = 2;
    else if (heal > 0 && heal >= mp) slot = 0;
    else if (mp > 0) slot = 1;
    else slot = 3;
    if (out[slot] === null) out[slot] = e.id;
    // A second kind of potion/food spills into the "other" slot.
    else if (slot !== 3 && out[3] === null && out[slot] !== e.id) out[3] = e.id;
  }
  return out;
}

const QUICK_GHOST = ['potion', 'potionBlue', 'apple', 'scroll'];

interface QuickSlot {
  node: HTMLDivElement;
  ico: HTMLSpanElement;
  cnt: Text;
  empty: Flag;
  id: string | null;
}

export class Hud {
  readonly root: HTMLDivElement;
  private ctx: GameContext;
  private off: Flag;

  // vitals
  private hpFill: Fill;
  private hpGhost: Fill;
  private mpFill: Fill;
  private stFill: Fill;
  private xpFill: Fill;
  private hpText: Text;
  private mpText: Text;
  private lvlText: Text;
  private goldText: Text;
  private ptsFlag: Flag;
  private lastHp = -1;
  private lastMaxHp = -1;
  private lastMp = -1;
  private lastMaxMp = -1;
  private lastLevel = -1;
  private lastGold = -1;

  // low health
  private lowEl: HTMLDivElement;
  private lowFlag: Flag;
  private lastLow = -1;

  // compass
  private strip: HTMLDivElement;
  private lastBearing = -999;
  private questMk: HTMLDivElement;
  private questMkOn: Flag;
  private questMkX = 999;
  private shrineMk: HTMLDivElement[] = [];
  private shrineOn: Flag[] = [];
  private shrineX: number[] = [];
  private shrines: PointOfInterest[] = [];
  private nearShrines: PointOfInterest[] = [];
  private shrineTimer = 0;
  private shrineListTimer = 0;
  private distText: Text;
  private distOn: Flag;

  // tracker
  private tracker: HTMLDivElement;
  private trackerOn: Flag;
  private trTitle: Text;
  private trObj: Text;
  private quest: QuestView | null = null;
  private questTimer = 0;

  // prompt
  private promptOn: Flag;
  private prVerb: Text;
  private prLabel: Text;
  private promptTimer = 0;

  // hotbar
  private spellSlot: HTMLDivElement;
  private spellIco: HTMLSpanElement;
  private spellCd: HTMLDivElement;
  private spellCost: Text;
  private spellSecs: Text;
  private spellName: Text;
  private spellNoMana: Flag;
  private spellEmpty: Flag;
  private spellId: string | null | undefined = undefined;
  private lastCd = -1;
  private quick: QuickSlot[] = [];
  private quickIds: (string | null)[] = [null, null, null, null];
  private quickTimer = 0;

  // boss
  private bossOn: Flag;
  private bossName: Text;
  private bossFill: Fill;
  private bossGhost: Fill;

  // pointer hint
  private lockHint: Flag;
  private unlockedFor = 0;
  private readonly automated = typeof navigator !== 'undefined' && navigator.webdriver === true;

  constructor(private s: Shared) {
    this.ctx = s.ctx;
    const root = (this.root = div('en-layer en-hud off'));
    this.off = new Flag(root, 'off');
    this.off.set(true);

    // low-health vignette (behind everything else in the HUD)
    this.lowEl = div('en-lowhp');
    this.lowFlag = new Flag(this.lowEl, 'on');
    root.appendChild(this.lowEl);

    // ── vitals ──
    const vitals = div('en-vitals');
    const medal = div('en-medal', '<b>1</b><small>LV</small>');
    this.lvlText = new Text(medal.firstElementChild as HTMLElement);
    this.ptsFlag = new Flag(medal, 'pts');
    const bars = div('en-bars');
    const hp = div('en-bar hp', '<i class="ghost"></i><i class="fill"></i><b></b>');
    const mp = div('en-bar mp', '<i class="fill"></i><b></b>');
    const st = div('en-bar st', '<i class="fill"></i>');
    const xp = div('en-xp', '<i></i>');
    this.hpGhost = new Fill(hp.children[0] as HTMLElement);
    this.hpFill = new Fill(hp.children[1] as HTMLElement);
    this.hpText = new Text(hp.children[2] as HTMLElement);
    this.mpFill = new Fill(mp.children[0] as HTMLElement);
    this.mpText = new Text(mp.children[1] as HTMLElement);
    this.stFill = new Fill(st.children[0] as HTMLElement);
    this.xpFill = new Fill(xp.children[0] as HTMLElement);
    const gold = div('en-goldc', `<span>${icon('coin')}</span><b>0</b>`);
    this.goldText = new Text(gold.children[1] as HTMLElement);
    add(bars, hp, mp, st, xp, gold);
    add(vitals, medal, bars);
    root.appendChild(vitals);

    // ── compass ──
    const compass = div('en-compass');
    this.strip = div('en-cstrip');
    for (let deg = -180; deg <= 540; deg += 15) {
      const norm = ((deg % 360) + 360) % 360;
      let m: HTMLDivElement;
      if (norm % 90 === 0) m = div('en-cm maj', CARDINALS[norm / 45]);
      else if (norm % 45 === 0) m = div('en-cm mid', CARDINALS[norm / 45]);
      else m = div('en-cm');
      m.style.left = `${((deg + 180) * K).toFixed(2)}rem`;
      this.strip.appendChild(m);
    }
    compass.appendChild(this.strip);
    for (let i = 0; i < MAX_SHRINE_TICKS; i++) {
      const mk = div('en-cmk shr en-hidden', GLYPH.shrine);
      this.shrineMk.push(mk);
      this.shrineOn.push(new Flag(mk, 'en-hidden'));
      this.shrineX.push(999);
      compass.appendChild(mk);
    }
    this.questMk = div('en-cmk qm en-hidden', GLYPH.quest);
    this.questMkOn = new Flag(this.questMk, 'en-hidden');
    compass.appendChild(this.questMk);
    compass.appendChild(div('en-cneedle'));
    root.appendChild(compass);
    const dist = div('en-cdist en-hidden');
    this.distText = new Text(dist);
    this.distOn = new Flag(dist, 'en-hidden');
    root.appendChild(dist);

    // ── boss bar ──
    const boss = div('en-boss');
    const bossName = div('nm');
    const bossBar = div('en-bar', '<i class="ghost"></i><i class="fill"></i>');
    add(boss, bossName, bossBar, div('cap l'), div('cap r'));
    this.bossOn = new Flag(boss, 'on');
    this.bossName = new Text(bossName);
    this.bossGhost = new Fill(bossBar.children[0] as HTMLElement);
    this.bossFill = new Fill(bossBar.children[1] as HTMLElement);
    root.appendChild(boss);

    // ── quest tracker ──
    this.tracker = div('en-tracker en-hidden');
    this.trackerOn = new Flag(this.tracker, 'en-hidden');
    const h4 = el('h4', '', `${GLYPH.quest}<span></span>`);
    const p = el('p');
    add(this.tracker, h4, div('rl'), p);
    this.trTitle = new Text(h4.lastElementChild as HTMLElement);
    this.trObj = new Text(p);
    root.appendChild(this.tracker);

    // ── interaction prompt ──
    const prompt = div('en-prompt', '<span class="en-key">E</span><em></em><i>&mdash;</i><span></span>');
    this.promptOn = new Flag(prompt, 'on');
    this.prVerb = new Text(prompt.children[1] as HTMLElement);
    this.prLabel = new Text(prompt.children[3] as HTMLElement);
    root.appendChild(prompt);

    // ── hotbar ──
    const hotbar = div('en-hotbar');
    this.spellSlot = div('en-slot en-spell', '<span class="en-ico"></span><div class="cd"></div><span class="key">R</span><span class="cost"></span><span class="cds"></span><span class="en-spellname"></span>');
    this.spellIco = this.spellSlot.children[0] as HTMLSpanElement;
    this.spellCd = this.spellSlot.children[1] as HTMLDivElement;
    this.spellCost = new Text(this.spellSlot.children[3] as HTMLElement);
    this.spellSecs = new Text(this.spellSlot.children[4] as HTMLElement);
    this.spellName = new Text(this.spellSlot.children[5] as HTMLElement);
    this.spellNoMana = new Flag(this.spellSlot, 'nomana');
    this.spellEmpty = new Flag(this.spellSlot, 'empty');
    hotbar.appendChild(this.spellSlot);
    for (let i = 0; i < 4; i++) {
      const node = div('en-slot empty', `<span class="en-ico">${icon(QUICK_GHOST[i])}</span><span class="key">${i + 1}</span><span class="cnt"></span>`);
      this.quick.push({
        node,
        ico: node.children[0] as HTMLSpanElement,
        cnt: new Text(node.children[2] as HTMLElement),
        empty: new Flag(node, 'empty'),
        id: null,
      });
      hotbar.appendChild(node);
    }
    root.appendChild(hotbar);

    const hint = div('en-lockhint', 'Click to take up the reins');
    this.lockHint = new Flag(hint, 'on');
    root.appendChild(hint);

    s.root.appendChild(root);
  }

  /** Item id currently bound to quick slot 0..3 (fresh scan). */
  quickItem(index: number): string | null {
    return resolveQuickSlots(this.ctx, this.quickIds)[index] ?? null;
  }

  update(dt: number, active: boolean): void {
    this.off.set(!active);
    if (!active) return;
    const ctx = this.ctx;
    const st = ctx.state;
    if (!st || !st.player) return;
    const p = st.player;

    // ── vitals ──
    const hpFrac = p.maxHp > 0 ? p.hp / p.maxHp : 0;
    this.hpFill.set(hpFrac);
    this.hpGhost.set(hpFrac);
    this.mpFill.set(p.maxMp > 0 ? p.mp / p.maxMp : 0);
    this.stFill.set(p.maxStamina > 0 ? p.stamina / p.maxStamina : 0);
    this.xpFill.set(p.xpNext > 0 ? p.xp / p.xpNext : 0);
    const hpI = Math.ceil(p.hp);
    if (hpI !== this.lastHp || p.maxHp !== this.lastMaxHp) {
      this.lastHp = hpI;
      this.lastMaxHp = p.maxHp;
      this.hpText.set(`${Math.max(0, hpI)} / ${Math.round(p.maxHp)}`);
    }
    const mpI = Math.floor(p.mp);
    if (mpI !== this.lastMp || p.maxMp !== this.lastMaxMp) {
      this.lastMp = mpI;
      this.lastMaxMp = p.maxMp;
      this.mpText.set(`${Math.max(0, mpI)} / ${Math.round(p.maxMp)}`);
    }
    if (p.level !== this.lastLevel) {
      this.lastLevel = p.level;
      this.lvlText.set(String(p.level));
    }
    if (p.gold !== this.lastGold) {
      this.lastGold = p.gold;
      this.goldText.set(String(Math.floor(p.gold)));
    }
    this.ptsFlag.set(p.attrPoints > 0);

    // ── low-health pulse ──
    const low = hpFrac < 0.34 && p.hp > 0 ? Math.round(((0.34 - hpFrac) / 0.34) * 16) / 16 : 0;
    if (low !== this.lastLow) {
      this.lastLow = low;
      this.lowEl.style.setProperty('--lv', (0.35 + low * 0.65).toFixed(3));
      this.lowFlag.set(low > 0);
    }

    this.updateCompass(dt);
    this.updateTracker(dt);
    this.updatePrompt(dt);
    this.updateHotbar(dt);

    // ── boss ──
    const boss = ctx.game.boss;
    if (boss && boss.alive) {
      this.bossOn.set(true);
      this.bossName.set(boss.name);
      const f = boss.maxHp > 0 ? boss.hp / boss.maxHp : 0;
      this.bossFill.set(f);
      this.bossGhost.set(f);
    } else {
      this.bossOn.set(false);
    }

    // ── pointer-lock hint ──
    if (ctx.input.locked || this.automated) {
      this.unlockedFor = 0;
      this.lockHint.set(false);
    } else {
      this.unlockedFor += dt;
      this.lockHint.set(this.unlockedFor > 1.2);
    }
  }

  private updateCompass(dt: number): void {
    const ctx = this.ctx;
    const player = ctx.actors.player;
    // Yaw 0 faces north (-Z) and grows counter-clockwise; a compass bearing grows clockwise.
    let bearing = (-player.cameraYaw * RAD2DEG) % 360;
    if (bearing < 0) bearing += 360;
    if (Math.abs(bearing - this.lastBearing) > 0.04) {
      this.lastBearing = bearing;
      this.strip.style.transform = `translateX(${(17 - (bearing + 180) * K).toFixed(3)}rem)`;
    }
    const px = player.position.x;
    const pz = player.position.z;

    // Shrine ticks: refresh the candidate set a few times a second.
    this.shrineListTimer -= dt;
    if (this.shrineListTimer <= 0) {
      this.shrineListTimer = 6;
      this.shrines = ctx.world.poisByTag('shrine');
    }
    this.shrineTimer -= dt;
    if (this.shrineTimer <= 0) {
      this.shrineTimer = 0.4;
      const near = this.nearShrines;
      near.length = 0;
      for (let i = 0; i < this.shrines.length; i++) {
        const sh = this.shrines[i];
        const d2 = (sh.position.x - px) ** 2 + (sh.position.z - pz) ** 2;
        if (d2 > SHRINE_RANGE * SHRINE_RANGE || d2 < 9) continue;
        // Keep the nearest few, sorted by insertion.
        let at = near.length;
        while (at > 0) {
          const o = near[at - 1];
          if ((o.position.x - px) ** 2 + (o.position.z - pz) ** 2 <= d2) break;
          at--;
        }
        if (at < MAX_SHRINE_TICKS) {
          near.splice(at, 0, sh);
          if (near.length > MAX_SHRINE_TICKS) near.length = MAX_SHRINE_TICKS;
        }
      }
    }
    for (let i = 0; i < MAX_SHRINE_TICKS; i++) {
      const sh = this.nearShrines[i];
      if (!sh) {
        this.shrineOn[i].set(true);
        continue;
      }
      const rel = relBearing(bearing, sh.position.x - px, sh.position.z - pz);
      if (rel < -84 || rel > 84) {
        this.shrineOn[i].set(true);
        continue;
      }
      this.shrineOn[i].set(false);
      const x = Math.round(rel * K * 50) / 50;
      if (x !== this.shrineX[i]) {
        this.shrineX[i] = x;
        this.shrineMk[i].style.transform = `translateX(${x}rem)`;
      }
    }

    // Tracked quest marker: pinned to the strip's edge when behind.
    const mk = this.quest?.marker;
    if (mk) {
      const dx = mk.x - px;
      const dz = mk.z - pz;
      const rel = relBearing(bearing, dx, dz);
      const clamped = rel < -80 ? -80 : rel > 80 ? 80 : rel;
      this.questMkOn.set(false);
      const x = Math.round(clamped * K * 50) / 50;
      if (x !== this.questMkX) {
        this.questMkX = x;
        this.questMk.style.transform = `translateX(${x}rem)`;
      }
      const facing = rel > -14 && rel < 14;
      this.distOn.set(!facing);
      if (facing) this.distText.set(`${Math.round(Math.sqrt(dx * dx + dz * dz))} m`);
    } else {
      this.questMkOn.set(true);
      this.distOn.set(true);
    }
  }

  private updateTracker(dt: number): void {
    this.questTimer -= dt;
    if (this.questTimer > 0) return;
    this.questTimer = 0.3;
    const q = this.ctx.game.trackedQuest();
    this.quest = q;
    if (q) {
      this.trackerOn.set(false);
      this.trTitle.set(q.title);
      this.trObj.set(q.objective);
    } else {
      this.trackerOn.set(true);
    }
  }

  private updatePrompt(dt: number): void {
    this.promptTimer -= dt;
    if (this.promptTimer > 0) return;
    this.promptTimer = 0.07;
    const it = this.ctx.game.currentInteractable();
    if (it) {
      this.prVerb.set(it.verb);
      this.prLabel.set(it.label);
      this.promptOn.set(true);
    } else {
      this.promptOn.set(false);
    }
  }

  private updateHotbar(dt: number): void {
    const ctx = this.ctx;
    const st = ctx.state;

    // spell slot
    const id = st.selectedSpell ?? null;
    if (id !== this.spellId) {
      this.spellId = id;
      this.lastCd = -1;
      if (id) {
        const d = spellDef(ctx, id);
        this.spellIco.innerHTML = icon(d.icon);
        this.spellCost.set(String(d.mpCost));
        this.spellName.set(d.name);
        this.spellEmpty.set(false);
      } else {
        this.spellIco.innerHTML = icon('tome');
        this.spellCost.set('');
        this.spellName.set('');
        this.spellEmpty.set(true);
      }
    }
    if (id) {
      const d = spellDef(ctx, id);
      const cd = ctx.game.spellCooldown(id);
      const frac = d.cooldown > 0 && cd > 0 ? Math.min(1, cd / d.cooldown) : 0;
      const q = Math.round(frac * 100) / 100;
      if (q !== this.lastCd) {
        this.lastCd = q;
        this.spellCd.style.setProperty('--cd', String(q));
      }
      this.spellSecs.set(cd > 0.95 ? String(Math.ceil(cd)) : '');
      this.spellNoMana.set(st.player.mp < d.mpCost);
    } else {
      this.spellSecs.set('');
      this.spellNoMana.set(false);
    }

    // quick slots
    this.quickTimer -= dt;
    if (this.quickTimer > 0) return;
    this.quickTimer = 0.2;
    const ids = resolveQuickSlots(ctx, this.quickIds);
    for (let i = 0; i < 4; i++) {
      const slot = this.quick[i];
      const qid = ids[i];
      if (qid !== slot.id) {
        slot.id = qid;
        slot.ico.innerHTML = icon(qid ? itemDef(ctx, qid).icon : QUICK_GHOST[i]);
        slot.empty.set(!qid);
      }
      slot.cnt.set(qid ? String(ctx.game.itemCount(qid)) : '');
    }
  }
}

/** Signed degrees from the view bearing to the direction (dx, dz); positive = to the right. */
function relBearing(bearing: number, dx: number, dz: number): number {
  let rel = Math.atan2(dx, -dz) * RAD2DEG - bearing;
  rel = ((rel % 360) + 540) % 360 - 180;
  return rel;
}
