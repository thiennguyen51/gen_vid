/* MoMo motion banner (new_templates/*ShareSD_Banner*, FinHub, A30): one layout system in 3 frames — ngang 1920×1080,
   vuông 1200×1200, dọc 1080×1920. Measured on the final frames of those clips. Shared by the Design and Render versions.
   Pieces: pastel background + waves, headline (Display) / subline (Sans) with one "…" chip per line (45° stripes,
   theme colour), main visual clipped to a notched card, logo or service badge, "momo" barcode bands on the right edge. */
import { mix } from '../_kit/anim';
import { measure } from '../_momo/layout';

/** ngang / vuong: Banner08 · doc: Banner11 · finhub: FinHub (doc frame, typed headline) · a30: A30 illustration (no card) */
export type Fmt = 'ngang' | 'vuong' | 'doc' | 'finhub' | 'a30';
type Pt = [number, number];

export type Spec = {
  W: number; H: number;
  /** text column: x, first headline baseline (doc: below the logo), max width, max sizes; gap = last headline
      baseline → first subline baseline, in headline sizes */
  text: { x: number; base0: number | null; width: number; headMax: number; subMax: number; gap: number };
  logo: { x: number; y: number; h: number; maxW: number };
  /** pts: notched card the visual is clipped to (null: the visual is drawn whole, contained in box) */
  card: { pts: Pt[] | null; box: { x0: number; y0: number; x1: number; y1: number } };
  bands: { x: number; w: number; groups: [number, number][] };
};

const DOC: Spec = {
  W: 1080, H: 1920,
  text: { x: 123, base0: null, width: 740, headMax: 57, subMax: 33, gap: 1.6 },
  logo: { x: 123, y: 283, h: 107, maxW: 500 },
  card: {
    box: { x0: 123, y0: 720, x1: 897, y1: 1480 },
    pts: [[185, 720], [877, 720], [877, 945], [897, 945], [897, 1480], [250, 1480], [250, 1450], [123, 1450], [123, 775], [185, 775]],
  },
  bands: { x: 970, w: 62, groups: [[50, 400], [757, 403], [1465, 403]] },
};

export const SPECS: Record<Fmt, Spec> = {
  ngang: {
    W: 1920, H: 1080,
    text: { x: 62, base0: 150, width: 840, headMax: 90, subMax: 54, gap: 1.59 },
    logo: { x: 62, y: 925, h: 90, maxW: 400 },
    card: {
      box: { x0: 955, y0: 62, x1: 1855, y1: 1015 },
      pts: [[1030, 62], [1835, 62], [1835, 345], [1855, 345], [1855, 1015], [955, 1015], [955, 130], [1030, 130]],
    },
    bands: { x: 1797, w: 60, groups: [[20, 230], [425, 230], [830, 230]] },
  },
  vuong: {
    W: 1200, H: 1200,
    text: { x: 68, base0: 110, width: 880, headMax: 64, subMax: 48, gap: 1.25 },
    logo: { x: 45, y: 1050, h: 100, maxW: 125 },
    card: {
      box: { x0: 45, y0: 415, x1: 1125, y1: 1155 },
      pts: [[135, 415], [1125, 415], [1125, 1155], [175, 1155], [175, 1025], [45, 1025], [45, 465], [135, 465]],
    },
    bands: { x: 1095, w: 62, groups: [[45, 245], [478, 245], [907, 245]] },
  },
  doc: DOC,
  finhub: { ...DOC, text: { x: 123, base0: 488, width: 740, headMax: 68, subMax: 36, gap: .93 } },
  a30: {
    W: 1080, H: 1920,
    text: { x: 123, base0: 490, width: 760, headMax: 57, subMax: 42, gap: 1.44 },
    logo: { x: 123, y: 283, h: 107, maxW: 500 },
    card: { box: { x0: 218, y0: 708, x1: 898, y1: 1483 }, pts: null },
    bands: { x: 990, w: 40, groups: [[50, 400], [757, 403], [1465, 403]] },
  },
};

/* ---------- colours ---------- */
export const INK = '#000000', FLASH = '#F391BA', BAND_SOLID = '#FF9DBE';
/** theme: chip colour (+ darker stripes: less dark on a light colour — yellow chip of FinHub), background, waves a shade
    of the background toward the theme */
