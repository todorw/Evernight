/** Tiny DOM helpers shared by every UI widget. */

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, html?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

export function div(cls?: string, html?: string): HTMLDivElement {
  return el('div', cls, html);
}

/** Append children and return the parent. */
export function add<T extends HTMLElement>(parent: T, ...children: (HTMLElement | null | undefined)[]): T {
  for (const c of children) if (c) parent.appendChild(c);
  return parent;
}

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
}

/** Writes textContent only when it actually changed (avoids needless layout). */
export class Text {
  private last = '';
  constructor(readonly node: HTMLElement) {}
  set(v: string): void {
    if (v === this.last) return;
    this.last = v;
    this.node.textContent = v;
  }
}

/** Toggles a class only on change. */
export class Flag {
  private on: boolean | null = null;
  constructor(private node: HTMLElement, private cls: string) {}
  set(v: boolean): void {
    if (v === this.on) return;
    this.on = v;
    this.node.classList.toggle(this.cls, v);
  }
  get value(): boolean {
    return this.on === true;
  }
}

/** Horizontal fill driven by transform: scaleX — compositor-only, no layout. */
export class Fill {
  private last = -1;
  constructor(private node: HTMLElement) {}
  set(frac: number): void {
    const f = frac < 0 ? 0 : frac > 1 ? 1 : frac;
    // Quantise so sub-pixel jitter does not touch the DOM.
    const q = Math.round(f * 1000) / 1000;
    if (q === this.last) return;
    this.last = q;
    this.node.style.transform = `scaleX(${q})`;
  }
}

export function fmtInt(n: number): string {
  return String(Math.max(0, Math.round(n)));
}

export function fmtTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m ${String(s % 60).padStart(2, '0')}s`;
}

export function capitalize(s: string): string {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}
