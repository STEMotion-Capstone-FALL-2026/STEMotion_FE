import { loadFont } from '@remotion/google-fonts/Baloo2';
import type { FlatAmbience, FlatDetail, FlatLayout } from '@/types/stem';
import type { VisualThemeId } from './variation';

/**
 * Flat-explainer visual language. A frame is one strong colour field with a
 * single clear subject on it: saturated accents, a restrained glow on the hero
 * object only, rounded heavy type and coloured label tags. Every flat scene
 * reads its colours from here so a whole video stays on one palette.
 */

const font = loadFont('normal', {
  weights: ['600', '800'],
  subsets: ['vietnamese', 'latin'],
});

export const FLAT_FONT = `${font.fontFamily}, 'Nunito', system-ui, sans-serif`;

export type { FlatAmbience, FlatDetail, FlatLayout };

export const FLAT_AMBIENCES: FlatAmbience[] = ['space', 'cell', 'lab', 'ocean', 'lilac', 'sky'];
export const FLAT_LAYOUTS: FlatLayout[] = ['focus', 'row', 'cluster', 'swarm', 'exchange', 'zoom'];

export interface AmbiencePalette {
  /** Background gradient, centre to edge. */
  sky: [string, string, string];
  /** Soft shapes, only drawn when the scene asks for a rich backdrop. */
  blobs: string[];
  /** Small particles: stars, bubbles, specks. */
  speck: string;
  /** Light pastel scenes take dark type. */
  light: boolean;
  text: string;
  textSoft: string;
}

const DARK_TEXT = { light: false, text: '#fff8e8', textSoft: '#e7d9ff' };
const LIGHT_TEXT = { light: true, text: '#2b0a5e', textSoft: '#4a1d86' };

/*
 * Palettes are calibrated against reference explainer frames: deep, fully
 * saturated violets and blues for the field, teal/cyan and warm orange-pink
 * accents, and light scenes that stay saturated instead of washing to white.
 */
export const AMBIENCE: Record<FlatAmbience, AmbiencePalette> = {
  space: { sky: ['#4b1ba3', '#2e0a6e', '#14023a'], blobs: ['#7b3cff', '#ff3d9a', '#2fa8ff'], speck: '#fff3c4', ...DARK_TEXT },
  cell: { sky: ['#8a1f9e', '#560f78', '#260541'], blobs: ['#ff3d9a', '#ffb13d', '#3ff0c8'], speck: '#ffd1f0', ...DARK_TEXT },
  lab: { sky: ['#2f45c8', '#1c2386', '#0c0c45'], blobs: ['#9b6bff', '#ff8a3d', '#3ff0e6'], speck: '#d9f4ff', ...DARK_TEXT },
  ocean: { sky: ['#0fa0b8', '#0a6595', '#062c5c'], blobs: ['#3ff0e6', '#5cf2a8', '#4f7bff'], speck: '#dcfffb', ...DARK_TEXT },
  lilac: { sky: ['#e7b8ff', '#c98af2', '#9d55d9'], blobs: ['#ff7ad0', '#ffffff', '#8f6bff'], speck: '#fff6ff', ...LIGHT_TEXT },
  sky: { sky: ['#b5fff2', '#6fe3d2', '#2fb4b6'], blobs: ['#ffffff', '#3ff0e6', '#4f9bff'], speck: '#ffffff', ...LIGHT_TEXT },
};

/**
 * Calibrated STEM visual themes inspired by Google Vids & Canva Education templates.
 * Note: 'default' ("Hiện đại (Indigo)") intentionally uses the original AMBIENCE above untouched.
 */