const lum = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255).reduce((s, v, i) => s + v * [.299, .587, .114][i], 0);
/** a colour set: the colours of one tone by role — bg and chip always given, the others given when a template needs an
    exact shade (the Hồng set: the source pinks of the templates), else mixed from bg → chip (ROLE_MIX). A template that
    needs a shade no role covers gets a new role here (in every set, or mixed). */
export type Role = 'bg' | 'muted' | 'soft' | 'wave' | 'strong' | 'band' | 'chip' | 'accent' | 'deep' | 'flash';
type ThemeDef = { label: string; bg: string; chip: string } & Partial<Record<Role, string>>;
export const THEMES = {
  xanh: { label: 'Xanh', chip: '#1860B8', bg: '#EAF4FB' },
  la: { label: 'Lá', chip: '#58A020', bg: '#F3F9D9' },
  // chip darkened to amber so white text on it reads (2.6:1; the bright #F9C019 was 1.7:1) — the light shades keep the
  // bright yellow (mixed from #F9C019), not this darker chip
  vang: { label: 'Vàng', chip: '#D29500', bg: '#FFF9D9', muted: '#FEF3C6', soft: '#FEF1BE', wave: '#FEEBA9', strong: '#FCE085', band: '#FBD55E' },
  hong: { label: 'Hồng', chip: '#FB5396', bg: '#FFEEF4', muted: '#F0E0E6', soft: '#FAD8E8', wave: '#FBC5DC', strong: '#F1AFBE', band: '#F489B9', accent: '#EA3C95', deep: '#E4388E', flash: '#8B005B' },
} satisfies Record<string, ThemeDef>;
export type ThemeId = keyof typeof THEMES;
/** what each role is, and how far it is mixed bg → chip when a set does not give it (deep: the chip darkened) */
export const ROLES: Record<Role, { label: string; mix: number }> = {
  bg: { label: 'nền nhạt', mix: 0 },
  muted: { label: 'nền nhạt hơi xám (nền sau logo intro)', mix: .1 },
  soft: { label: 'hoạ tiết nền nhạt (sóng Kudos)', mix: .14 },
  wave: { label: 'nền đậm vừa / sóng (nền logo end, sóng perf dọc, nền kết Vietlott)', mix: .25 },
  strong: { label: 'sóng đậm (perf ngang / vuông)', mix: .44 },
  band: { label: 'ô đặc + vân "mo mo" của dải', mix: .64 },
  chip: { label: 'chip, chữ nhấn', mix: 1 },
  accent: { label: 'chữ / viền / chip nhấn của các template extra (Hồng: #EA3C95)', mix: 1 },
  deep: { label: 'khung đậm (màn mở đầu logo intro)', mix: -.09 },
  flash: { label: 'màu nháy đậm (thông báo, sọc chip đậm)', mix: -.45 },
};
const hexOf = (rgb: string) => '#' + (rgb.match(/\d+/g) ?? []).map(n => (+n).toString(16).padStart(2, '0')).join('').toUpperCase();   // "rgb(r,g,b)" → #RRGGBB
/** every role of a colour set, as #RRGGBB (unknown id → Hồng) */
export function palette(id: string): Record<Role, string> {
  const t: ThemeDef = THEMES[id as ThemeId] ?? THEMES.hong;
  return Object.fromEntries((Object.keys(ROLES) as Role[]).map(r => {
    const k = ROLES[r].mix, given = t[r];
    return [r, (given ?? hexOf(k < 0 ? mix(t.chip, '#000000', -k) : mix(t.bg, t.chip, k))).toUpperCase()];
  })) as Record<Role, string>;
}
/** colour set by id (chip + background go together — not editable one by one) */
export const themeOf = (id: string) => {
  const { chip, bg } = THEMES[id as ThemeId] ?? THEMES.xanh;
  return { chip, stripe: mix(chip, '#000000', Math.max(.1, Math.min(.4, .6 - .65 * lum(chip)))), bg, wave: mix(bg, chip, .1) };
};

