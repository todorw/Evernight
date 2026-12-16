/**
 * Dialog portraits: small SVG busts drawn from the speaker's ActorKind.
 * 48×48 grid, thick outlines, a couple of flat tones and a shade plane each —
 * the hand-pixelled portrait-box look.
 */
import type { ActorKind } from '../core/contracts';

const INK = '#0a0608';
const BONE = '#e9dfc4';
const SKIN = '#dcb898';
const GOLD = '#e2ba5e';

const eyes = (y: number, color = '#201018', dx = 2.700, r = 1) =>
  `<circle cx="${24 - dx}" cy="${y}" r="${r}" fill="${color}" stroke="none"/><circle cx="${24 + dx}" cy="${y}" r="${r}" fill="${color}" stroke="none"/>`;
const glowEyes = (y: number, color: string, dx = 3.500) =>
  `<circle cx="${24 - dx}" cy="${y}" r="3.200" fill="${color}" fill-opacity=".3" stroke="none"/><circle cx="${24 + dx}" cy="${y}" r="3.200" fill="${color}" fill-opacity=".3" stroke="none"/>` +
  eyes(y, color, dx, 1.600) +
  eyes(y, '#fff', dx, 0.6);
const shoulders = (fill: string) => `<path fill="${fill}" d="M5 48c1-9 7-13 19-13s18 4 19 13z"/>`;
const shadeRight = (d: string, o = 0.25) => `<path d="${d}" fill="#000" fill-opacity="${o}" stroke="none"/>`;

function wizard(): string {
  return (
    shoulders('#5a2c9a') +
    `<ellipse fill="${SKIN}" cx="24" cy="25" rx="6.200" ry="6.600"/>` +
    `<path fill="#e9e9f2" d="M17.600 26c0 6.500 2.200 14.500 6.400 18.500 4.200-4 6.400-12 6.400-18.500-2 2-4.200 2.600-6.400 2.600s-4.400-.6-6.400-2.600z"/>` +
    shadeRight('M24 28.600c2.200 0 4.400-.6 6.400-2.600 0 6.500-2.200 14.500-6.400 18.500z', 0.18) +
    `<path fill="#6a34b4" d="M14 20.500C17 13 21 5.500 31.500 2c-2.200 3.200-2.600 6.200-1 9.200 2 4 3.400 6.800 3.900 9.300-6.400-1.200-14-1.200-20.400 0z"/>` +
    shadeRight('M31.500 2c-2.200 3.200-2.600 6.200-1 9.200 2 4 3.400 6.800 3.900 9.300-3-.6-6.400-.9-9.400-.9z', 0.28) +
    `<path fill="#6a34b4" d="M7 21.200c5.400-2.800 28.600-2.800 34 0-4.400 2.800-29.600 2.800-34 0z"/>` +
    `<path fill="${GOLD}" stroke="none" d="M21 12l1 2 2.200.2-1.600 1.500.4 2.200-2-1.100-2 1.100.4-2.200-1.600-1.500 2.200-.2z"/>` +
    eyes(24.600)
  );
}

function knight(): string {
  return (
    `<path fill="#8791a6" d="M4 48c1-8.500 6-12 12-13h16c6 1 11 4.500 12 13z"/>` +
    `<path fill="#b01828" d="M24 9.500c0-4.200 3.200-7.200 8.400-7.500-2.200 2.200-2.800 5-2.200 8z"/>` +
    `<path fill="#cfd6e2" d="M13.600 22c0-8.200 4.200-13 10.400-13s10.400 4.800 10.400 13v12.200c-3.200 2.500-6.400 3.600-10.400 3.600s-7.200-1.100-10.400-3.600z"/>` +
    shadeRight('M24 9c6.200 0 10.400 4.800 10.400 13v12.200c-3.200 2.500-6.400 3.600-10.400 3.600z', 0.22) +
    `<path fill="${INK}" d="M16 21.500h16v3.200h-6.400v8.300h-3.200v-8.300H16z"/>` +
    `<path fill="${GOLD}" d="M23 9.200h2v12h-2z"/>`
  );
}

function villager(): string {
  return (
    shoulders('#7a5a34') +
    `<ellipse fill="${SKIN}" cx="24" cy="24.500" rx="6.600" ry="7.600"/>` +
    shadeRight('M24 17c3.600 0 6.600 3.400 6.600 7.600S27.600 32 24 32z', 0.14) +
    `<path fill="#5a3a20" d="M16.400 22.500c0-7 3.400-11 7.600-11s7.600 4 7.600 11c-2-3-4.600-4.400-7.600-4.400s-5.600 1.400-7.600 4.400z"/>` +
    eyes(24.500) +
    `<path fill="none" d="M21.500 29c1.600 1 3.400 1 5 0"/>` +
    `<path fill="none" d="M18 37.500l6 4 6-4"/>`
  );
}