export const THEME_AMBIENCES: Record<Exclude<VisualThemeId, 'default'>, Record<FlatAmbience, AmbiencePalette>> = {
  cyber: {
    space: { sky: ['#092e4c', '#041628', '#01060e'], blobs: ['#00f0ff', '#a855f7', '#38bdf8'], speck: '#a5f3fc', light: false, text: '#ecfeff', textSoft: '#67e8f9' },
    cell: { sky: ['#0e2b47', '#051526', '#020710'], blobs: ['#00f0ff', '#4ade80', '#818cf8'], speck: '#cffafe', light: false, text: '#ecfeff', textSoft: '#67e8f9' },
    lab: { sky: ['#08314b', '#041829', '#010811'], blobs: ['#00f0ff', '#38bdf8', '#4ade80'], speck: '#a5f3fc', light: false, text: '#ecfeff', textSoft: '#7dd3fc' },
    ocean: { sky: ['#06384d', '#031d2b', '#010a12'], blobs: ['#00f0ff', '#2dd4bf', '#38bdf8'], speck: '#99f6e4', light: false, text: '#ecfeff', textSoft: '#5eead4' },
    lilac: { sky: ['#152852', '#091430', '#030714'], blobs: ['#38bdf8', '#c084fc', '#00f0ff'], speck: '#e0f2fe', light: false, text: '#ecfeff', textSoft: '#93c5fd' },
    sky: { sky: ['#0b3b54', '#051f30', '#020b14'], blobs: ['#00f0ff', '#4ade80', '#38bdf8'], speck: '#cffafe', light: false, text: '#ecfeff', textSoft: '#67e8f9' },
  },
  emerald: {
    space: { sky: ['#0f6148', '#063a2b', '#021a13'], blobs: ['#34d399', '#fbbf24', '#2dd4bf'], speck: '#d1fae5', light: false, text: '#f0fdf4', textSoft: '#a7f3d0' },
    cell: { sky: ['#126b4f', '#07402f', '#031d15'], blobs: ['#4ade80', '#fde047', '#2dd4bf'], speck: '#dcfce7', light: false, text: '#f0fdf4', textSoft: '#bbf7d0' },
    lab: { sky: ['#0d5e46', '#06392b', '#021a13'], blobs: ['#34d399', '#a3e635', '#fbbf24'], speck: '#d1fae5', light: false, text: '#f0fdf4', textSoft: '#a7f3d0' },
    ocean: { sky: ['#0e665b', '#073e38', '#021c19'], blobs: ['#2dd4bf', '#4ade80', '#fde047'], speck: '#ccfbf1', light: false, text: '#f0fdfa', textSoft: '#99f6e4' },
    lilac: { sky: ['#166534', '#0b3e21', '#041c0f'], blobs: ['#86efac', '#fde047', '#34d399'], speck: '#dcfce7', light: false, text: '#f0fdf4', textSoft: '#bbf7d0' },
    sky: { sky: ['#137257', '#094534', '#031f17'], blobs: ['#6ee7b7', '#fde047', '#2dd4bf'], speck: '#ecfdf5', light: false, text: '#f0fdf4', textSoft: '#a7f3d0' },
  },
  sunset: {
    space: { sky: ['#a82e49', '#611430', '#290616'], blobs: ['#fb923c', '#fbbf24', '#fb7185'], speck: '#fef3c7', light: false, text: '#fffbeb', textSoft: '#fde68a' },
    cell: { sky: ['#b83641', '#6c1829', '#2d0711'], blobs: ['#fbbf24', '#fb7185', '#f97316'], speck: '#ffedd5', light: false, text: '#fffbeb', textSoft: '#fed7aa' },
    lab: { sky: ['#a12e45', '#5d162c', '#260714'], blobs: ['#fb923c', '#fde047', '#f43f5e'], speck: '#fef3c7', light: false, text: '#fffbeb', textSoft: '#fde68a' },
    ocean: { sky: ['#ad3a39', '#641b24', '#2a080e'], blobs: ['#fbbf24', '#fb923c', '#38bdf8'], speck: '#fef3c7', light: false, text: '#fffbeb', textSoft: '#fed7aa' },
    lilac: { sky: ['#b93b5c', '#6e1d39', '#2e0819'], blobs: ['#fde047', '#fda4af', '#fb923c'], speck: '#fff1f2', light: false, text: '#fffbeb', textSoft: '#fecdd3' },
    sky: { sky: ['#c2410c', '#7c2d12', '#361106'], blobs: ['#fde047', '#fb7185', '#fb923c'], speck: '#fef3c7', light: false, text: '#fffbeb', textSoft: '#fde68a' },
  },
  academic: {
    space: { sky: ['#1e3a5f', '#10223d', '#07101f'], blobs: ['#60a5fa', '#fbbf24', '#93c5fd'], speck: '#f8fafc', light: false, text: '#f8fafc', textSoft: '#cbd5e1' },
    cell: { sky: ['#234168', '#122744', '#081223'], blobs: ['#fbbf24', '#60a5fa', '#f87171'], speck: '#f1f5f9', light: false, text: '#f8fafc', textSoft: '#cbd5e1' },
    lab: { sky: ['#1e3a5f', '#0f233e', '#071120'], blobs: ['#60a5fa', '#fbbf24', '#38bdf8'], speck: '#f8fafc', light: false, text: '#f8fafc', textSoft: '#dbeafe' },
    ocean: { sky: ['#1c3d5e', '#0f253c', '#06111e'], blobs: ['#38bdf8', '#fbbf24', '#60a5fa'], speck: '#e2e8f0', light: false, text: '#f8fafc', textSoft: '#cbd5e1' },
    lilac: { sky: ['#273e63', '#152642', '#091121'], blobs: ['#93c5fd', '#fbbf24', '#c084fc'], speck: '#f8fafc', light: false, text: '#f8fafc', textSoft: '#e2e8f0' },
    sky: { sky: ['#24446e', '#132947', '#081324'], blobs: ['#60a5fa', '#fde68a', '#38bdf8'], speck: '#f8fafc', light: false, text: '#f8fafc', textSoft: '#dbeafe' },
  },
  chalkboard: {
    space: { sky: ['#21513d', '#153728', '#0c2118'], blobs: ['#fde047', '#93c5fd', '#fda4af'], speck: '#f8fafc', light: false, text: '#f8fafc', textSoft: '#e2e8f0' },
    cell: { sky: ['#235540', '#163a2a', '#0c2219'], blobs: ['#86efac', '#fde047', '#fda4af'], speck: '#f8fafc', light: false, text: '#f8fafc', textSoft: '#e2e8f0' },
    lab: { sky: ['#1f4e3b', '#143527', '#0b1f17'], blobs: ['#fde047', '#93c5fd', '#86efac'], speck: '#f8fafc', light: false, text: '#f8fafc', textSoft: '#e2e8f0' },
    ocean: { sky: ['#1e5042', '#13362c', '#0a1f19'], blobs: ['#93c5fd', '#fde047', '#86efac'], speck: '#f8fafc', light: false, text: '#f8fafc', textSoft: '#e2e8f0' },
    lilac: { sky: ['#24523e', '#163729', '#0c2018'], blobs: ['#fda4af', '#fde047', '#93c5fd'], speck: '#f8fafc', light: false, text: '#f8fafc', textSoft: '#e2e8f0' },
    sky: { sky: ['#225440', '#15392a', '#0b2118'], blobs: ['#fde047', '#86efac', '#93c5fd'], speck: '#f8fafc', light: false, text: '#f8fafc', textSoft: '#e2e8f0' },
  },
  daylight: {
    space: { sky: ['#fffdf7', '#eff6ff', '#dbeafe'], blobs: ['#a5b4fc', '#fda4af', '#6ee7b7'], speck: '#6366f1', light: true, text: '#0f172a', textSoft: '#334155' },
    cell: { sky: ['#fffbeb', '#f0fdf4', '#dcfce7'], blobs: ['#6ee7b7', '#fcd34d', '#fda4af'], speck: '#059669', light: true, text: '#0f172a', textSoft: '#334155' },
    lab: { sky: ['#f8fafc', '#eff6ff', '#e0e7ff'], blobs: ['#93c5fd', '#a5b4fc', '#fcd34d'], speck: '#3b82f6', light: true, text: '#0f172a', textSoft: '#334155' },
    ocean: { sky: ['#f0fdfa', '#e0f2fe', '#bae6fd'], blobs: ['#67e8f9', '#6ee7b7', '#93c5fd'], speck: '#0284c7', light: true, text: '#0f172a', textSoft: '#334155' },
    lilac: { sky: ['#fdf4ff', '#f3e8ff', '#e9d5ff'], blobs: ['#f9a8d4', '#c4b5fd', '#fcd34d'], speck: '#7c3aed', light: true, text: '#0f172a', textSoft: '#334155' },
    sky: { sky: ['#fff7ed', '#fef3c7', '#fde68a'], blobs: ['#fdba74', '#fda4af', '#93c5fd'], speck: '#d97706', light: true, text: '#0f172a', textSoft: '#334155' },
  },
  blueprint: {
    space: { sky: ['#1d4ed8', '#16337e', '#0a1840'], blobs: ['#38bdf8', '#fb923c', '#facc15'], speck: '#e0f2fe', light: false, text: '#f0f9ff', textSoft: '#bae6fd' },
    cell: { sky: ['#1e48c7', '#153078', '#0a173d'], blobs: ['#fb923c', '#38bdf8', '#4ade80'], speck: '#e0f2fe', light: false, text: '#f0f9ff', textSoft: '#bae6fd' },
    lab: { sky: ['#1d4ed8', '#15317a', '#09173d'], blobs: ['#38bdf8', '#facc15', '#fb923c'], speck: '#e0f2fe', light: false, text: '#f0f9ff', textSoft: '#bae6fd' },
    ocean: { sky: ['#1a4ec2', '#133278', '#09183c'], blobs: ['#38bdf8', '#2dd4bf', '#facc15'], speck: '#e0f2fe', light: false, text: '#f0f9ff', textSoft: '#bae6fd' },
    lilac: { sky: ['#2348c2', '#172f78', '#0a173d'], blobs: ['#38bdf8', '#fb923c', '#a78bfa'], speck: '#e0f2fe', light: false, text: '#f0f9ff', textSoft: '#bae6fd' },
    sky: { sky: ['#1e52d8', '#163580', '#0a1942'], blobs: ['#38bdf8', '#facc15', '#fb923c'], speck: '#e0f2fe', light: false, text: '#f0f9ff', textSoft: '#bae6fd' },
  },
  solar: {
    space: { sky: ['#0f766e', '#094644', '#032020'], blobs: ['#ff6b4a', '#ffd166', '#2dd4bf'], speck: '#ccfbf1', light: false, text: '#f0fdfa', textSoft: '#99f6e4' },
    cell: { sky: ['#117a70', '#0a4a47', '#042322'], blobs: ['#ffd166', '#ff6b4a', '#34d399'], speck: '#ccfbf1', light: false, text: '#f0fdfa', textSoft: '#99f6e4' },
    lab: { sky: ['#0e7470', '#084545', '#032021'], blobs: ['#2dd4bf', '#ffd166', '#ff6b4a'], speck: '#ccfbf1', light: false, text: '#f0fdfa', textSoft: '#99f6e4' },
    ocean: { sky: ['#0d7480', '#08454f', '#032026'], blobs: ['#38bdf8', '#ffd166', '#ff6b4a'], speck: '#cffafe', light: false, text: '#f0fdfa', textSoft: '#99f6e4' },
    lilac: { sky: ['#0f766e', '#094644', '#032020'], blobs: ['#ff6b4a', '#ffd166', '#a78bfa'], speck: '#ccfbf1', light: false, text: '#f0fdfa', textSoft: '#99f6e4' },
    sky: { sky: ['#128076', '#0a4d49', '#042423'], blobs: ['#ffd166', '#2dd4bf', '#ff6b4a'], speck: '#ccfbf1', light: false, text: '#f0fdfa', textSoft: '#99f6e4' },
  },
  notebook: {
    space: { sky: ['#fffaf0', '#fbf3e4', '#f3e7d1'], blobs: ['#b9b4ff', '#ff9f8c', '#ffd84d'], speck: '#1c1917', light: true, text: '#1c1917', textSoft: '#44403c' },
    cell: { sky: ['#fffaf0', '#fbf3e4', '#f3e7d1'], blobs: ['#8fe3c8', '#ff9f8c', '#ffd84d'], speck: '#1c1917', light: true, text: '#1c1917', textSoft: '#44403c' },
    lab: { sky: ['#fffaf0', '#fbf3e4', '#f3e7d1'], blobs: ['#a5d8ff', '#ffd84d', '#b9b4ff'], speck: '#1c1917', light: true, text: '#1c1917', textSoft: '#44403c' },
    ocean: { sky: ['#fffaf0', '#fbf3e4', '#f3e7d1'], blobs: ['#8fe3c8', '#a5d8ff', '#ffd84d'], speck: '#1c1917', light: true, text: '#1c1917', textSoft: '#44403c' },
    lilac: { sky: ['#fffaf0', '#fbf3e4', '#f3e7d1'], blobs: ['#ffb3d9', '#b9b4ff', '#ffd84d'], speck: '#1c1917', light: true, text: '#1c1917', textSoft: '#44403c' },
    sky: { sky: ['#fffaf0', '#fbf3e4', '#f3e7d1'], blobs: ['#ffd84d', '#ff9f8c', '#a5d8ff'], speck: '#1c1917', light: true, text: '#1c1917', textSoft: '#44403c' },
  },
};