/* ---------- card: rounded polygon (concave and convex corners), as SVG path data ---------- */
export function roundPoly(P: Pt[], r = 14) {
  const n = P.length, f = (v: number) => +v.toFixed(2);
  let d = `M${f((P[n - 1][0] + P[0][0]) / 2)} ${f((P[n - 1][1] + P[0][1]) / 2)}`;
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], p = P[i], b = P[(i + 1) % n];
    const li = Math.hypot(p[0] - a[0], p[1] - a[1]), lo = Math.hypot(b[0] - p[0], b[1] - p[1]), rr = Math.min(r, li / 2, lo / 2);
    const din = [(p[0] - a[0]) / li, (p[1] - a[1]) / li], dout = [(b[0] - p[0]) / lo, (b[1] - p[1]) / lo];
    const sweep = din[0] * dout[1] - din[1] * dout[0] > 0 ? 1 : 0;
    d += ` L${f(p[0] - din[0] * rr)} ${f(p[1] - din[1] * rr)} A${f(rr)} ${f(rr)} 0 0 ${sweep} ${f(p[0] + dout[0] * rr)} ${f(p[1] + dout[1] * rr)}`;
  }
  return d + ' Z';
}

/* ---------- background waves (bottom-right): bands between sine curves, fading toward the top-left ---------- */
export function wavesD(W: number, H: number) {
  const n = 14, y0 = H * .45, step = (H - y0) / n * 1.15, amp = step * .55, k = Math.PI * 2 / (W * .9), f = (v: number) => +v.toFixed(1);
  let d = '';
  for (let i = 0; i < n; i++) {
    const top = (x: number) => y0 + i * step + Math.sin(x * k + i * .35) * amp, th = step * .42;
    let s = '';
    for (let x = W * .25; x <= W + 1; x += 24) s += `${s ? 'L' : 'M'}${f(x)} ${f(top(x))} `;
    for (let x = W; x >= W * .25 - 1; x -= 24) s += `L${f(x)} ${f(top(x) + th)} `;
    d += s + 'Z ';
  }
  return d;
}
/** wave fill fades in from (x0,y0) to (x1,y1) */
export const waveFade = (W: number, H: number) => ({ x0: W * .35, y0: H * .5, x1: W, y1: H });

/* ---------- text ---------- */
export type Chip = { x: number; top: number; w: number; h: number; text: string; textX: number };
export type Line = { i: number; base: number; size: number; fam: 'D' | 'S'; x: number; text: string; chip?: Chip; tail?: { x: number; text: string }; sub: boolean };