function monk(): string {
  return (
    `<path fill="#4c3626" d="M4 48c1-10 6-14 9-17.500C13 18.500 17 9 24 9s11 9.500 11 21.500c3 3.500 8 7.500 9 17.500z"/>` +
    shadeRight('M24 9c7 0 11 9.500 11 21.500 3 3.500 8 7.500 9 17.500H24z', 0.25) +
    `<path fill="#140c0c" d="M16.800 27c0-7 3.200-11.500 7.200-11.500s7.200 4.500 7.200 11.500c0 4.200-3.200 7.500-7.200 7.500s-7.200-3.300-7.200-7.500z"/>` +
    `<ellipse fill="#c9a888" cx="24" cy="28" rx="4.600" ry="5.600"/>` +
    eyes(27.500, '#201018', 2) +
    `<path fill="${GOLD}" d="M23 38h2v2.500h2.500v2H25V47h-2v-4.500h-2.500v-2H23z"/>`
  );
}

function maiden(): string {
  return (
    `<path fill="#e2c450" d="M12.600 24c0-9.500 5.200-14.500 11.400-14.500S35.400 14.500 35.400 24v21H12.600z"/>` +
    shadeRight('M24 9.500c6.200 0 11.400 5 11.400 14.500v21H24z', 0.18) +
    `<path fill="#b01828" d="M8 48c1-7 6-10 16-10s15 3 16 10z"/>` +
    `<ellipse fill="#eed2ba" cx="24" cy="24.500" rx="6.200" ry="7.600"/>` +
    `<path fill="#e2c450" d="M17 22.500c1-6.200 4-8.500 7-8.500s6 2.300 7 8.500c-3-2.200-5-3.200-7-3.200s-4 1-7 3.200z"/>` +
    `<path fill="none" stroke="${GOLD}" stroke-width="1.300" d="M17.200 19.800c4-2.200 9.600-2.200 13.600 0"/>` +
    `<circle cx="24" cy="18.300" r="1.100" fill="#3d6fe6"/>` +
    eyes(24.800) +
    `<path fill="#b0404a" stroke="none" d="M22.300 29.200c1.100.6 2.300.6 3.400 0-.5 1-1.100 1.400-1.700 1.400s-1.200-.4-1.700-1.400z"/>`
  );
}

function gnome(): string {
  return (
    shoulders('#3f7a3a') +
    `<ellipse fill="${SKIN}" cx="24" cy="27.500" rx="7.600" ry="6.400"/>` +
    `<path fill="#f1f1f6" d="M16.200 28.500c.5 7 3.300 13.500 7.800 17 4.500-3.500 7.300-10 7.800-17-2.300 2.200-5 3.200-7.800 3.200s-5.500-1-7.800-3.200z"/>` +
    `<circle fill="#e3a288" cx="24" cy="29" r="2.400"/>` +
    `<path fill="#cc2a3c" d="M11.500 24.500C15.500 16.500 19.500 6.500 25 1c3.200 6 8.200 15.500 11.500 23.500-7.200-2.600-17.800-2.600-25 0z"/>` +
    shadeRight('M25 1c3.200 6 8.200 15.500 11.500 23.500-3.600-1.300-7.600-2-11.500-2z', 0.25) +
    eyes(26, '#201018', 3.200)
  );
}

function merchant(): string {
  return (
    shoulders('#2f6a4a') +
    `<path fill="${GOLD}" stroke="none" d="M22.600 36h2.800v12h-2.800z"/>` +
    `<ellipse fill="${SKIN}" cx="24" cy="25" rx="6.800" ry="7.600"/>` +
    shadeRight('M24 17.400c3.800 0 6.800 3.400 6.800 7.600s-3 7.600-6.800 7.600z', 0.14) +
    `<path fill="#ebe7f3" d="M32.500 12.500c3-5.200 7-7.200 11-7.500-1 5.200-5 8.200-10 9.200z"/>` +
    `<path fill="#6c3c9c" d="M11.500 19.500c0-6.200 6.200-10.500 13.500-10.500s12.500 3.200 11.500 9.500c-4.200-2.200-9.200-2.700-13.200-2.200-4.200.5-8.600 1.600-11.800 3.200z"/>` +
    `<path fill="#3a2414" d="M18.600 29.200c2-1.600 3.800-1.600 5.400 0 1.600-1.600 3.400-1.600 5.400 0-2 1.600-3.800 1.600-5.400.5-1.600 1.100-3.400 1.100-5.400-.5z"/>` +
    eyes(24)
  );
}

