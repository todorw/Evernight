/**
 * Score definitions. Each cue describes a mode, a tempo and a set of layers;
 * the CuePlayer in music.ts turns them into scheduled notes.
 *
 * Chords are semitone offsets from the cue root (voiced by hand); melodies
 * walk the scale by degree.
 */
import type { MusicCue } from '../core/contracts';
import type { PadOpts, PluckVoice, Vowel } from './instruments';

export const REST = -99;

export interface MelodyDef {
  voice: PluckVoice | 'glass' | 'horn';
  gain: number;
  /** Octaves above the cue root. */
  octave: number;
  /** Sixteenth-steps per melody slot (2 = eighths, 4 = quarters). */
  grid: number;
  /** Chance per idle slot that a new phrase begins. */
  density: number;
  /** Min/max notes per phrase. */
  phrase: [number, number];
  /** Min/max idle slots after a phrase. */
  rest: [number, number];
  /** Largest scale-step leap. */
  leap: number;
  /** Fixed theme: [scale degree | REST, slots]. Replaces the random walk. */
  motif?: ReadonlyArray<readonly [number, number]>;
  /** Echo each note quietly an octave up, one slot later (shimmer). */
  echo?: boolean;
}

export interface CueDef {
  root: number;
  scale: readonly number[];
  tempo: number;
  chords: ReadonlyArray<readonly number[]>;
  /** Beats each chord lasts. */
  chordBeats: number;
  /** Overall cue level. */
  gain: number;
  /** Reverb send 0..1. */
  wet: number;
  pad?: PadOpts & { octave?: number };
  drone?: { gain: number; octave: number; cutoff: number; fifth?: boolean };
  melody?: MelodyDef;
  /** every > 0: toll each N steps; otherwise `chance` per chord change. */
  bell?: { gain: number; every: number; chance: number; octave: number; notes?: readonly number[] };
  choir?: { gain: number; chance: number; vowel: Vowel; octave: number };
  /** 16-step patterns, 'x' = hit, 'X' = accent, anything else = rest. */
  drums?: { gain: number; kick?: string; tom?: string; deep?: string; shaker?: string };
  ostinato?: { gain: number; pattern: readonly number[]; grid: number; octave: number; cutoff: number };
  amb?: { wind?: number; water?: number; crackle?: number; thunder?: number };
}

const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const AEOLIAN = [0, 2, 3, 5, 7, 8, 10];
const HARMONIC_MINOR = [0, 2, 3, 5, 7, 8, 11];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const IONIAN = [0, 2, 4, 5, 7, 9, 11];
const WHOLE_TONE = [0, 2, 4, 6, 8, 10];
const MINOR_PENTA = [0, 3, 5, 7, 10];
/** Octatonic-ish graveyard scale: minor seconds and tritones everywhere. */
const GRAVE = [0, 1, 3, 4, 6, 7, 10];

