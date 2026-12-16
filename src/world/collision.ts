/**
 * Static collision: circles and oriented boxes in a uniform spatial hash.
 * Box orientation follows three.js rotation about Y: a local point (x,z)
 * maps to world (x·cos + z·sin, -x·sin + z·cos).
 */
import type * as THREE from 'three';
import type { Collider } from '../core/contracts';
import { HALF_SIZE, WORLD_SIZE } from './layout';

const CELL = 16;
const DIM = WORLD_SIZE / CELL;

export class CollisionWorld {
  private cells: (Collider[] | undefined)[] = new Array(DIM * DIM);
  private where = new Map<Collider, number[]>();
  count = 0;

  private static extent(c: Collider): number {
    return c.type === 'circle' ? (c.r ?? 0.5) : Math.hypot(c.hx ?? 0.5, c.hz ?? 0.5);
  }

  add(c: Collider): void {
    if (this.where.has(c)) return;
    const e = CollisionWorld.extent(c);
    const cx0 = Math.max(0, Math.min(DIM - 1, Math.floor((c.x - e + HALF_SIZE) / CELL)));
    const cx1 = Math.max(0, Math.min(DIM - 1, Math.floor((c.x + e + HALF_SIZE) / CELL)));
    const cz0 = Math.max(0, Math.min(DIM - 1, Math.floor((c.z - e + HALF_SIZE) / CELL)));
    const cz1 = Math.max(0, Math.min(DIM - 1, Math.floor((c.z + e + HALF_SIZE) / CELL)));
    const keys: number[] = [];
    for (let cz = cz0; cz <= cz1; cz++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const k = cz * DIM + cx;
        (this.cells[k] ??= []).push(c);
        keys.push(k);
      }
    }
    this.where.set(c, keys);
    this.count++;
  }

  remove(c: Collider): void {
    const keys = this.where.get(c);
    if (!keys) return;
    for (const k of keys) {
      const list = this.cells[k];
      if (!list) continue;
      const i = list.indexOf(c);
      if (i >= 0) {
        list[i] = list[list.length - 1];
        list.pop();
      }
    }
    this.where.delete(c);
    this.count--;
  }

  /** Pushes pos out of everything it overlaps. y is used against collider tops. */
  resolve(pos: THREE.Vector3, radius: number): boolean {
    let moved = false;
    for (let pass = 0; pass < 3; pass++) {
      let hit = false;
      const cx0 = Math.max(0, Math.floor((pos.x - radius + HALF_SIZE) / CELL));
      const cx1 = Math.min(DIM - 1, Math.floor((pos.x + radius + HALF_SIZE) / CELL));
      const cz0 = Math.max(0, Math.floor((pos.z - radius + HALF_SIZE) / CELL));
      const cz1 = Math.min(DIM - 1, Math.floor((pos.z + radius + HALF_SIZE) / CELL));
      for (let cz = cz0; cz <= cz1; cz++) {
        for (let cx = cx0; cx <= cx1; cx++) {
          const list = this.cells[cz * DIM + cx];
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const c = list[i];
            if (c.top !== undefined && pos.y >= c.top - 0.05) continue;
            if (c.type === 'circle') {
              const rr = (c.r ?? 0.5) + radius;
              const dx = pos.x - c.x;
              const dz = pos.z - c.z;
              const d2 = dx * dx + dz * dz;
              if (d2 >= rr * rr) continue;
              const d = Math.sqrt(d2);
              if (d > 1e-5) {
                const k = (rr - d) / d;
                pos.x += dx * k;
                pos.z += dz * k;
              } else {
                pos.x += rr;
              }
              hit = true;
            } else {
              const rot = c.rot ?? 0;
              const cs = Math.cos(rot);
              const sn = Math.sin(rot);
              const dx = pos.x - c.x;
              const dz = pos.z - c.z;
              // world → box local (inverse rotation)
              const lx = dx * cs - dz * sn;
              const lz = dx * sn + dz * cs;
              const hx = c.hx ?? 0.5;
              const hz = c.hz ?? 0.5;
              const qx = lx < -hx ? -hx : lx > hx ? hx : lx;
              const qz = lz < -hz ? -hz : lz > hz ? hz : lz;
              let px = lx - qx;
              let pz = lz - qz;
              const d2 = px * px + pz * pz;
              if (d2 >= radius * radius) continue;
              let nlx = lx;
              let nlz = lz;
              if (d2 > 1e-10) {
                const d = Math.sqrt(d2);
                const k = (radius - d) / d;
                nlx += px * k;
                nlz += pz * k;
              } else {
                // centre is inside the box: leave through the nearest face
                const ex = hx - Math.abs(lx);
                const ez = hz - Math.abs(lz);
                if (ex < ez) nlx = (lx >= 0 ? 1 : -1) * (hx + radius);
                else nlz = (lz >= 0 ? 1 : -1) * (hz + radius);
                px = pz = 0;
              }
              // box local → world
              pos.x = c.x + nlx * cs + nlz * sn;
              pos.z = c.z - nlx * sn + nlz * cs;
              hit = true;
            }
          }
        }
      }
      if (!hit) break;
      moved = true;
    }
    return moved;
  }

  /** True if any collider lies within `radius` of the point (ignores tops). */
  overlaps(x: number, z: number, radius: number): boolean {
    const cx0 = Math.max(0, Math.floor((x - radius + HALF_SIZE) / CELL));
    const cx1 = Math.min(DIM - 1, Math.floor((x + radius + HALF_SIZE) / CELL));
    const cz0 = Math.max(0, Math.floor((z - radius + HALF_SIZE) / CELL));
    const cz1 = Math.min(DIM - 1, Math.floor((z + radius + HALF_SIZE) / CELL));
    for (let cz = cz0; cz <= cz1; cz++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const list = this.cells[cz * DIM + cx];
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const c = list[i];
          const dx = x - c.x;
          const dz = z - c.z;
          if (c.type === 'circle') {
            const rr = (c.r ?? 0.5) + radius;
            if (dx * dx + dz * dz < rr * rr) return true;
          } else {
            const rot = c.rot ?? 0;
            const cs = Math.cos(rot);
            const sn = Math.sin(rot);
            const lx = dx * cs - dz * sn;
            const lz = dx * sn + dz * cs;
            const hx = c.hx ?? 0.5;
            const hz = c.hz ?? 0.5;
            const px = Math.abs(lx) - hx;
            const pz = Math.abs(lz) - hz;
            const ox = px > 0 ? px : 0;
            const oz = pz > 0 ? pz : 0;
            if (ox * ox + oz * oz < radius * radius) return true;
          }
        }
      }
    }
    return false;
  }

  /**
   * True if the 2D segment (ax,az)→(bx,bz) crosses a collider whose top is
   * above the segment's height there (ay→by are the line's heights).
   * Colliders containing either endpoint are ignored.
   */
  segmentBlocked(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const ex = bx - ax;
    const ez = bz - az;
    const len = Math.hypot(ex, ez);
    const steps = Math.max(1, Math.ceil(len / (CELL * 0.25)));
    let lastKey = -1;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = ax + ex * t;
      const z = az + ez * t;
      const cx = Math.floor((x + HALF_SIZE) / CELL);
      const cz = Math.floor((z + HALF_SIZE) / CELL);
      if (cx < 0 || cz < 0 || cx >= DIM || cz >= DIM) continue;
      const key = cz * DIM + cx;
      if (key === lastKey) continue;
      lastKey = key;
      const list = this.cells[key];
      if (!list) continue;
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        let tHit = -1;
        if (c.type === 'circle') {
          const r = c.r ?? 0.5;
          const fx = ax - c.x;
          const fz = az - c.z;
          const A = ex * ex + ez * ez;
          const B = 2 * (fx * ex + fz * ez);
          const C = fx * fx + fz * fz - r * r;
          const gx = bx - c.x;
          const gz = bz - c.z;
          // a collider that contains either endpoint (an actor seated on a throne) never blocks
          if (C <= 0 || gx * gx + gz * gz <= r * r) continue;
          if (A > 1e-9) {
            const disc = B * B - 4 * A * C;
            if (disc >= 0) {
              const t0 = (-B - Math.sqrt(disc)) / (2 * A);
              if (t0 >= 0 && t0 <= 1) tHit = t0;
            }
          }
        } else {
          const rot = c.rot ?? 0;
          const cs = Math.cos(rot);
          const sn = Math.sin(rot);
          const ox = (ax - c.x) * cs - (az - c.z) * sn;
          const oz = (ax - c.x) * sn + (az - c.z) * cs;
          const dx = ex * cs - ez * sn;
          const dz = ex * sn + ez * cs;
          const hx = c.hx ?? 0.5;
          const hz = c.hz ?? 0.5;
          let t0 = 0;
          let t1 = 1;
          let ok = true;
          if (Math.abs(dx) < 1e-9) {
            if (ox < -hx || ox > hx) ok = false;
          } else {
            let ta = (-hx - ox) / dx;
            let tb = (hx - ox) / dx;
            if (ta > tb) {
              const tmp = ta;
              ta = tb;
              tb = tmp;
            }
            t0 = Math.max(t0, ta);
            t1 = Math.min(t1, tb);
          }
          if (ok) {
            if (Math.abs(dz) < 1e-9) {
              if (oz < -hz || oz > hz) ok = false;
            } else {
              let ta = (-hz - oz) / dz;
              let tb = (hz - oz) / dz;
              if (ta > tb) {
                const tmp = ta;
                ta = tb;
                tb = tmp;
              }
              t0 = Math.max(t0, ta);
              t1 = Math.min(t1, tb);
            }
          }
          const startIn = Math.abs(ox) <= hx && Math.abs(oz) <= hz;
          const endIn = Math.abs(ox + dx) <= hx && Math.abs(oz + dz) <= hz;
          if (startIn || endIn) continue;
          if (ok && t0 <= t1) tHit = t0;
        }
        if (tHit < 0) continue;
        if (c.top !== undefined && ay + (by - ay) * tHit >= c.top) continue;
        return true;
      }
    }
    return false;
  }
}
