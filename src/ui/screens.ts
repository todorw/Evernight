/**
 * Full-screen moments: loading, the title screen, death, and the ending.
 */
import type { GameContext } from '../core/contracts';
import { add, div, el, esc, Fill, Text } from './dom';
import { ruleSvg } from './icons';
import { button, controlsElement, panel, type Shared } from './shared';

// ───────── loading ─────────

export class LoadingScreen {
  private node: HTMLDivElement;
  private fill: Fill;
  private label: Text;
  private visible = false;
  private hideIn = 0;

  constructor(s: Shared) {
    this.node = div('en-screen en-loading');
    const bar = div('en-bar', '<i class="fill"></i>');
    const p = el('p');
    add(this.node, el('h1', '', 'EVERNIGHT'), bar, p);
    this.fill = new Fill(bar.firstElementChild as HTMLElement);
    this.label = new Text(p);
    s.root.appendChild(this.node);
  }

  set(progress: number, label?: string): void {
    const p = Math.max(0, Math.min(1, progress));
    this.fill.set(p);
    if (label !== undefined) this.label.set(label);
    if (p < 1) {
      if (!this.visible) {
        this.visible = true;
        this.node.className = 'en-screen en-loading live';
      }
      this.hideIn = 0;
    } else if (this.visible && this.hideIn <= 0) {
      this.node.classList.add('out');
      this.hideIn = 0.65;
    }
  }

  update(dt: number): void {
    if (this.hideIn > 0) {
      this.hideIn -= dt;
      if (this.hideIn <= 0) {
        this.visible = false;
        this.node.className = 'en-screen en-loading';
      }
    }
  }
}

// ───────── title ─────────

interface TitleOpts {
  canContinue: boolean;
  onNew(): void;
  onContinue(): void;
}

const LORE = [
  'The sun has not risen over the isle of Vael in a hundred years.',
  'They say a king swore he would not die, and that a darker thing heard him. Now the dead keep their graves poorly, the forests have forgotten the seasons, and the last hearth still burning is a village called Hollowmere.',
  'Thou art a sellsword washed ashore with a notched blade and no name worth keeping. Walk the moors. Speak with those who remain. Find what sits upon the throne at the end of night &mdash; and end it.',
  '<i>Every stone, star and note of this world is wrought from nothing but code.</i>',
];

type TitleItem = 'new' | 'continue' | 'controls' | 'tale';

export class TitleScreen {
  active = false;
  private ctx: GameContext;
  private node: HTMLDivElement;
  private buttons: { id: TitleItem; node: HTMLButtonElement }[] = [];
  private sel = 0;
  private opts: TitleOpts | null = null;
  private armed = false;
  private hideIn = 0;

  private sub: HTMLDivElement;
  private subBody: HTMLDivElement;
  private subButtons: HTMLDivElement;
  private subOpen: 'none' | 'info' | 'confirm' = 'none';
  private confirmSel = 1;
  private confirmBtns: HTMLButtonElement[] = [];

  constructor(private s: Shared) {
    this.ctx = s.ctx;
    this.node = div('en-screen en-title');
    const word = '<span class="cap">E</span>vernigh<span class="cap">t</span>';
    const logo = el('h1', 'en-logo', `<span class="bk" aria-hidden="true">${word}</span><span class="fr">${word}</span>`);
    const tag = div('en-tagline', 'a dark fantasy of the sunless isle');
    const rule = div('', ruleSvg());
    const menu = div('en-tmenu');
    const defs: [TitleItem, string][] = [
      ['new', 'New Game'],
      ['continue', 'Continue'],
      ['controls', 'Controls'],
      ['tale', 'The Tale'],
    ];
    defs.forEach(([id, label], i) => {
      const b = el('button', '', label);
      b.type = 'button';
      b.addEventListener('mouseenter', () => this.select(i, true));
      b.addEventListener('click', () => {
        this.select(i, false);
        this.activate();
      });
      this.buttons.push({ id, node: b });
      menu.appendChild(b);
    });
    const foot = div('en-tfoot', 'Arrows or W / S to choose &nbsp;&middot;&nbsp; Enter to confirm');

    this.sub = div('en-tpanel');
    const sp = panel();
    this.subBody = div('en-parch en-scroll');
    this.subButtons = div('row');
    this.subButtons.style.cssText = 'display:flex;gap:.8rem;justify-content:center';
    add(sp, this.subBody, this.subButtons);
    this.sub.appendChild(sp);
    this.sub.addEventListener('click', (e) => {
      if (e.target === this.sub) this.closeSub();
    });

    add(this.node, logo, tag, rule, menu, foot, this.sub);
    s.root.appendChild(this.node);
  }

