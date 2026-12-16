/**
 * Per-region atmosphere blended by position: palette, fog, hemisphere +
 * moonlight, post grade — and the fixed pool of point lights that is handed
 * out each frame to whichever registered light sources matter most.
 */
import * as THREE from 'three';
import type { GameContext, LightSource } from '../core/contracts';
import { REGIONS } from '../core/regions';
import type { RegionPalette } from '../core/regions';
import { damp } from '../core/rng';
import { MOON_DIR, REGION_COUNT, regionWeights } from './layout';

/** three r170 lights are physical: a Lambert surface reflects irradiance / π. */
const AMBIENT_GAIN = 9.5;
const MOON_GAIN = 2.9;
const POOL_SIZE = 6;

export class BlendedPalette {
  skyTop = new THREE.Color();
  skyHorizon = new THREE.Color();
  cloud = new THREE.Color();
  cloudAlt = new THREE.Color();
  fog = new THREE.Color();
  ambient = new THREE.Color();
  light = new THREE.Color();
  moon = new THREE.Color();
  water = new THREE.Color();
  fogFar = 300;
  lightIntensity = 1;
  moonSize = 1;
  moonPhase = 0;
  stars = 0;
  saturation = 1;
  contrast = 1;

  lerp(o: BlendedPalette, t: number): void {
    this.skyTop.lerp(o.skyTop, t);
    this.skyHorizon.lerp(o.skyHorizon, t);
    this.cloud.lerp(o.cloud, t);
    this.cloudAlt.lerp(o.cloudAlt, t);
    this.fog.lerp(o.fog, t);
    this.ambient.lerp(o.ambient, t);
    this.light.lerp(o.light, t);
    this.moon.lerp(o.moon, t);
    this.water.lerp(o.water, t);
    this.fogFar += (o.fogFar - this.fogFar) * t;
    this.lightIntensity += (o.lightIntensity - this.lightIntensity) * t;
    this.moonSize += (o.moonSize - this.moonSize) * t;
    this.moonPhase += (o.moonPhase - this.moonPhase) * t;
    this.stars += (o.stars - this.stars) * t;
    this.saturation += (o.saturation - this.saturation) * t;
    this.contrast += (o.contrast - this.contrast) * t;
  }
}

const COLOR_KEYS = ['skyTop', 'skyHorizon', 'cloud', 'cloudAlt', 'fog', 'ambient', 'light', 'moon', 'water'] as const;
const NUM_KEYS = ['fogFar', 'lightIntensity', 'moonSize', 'moonPhase', 'stars', 'saturation', 'contrast'] as const;

interface PoolSlot {
  light: THREE.PointLight;
  source: LightSource | null;
  fade: number;
  /** Per-slot phase so torches do not flicker in unison. */
  phase: number;
}

export class Atmosphere {
  readonly palette = new BlendedPalette();
  private target = new BlendedPalette();
  private regionColors: Record<(typeof COLOR_KEYS)[number], THREE.Color>[];
  private weights = new Float32Array(REGION_COUNT);
  private tmp = new THREE.Color();
  private first = true;

  readonly fog: THREE.Fog;
  readonly hemi: THREE.HemisphereLight;
  readonly moonLight: THREE.DirectionalLight;

  readonly sources: LightSource[] = [];
  private slots: PoolSlot[] = [];
  private picks: (LightSource | null)[] = new Array(POOL_SIZE).fill(null);
  private pickScores = new Float32Array(POOL_SIZE);
  private selectTimer = 0;
  private time = 0;
  private grade = { saturation: 1, contrast: 1 };

  constructor(private ctx: GameContext) {
    this.regionColors = REGIONS.map((r) => {
      const o = {} as Record<(typeof COLOR_KEYS)[number], THREE.Color>;
      for (const k of COLOR_KEYS) o[k] = new THREE.Color(r.palette[k]);
      return o;
    });

    const scene = ctx.scene;
    this.fog = new THREE.Fog(0x101020, 40, 300);
    scene.fog = this.fog;

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 1);
    this.hemi.name = 'worldAmbient';
    scene.add(this.hemi);

    this.moonLight = new THREE.DirectionalLight(0xffffff, 1);
    this.moonLight.name = 'moonlight';
    this.moonLight.castShadow = false;
    scene.add(this.moonLight);
    scene.add(this.moonLight.target);

