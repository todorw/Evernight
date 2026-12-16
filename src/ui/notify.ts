/**
 * Transient messaging: the toast stack (bottom-centre) and the big banner
 * (region titles, quest milestones, level-ups). Pooled nodes, queued banners.
 */
import { div, el, Text } from './dom';
import { icon, ruleSvg } from './icons';
import type { Shared } from './shared';

export type ToastKind = 'info' | 'item' | 'quest' | 'warn';
export type BannerKind = 'region' | 'quest' | 'level';

const MAX_TOASTS = 6;
const TOAST_LIFE = 3.4;

interface ToastNode {
  node: HTMLDivElement;
  ic: HTMLSpanElement;
  text: Text;
  /** 0 free · 1 waiting a frame to animate in · 2 shown · 3 fading out */
  phase: 0 | 1 | 2 | 3;
  t: number;
  seq: number;
  key: string;
  raw: string;
  born: number;
}

interface BannerReq {
  kind: BannerKind;
  kicker: string;
  title: string;
  subtitle: string;
}

export class Notify {
  private toasts: ToastNode[] = [];
  private seq = 0;
  private clock = 0;

  private banner: HTMLDivElement;
  private bKick: Text;
  private bTitle: Text;
  private bSub: Text;
  private bRule: HTMLElement;
  private queue: BannerReq[] = [];
  private bannerLeft = 0;
  private bannerKind: BannerKind | null = null;
  private bannerArm = false;
  private recentTitles = new Map<string, number>();

  constructor(s: Shared) {
    const layer = div('en-layer');
    const stack = div('en-toasts');
    for (let i = 0; i < MAX_TOASTS; i++) {
      const node = div('en-toast', '<span class="ic"></span><span></span>');
      this.toasts.push({
        node,
        ic: node.children[0] as HTMLSpanElement,
        text: new Text(node.children[1] as HTMLElement),
        phase: 0,
        t: 0,
        seq: 0,
        key: '',
        raw: '',
        born: -1e9,
      });
      stack.appendChild(node);
    }
    layer.appendChild(stack);

    this.banner = div('en-banner');
    const kick = div('kick');
    const h1 = el('h1');
    const rule = div('', ruleSvg());
    const p = el('p');
    this.banner.append(kick, h1, rule, p);
    this.bKick = new Text(kick);
    this.bTitle = new Text(h1);
    this.bSub = new Text(p);
    this.bRule = rule;
    layer.appendChild(this.banner);
    s.root.appendChild(layer);
  }

  /**
   * @param key  identity used to merge near-duplicates (e.g. the item name), defaults to the text.
   */
  toast(text: string, kind: ToastKind = 'info', iconId?: string, key?: string): void {
    if (!text) return;
    const k = (key ?? text).toLowerCase();
    const lower = text.toLowerCase();
    // Two modules announcing the same pickup within a moment collapse into one line.
    for (let i = 0; i < MAX_TOASTS; i++) {
      const o = this.toasts[i];
      if (o.phase === 0 || this.clock - o.born > 0.5) continue;
      if (o.raw === lower || lower.includes(o.key) || o.raw.includes(k)) return;
    }
    let slot: ToastNode | null = null;
    for (let i = 0; i < MAX_TOASTS; i++) {
      const o = this.toasts[i];
      if (o.phase === 0) {
        slot = o;
        break;
      }
      if (!slot || o.seq < slot.seq) slot = o;
    }
    if (!slot) return;
    slot.seq = ++this.seq;
    slot.key = k;
    slot.raw = lower;
    slot.born = this.clock;
    slot.phase = 1;
    slot.t = TOAST_LIFE + (kind === 'quest' ? 1.2 : 0);
    slot.text.set(text);
    slot.ic.innerHTML = iconId ? icon(iconId) : '';
    slot.ic.style.display = iconId ? '' : 'none';
    slot.node.className = `en-toast live ${kind}`;
    // column-reverse stack: lowest order sits at the bottom, so newest = most negative.
    slot.node.style.order = String(-slot.seq);
  }

  showBanner(title: string, subtitle = '', kind: BannerKind = 'region', kicker = ''): void {
    if (!title) return;
    const key = `${kind}:${title.toLowerCase()}`;
    const last = this.recentTitles.get(key);
    if (last !== undefined && this.clock - last < 4) return;
    this.recentTitles.set(key, this.clock);
    // A fresh region title supersedes one that is still queued or showing.
    if (kind === 'region') {
      for (let i = this.queue.length - 1; i >= 0; i--) if (this.queue[i].kind === 'region') this.queue.splice(i, 1);
      if (this.bannerKind === 'region') this.bannerLeft = Math.min(this.bannerLeft, 0.05);
    }
    if (this.queue.length >= 5) this.queue.shift();
    this.queue.push({ kind, kicker, title, subtitle });
  }

  /** True if a region banner with this title was requested very recently. */
  recentlyBannered(title: string, within: number): boolean {
    const last = this.recentTitles.get(`region:${title.toLowerCase()}`);
    return last !== undefined && this.clock - last < within;
  }

  clear(): void {
    this.queue.length = 0;
    this.bannerLeft = 0;
    this.bannerKind = null;
    this.bannerArm = false;
    this.banner.className = 'en-banner';
    for (const t of this.toasts) {
      t.phase = 0;
      t.node.className = 'en-toast';
    }
  }

  update(dt: number): void {
    this.clock += dt;
    for (let i = 0; i < MAX_TOASTS; i++) {
      const t = this.toasts[i];
      if (t.phase === 0) continue;
      if (t.phase === 1) {
        t.node.classList.add('on');
        t.phase = 2;
        continue;
      }
      t.t -= dt;
      if (t.phase === 2 && t.t <= 0) {
        t.node.classList.remove('on');
        t.phase = 3;
        t.t = 0.26;
      } else if (t.phase === 3 && t.t <= 0) {
        t.node.className = 'en-toast';
        t.phase = 0;
      }
    }

    if (this.bannerArm) {
      // Class was cleared last frame; adding it now restarts the CSS animation.
      this.bannerArm = false;
      this.banner.classList.add('on');
    } else if (this.bannerLeft > 0) {
      this.bannerLeft -= dt;
      if (this.bannerLeft <= 0) {
        this.banner.className = 'en-banner';
        this.bannerKind = null;
      }
    } else if (this.queue.length) {
      const b = this.queue.shift()!;
      this.bannerKind = b.kind;
      this.banner.className = `en-banner ${b.kind}`;
      this.bKick.set(b.kicker);
      this.bKick.node.style.display = b.kicker ? '' : 'none';
      this.bTitle.set(b.title);
      this.bSub.set(b.subtitle);
      this.bSub.node.style.display = b.subtitle ? '' : 'none';
      this.bRule.style.display = b.kind === 'quest' && !b.subtitle ? 'none' : '';
      this.bannerLeft = 4.85;
      this.bannerArm = true;
    }
  }
}