  show(opts: TitleOpts): void {
    this.opts = opts;
    this.active = true;
    this.hideIn = 0;
    this.subOpen = 'none';
    this.sub.classList.remove('on');
    this.node.className = 'en-screen en-title live';
    this.node.style.pointerEvents = '';
    this.buttons[1].node.classList.toggle('dis', !opts.canContinue);
    this.sel = -1;
    this.select(opts.canContinue ? 1 : 0, true);
    this.armed = true;
  }

  private hide(): void {
    this.active = false;
    this.node.classList.remove('on');
    this.node.style.pointerEvents = 'none';
    this.hideIn = 1.05;
  }

  private select(i: number, silent: boolean): void {
    if (i === this.sel) return;
    if (this.buttons[i].node.classList.contains('dis')) return;
    this.sel = i;
    this.buttons.forEach((b, k) => b.node.classList.toggle('sel', k === i));
    if (!silent) this.s.sound('uiMove');
  }

  private move(dir: number): void {
    const n = this.buttons.length;
    let i = this.sel;
    for (let k = 0; k < n; k++) {
      i = (i + dir + n) % n;
      if (!this.buttons[i].node.classList.contains('dis')) break;
    }
    this.select(i, false);
  }

  private activate(): void {
    const opts = this.opts;
    if (!opts || !this.active) return;
    const id = this.buttons[this.sel]?.id;
    if (id === 'new') {
      if (opts.canContinue) {
        this.openConfirm();
      } else {
        this.s.sound('uiSelect');
        this.hide();
        opts.onNew();
      }
    } else if (id === 'continue') {
      if (!opts.canContinue) return;
      this.s.sound('uiSelect');
      this.hide();
      opts.onContinue();
    } else if (id === 'controls') {
      this.s.sound('uiOpen');
      this.subBody.innerHTML = '<div class="en-h" style="text-align:center;margin-bottom:.7rem">Controls</div>';
      this.subBody.appendChild(controlsElement());
      this.openInfo();
    } else if (id === 'tale') {
      this.s.sound('uiOpen');
      this.subBody.innerHTML = '<div class="en-h" style="text-align:center;margin-bottom:.7rem">The Tale</div>' + LORE.map((p) => `<p>${p}</p>`).join('');
      this.openInfo();
    }
  }

  private openInfo(): void {
    this.subButtons.innerHTML = '';
    this.subButtons.appendChild(button('Back', () => this.closeSub(), 'sel'));
    this.confirmBtns = [];
    this.subOpen = 'info';
    this.sub.classList.add('on');
  }

  private openConfirm(): void {
    this.s.sound('uiOpen');
    this.subBody.innerHTML =
      '<div class="en-h" style="text-align:center;margin-bottom:.7rem">Begin Anew?</div>' +
      `<p style="text-align:center">${esc('A chronicle of thy journey already exists. To begin anew is to let it be overwritten when next thou restest.')}</p>`;
    this.subButtons.innerHTML = '';
    const yes = button('Begin Anew', () => this.confirmNew(), 'danger');
    const no = button('Turn Back', () => this.closeSub());
    this.confirmBtns = [yes, no];
    add(this.subButtons, yes, no);
    this.confirmSel = 1;
    this.paintConfirm();
    this.subOpen = 'confirm';
    this.sub.classList.add('on');
  }

