/**
 * Cached retro materials: Lambert-lit (or unlit), fog-enabled, one instance per
 * (texture, options) pair so the whole game shares a small set of programs.
 */
import * as THREE from 'three';
import type { MaterialOpts } from '../core/contracts';
import type { AnyTex, TextureLibrary } from './textures';

const CUTOUT: Partial<Record<AnyTex, true>> = { foliagePine: true, foliageLeaf: true, foliageAutumn: true, foliageWillow: true, grassBlade: true };
const ADDITIVE: Partial<Record<AnyTex, true>> = { glow: true, spark: true, flame: true, flameBlue: true, swirl: true, beam: true };

/** Extra knobs used inside the art module only. */
export interface InternalMatOpts extends MaterialOpts {
  /** Multiply vertex colours in (props bake tint + fake AO into them). */
  vertexColors?: boolean;
  /** Brightness multiplier above 1 for emissive surfaces so the bloom pass catches them. */
  boost?: number;
}

function canonical(o: InternalMatOpts): string {
  return JSON.stringify([
    o.color ?? null, o.emissive ?? null, o.emissiveIntensity ?? null, o.repeat ?? null, o.transparent ?? null,
    o.alphaTest ?? null, o.doubleSide ?? null, o.flat ?? null, o.unlit ?? null, o.vertexColors ?? null, o.boost ?? null,
  ]);
}

export class MaterialLibrary {
  private cache = new Map<string, THREE.Material>();
  private texCache = new Map<string, THREE.Texture>();

  constructor(private textures: TextureLibrary) {}

  /** Base texture, or a clone sharing the same GPU image when a repeat is requested. */
  texture(name: AnyTex, repeat?: [number, number]): THREE.Texture {
    const base = this.textures.get(name);
    if (!repeat || (repeat[0] === 1 && repeat[1] === 1)) return base;
    const key = `${name}|${repeat[0]}|${repeat[1]}`;
    let t = this.texCache.get(key);
    if (!t) {
      t = base.clone();
      t.repeat.set(repeat[0], repeat[1]);
      t.needsUpdate = true;
      this.texCache.set(key, t);
    }
    return t;
  }

  get(name: AnyTex, opts: InternalMatOpts = {}): THREE.Material {
    const key = name + canonical(opts);
    const hit = this.cache.get(key);
    if (hit) return hit;

    const map = this.texture(name, opts.repeat);
    const cutout = CUTOUT[name] === true;
    const additive = ADDITIVE[name] === true;
    const sprite = additive || name === 'smoke';
    const side = opts.doubleSide ?? (cutout || sprite) ? THREE.DoubleSide : THREE.FrontSide;
    const transparent = opts.transparent ?? sprite;
    const alphaTest = opts.alphaTest ?? (cutout && !opts.transparent ? 0.45 : 0);
    const color = new THREE.Color(opts.color ?? 0xffffff);
    if (opts.boost !== undefined) color.multiplyScalar(opts.boost);

    let mat: THREE.Material;
    if (opts.unlit || sprite) {
      const m = new THREE.MeshBasicMaterial({ map, color, side, transparent, alphaTest, fog: !sprite });
      if (additive) m.blending = THREE.AdditiveBlending;
      if (sprite) m.depthWrite = false;
      mat = m;
    } else {
      const m = new THREE.MeshLambertMaterial({ map, color, side, transparent, alphaTest, fog: true, flatShading: opts.flat === true });
      if (opts.emissive !== undefined) {
        m.emissive.setHex(opts.emissive);
        m.emissiveIntensity = opts.emissiveIntensity ?? 1;
        m.emissiveMap = map;
      }
      mat = m;
    }
    if (opts.vertexColors) mat.vertexColors = true;
    mat.name = `art:${name}`;
    this.cache.set(key, mat);
    return mat;
  }
}