export const CUES: Record<Exclude<MusicCue, 'silence'>, CueDef> = {
  // The last lit hearth — gentle dorian, warm lute and soft pads, hearth crackle.
  hollowmere: {
    root: 50, scale: DORIAN, tempo: 66, chordBeats: 8, gain: 0.9, wet: 0.35,
    chords: [[0, 7, 12, 15], [5, 12, 17, 21], [-2, 5, 10, 14], [0, 7, 14, 15], [3, 10, 15, 19], [5, 12, 16, 21], [-2, 5, 12, 14], [0, 7, 12, 19]],
    pad: { wave: 'triangle', gain: 0.2, cutoff: 1100, lfoRate: 0.09, lfoDepth: 0.3, detune: 7, attack: 2.4, release: 3.2 },
    drone: { gain: 0.05, octave: -1, cutoff: 320, fifth: true },
    melody: { voice: 'lute', gain: 0.3, octave: 1, grid: 2, density: 0.24, phrase: [3, 7], rest: [5, 12], leap: 2 },
    bell: { gain: 0.035, every: 0, chance: 0.15, octave: 2 },
    amb: { wind: 0.035, crackle: 0.25 },
  },

  // Lanterns in the drowned trees — whole-tone clusters over a phrygian tune, dripping water.
  witchwood: {
    root: 49, scale: PHRYGIAN, tempo: 52, chordBeats: 8, gain: 0.9, wet: 0.55,
    chords: [[0, 4, 8, 14], [2, 6, 10, 16], [1, 5, 8, 13], [0, 6, 10, 16], [-2, 4, 8, 12], [1, 7, 13, 17]],
    pad: { wave: 'sawtooth', gain: 0.15, cutoff: 620, lfoRate: 0.13, lfoDepth: 0.55, detune: 14, attack: 3, release: 4 },
    drone: { gain: 0.07, octave: -1, cutoff: 240 },
    melody: { voice: 'glass', gain: 0.1, octave: 2, grid: 4, density: 0.2, phrase: [2, 4], rest: [4, 9], leap: 3, echo: true },
    choir: { gain: 0.045, chance: 0.35, vowel: 'oo', octave: 1 },
    bell: { gain: 0.03, every: 0, chance: 0.12, octave: 1, notes: [0, 6] },
    amb: { water: 0.11, wind: 0.04 },
  },

  // Where autumn never ends — wistful aeolian, the harp carries it, leaves ticking down.
  emberwood: {
    root: 45, scale: AEOLIAN, tempo: 74, chordBeats: 8, gain: 0.9, wet: 0.4,
    chords: [[0, 7, 12, 15], [-4, 3, 8, 12], [3, 10, 15, 19], [-2, 5, 10, 14], [0, 7, 12, 15], [5, 12, 15, 20], [-4, 3, 8, 15], [-5, 2, 7, 11]],
    pad: { wave: 'triangle', gain: 0.14, cutoff: 900, lfoRate: 0.08, lfoDepth: 0.25, detune: 6, attack: 2.2, release: 3 },
    drone: { gain: 0.04, octave: 0, cutoff: 300, fifth: true },
    melody: { voice: 'harp', gain: 0.34, octave: 2, grid: 2, density: 0.42, phrase: [4, 9], rest: [3, 7], leap: 2, echo: true },
    amb: { wind: 0.05, crackle: 0.5 },
  },

  // Where the dead do not rest — tritones, a tolling bell, moaning voices.
  gravemoor: {
    root: 47, scale: GRAVE, tempo: 44, chordBeats: 8, gain: 0.9, wet: 0.6,
    chords: [[0, 6, 13], [1, 7, 12], [0, 3, 6, 11], [-1, 6, 12, 13], [0, 6, 10, 13], [1, 4, 7, 12]],
    pad: { wave: 'sawtooth', gain: 0.13, cutoff: 480, lfoRate: 0.06, lfoDepth: 0.5, detune: 18, attack: 3.5, release: 4.5 },
    drone: { gain: 0.085, octave: -1, cutoff: 200 },
    melody: { voice: 'glass', gain: 0.06, octave: 2, grid: 4, density: 0.1, phrase: [2, 3], rest: [8, 16], leap: 4 },
    bell: { gain: 0.16, every: 32, chance: 0, octave: 0, notes: [0] },
    choir: { gain: 0.05, chance: 0.5, vowel: 'ah', octave: 1 },
    amb: { wind: 0.1, thunder: 0.12 },
  },

  // Still water under the white star — bright lydian, shimmering glass arpeggios.
  glasslake: {
    root: 53, scale: LYDIAN, tempo: 80, chordBeats: 8, gain: 0.85, wet: 0.5,
    chords: [[0, 7, 11, 16, 18], [2, 9, 14, 18], [-1, 4, 11, 16], [0, 7, 14, 16], [-3, 4, 9, 12, 16], [2, 9, 11, 18]],
    pad: { wave: 'triangle', gain: 0.17, cutoff: 2400, lfoRate: 0.11, lfoDepth: 0.3, detune: 8, attack: 2.5, release: 3.5, octave: 1 },
    drone: { gain: 0.035, octave: 0, cutoff: 500, fifth: true },
    melody: { voice: 'glass', gain: 0.13, octave: 2, grid: 2, density: 0.5, phrase: [4, 10], rest: [2, 6], leap: 2, echo: true },
    bell: { gain: 0.03, every: 0, chance: 0.2, octave: 3 },
    amb: { water: 0.09, wind: 0.025 },
  },

  // A crown that would not die — low brass, a funeral drum, storm on the hill.
  kingsrest: {
    root: 38, scale: HARMONIC_MINOR, tempo: 46, chordBeats: 8, gain: 0.95, wet: 0.5,
    chords: [[0, 7, 12, 15], [-4, 3, 8, 15], [-5, 2, 7, 11], [0, 7, 12, 15], [5, 12, 15, 20], [-2, 5, 10, 13], [-5, 2, 8, 11], [0, 7, 12, 14]],
    pad: { wave: 'sawtooth', gain: 0.13, cutoff: 520, lfoRate: 0.05, lfoDepth: 0.35, detune: 10, attack: 3, release: 4, octave: 1 },
    drone: { gain: 0.09, octave: 0, cutoff: 190 },
    melody: { voice: 'horn', gain: 0.13, octave: 1, grid: 8, density: 0.5, phrase: [2, 4], rest: [1, 3], leap: 2 },
    drums: { gain: 0.3, deep: 'X.......x.......' },
    bell: { gain: 0.05, every: 0, chance: 0.12, octave: 1, notes: [0, 7] },
    amb: { wind: 0.12, thunder: 0.3 },
  },

  // The throne at the end of night — ominous, a pulse like a heartbeat under storm.
  spires: {
    root: 40, scale: PHRYGIAN, tempo: 96, chordBeats: 8, gain: 0.9, wet: 0.5,
    chords: [[0, 7, 13, 15], [1, 8, 13, 17], [0, 6, 12, 15], [-2, 5, 10, 13], [0, 7, 13, 18], [1, 7, 13, 16]],
    pad: { wave: 'sawtooth', gain: 0.14, cutoff: 700, lfoRate: 0.17, lfoDepth: 0.6, detune: 16, attack: 2, release: 3, octave: 1 },
    drone: { gain: 0.08, octave: 0, cutoff: 220 },
    ostinato: { gain: 0.11, pattern: [0, REST, 0, REST, 0, REST, 1, REST, 0, REST, 0, REST, 0, 3, 1, REST], grid: 2, octave: 0, cutoff: 420 },
    melody: { voice: 'horn', gain: 0.09, octave: 1, grid: 8, density: 0.3, phrase: [2, 3], rest: [2, 5], leap: 1 },
    choir: { gain: 0.05, chance: 0.4, vowel: 'ah', octave: 2 },
    drums: { gain: 0.2, deep: 'x...............', kick: '........x.x.....' },
    amb: { wind: 0.07, thunder: 0.4 },
  },

  // Where the heavens pour — ethereal high pads, the endless fall of water.
  skyfall: {
    root: 55, scale: LYDIAN, tempo: 56, chordBeats: 8, gain: 0.85, wet: 0.65,
    chords: [[0, 7, 14, 16], [2, 9, 14, 18], [-3, 4, 11, 16], [0, 7, 11, 18], [-5, 2, 9, 14], [0, 4, 11, 14]],
    pad: { wave: 'sine', gain: 0.22, cutoff: 3200, lfoRate: 0.07, lfoDepth: 0.2, detune: 9, attack: 3.5, release: 5, octave: 1 },
    melody: { voice: 'glass', gain: 0.08, octave: 2, grid: 4, density: 0.18, phrase: [2, 5], rest: [5, 11], leap: 3, echo: true },
    choir: { gain: 0.04, chance: 0.45, vowel: 'oo', octave: 2 },
    bell: { gain: 0.025, every: 0, chance: 0.2, octave: 3 },
    amb: { water: 0.14 },
  },

  // The shrouded coast — mostly wind, a few lonely notes.
  coast: {
    root: 52, scale: MINOR_PENTA, tempo: 58, chordBeats: 12, gain: 0.85, wet: 0.5,
    chords: [[0, 7, 14], [-2, 5, 12], [3, 10, 15], [0, 7, 10]],
    pad: { wave: 'triangle', gain: 0.09, cutoff: 800, lfoRate: 0.06, lfoDepth: 0.3, detune: 8, attack: 4, release: 5 },
    drone: { gain: 0.04, octave: -1, cutoff: 260, fifth: true },
    melody: { voice: 'lute', gain: 0.22, octave: 1, grid: 4, density: 0.1, phrase: [1, 4], rest: [6, 14], leap: 2 },
    amb: { wind: 0.17, water: 0.05 },
  },

  // Main theme — D minor, harp over choir and bells.
  title: {
    root: 50, scale: AEOLIAN, tempo: 63, chordBeats: 4, gain: 1.0, wet: 0.55,
    chords: [[0, 7, 12, 15], [-4, 3, 8, 12], [-7, 0, 5, 9], [-2, 5, 10, 14], [0, 7, 12, 15], [-4, 3, 8, 15], [-7, 0, 7, 10], [-5, 2, 7, 11]],
    pad: { wave: 'sawtooth', gain: 0.16, cutoff: 850, lfoRate: 0.08, lfoDepth: 0.35, detune: 10, attack: 1.6, release: 2.6 },
    drone: { gain: 0.07, octave: -1, cutoff: 240, fifth: true },
    melody: {
      voice: 'harp', gain: 0.36, octave: 1, grid: 4, density: 1, phrase: [1, 1], rest: [0, 0], leap: 1, echo: true,
      motif: [
        [4, 2], [7, 2], [6, 1], [4, 1], [5, 2], [4, 1], [2, 1], [3, 2], [4, 4], [REST, 2],
        [4, 2], [7, 2], [8, 1], [9, 1], [8, 2], [7, 1], [6, 1], [5, 2], [4, 4], [REST, 2],
        [2, 2], [4, 2], [3, 1], [2, 1], [1, 2], [0, 1], [1, 1], [2, 2], [0, 6], [REST, 8],
      ],
    },
    choir: { gain: 0.055, chance: 0.5, vowel: 'ah', octave: 1 },
    bell: { gain: 0.07, every: 64, chance: 0, octave: 1, notes: [0, 7] },
    amb: { wind: 0.05 },
  },

  // Steel drawn — driving low drums and a restless ostinato.
  combat: {
    root: 38, scale: PHRYGIAN, tempo: 132, chordBeats: 8, gain: 1.0, wet: 0.25,
    chords: [[0, 7, 12, 15], [1, 8, 13, 17], [0, 7, 12, 15], [-2, 5, 10, 13], [0, 7, 12, 15], [3, 10, 15, 19], [1, 8, 13, 17], [-2, 5, 10, 14]],
    pad: { wave: 'sawtooth', gain: 0.11, cutoff: 900, lfoRate: 0.3, lfoDepth: 0.4, detune: 12, attack: 0.5, release: 1.2, octave: 1 },
    drone: { gain: 0.07, octave: 0, cutoff: 200 },
    ostinato: { gain: 0.16, pattern: [0, 0, 3, 0, 4, 0, 3, 2, 0, 0, 3, 0, 5, 4, 3, 1], grid: 2, octave: 1, cutoff: 700 },
    melody: { voice: 'horn', gain: 0.1, octave: 2, grid: 8, density: 0.35, phrase: [2, 4], rest: [1, 3], leap: 2 },
    drums: { gain: 0.5, kick: 'X...x.x.X...x..x', tom: '..x.....x.x...xx', deep: 'X...............', shaker: 'x.x.x.x.x.x.x.x.' },
  },

  // A great foe — heavier, faster, choir and anvil.
  boss: {
    root: 36, scale: PHRYGIAN, tempo: 152, chordBeats: 4, gain: 1.0, wet: 0.3,
    chords: [[0, 7, 12, 15], [0, 7, 13, 15], [1, 8, 13, 16], [0, 6, 12, 15], [-2, 5, 10, 13], [1, 8, 13, 17], [0, 7, 12, 18], [-1, 6, 11, 15]],
    pad: { wave: 'sawtooth', gain: 0.13, cutoff: 1100, lfoRate: 0.4, lfoDepth: 0.4, detune: 15, attack: 0.3, release: 0.9, octave: 1 },
    drone: { gain: 0.09, octave: 0, cutoff: 210 },
    ostinato: { gain: 0.17, pattern: [0, 0, 1, 0, 0, 3, 0, 1, 0, 0, 4, 0, 3, 1, 0, 1], grid: 1, octave: 1, cutoff: 800 },
    melody: { voice: 'horn', gain: 0.13, octave: 2, grid: 8, density: 0.6, phrase: [2, 4], rest: [0, 2], leap: 2 },
    choir: { gain: 0.07, chance: 0.6, vowel: 'ah', octave: 2 },
    bell: { gain: 0.08, every: 64, chance: 0, octave: 0, notes: [0] },
    drums: { gain: 0.6, kick: 'X..xx.x.X..xx.xx', tom: '....x.......x.xx', deep: 'X.......X.......', shaker: 'xxxxxxxxxxxxxxxx' },
  },

  // Thou art slain — a slow descent.
  death: {
    root: 45, scale: AEOLIAN, tempo: 40, chordBeats: 8, gain: 0.9, wet: 0.7,
    chords: [[0, 7, 12, 15], [-4, 3, 8, 12], [-7, 0, 5, 8], [-5, 2, 7, 10]],
    pad: { wave: 'sawtooth', gain: 0.14, cutoff: 420, lfoRate: 0.05, lfoDepth: 0.3, detune: 12, attack: 3, release: 5 },
    drone: { gain: 0.09, octave: -1, cutoff: 180 },
    melody: {
      voice: 'glass', gain: 0.09, octave: 1, grid: 4, density: 1, phrase: [1, 1], rest: [0, 0], leap: 1,
      motif: [[7, 4], [6, 4], [4, 4], [3, 4], [2, 8], [REST, 8], [4, 4], [2, 4], [1, 4], [0, 12], [REST, 12]],
    },
    bell: { gain: 0.13, every: 64, chance: 0, octave: 0, notes: [0] },
    choir: { gain: 0.04, chance: 0.4, vowel: 'oo', octave: 1 },
    amb: { wind: 0.08 },
  },

  // Dawn — D major, rising harp, the first bright thing in the whole score.
  ending: {
    root: 50, scale: IONIAN, tempo: 76, chordBeats: 4, gain: 1.0, wet: 0.55,
    chords: [[0, 7, 12, 16], [5, 12, 16, 21], [-3, 4, 9, 12, 16], [-5, 2, 7, 11, 14], [0, 7, 12, 16], [5, 12, 17, 21], [2, 9, 14, 17], [-5, 2, 9, 11, 14]],
    pad: { wave: 'triangle', gain: 0.2, cutoff: 2000, lfoRate: 0.08, lfoDepth: 0.25, detune: 8, attack: 1.6, release: 2.6, octave: 1 },
    drone: { gain: 0.06, octave: -1, cutoff: 300, fifth: true },
    melody: {
      voice: 'harp', gain: 0.36, octave: 1, grid: 4, density: 1, phrase: [1, 1], rest: [0, 0], leap: 1, echo: true,
      motif: [
        [0, 2], [2, 2], [4, 2], [7, 4], [REST, 2], [4, 2], [5, 2], [7, 2], [9, 4], [REST, 2],
        [7, 1], [8, 1], [9, 2], [11, 2], [9, 2], [7, 6], [REST, 2],
        [9, 2], [8, 1], [7, 1], [5, 2], [4, 2], [2, 2], [4, 2], [0, 6], [REST, 6],
      ],
    },
    choir: { gain: 0.06, chance: 0.6, vowel: 'ah', octave: 2 },
    bell: { gain: 0.06, every: 32, chance: 0, octave: 2, notes: [0, 7, 4] },
    amb: { wind: 0.03 },
  },
};

/** Typed exhaustiveness guard: every region has a cue. */
export function cueDef(cue: MusicCue): CueDef | null {
  return cue === 'silence' ? null : CUES[cue] ?? null;
}