function skullHead(eye: string): string {
  return (
    `<path fill="${BONE}" d="M22.400 36h3.200v12h-3.200z"/>` +
    `<path fill="none" stroke="${INK}" stroke-width="3.600" d="M11 45c4-2.200 8.500-3.200 13-3.200s9 1 13 3.200"/>` +
    `<path fill="none" stroke="${BONE}" stroke-width="2" d="M11 45c4-2.200 8.500-3.200 13-3.200s9 1 13 3.200"/>` +
    `<path fill="${BONE}" d="M24 7.500c8.200 0 13.400 5.200 13.400 12.300 0 4.200-1.600 7.300-4.200 9.300v5c0 1.500-1.100 2.600-2.600 2.600H17.400c-1.500 0-2.600-1.100-2.600-2.600v-5c-2.600-2-4.200-5.100-4.200-9.300C10.600 12.700 15.800 7.500 24 7.500z"/>` +
    shadeRight('M24 7.500c8.200 0 13.400 5.200 13.400 12.300 0 4.200-1.600 7.300-4.200 9.300v5c0 1.500-1.100 2.600-2.600 2.600H24z', 0.16) +
    `<path fill="${INK}" d="M15.200 20a3.700 3.700 0 107.400 0 3.700 3.700 0 00-7.400 0zM25.400 20a3.700 3.700 0 107.400 0 3.700 3.700 0 00-7.400 0zM24 24.800l1.900 3.700h-3.800z"/>` +
    `<path fill="none" d="M19.500 31.500v5M24 31.500v5M28.500 31.500v5M15.500 31.500h17"/>` +
    eyes(20, eye, 5.100, 1.200)
  );
}

function hooded(cloth: string, eye: string): string {
  return (
    `<path fill="${cloth}" d="M3 48c1-10.500 6-14.500 9.500-18.500C12.500 16.500 17 5.500 24 5.500s11.500 11 11.500 24c3.500 4 8.500 8 9.500 18.500z"/>` +
    shadeRight('M24 5.500c7 0 11.500 11 11.500 24 3.500 4 8.500 8 9.500 18.500H24z', 0.3) +
    `<path fill="#040208" d="M15.600 26c0-8.200 3.700-13.400 8.400-13.400s8.400 5.200 8.400 13.400c0 6.200-3.700 10.400-8.400 10.400s-8.400-4.200-8.400-10.400z"/>` +
    glowEyes(24.500, eye)
  );
}

function ghoul(): string {
  return (
    shoulders('#39493a') +
    `<path fill="#7d9c6c" d="M13 20.500l-6.500-5.500 3.200 10.500zM35 20.500l6.500-5.500-3.200 10.500z"/>` +
    `<path fill="#7d9c6c" d="M12.600 22c0-8.200 5.200-12.500 11.400-12.500S35.400 13.800 35.400 22c0 8.300-4.200 15.500-11.400 15.500S12.600 30.300 12.600 22z"/>` +
    shadeRight('M24 9.500c6.200 0 11.400 4.300 11.400 12.500 0 8.300-4.200 15.500-11.400 15.500z', 0.22) +
    glowEyes(21.500, '#ffe84a', 4.500) +
    `<path fill="${INK}" d="M17.500 29l2.200 2.200 2.100-2.200 2.200 2.200 2.200-2.200 2.100 2.200 2.200-2.200-1.100 4.600H18.600z"/>`
  );
}

function darkHelm(helm: string, eye: string, horns: boolean): string {
  return (
    `<path fill="#1c1826" d="M4 48c1-8.500 6-12 12-13h16c6 1 11 4.500 12 13z"/>` +
    (horns
      ? `<path fill="#241c2c" d="M14.500 18.500C8 16.500 4.500 10.500 5.500 2.500c2.200 5.200 5.400 8.400 10.500 9.500zM33.500 18.500c6.500-2 10-8 9-16-2.200 5.200-5.400 8.400-10.500 9.500z"/>`
      : `<path fill="#3a0c14" d="M24 9.500c0-4.200 3.200-7.200 8.400-7.500-2.200 2.200-2.800 5-2.200 8z"/>`) +
    `<path fill="${helm}" d="M13.600 22c0-8.200 4.200-13 10.400-13s10.400 4.800 10.400 13v12.200L24 39.500l-10.400-5.300z"/>` +
    shadeRight('M24 9c6.200 0 10.400 4.800 10.400 13v12.200L24 39.500z', 0.3) +
    `<path fill="#040208" d="M15.500 20.500l7.300 2.200v3.200l-7.300-1.700zM32.500 20.500l-7.300 2.200v3.200l7.300-1.700z"/>` +
    `<path fill="${eye}" stroke="none" d="M17 22.300l4.500 1.300v.9L17 23.500zM31 22.300l-4.500 1.300v.9l4.500-1z"/>` +
    `<path fill="none" d="M24 27v11"/>`
  );
}

