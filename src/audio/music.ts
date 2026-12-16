/**
 * Generative score engine.
 *
 * A CuePlayer owns one cue's layers and schedules them a little ahead of the
 * AudioContext clock in sixteenth-note steps. The MusicDirector cross-fades
 * between players when the wanted cue changes.
 */
import type { MusicCue } from '../core/contracts';
import type { AudioEngine, Graph } from './engine';
import { cueDef, REST, type CueDef } from './cues';
import { Instruments, type Sustained } from './instruments';
import { thunderSynth } from './sfx';
import { crackle, rand, type Out } from './synth';

const LOOKAHEAD = 0.3;
export const CROSSFADE = 2.5;

const randInt = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1));
/** Phrase openers: root, third, fifth, octave (as scale degrees). */
const OPENERS = [0, 2, 4, 4, 7];

class CuePlayer {
  /** AudioContext time after which this player is silent and can be disposed; 0 while alive. */
  silentAt = 0;

  private out: GainNode;
  private wet: GainNode;
  private o: Out;
  private sustained: Sustained[] = [];
  private step = 0;
  private nextTime: number;
  private stepDur: number;
  private chord: readonly number[];
  private chordNotes: number[] = [];
  private resync = false;

  private mDeg = 0;
  private mLeft = 0;
  private mRest: number;
  private motifIdx = 0;
  private motifWait = 0;
  private thunderAt: number;

  constructor(private g: Graph, private inst: Instruments, readonly def: CueDef, fadeIn: number) {
    const ac = g.ac;
    const t = ac.currentTime;
    this.out = ac.createGain();
    this.out.gain.setValueAtTime(0, t);
    this.out.gain.linearRampToValueAtTime(def.gain, t + fadeIn);
    this.out.connect(g.music);
    this.wet = ac.createGain();
    this.wet.gain.value = def.wet;
    this.out.connect(this.wet);
    this.wet.connect(g.musicWet);
    this.o = { ac, dest: this.out, white: g.white, brown: g.brown };

    this.stepDur = 60 / def.tempo / 4;
    this.nextTime = t + 0.08;
    this.chord = def.chords[0];
    this.mRest = def.melody?.motif ? 4 : randInt(2, 6);
    this.thunderAt = t + rand(6, 20);

    const start = t + 0.05;
    if (def.drone) {
      this.sustained.push(inst.drone(this.o, start, def.root + 12 * def.drone.octave, def.drone.gain, def.drone.cutoff, !!def.drone.fifth));
    }
    if (def.amb?.wind) this.sustained.push(inst.wind(this.o, start, def.amb.wind));
    if (def.amb?.water) this.sustained.push(inst.water(this.o, start, def.amb.water));
  }

  schedule(now: number): void {
    if (this.silentAt) return;
    if (this.nextTime < now - 0.05) {
      // The frame loop stalled (tab hidden). Skip ahead rather than machine-gunning the backlog.
      this.nextTime = now + 0.05;
      this.resync = true;
    }
    while (this.nextTime < now + LOOKAHEAD) {
      this.tick(this.step, this.nextTime);
      this.step++;
      this.nextTime += this.stepDur;
    }
  }

  fadeOut(now: number, seconds: number): void {
    if (this.silentAt) return;
    const gain = this.out.gain;
    const cur = gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(cur, now);
    gain.linearRampToValueAtTime(0, now + seconds);
    for (const s of this.sustained) s.stop(now + seconds + 0.1);
    this.silentAt = now + seconds + 0.25;
  }

  dispose(): void {
    try {
      this.out.disconnect();
      this.wet.disconnect();
    } catch {
      /* ignore */
    }
  }

  private degToMidi(deg: number): number {
    const scale = this.def.scale;
    const n = scale.length;
    const oct = Math.floor(deg / n);
    return this.def.root + scale[deg - oct * n] + 12 * oct;
  }