  private paintConfirm(): void {
    this.confirmBtns.forEach((b, i) => b.classList.toggle('sel', i === this.confirmSel));
  }

  private confirmNew(): void {
    const opts = this.opts;
    if (!opts) return;
    this.sub.classList.remove('on');
    this.subOpen = 'none';
    this.s.sound('uiSelect');
    this.hide();
    opts.onNew();
  }

  private closeSub(): void {
    if (this.subOpen === 'none') return;
    this.subOpen = 'none';
    this.sub.classList.remove('on');
    this.s.sound('uiBack');
  }

  update(dt: number): void {
    if (this.hideIn > 0) {
      this.hideIn -= dt;
      if (this.hideIn <= 0 && !this.active) this.node.className = 'en-screen en-title';
    }
    if (!this.active) return;
    if (this.armed) {
      // One frame after display:flex so the opacity transition runs.
      this.armed = false;
      this.node.classList.add('on');
      return;
    }
    // If something else started the game (debug hooks), get out of the way.
    if (this.ctx.mode !== 'title') {
      this.hide();
      return;
    }
    const input = this.ctx.input;
    const up = input.keyPressed('ArrowUp') || input.keyPressed('KeyW');
    const down = input.keyPressed('ArrowDown') || input.keyPressed('KeyS');
    const left = input.keyPressed('ArrowLeft') || input.keyPressed('KeyA');
    const right = input.keyPressed('ArrowRight') || input.keyPressed('KeyD');
    const ok = input.keyPressed('Enter') || input.keyPressed('NumpadEnter') || input.keyPressed('Space');
    const back = input.keyPressed('Escape') || input.keyPressed('Backspace');

    if (this.subOpen === 'info') {
      if (ok || back) this.closeSub();
      return;
    }
    if (this.subOpen === 'confirm') {
      if (left || right || up || down) {
        this.confirmSel = this.confirmSel === 0 ? 1 : 0;
        this.paintConfirm();
        this.s.sound('uiMove');
      } else if (back) {
        this.closeSub();
      } else if (ok) {
        if (this.confirmSel === 0) this.confirmNew();
        else this.closeSub();
      }
      return;
    }
    if (up) this.move(-1);
    else if (down) this.move(1);
    else if (ok) this.activate();
  }
}

// ───────── death ─────────

export class DeathScreen {
  active = false;
  private ctx: GameContext;
  private node: HTMLDivElement;
  private prompt: HTMLElement;
  private cb: (() => void) | null = null;
  private t = 0;
  private armed = false;
  private hideIn = 0;

  constructor(private s: Shared) {
    this.ctx = s.ctx;
    this.node = div('en-screen en-death');
    this.prompt = el('p', '', 'Press <span class="en-key">Enter</span> to rise again at the last shrine');
    add(this.node, el('h1', '', 'Thou Art Slain'), div('', ruleSvg()), this.prompt);
    this.node.addEventListener('click', () => this.accept());
    s.root.appendChild(this.node);
  }

  show(onContinue: () => void): void {
    this.cb = onContinue;
    this.active = true;
    this.t = 0;
    this.hideIn = 0;
    this.prompt.classList.remove('on');
    this.node.className = 'en-screen en-death live';
    this.node.style.pointerEvents = '';
    this.armed = true;
  }

  private accept(): void {
    if (!this.active || this.t < 3.4) return;
    this.active = false;
    this.s.sound('uiSelect');
    this.node.classList.remove('on');
    this.node.style.pointerEvents = 'none';
    this.node.style.transitionDuration = '.7s';
    this.hideIn = 0.75;
    const cb = this.cb;
    this.cb = null;
    if (cb) cb();
  }

