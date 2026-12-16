import type { SpellDef, SfxName } from '../../core/contracts';

/** Extra tuning the magic system reads alongside the public SpellDef. */
export interface SpellTuning {
  /** Damage (or healing) as a multiple of spell power. */
  power: number;
  color: number;
  sfx: SfxName;
  /** Projectile speed in m/s (0 = instant). */
  speed: number;
  range: number;
}

const list: (SpellDef & { tuning: SpellTuning })[] = [
  {
    id: 'firebolt', name: 'Firebolt', icon: 'fire', mpCost: 8, cooldown: 0.7, damageType: 'fire',
    desc: 'A bolt of flame that bursts where it lands, scorching all who stand near.',
    tuning: { power: 1.0, color: 0xff8a2a, sfx: 'castFire', speed: 30, range: 46 },
  },
  {
    id: 'frost_shard', name: 'Frost Shard', icon: 'frost', mpCost: 11, cooldown: 1.4, damageType: 'frost',
    desc: 'Three slivers of winter in a fan. Those they strike are slowed to a crawl.',
    tuning: { power: 0.55, color: 0x8ad8ff, sfx: 'castFrost', speed: 36, range: 34 },
  },
  {
    id: 'chain_lightning', name: 'Chain Lightning', icon: 'lightning', mpCost: 18, cooldown: 3.2, damageType: 'lightning',
    desc: 'Strikes at once and leaps from foe to foe, staggering each in turn.',
    tuning: { power: 1.25, color: 0x9ab8ff, sfx: 'castLightning', speed: 0, range: 24 },
  },
  {
    id: 'heal', name: 'Mending', icon: 'heal', mpCost: 20, cooldown: 8, damageType: 'holy',
    desc: 'A hedge-prayer. Flesh knits, breath steadies.',
    tuning: { power: 1.3, color: 0x9affa0, sfx: 'castHeal', speed: 0, range: 0 },
  },
  {
    id: 'shadow_lance', name: 'Shadow Lance', icon: 'shadow', mpCost: 22, cooldown: 2.6, damageType: 'shadow',
    desc: 'A spear of night that passes through every foe in its path and returns a little of their life to you.',
    tuning: { power: 1.6, color: 0xb060ff, sfx: 'castLightning', speed: 48, range: 44 },
  },
  {
    id: 'holy_nova', name: 'Dawnburst', icon: 'holy', mpCost: 30, cooldown: 10, damageType: 'holy',
    desc: 'A ring of remembered sunlight. The dead are thrown back; the living are warmed.',
    tuning: { power: 1.4, color: 0xffe28a, sfx: 'castHeal', speed: 0, range: 8.5 },
  },
];

export const SPELLS: Record<string, SpellDef> = Object.fromEntries(
  list.map((s) => {
    const { tuning: _t, ...def } = s;
    return [s.id, def as SpellDef];
  }),
);

export const SPELL_TUNING: Record<string, SpellTuning> = Object.fromEntries(list.map((s) => [s.id, s.tuning]));