  private tick(s: number, t: number): void {
    const d = this.def;
    const inst = this.inst;
    const o = this.o;
    const stepsPerChord = d.chordBeats * 4;
    const inChord = s % stepsPerChord;
    const chordStart = inChord === 0;

    if (chordStart || this.resync) {
      this.chord = d.chords[Math.floor(s / stepsPerChord) % d.chords.length];
      const dur = (stepsPerChord - inChord) * this.stepDur;
      if (d.pad && dur > 0.4) {
        const shift = d.root + 12 * (d.pad.octave ?? 0);
        this.chordNotes.length = 0;
        for (let i = 0; i < this.chord.length; i++) this.chordNotes.push(shift + this.chord[i]);
        inst.padChord(o, t, this.chordNotes, dur, d.pad);
      }
      this.resync = false;
    }

    if (chordStart) {
      if (d.choir && Math.random() < d.choir.chance) {
        const tone = this.chord[1 + Math.floor(Math.random() * (this.chord.length - 1))];
        const dur = stepsPerChord * this.stepDur * rand(0.5, 0.8);
        inst.choir(o, t + rand(0, this.stepDur * 2), d.root + tone + 12 * d.choir.octave, dur, d.choir.gain, d.choir.vowel);
        if (Math.random() < 0.5) {
          inst.choir(o, t + rand(0.2, 0.8), d.root + this.chord[0] + 12 * d.choir.octave, dur, d.choir.gain * 0.7, d.choir.vowel);
        }
      }
      if (d.bell && d.bell.every <= 0 && Math.random() < d.bell.chance) this.toll(t);
    }
    if (d.bell && d.bell.every > 0 && s % d.bell.every === 0) this.toll(t);

    if (d.drums) {
      const i = s & 15;
      const dr = d.drums;
      const hum = 0.85 + Math.random() * 0.25;
      let c: string;
      if (dr.kick && (c = dr.kick[i]) && (c === 'x' || c === 'X')) inst.kick(o, t, dr.gain * (c === 'X' ? 1 : 0.65) * hum);
      if (dr.tom && (c = dr.tom[i]) && (c === 'x' || c === 'X')) inst.tom(o, t, dr.gain * (c === 'X' ? 0.8 : 0.55) * hum, i > 11 ? 95 : 125);
      if (dr.deep && (c = dr.deep[i]) && (c === 'x' || c === 'X')) inst.deep(o, t, dr.gain * (c === 'X' ? 1 : 0.6) * hum);
      if (dr.shaker && (c = dr.shaker[i]) && (c === 'x' || c === 'X')) inst.shaker(o, t, dr.gain * (i % 4 === 0 ? 0.14 : 0.07) * hum);
    }

    if (d.ostinato && s % d.ostinato.grid === 0) {
      const os = d.ostinato;
      const deg = os.pattern[(s / os.grid) % os.pattern.length];
      if (deg !== REST) {
        const midi = this.degToMidi(deg) + 12 * os.octave + this.chord[0];
        const accent = (s / os.grid) % 4 === 0 ? 1.15 : 0.85;
        inst.pulse(o, t, midi, this.stepDur * os.grid * 0.9, os.gain * accent, os.cutoff);
      }
    }

    if (d.melody && s % d.melody.grid === 0) this.melodySlot(t);

    const amb = d.amb;
    if (amb) {
      if (amb.crackle && Math.random() < amb.crackle * 0.5) {
        crackle(o, t, this.stepDur, Math.random() < 0.3 ? 2 : 1, 1400, 5200, 0.07);
      }
      if (amb.thunder && t >= this.thunderAt) {
        thunderSynth(o, t, rand(0.75, 1.1), amb.thunder * rand(0.5, 1));
        this.thunderAt = t + rand(18, 46);
      }
    }
  }

  private toll(t: number): void {
    const b = this.def.bell!;
    const pool = b.notes ?? this.chord;
    const n = pool[Math.floor(Math.random() * pool.length)];
    this.inst.bell(this.o, t, this.def.root + n + 12 * b.octave, b.gain, 5.5);
  }

