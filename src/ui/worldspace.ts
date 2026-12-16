/**
 * World-anchored HUD elements projected through the game camera: enemy health
 * bars, the lock-on reticle and floating combat numbers. All nodes are pooled;
 * per frame only transforms are written.
 */
import * as THREE from 'three';
import type { Entity, GameContext } from '../core/contracts';
import { div, Fill, Flag, Text } from './dom';
import { GLYPH } from './icons';
import type { Shared } from './shared';

const MAX_BARS = 8;
const BAR_RANGE = 34;
const MAX_NUMBERS = 28;

interface BarNode {
  node: HTMLDivElement;
  on: Flag;
  lock: Flag;
  name: Text;
  fill: Fill;
  ghost: Fill;
  eid: number;
  keep: boolean;
  x: number;
  y: number;
}

interface NumNode {
  node: HTMLDivElement;
  inner: HTMLElement;
  active: boolean;
  age: number;
  life: number;
  wx: number;
  wy: number;
  wz: number;
  rise: number;
  anim: Animation | null;
}

type NumKind = 'damage' | 'crit' | 'heal' | 'player' | 'block';

const NUM_FRAMES: Keyframe[] = [
  { opacity: 0, transform: 'translate(-50%,-50%) scale(.45)', offset: 0 },
  { opacity: 1, transform: 'translate(-50%,-50%) scale(1.3)', offset: 0.12 },
  { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.28 },
  { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.7 },
  { opacity: 0, transform: 'translate(-50%,-50%) scale(.85)', offset: 1 },
];

export class WorldSpace {
  readonly root: HTMLDivElement;
  private ctx: GameContext;
  private v = new THREE.Vector3();
  private sx = 0;
  private sy = 0;
  private w = window.innerWidth;
  private h = window.innerHeight;

  private bars: BarNode[] = [];
  private cand: (Entity | null)[] = [];
  private candD: number[] = [];
  private candN = 0;

  private reticle: HTMLDivElement;
  private reticleOn: Flag;

  private nums: NumNode[] = [];
  private numCursor = 0;
  private anyNums = false;

  constructor(s: Shared) {
    this.ctx = s.ctx;
    this.root = div('en-layer en-ws');
    for (let i = 0; i < MAX_BARS; i++) {
      const node = div('en-ebar', '<span></span><div class="tr"><i class="g"></i><i></i></div>');
      const tr = node.children[1] as HTMLElement;
      this.bars.push({
        node,
        on: new Flag(node, 'on'),
        lock: new Flag(node, 'lock'),
        name: new Text(node.children[0] as HTMLElement),
        ghost: new Fill(tr.children[0] as HTMLElement),
        fill: new Fill(tr.children[1] as HTMLElement),
        eid: -1,
        keep: false,
        x: -1,
        y: -1,
      });
      this.root.appendChild(node);
      this.cand.push(null);
      this.candD.push(0);
    }
    this.reticle = div('en-reticle', GLYPH.reticle);
    this.reticleOn = new Flag(this.reticle, 'on');
    this.root.appendChild(this.reticle);
    for (let i = 0; i < MAX_NUMBERS; i++) {
      const node = div('en-dmg', '<b></b>');
      this.nums.push({ node, inner: node.firstElementChild as HTMLElement, active: false, age: 0, life: 1, wx: 0, wy: 0, wz: 0, rise: 1, anim: null });
      this.root.appendChild(node);
    }
    s.root.appendChild(this.root);
    window.addEventListener('resize', () => {
      this.w = window.innerWidth;
      this.h = window.innerHeight;
    });
  }

  damageNumber(pos: THREE.Vector3, amount: number, kind: NumKind = 'damage'): void {
    // Take a free node, or recycle round-robin when the pool is saturated.
    let n: NumNode | null = null;
    for (let i = 0; i < MAX_NUMBERS; i++) {
      const c = this.nums[(this.numCursor + i) % MAX_NUMBERS];
      if (!c.active) {
        n = c;
        this.numCursor = (this.numCursor + i + 1) % MAX_NUMBERS;
        break;
      }
    }
    if (!n) {
      n = this.nums[this.numCursor];
      this.numCursor = (this.numCursor + 1) % MAX_NUMBERS;
    }
    const value = Math.round(Math.abs(amount));
    let text: string;
    if (kind === 'heal') text = `+${value}`;
    else if (kind === 'block') text = value > 0 ? `(${value})` : 'Blocked';
    else if (kind === 'crit') text = `${value}!`;
    else if (kind === 'player') text = `-${value}`;
    else text = String(value);
    if (value === 0 && kind !== 'block') return;

    n.inner.textContent = text;
    n.node.className = `en-dmg on ${kind}`;
    n.active = true;
    n.age = 0;
    n.life = kind === 'crit' ? 1.35 : 1.05;
    n.rise = kind === 'heal' ? 1.5 : 1.15;
    n.wx = pos.x + (Math.random() - 0.5) * 0.7;
    n.wy = pos.y + (Math.random() - 0.5) * 0.3;
    n.wz = pos.z + (Math.random() - 0.5) * 0.7;
    if (n.anim) n.anim.cancel();
    n.anim = typeof n.inner.animate === 'function' ? n.inner.animate(NUM_FRAMES, { duration: n.life * 1000, fill: 'both', easing: 'linear' }) : null;
    this.anyNums = true;
    // Place it immediately so it never flashes at the corner.
    this.placeNumber(n);
  }

  /** Hide everything world-anchored (menus, title…). */
  private hideAll(): void {
    for (let i = 0; i < MAX_BARS; i++) {
      const b = this.bars[i];
      if (b.eid !== -1) {
        b.eid = -1;
        b.on.set(false);
      }
    }
    this.reticleOn.set(false);
  }

