/* The MoMo kit's colours and pictures in the clip's colour set (_banner THEMES, palette roles): background, the wave
   pattern, the cover card's gradient, the main-visual frame, the "3 Bands", chips, the text flash, the step card.
   The Hồng set keeps the source's own pinks and pictures (nothing recoloured); the others take the palette's roles and
   recolour the one-tone pictures (recolor.ts). Design pieces read it from MomoLookContext (a template provides it),
   canvas pieces take it as an argument; the pictures go to the scene loaders through the template's `derived`. */
import { createContext } from 'react';
import { mix } from '../_kit/anim';
import { recolorUrl } from '../_kit/recolor';
import { palette } from '../_banner/layout';
import { ASSET, BG, CHIP_A, CHIP_B, FLASH } from './layout';
import { BAND_SOLID } from './motion';
import { HL_BORDER, STEP_CARD } from './step.layout';

export type MomoLook = {
  bg: string; chipA: string; chipB: string; flash: string;
  /** cover card: #base + the gradient toward `dark` from its top-left corner (CARD_FILL), a glow of the same tone */
  card: { base: string; dark: string };
  khung: [string, string, string];   // main-visual frame gradient: corner → middle → far
  bandSolid: string; stepBase: string;
  /** step phone: highlight border + tap dot / ripple (hl as #RRGGBB, hlRgb as "r,g,b" for the faded rings) */
  hl: string; hlRgb: string;
  /** picture URLs (the source's, or a recolour): wave pattern, "3 Bands" artwork, step card texture */
  pattern: string; bands: string; stepTex: string;
};

/** the source pictures' own colours (one-tone pattern and bands, a white → pink step card texture) */
const SRC = { pattern: '#FEC8DD', bands: '#FF9DBE', stepLight: '#FFFFFF', stepDark: '#FF9CBE' };

export const MOMO: MomoLook = {
  bg: BG, chipA: CHIP_A, chipB: CHIP_B, flash: FLASH,
  card: { base: '#FFEFF4', dark: '#FFC3D8' },
  khung: ['#FF9FC0', '#FFCADB', '#FFECF2'],
  bandSolid: BAND_SOLID, stepBase: STEP_CARD.base, hl: HL_BORDER, hlRgb: '243,90,158',
  pattern: ASSET.pattern, bands: ASSET.bands, stepTex: ASSET.card,
};

const hex = (rgb: string) => '#' + (rgb.match(/\d+/g) ?? []).map(n => (+n).toString(16).padStart(2, '0')).join('').toUpperCase();
export function momoLook(theme?: string): MomoLook {
  if (!theme || theme === 'hong') return MOMO;
  const p = palette(theme), dark = (k: number) => hex(mix(p.chip, '#000000', k));
  return {
    bg: p.bg, chipA: p.chip, chipB: dark(.18), flash: dark(.35),
    card: { base: p.bg, dark: p.wave },
    khung: [p.band, p.wave, p.bg],
    bandSolid: p.band, stepBase: p.wave, hl: p.accent, hlRgb: rgb(p.accent).join(','),
    pattern: recolorUrl({ src: ASSET.pattern, from: [SRC.pattern, SRC.pattern], to: [p.wave, p.wave] }),
    bands: recolorUrl({ src: ASSET.bands, from: [SRC.bands, SRC.bands], to: [p.band, p.band] }),
    stepTex: recolorUrl({ src: ASSET.card, from: [SRC.stepLight, SRC.stepDark], to: [SRC.stepLight, p.band] }),
  };
}
/** the pictures a template takes in the colour set (its `derived`: the loaders recolour them before drawing) */
export const momoImages = (theme: string | undefined, names: ('pattern' | 'bands' | 'card')[]) => {
  const l = momoLook(theme), all = { pattern: l.pattern, bands: l.bands, card: l.stepTex };
  return Object.fromEntries(names.map(n => [n, all[n]]));
};

export const MomoLookContext = createContext<MomoLook>(MOMO);

/* ---------- the cover card's gradient (CARD_FILL geometry) in a look ---------- */
const rgb = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
/** base → dark at w (w > 1 goes past dark, as the source gradient does in the corner) */
export function cardTone(look: MomoLook, w: number) {
  const a = rgb(look.card.base), b = rgb(look.card.dark);
  return a.map((v, i) => Math.round(Math.max(0, Math.min(255, v + (b[i] - v) * w))));
}