  private melodySlot(t: number): void {
    const m = this.def.melody!;
    const slot = m.grid * this.stepDur;

    if (m.motif) {
      if (this.motifWait > 0) {
        this.motifWait--;
        return;
      }
      if (this.mRest > 0) {
        this.mRest--;
        return;
      }
      const note = m.motif[this.motifIdx];
      this.motifIdx = (this.motifIdx + 1) % m.motif.length;
      this.motifWait = note[1] - 1;
      if (note[0] !== REST) this.sing(t, note[0], note[1] * slot);
      return;
    }

    if (this.mRest > 0) {
      this.mRest--;
      return;
    }
    if (this.mLeft === 0) {
      if (Math.random() >= m.density) return;
      this.mLeft = randInt(m.phrase[0], m.phrase[1]);
      this.mDeg = OPENERS[Math.floor(Math.random() * OPENERS.length)];
    }
    // Resolve the last note of a phrase onto a stable degree.
    if (this.mLeft === 1) this.mDeg = this.snapStable(this.mDeg);
    const long = m.voice === 'horn' && Math.random() < 0.45 ? 2 : 1;
    this.sing(t, this.mDeg, long * slot);
    this.mLeft--;
    if (this.mLeft === 0) {
      this.mRest = randInt(m.rest[0], m.rest[1]) + (long - 1);
    } else {
      const stepSize = 1 + Math.floor(Math.random() * m.leap);
      let dir = Math.random() < 0.5 ? -1 : 1;
      if (this.mDeg > 8) dir = -1;
      else if (this.mDeg < -1) dir = 1;
      this.mDeg += dir * stepSize;
      this.mRest = long - 1 + (Math.random() < 0.22 ? 1 : 0);
    }
  }

  private snapStable(deg: number): number {
    const n = this.def.scale.length;
    let best = deg;
    let bestDist = 99;
    for (let d = deg - 2; d <= deg + 2; d++) {
      const idx = ((d % n) + n) % n;
      if (idx === 0 || idx === 2 || idx === 4) {
        const dist = Math.abs(d - deg);
        if (dist < bestDist) {
          bestDist = dist;
          best = d;
        }
      }
    }
    return best;
  }

  private sing(t: number, deg: number, dur: number): void {
    const m = this.def.melody!;
    const midi = this.degToMidi(deg) + 12 * m.octave;
    const at = t + Math.random() * 0.014;
    const vel = m.gain * (0.72 + Math.random() * 0.33);
    const o = this.o;
    switch (m.voice) {
      case 'harp':
      case 'lute':
        this.inst.pluck(o, at, midi, vel, m.voice);
        if (m.echo) this.inst.pluck(o, at + m.grid * this.stepDur * 0.5, midi + 12, vel * 0.28, m.voice);
        break;
      case 'glass':
        this.inst.glass(o, at, midi, vel);
        if (m.echo) this.inst.glass(o, at + m.grid * this.stepDur * 0.5, midi + 12, vel * 0.3);
        break;
      case 'horn':
        this.inst.horn(o, at, midi, dur * 0.95, vel);
        break;
    }
  }
}

export class MusicDirector {
  private wanted: MusicCue = 'silence';
  private playing: MusicCue = 'silence';
  private current: CuePlayer | null = null;
  private dying: CuePlayer[] = [];
  private inst: Instruments | null = null;
  private instFor: AudioContext | null = null;

  constructor(private engine: AudioEngine) {}

  setCue(cue: MusicCue): void {
    this.wanted = cue;
  }

  get cue(): MusicCue {
    return this.wanted;
  }

  update(): void {
    const g = this.engine.graph;
    if (!g || g.ac.state !== 'running') return;
    try {
      const now = g.ac.currentTime;
      if (this.wanted !== this.playing) this.switchTo(g, this.wanted, now);
      if (this.current) this.current.schedule(now);
      for (let i = this.dying.length - 1; i >= 0; i--) {
        if (now >= this.dying[i].silentAt) {
          this.dying[i].dispose();
          this.dying.splice(i, 1);
        }
      }
    } catch (err) {
      console.warn('[audio] music scheduler error', err);
    }
  }

  private switchTo(g: Graph, cue: MusicCue, now: number): void {
    if (this.current) {
      this.current.fadeOut(now, CROSSFADE);
      this.dying.push(this.current);
      this.current = null;
    }
    this.playing = cue;
    const def = cueDef(cue);
    if (!def) return;
    if (!this.inst || this.instFor !== g.ac) {
      this.inst = new Instruments(g.ac);
      this.instFor = g.ac;
    }
    // Battle music should arrive faster than a landscape does.
    const fadeIn = cue === 'combat' || cue === 'boss' ? 1.0 : CROSSFADE;
    this.current = new CuePlayer(g, this.inst, def, fadeIn);
  }
}