  update(dt: number, active: boolean): void {
    const ctx = this.ctx;
    if (!active) {
      this.hideAll();
      // Numbers still in flight finish on their own clock so they do not freeze on screen.
      if (this.anyNums) this.updateNumbers(dt, false);
      return;
    }
    ctx.camera.updateMatrixWorld();
    this.updateBars();
    if (this.anyNums) this.updateNumbers(dt, true);
  }

  private project(x: number, y: number, z: number): boolean {
    const v = this.v.set(x, y, z).project(this.ctx.camera);
    if (v.z > 1 || v.z < -1) return false;
    this.sx = (v.x * 0.5 + 0.5) * this.w;
    this.sy = (-v.y * 0.5 + 0.5) * this.h;
    return this.sx > -80 && this.sx < this.w + 80 && this.sy > -80 && this.sy < this.h + 80;
  }

  private updateBars(): void {
    const ctx = this.ctx;
    const player = ctx.actors.player;
    const lockId = player.lockTargetId;
    const px = player.position.x;
    const pz = player.position.z;
    const ents = ctx.game.entities;
    const boss = ctx.game.boss;

    // Gather the nearest damaged hostiles (+ the lock target) into a fixed sorted buffer.
    this.candN = 0;
    for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (!e.alive || e.faction !== 'hostile') continue;
      const locked = e.id === lockId;
      if (e === boss && !locked) continue;
      if (!locked && e.hp >= e.maxHp) continue;
      const dx = e.position.x - px;
      const dz = e.position.z - pz;
      let d2 = dx * dx + dz * dz;
      if (d2 > BAR_RANGE * BAR_RANGE && !locked) continue;
      if (locked) d2 = -1;
      let at = this.candN;
      while (at > 0 && this.candD[at - 1] > d2) at--;
      if (at >= MAX_BARS) continue;
      const end = Math.min(this.candN, MAX_BARS - 1);
      for (let k = end; k > at; k--) {
        this.cand[k] = this.cand[k - 1];
        this.candD[k] = this.candD[k - 1];
      }
      this.cand[at] = e;
      this.candD[at] = d2;
      if (this.candN < MAX_BARS) this.candN++;
    }

    const bars = this.bars;
    for (let i = 0; i < MAX_BARS; i++) bars[i].keep = false;
    // First pass: entities that already own a node keep it (no text churn).
    for (let c = 0; c < this.candN; c++) {
      const e = this.cand[c]!;
      for (let i = 0; i < MAX_BARS; i++) {
        if (bars[i].eid === e.id) {
          bars[i].keep = true;
          this.cand[c] = null;
          this.placeBar(bars[i], e, e.id === lockId);
          break;
        }
      }
    }
    // Second pass: newcomers take free nodes.
    for (let c = 0; c < this.candN; c++) {
      const e = this.cand[c];
      if (!e) continue;
      for (let i = 0; i < MAX_BARS; i++) {
        const b = bars[i];
        if (!b.keep) {
          b.keep = true;
          b.eid = e.id;
          b.name.set(e.level > 0 ? `${e.name}` : e.name);
          this.placeBar(b, e, e.id === lockId);
          break;
        }
      }
      this.cand[c] = null;
    }
    for (let i = 0; i < MAX_BARS; i++) {
      const b = bars[i];
      if (!b.keep && b.eid !== -1) {
        b.eid = -1;
        b.on.set(false);
      }
    }

    // Lock-on reticle.
    let shown = false;
    if (lockId !== null && lockId !== undefined) {
      const t = ctx.game.entityById(lockId);
      if (t && t.alive) {
        const hgt = t.model ? t.model.height : 1.8;
        if (this.project(t.position.x, t.position.y + hgt * 0.58, t.position.z)) {
          shown = true;
          this.reticle.style.transform = `translate3d(${this.sx.toFixed(1)}px,${this.sy.toFixed(1)}px,0)`;
        }
      }
    }
    this.reticleOn.set(shown);
  }

  private placeBar(b: BarNode, e: Entity, locked: boolean): void {
    const hgt = e.model ? e.model.height : 1.8;
    if (!this.project(e.position.x, e.position.y + hgt + 0.35, e.position.z)) {
      b.on.set(false);
      return;
    }
    b.on.set(true);
    b.lock.set(locked);
    const f = e.maxHp > 0 ? e.hp / e.maxHp : 0;
    b.fill.set(f);
    b.ghost.set(f);
    const x = Math.round(this.sx * 2) / 2;
    const y = Math.round(this.sy * 2) / 2;
    if (x !== b.x || y !== b.y) {
      b.x = x;
      b.y = y;
      b.node.style.transform = `translate3d(${x}px,${y}px,0) translateY(-100%)`;
    }
  }

  private updateNumbers(dt: number, visible: boolean): void {
    let any = false;
    for (let i = 0; i < MAX_NUMBERS; i++) {
      const n = this.nums[i];
      if (!n.active) continue;
      n.age += dt;
      if (n.age >= n.life || !visible) {
        n.active = false;
        n.node.className = 'en-dmg';
        if (n.anim) {
          n.anim.cancel();
          n.anim = null;
        }
        continue;
      }
      any = true;
      n.wy += n.rise * dt;
      this.placeNumber(n);
      if (!n.anim) n.inner.style.opacity = String(Math.min(1, (n.life - n.age) * 3));
    }
    this.anyNums = any;
  }

  private placeNumber(n: NumNode): void {
    if (this.project(n.wx, n.wy, n.wz)) {
      n.node.style.transform = `translate3d(${this.sx.toFixed(1)}px,${this.sy.toFixed(1)}px,0)`;
    } else {
      n.node.style.transform = 'translate3d(-9999px,-9999px,0)';
    }
  }
}