  update(dt: number): void {
    if (this.hideIn > 0) {
      this.hideIn -= dt;
      if (this.hideIn <= 0 && !this.active) {
        this.node.className = 'en-screen en-death';
        this.node.style.transitionDuration = '';
      }
    }
    if (!this.active) return;
    if (this.armed) {
      this.armed = false;
      this.node.style.transitionDuration = '';
      this.node.classList.add('on');
      return;
    }
    this.t += dt;
    if (this.t >= 3.4) this.prompt.classList.add('on');
    const input = this.ctx.input;
    if (input.keyPressed('Enter') || input.keyPressed('NumpadEnter') || input.keyPressed('Space') || input.keyPressed('KeyE')) this.accept();
  }
}

// ───────── ending ─────────

export class EndingScreen {
  active = false;
  private ctx: GameContext;
  private node: HTMLDivElement;
  private line: HTMLDivElement;
  private lines: string[] = [];
  private cb: (() => void) | null = null;
  private idx = -1;
  /** 0 pre-roll · 1 fading in · 2 holding · 3 fading out */
  private phase = 0;
  private t = 0;
  private hideIn = 0;

  constructor(private s: Shared) {
    this.ctx = s.ctx;
    this.node = div('en-screen en-ending');
    this.line = div('ln');
    add(this.node, this.line, div('skip', 'Enter &mdash; onward &nbsp;&middot;&nbsp; Esc &mdash; skip'));
    this.node.addEventListener('click', () => this.advance());
    s.root.appendChild(this.node);
  }

  show(lines: string[], onDone: () => void): void {
    this.lines = lines.filter((l) => typeof l === 'string' && l.length > 0);
    this.lines.push('\u0000EVERNIGHT');
    this.cb = onDone;
    this.active = true;
    this.idx = -1;
    this.phase = 0;
    this.t = 1.6;
    this.hideIn = 0;
    this.line.className = 'ln';
    this.node.className = 'en-screen en-ending live';
    this.node.style.pointerEvents = '';
  }

  private finish(): void {
    if (!this.active) return;
    this.active = false;
    this.line.classList.remove('on');
    this.node.style.pointerEvents = 'none';
    this.hideIn = 1.5;
    const cb = this.cb;
    this.cb = null;
    if (cb) cb();
  }

  /** Player input: hurry the current line along. */
  private advance(): void {
    if (!this.active) return;
    if (this.phase === 1 || this.phase === 2) {
      this.phase = 3;
      this.t = 0.6;
      this.line.classList.remove('on');
    }
  }

  update(dt: number): void {
    if (this.hideIn > 0) {
      this.hideIn -= dt;
      if (this.hideIn <= 0 && !this.active) this.node.className = 'en-screen en-ending';
      else if (this.hideIn < 1.2) this.node.classList.remove('on');
    }
    if (!this.active) return;
    this.node.classList.add('on');
    const input = this.ctx.input;
    if (input.keyPressed('Escape')) {
      this.finish();
      return;
    }
    if (input.keyPressed('Enter') || input.keyPressed('NumpadEnter') || input.keyPressed('Space')) this.advance();

    this.t -= dt;
    if (this.t > 0) return;
    if (this.phase === 0 || this.phase === 3) {
      this.idx++;
      if (this.idx >= this.lines.length) {
        this.finish();
        return;
      }
      let text = this.lines[this.idx];
      const big = text.charCodeAt(0) === 0;
      if (big) text = text.slice(1);
      this.line.textContent = text;
      this.line.className = big ? 'ln big' : 'ln';
      this.phase = 1;
      this.t = 0.05;
    } else if (this.phase === 1) {
      this.line.classList.add('on');
      this.phase = 2;
      const text = this.lines[this.idx];
      this.t = 1.4 + 2.4 + text.length * 0.05;
    } else {
      this.line.classList.remove('on');
      this.phase = 3;
      this.t = 1.5;
    }
  }
}