export const THEME_ACCENTS: Record<VisualThemeId, string[]> = {
  default: ['#ffd23f', '#ff3d9a', '#3ff0e6', '#ff8a3d', '#5cf2a8', '#9b6bff'],
  cyber: ['#00f0ff', '#4ade80', '#38bdf8', '#c084fc', '#f43f5e', '#facc15'],
  emerald: ['#34d399', '#fde047', '#4ade80', '#2dd4bf', '#fb923c', '#a3e635'],
  sunset: ['#fbbf24', '#fb923c', '#fb7185', '#fde047', '#38bdf8', '#4ade80'],
  academic: ['#60a5fa', '#fbbf24', '#f87171', '#34d399', '#93c5fd', '#c084fc'],
  chalkboard: ['#fde047', '#93c5fd', '#fda4af', '#86efac', '#fdba74', '#e9d5ff'],
  daylight: ['#4f46e5', '#e11d48', '#059669', '#d97706', '#0284c7', '#7c3aed'],
  blueprint: ['#38bdf8', '#fb923c', '#facc15', '#4ade80', '#f43f5e', '#a78bfa'],
  solar: ['#ffd166', '#ff6b4a', '#2dd4bf', '#38bdf8', '#a3e635', '#f472b6'],
  // Ink-friendly marker colours: they stay readable on paper and next to black outlines.
  notebook: ['#7048e8', '#e8590c', '#0ca678', '#d6336c', '#1c7ed6', '#f59f00'],
};