function skeletonKing(): string {
  return (
    skullHead('#8affc0') +
    `<path fill="#15101e" d="M11.500 14.500l1-11.500 3.200 7 2.100-9 3.100 8.200L24 0l3.100 9.200L30.200 1l2.100 9 3.200-7 1 11.500c-8.200-2.200-16.800-2.200-25 0z"/>`
  );
}

function dragon(): string {
  return (
    `<path fill="#27372a" d="M12 16.500L5.500 1.500 16.500 10zM36 16.500l6.500-15L31.500 10z"/>` +
    `<path fill="#4b6c46" d="M11.500 16.500c3.200-5.200 8.300-7.500 12.500-7.500s9.300 2.300 12.500 7.500l-3.200 14.500C32.300 37.200 29.200 43 24 43s-8.300-5.800-9.300-12z"/>` +
    shadeRight('M24 9c4.200 0 9.300 2.300 12.500 7.500l-3.200 14.500C32.300 37.200 29.200 43 24 43z', 0.28) +
    `<path fill="#ff9a1c" d="M15 20l6.500 3.200-1.100 2.700-5.400-2.700zM33 20l-6.500 3.200 1.100 2.700 5.400-2.700z"/>` +
    `<path fill="${INK}" stroke="none" d="M18.600 22.300l1 .5-.5 1.600-1-.5zM29.400 22.300l-1 .5.5 1.600 1-.5z"/>` +
    `<circle cx="21.600" cy="37.500" r="1" fill="${INK}"/><circle cx="26.400" cy="37.500" r="1" fill="${INK}"/>` +
    `<path fill="none" d="M24 12v6M21 30h6"/>`
  );
}

const DRAW: Record<ActorKind, () => string> = {
  knight,
  wizard,
  villager,
  monk,
  maiden,
  gnome,
  merchant,
  skeleton: () => skullHead('#ff5a3a'),
  skeletonRobed: () => hooded('#2a2030', '#7dff8a'),
  wraith: () => hooded('#1c2a4a', '#8ad8ff'),
  reaper: () => hooded('#120c14', '#ff4a3a'),
  ghoul,
  darkKnight: () => darkHelm('#3a3448', '#ff3a2a', false),
  skeletonKing,
  darkLord: () => darkHelm('#1c2458', '#ff2a2a', true),
  dragon,
};

/** Background tint behind the bust, by temperament. */
const BACK: Partial<Record<ActorKind, string>> = {
  wizard: '#3a2468', maiden: '#1c4a5a', gnome: '#5a3a1c', merchant: '#4a3a1c', monk: '#3a3024', knight: '#2a3a5a', villager: '#2a4a34',
  skeleton: '#3a0c24', skeletonRobed: '#0c3a1c', wraith: '#0c1c4a', reaper: '#3a0c0c', ghoul: '#1c2a0c', darkKnight: '#2a0c1c',
  skeletonKing: '#1c1440', darkLord: '#3a0c5a', dragon: '#4a1c0c',
};

const cache = new Map<string, string>();

export function portrait(kind: ActorKind): string {
  let svg = cache.get(kind);
  if (svg) return svg;
  const draw = DRAW[kind] ?? villager;
  const back = BACK[kind] ?? '#2a2440';
  const id = `enpg-${kind}`;
  svg =
    `<svg viewBox="0 0 48 48" aria-hidden="true" preserveAspectRatio="xMidYMid slice">` +
    `<defs><radialGradient id="${id}" cx="50%" cy="38%" r="70%"><stop offset="0" stop-color="${back}"/><stop offset="1" stop-color="#050308"/></radialGradient></defs>` +
    `<rect width="48" height="48" fill="url(#${id})"/>` +
    `<g stroke="${INK}" stroke-width="1.300" stroke-linejoin="round" stroke-linecap="round">${draw()}</g>` +
    `</svg>`;
  cache.set(kind, svg);
  return svg;
}