    for (let i = 0; i < POOL_SIZE; i++) {
      const light = new THREE.PointLight(0xffaa55, 0, 12, 1);
      light.name = `poolLight${i}`;
      light.castShadow = false;
      light.position.set(0, -1000, 0);
      scene.add(light);
      this.slots.push({ light, source: null, fade: 0, phase: i * 1.7 });
    }
  }

  addLight(l: LightSource): LightSource {
    if (!this.sources.includes(l)) this.sources.push(l);
    return l;
  }

  removeLight(l: LightSource): void {
    const i = this.sources.indexOf(l);
    if (i >= 0) {
      this.sources[i] = this.sources[this.sources.length - 1];
      this.sources.pop();
    }
    // its slot (if any) fades out on its own once it is no longer picked
  }

  private computeTarget(x: number, z: number): void {
    const w = regionWeights(x, z, this.weights);
    const t = this.target;
    for (const k of COLOR_KEYS) t[k].setRGB(0, 0, 0);
    for (const k of NUM_KEYS) t[k] = 0;
    for (let i = 0; i < REGION_COUNT; i++) {
      const wi = w[i];
      if (wi <= 0) continue;
      const pal: RegionPalette = REGIONS[i].palette;
      const cols = this.regionColors[i];
      for (const k of COLOR_KEYS) {
        this.tmp.copy(cols[k]).multiplyScalar(wi);
        t[k].add(this.tmp);
      }
      for (const k of NUM_KEYS) t[k] += pal[k] * wi;
    }
  }

  private selectLights(focus: THREE.Vector3): void {
    const picks = this.picks;
    const scores = this.pickScores;
    for (let i = 0; i < POOL_SIZE; i++) {
      picks[i] = null;
      scores[i] = 0;
    }
    const src = this.sources;
    for (let i = 0; i < src.length; i++) {
      const s = src[i];
      const dx = s.position.x - focus.x;
      const dy = s.position.y - focus.y;
      const dz = s.position.z - focus.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      const reach = s.range + 70;
      if (d2 > reach * reach) continue;
      // bright, far-reaching and near wins; currently lit sources get a bonus to stop thrashing
      let score = (s.intensity * (6 + s.range)) / (36 + d2);
      for (let k = 0; k < POOL_SIZE; k++) {
        if (this.slots[k].source === s) {
          score *= 1.35;
          break;
        }
      }
      if (score <= scores[POOL_SIZE - 1]) continue;
      let j = POOL_SIZE - 1;
      while (j > 0 && scores[j - 1] < score) {
        scores[j] = scores[j - 1];
        picks[j] = picks[j - 1];
        j--;
      }
      scores[j] = score;
      picks[j] = s;
    }
  }

  private updatePool(dt: number, focus: THREE.Vector3): void {
    this.selectTimer -= dt;
    if (this.selectTimer <= 0) {
      this.selectTimer = 0.12;
      this.selectLights(focus);
    }
    const picks = this.picks;
    const slots = this.slots;
    const fadeStep = dt * 3.2;

    for (let i = 0; i < POOL_SIZE; i++) {
      const slot = slots[i];
      let wanted = false;
      if (slot.source) {
        for (let k = 0; k < POOL_SIZE; k++) {
          if (picks[k] === slot.source) {
            wanted = true;
            break;
          }
        }
      }
      if (wanted) {
        slot.fade = Math.min(1, slot.fade + fadeStep);
      } else {
        slot.fade = Math.max(0, slot.fade - fadeStep);
        if (slot.fade <= 0) {
          slot.source = null;
          // take the best pick nobody is showing yet
          for (let k = 0; k < POOL_SIZE; k++) {
            const p = picks[k];
            if (!p) continue;
            let taken = false;
            for (let m = 0; m < POOL_SIZE; m++) {
              if (slots[m].source === p) {
                taken = true;
                break;
              }
            }
            if (!taken) {
              slot.source = p;
              break;
            }
          }
        }
      }

      const light = slot.light;
      const s = slot.source;
      if (!s || slot.fade <= 0) {
        light.intensity = 0;
        continue;
      }
      light.position.copy(s.position);
      light.color.setHex(s.color);
      light.distance = s.range;
      let k = 1;
      if (s.flicker) {
        const t = this.time * 9 + slot.phase;
        k = 0.82 + 0.1 * Math.sin(t) + 0.06 * Math.sin(t * 2.7 + 1.3) + 0.05 * Math.sin(t * 6.1 + slot.phase);
      }
      light.intensity = s.intensity * s.range * 0.9 * k * slot.fade;
    }
  }

  update(dt: number, focus: THREE.Vector3): void {
    this.time += dt;
    this.computeTarget(focus.x, focus.z);
    if (this.first) {
      this.palette.lerp(this.target, 1);
      this.first = false;
    } else {
      this.palette.lerp(this.target, damp(1.6, dt));
    }
    const p = this.palette;

    this.fog.color.copy(p.fog);
    this.fog.far = p.fogFar;
    this.fog.near = p.fogFar * 0.15;

    // ambient: the palette's ambient lifted toward the horizon glow so nights stay readable
    this.hemi.color.copy(p.ambient).lerp(p.skyHorizon, 0.22);
    this.hemi.groundColor.copy(p.ambient).multiplyScalar(0.62).lerp(p.fog, 0.2);
    this.hemi.intensity = AMBIENT_GAIN;

    this.moonLight.color.copy(p.light);
    this.moonLight.intensity = p.lightIntensity * MOON_GAIN;
    this.moonLight.position.copy(focus).addScaledVector(MOON_DIR, 200);
    this.moonLight.target.position.copy(focus);

    const g = this.grade;
    if (Math.abs(g.saturation - p.saturation) > 0.002 || Math.abs(g.contrast - p.contrast) > 0.002) {
      g.saturation = p.saturation;
      g.contrast = p.contrast;
      this.ctx.art.pipeline.setGrade(g);
    }

    this.updatePool(dt, focus);
  }

  /** Jump straight to the palette at the focus (teleports, respawns). */
  snap(): void {
    this.first = true;
  }
}