/** Rotates a colour's hue by `degrees`, keeping its saturation and lightness. */
export const hueRotate = (hex: string, degrees: number): string => {
  if (!degrees) return hex;
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  const [r, g, b] = [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff].map((c) => c / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return hex;
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (((h * 60 + degrees) % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r1, g1, b1] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const hex2 = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${hex2(r1)}${hex2(g1)}${hex2(b1)}`;
};

/** The ambience palette, optionally tinted by a per-video hue shift or overridden by an explicit visual theme. */
export const paletteFor = (
  ambience: FlatAmbience | undefined,
  hueShift = 0,
  theme: VisualThemeId = 'default'
): AmbiencePalette => {
  if (theme && theme !== 'default' && THEME_AMBIENCES[theme]) {
    const themeMap = THEME_AMBIENCES[theme];
    return themeMap[ambience ?? 'space'] ?? themeMap.space;
  }
  const base = AMBIENCE[ambience ?? 'space'] ?? AMBIENCE.space;
  if (!hueShift) return base;
  return {
    ...base,
    sky: base.sky.map((c) => hueRotate(c, hueShift)) as AmbiencePalette['sky'],
    blobs: base.blobs.map((c) => hueRotate(c, hueShift)),
  };
};

/** Accent colours handed out to objects in order. */
export const ACCENTS = ['#ffd23f', '#ff3d9a', '#3ff0e6', '#ff8a3d', '#5cf2a8', '#9b6bff'];

export const accentAt = (index: number, theme: VisualThemeId = 'default') => {
  const palette = (theme && THEME_ACCENTS[theme]) || ACCENTS;
  return palette[((index % palette.length) + palette.length) % palette.length];
};

/** Shadows lean toward deep violet and highlights toward warm cream, never to black or white. */
const SHADOW = '#1a0848';
const HIGHLIGHT = '#fff6d6';

const mix = (a: string, b: string, t: number) => {
  const pa = parseInt(a.replace('#', '').slice(0, 6), 16);
  const pb = parseInt(b.replace('#', '').slice(0, 6), 16);
  const k = Math.min(1, Math.max(0, t));
  const ch = (shift: number) =>
    Math.round(((pa >> shift) & 0xff) + ((((pb >> shift) & 0xff) - ((pa >> shift) & 0xff)) * k))
      .toString(16)
      .padStart(2, '0');
  return `#${ch(16)}${ch(8)}${ch(0)}`;
};

/** Lightens (amount > 0) toward cream or darkens (amount < 0) toward violet. */
export const shade = (hex: string, amount: number) =>
  amount >= 0 ? mix(hex, HIGHLIGHT, amount) : mix(hex, SHADOW, -amount);

export { mix };

/** Two-ring glow, used on the hero object only. */
export const glow = (color: string, radius = 40) =>
  `0 0 ${radius}px ${color}66, 0 0 ${radius * 2.2}px ${color}2e`;
