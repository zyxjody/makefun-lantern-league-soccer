export const VIEW = Object.freeze({ width: 1280, height: 720 });

export const PITCH = Object.freeze({
  left: 92,
  right: 1188,
  top: 118,
  bottom: 642,
  centerX: 640,
  centerY: 380,
  goalTop: 314,
  goalBottom: 446,
  goalDepth: 38,
});

export const MATCH_SECONDS = 90;

export const TEAMS = Object.freeze({
  ember: Object.freeze({
    id: 'ember',
    name: 'EMBER',
    shortName: 'EMB',
    attackDirection: 1,
    kit: '#ff6547',
    kitDark: '#b92f35',
    trim: '#ffe3a3',
    shorts: '#2b2038',
    goalkeeper: '#ffd23f',
    glow: 'rgba(255, 122, 69, 0.55)',
  }),
  tide: Object.freeze({
    id: 'tide',
    name: 'TIDE',
    shortName: 'TID',
    attackDirection: -1,
    kit: '#13a7b8',
    kitDark: '#075d78',
    trim: '#d8fbff',
    shorts: '#102a43',
    goalkeeper: '#9b5de5',
    glow: 'rgba(45, 212, 191, 0.5)',
  }),
});

export const FORMATION = Object.freeze([
  Object.freeze({ role: 'GK', number: 1, x: 0.045, y: 0.5, name: 'Pip' }),
  Object.freeze({ role: 'DF', number: 4, x: 0.22, y: 0.27, name: 'Rook' }),
  Object.freeze({ role: 'DF', number: 5, x: 0.22, y: 0.73, name: 'Moss' }),
  Object.freeze({ role: 'MF', number: 8, x: 0.43, y: 0.5, name: 'Vale' }),
  Object.freeze({ role: 'FW', number: 9, x: 0.63, y: 0.5, name: 'Juno' }),
]);

export const TIDE_NAMES = Object.freeze(['Nix', 'Bram', 'Sable', 'Orin', 'Cove']);

export const DIFFICULTIES = Object.freeze({
  1: Object.freeze({ label: 'Harbour', speed: 0.92, reaction: 0.82, tackle: 0.34, shot: 0.82 }),
  2: Object.freeze({ label: 'League', speed: 1, reaction: 1, tackle: 0.46, shot: 1 }),
  3: Object.freeze({ label: 'Storm', speed: 1.09, reaction: 1.18, tackle: 0.58, shot: 1.14 }),
});

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function normalize(x, y) {
  const length = Math.hypot(x, y);
  if (length < 0.0001) return { x: 0, y: 0, length: 0 };
  return { x: x / length, y: y / length, length };
}

export function pitchPoint(nx, ny) {
  return {
    x: PITCH.left + nx * (PITCH.right - PITCH.left),
    y: PITCH.top + ny * (PITCH.bottom - PITCH.top),
  };
}

export function formatClock(seconds) {
  const safe = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

export function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