const QUOTED = /^(.*?)["“”]([^"“”]*)["“”](.*)$/;      // one "…" per line is a chip
const lines = (s: string) => s.split('\n').map(l => l.trim()).filter(Boolean);
const plain = (l: string) => l.replace(/["“”]/g, '');
const PUNCT = /^[:;,.!?…)]/;                            // text right after a chip that sticks to it ("CHAOMOMO": …)
/** chip (both lines): Display, box from 0.95·size above the baseline, 1.17·size tall, 0.1·size padding */
const CHIP = { up: .95, h: 1.17, pad: .1 };

function lineWidth(l: string, fam: 'D' | 'S', size: number) {
  const m = l.match(QUOTED);
  if (!m || !m[2].trim()) return measure(plain(l), fam, size);
  const before = m[1].trim(), after = plain(m[3]).trim(), gap = measure(' ', fam, size);
  return (before ? measure(before, fam, size) + gap : 0) + measure(m[2].trim(), 'D', size) + size * CHIP.pad * 2 + (after ? (PUNCT.test(after) ? size * .04 : gap) + measure(after, fam, size) : 0);
}
/** largest size ≤ max that fits every line in the column */
const fit = (ls: string[], fam: 'D' | 'S', max: number, width: number) =>
  Math.min(max, ...ls.map(l => { const w = lineWidth(l, fam, 100); return w > 0 ? width * 100 / w : max; }));

function lineOf(l: string, i: number, x: number, base: number, size: number, fam: 'D' | 'S', sub: boolean): Line {
  const m = l.match(QUOTED);
  if (!m || !m[2].trim()) return { i, base, size, fam, x, text: plain(l), sub };
  const before = m[1].trim(), after = plain(m[3]).trim(), gap = measure(' ', fam, size), text = m[2].trim();
  const cx = before ? x + measure(before, fam, size) + gap : x, w = measure(text, 'D', size) + size * CHIP.pad * 2;
  return {
    i, base, size, fam, x, text: before, sub,
    chip: { x: cx, top: base - size * CHIP.up, w, h: size * CHIP.h, text, textX: cx + size * CHIP.pad },
    ...(after ? { tail: { x: cx + w + (PUNCT.test(after) ? size * .04 : gap), text: after } } : {}),
  };
}

/** headline + subline rows, top to bottom (i = reveal order). Sizes shrink to fit the column. */
export function bannerLines(fmt: Fmt, headline: string, sub: string, logoBottom: number): Line[] {
  const S = SPECS[fmt].text, H = lines(headline), Sb = lines(sub);
  const hs = H.length ? fit(H, 'D', S.headMax, S.width) : S.headMax, ss = Sb.length ? fit(Sb, 'S', S.subMax, S.width) : S.subMax;
  const lh = 1.19, base0 = S.base0 ?? logoBottom + 40 + hs * .9;
  const out: Line[] = H.map((l, j) => lineOf(l, j, S.x, base0 + j * hs * lh, hs, 'D', false));
  const last = H.length ? base0 + (H.length - 1) * hs * lh : base0 - hs * S.gap;
  Sb.forEach((l, j) => out.push(lineOf(l, out.length, S.x, last + hs * S.gap + j * ss * 1.2, ss, 'S', true)));
  return out;
}

/* ---------- "momo" barcode bands on the right edge: 2 columns of texture / solid cells per group ---------- */
export const BAND_TEX = { w: 27, h: 26 };          // one cell of /momo/bands.png at (27, 0)
export function bandCells(fmt: Fmt) {
  const B = SPECS[fmt].bands, cw = B.w / 2, ch = cw * BAND_TEX.h / BAND_TEX.w;
  return { cw, ch, groups: B.groups.map(([y, h]) => ({ y, rows: Math.max(1, Math.round(h / ch)) })) };
}

/* ---------- pieces of a line for the reveals: runs (text before the chip / chip text / tail), words, characters ---------- */
export type Run = { x: number; text: string; fam: 'D' | 'S'; chip: boolean };
export function runsOf(l: Line): Run[] {
  const r: Run[] = [];
  if (l.text) r.push({ x: l.x, text: l.text, fam: l.fam, chip: false });
  if (l.chip) r.push({ x: l.chip.textX, text: l.chip.text, fam: 'D', chip: true });
  if (l.tail) r.push({ x: l.tail.x, text: l.tail.text, fam: l.fam, chip: false });
  return r;
}
/** words of a line in reading order (a chip is one word), each at its own x */
export function wordsOf(l: Line): Run[] {
  const out: Run[] = [];
  for (const r of runsOf(l)) {
    if (r.chip) { out.push(r); continue; }
    let x = r.x;
    for (const w of r.text.split(' ')) { if (w) out.push({ ...r, x, text: w }); x += measure(w + ' ', r.fam, l.size); }
  }
  return out;
}
/** characters typed for a line: runs joined by one space (none before punctuation stuck to a chip) */
export const typedLength = (l: Line) => runsOf(l).reduce((n, r, i) => n + r.text.length + (i && !(PUNCT.test(r.text)) ? 1 : 0), 0);
/** the first k typed characters, as runs (last char separate so it can flash) + the caret x */
export function typedRuns(l: Line, k: number): { runs: Run[]; last: Run | null; caret: number } {
  const runs: Run[] = [];
  let left = k, caret = l.x, last = null as Run | null;
  for (const [i, r] of runsOf(l).entries()) {
    if (i && !PUNCT.test(r.text)) left--;           // the space between runs
    if (left <= 0) break;
    const n = Math.min(left, r.text.length), shown = r.text.slice(0, n);
    left -= n;
    if (n) {
      const head = shown.slice(0, -1), hw = measure(head, r.fam, l.size);
      if (last) runs.push(last);                        // the previous run is complete
      if (head) runs.push({ ...r, text: head });
      last = { ...r, x: r.x + hw, text: shown.slice(-1) };
      caret = r.x + measure(shown, r.fam, l.size);
    }
  }
  if (last) runs.push(last);
  return { runs, last, caret };
}
