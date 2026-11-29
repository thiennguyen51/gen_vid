/* Callout of bachkhoa1 6.36 – 8.36 s ("Đăng ký dùng thử thành công", the box is ticked); same box in bachkhoa1
   10.9 s (clock) and bachkhoa2 8.5 s ($$$). Measured at 7.6 s: box 829×235 at (156.5, 115.5), r 35, 10 px pink
   outline, white inside; icon square 136.5 at +59 / +49 (r 18, 9 px #F570AD border, #FAD5E5 inside); text Sans 65 px
   (400 / 700) at x +238, baselines +105.5 / +181.5.
   The frame of "Bách khoa Toàn Thư Xài App Thời Nay" (bachkhoa1–3.mp4, 1920×1080, 25 fps), measured on the clips:
   black frame, light pink card with 3 notches (logo row bottom-left), "momo" barcode bands on the card's right edge,
   white momo logo + "An toàn Bảo mật" badge in the bottom-left notch. Text: Display / Sans + pink handwritten words
   (Momo Signature). Shared by the Design and Render versions; the Design version's fixed numbers are mirrored in
   scene.module.css (change both). */
import { FS } from '../../scenes/_kit/canvas';
import { clamp, ph } from '../../scenes/_kit/anim';
import { notchD, type Notched } from '../../scenes/_momo/layout';
import type { Values } from './config';

export const W = 1920, H = 1080;
export const BLACK = '#000000', CARD_BG = '#FDEBF4', PINK = '#EA3C95';

export const ASSET = {
  logo: '/momo/bachkhoa/logo.png',        // white momo logo on black, cropped 102×94 at (69, 924)
  badge: '/momo/bachkhoa/badge.png',      // the source's "An toàn Bảo mật" badge, cropped 238×94 at (206, 924) — now the badge input (placeholder default)
  bandTex: '/momo/bachkhoa/band_tex.png', // one texture cell of /momo/bands.png (27×26) recoloured #EA3C95, alpha ×1.45
};

/* ---------- card: x 68–1858, y 62–1019; notches 40×90 (top-left), 92×90 (top-right, under the bands), 401×125
   (bottom-left, logo row); corners r ≈ 5 ---------- */
export const CARD: Notched = { x0: 68, y0: 62, x1: 1858, y1: 1019, tl: [40, 90], tr: [92, 90], bl: [401, 125] };
export const CARD_D = notchD(CARD, 5);

/* ---------- footer (on black): ink of the logo 71–168 × 926–1015, badge 208–441 × 926–1015 ---------- */
export type Rect = { x: number; y: number; w: number; h: number };
export const FOOTER = {
  card: { logo: { x: 69, y: 924, w: 102, h: 94 }, badge: { x: 206, y: 924, w: 238, h: 94 } },
} satisfies Record<string, { logo: Rect; badge: Rect }>;

/** the badge input's width at the logo row's height (null: no picture / not loaded) */
export const badgeW = (im: { naturalWidth: number; naturalHeight: number } | null | undefined) =>
  im && im.naturalHeight ? im.naturalWidth * FOOTER.card.badge.h / im.naturalHeight : null;
/** the card with its bottom-left notch wide enough for the badge: the source's 401 px, or to the badge's right edge +
    the source's margin (25 px) when the badge is wider — CARD_D for the source's badge / none */
const NOTCH_PAD = CARD.x0 + CARD.bl[0] - (FOOTER.card.badge.x + FOOTER.card.badge.w);
const cardDs = new Map<number, string>([[CARD.bl[0], CARD_D]]);
export function cardD(badge: number | null) {
  const w = Math.max(CARD.bl[0], badge == null ? 0 : Math.ceil(FOOTER.card.badge.x + badge + NOTCH_PAD - CARD.x0));
  let d = cardDs.get(w);
  if (!d) { d = notchD({ ...CARD, bl: [w, CARD.bl[1]] }, 5); cardDs.set(w, d); }
  return d;
}

/* ---------- bands: 2 columns × 8 rows of 26.9 × 27.2 cells, 3 groups (tops 50.8 / 427 / 805.3), clipped to
   y 62–1020.3. All groups show the same state; 32 states, one every 0.1875 s (6 s loop, same in the 3 clips:
   state = floor(source t / 0.1875) mod 32). Bit r·2 + c: 1 = solid #EA3C95, 0 = "momo" texture. ---------- */
export const BAND = { x: 1803.75, cw: 26.875, ch: 27.225, rows: 8, groups: [50.8, 427, 805.3], y0: 62, y1: 1020.3, step: .1875 };
export const BAND_SEQ = [
  '0110011011010001', '1100011010011011', '1001101010110001', '1001011000010111', '0111010001100101', '1001011000010111', '1110010011100101', '0111010001100101',
  '1001101010110001', '0110111000101011', '0110111000101011', '1010011010010001', '0100111010011001', '1110010011100101', '0110111000101011', '1100011010011011',
  '0100111010011001', '0111010001100101', '0100111010011001', '0111001011100011', '1001101010110001', '0111010001100101', '1010011010010001', '0110011011010001',
  '1010011010010001', '0110111000101011', '0111001011100011', '0100111010011001', '1100011010011011', '0111010001100101', '1001011000010111', '1001011000010111',
];
/** cells of the bands at source time ts (scene t + the clip offset) */
export function bandCells(ts: number) {
  const s = BAND_SEQ[((Math.floor(ts / BAND.step + 1e-6) % 32) + 32) % 32], out: { x: number; y: number; solid: boolean }[] = [];
  for (const g of BAND.groups) for (let i = 0; i < BAND.rows * 2; i++) {
    const y = g + (i >> 1) * BAND.ch;
    if (y + BAND.ch <= BAND.y0 || y >= BAND.y1) continue;
    out.push({ x: BAND.x + (i & 1) * BAND.cw, y, solid: s[i] === '1' });
  }
  return out.sort((a, b) => +a.solid - +b.solid);   // texture first: solid cells drawn SEAM px larger cover the seams
}
export const SEAM = .5;

/* ---------- text: one line of the config = one row; *…* = handwritten word (Momo Signature, pink),
   **…** = bold (Sans 700). Spaces are measured in the line's font, except one right after a handwritten word. ---------- */
export const FSIG = "'Momo Signature',cursive";
export type RunKind = 'base' | 'script' | 'bold';
/** fonts of a text block: CSS font shorthands (canvas + DOM use the same strings) */
export type Fonts = Record<RunKind, string>;
export const fontS = (size: number, weight = 400) => `${weight} ${size}px ${FS}`;
export const fontSig = (size: number) => `400 ${size}px ${FSIG}`;

const mctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d')! : null;
export function metrics(text: string, font: string) {
  mctx!.font = font;
  const m = mctx!.measureText(text), b = mctx!.measureText('Hg');
  return { w: m.width, inkL: m.actualBoundingBoxLeft, inkR: m.actualBoundingBoxRight, asc: b.fontBoundingBoxAscent, desc: b.fontBoundingBoxDescent };
}

export type Run = { text: string; kind: RunKind; font: string; x: number; w: number; inkL: number; inkR: number; asc: number; desc: number };
export type TextLine = { i: number; base: number; x: number; w: number; runs: Run[] };

export function parseRuns(line: string): { text: string; kind: RunKind }[] {
  const out: { text: string; kind: RunKind }[] = [], re = /\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let last = 0, m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    if (m.index > last) out.push({ text: line.slice(last, m.index), kind: 'base' });
    out.push(m[1] !== undefined ? { text: m[1], kind: 'bold' } : { text: m[2], kind: 'script' });
    last = m.index + m[0].length;
  }
  if (last < line.length) out.push({ text: line.slice(last), kind: 'base' });
  return out.filter(r => r.text);
}
export const linesOf = (s: string) => s.split('\n').map(l => l.trim()).filter(Boolean);

/** lay out rows: align 'center' → x is the centre, 'left' → x is the left edge; baselines base0 + i·pitch */
export function layoutLines(src: string[], fonts: Fonts, x: number, base0: number, pitch: number, align: 'left' | 'center'): TextLine[] {
  return src.map((l, i) => {
    let cx = 0;
    const parts = parseRuns(l);
    // a space right after a handwritten word is set in the script font (bachkhoa1: "không lo" → "mất" 34 px apart)
    parts.forEach((r, j) => { const n = parts[j + 1]; if (r.kind === 'script' && n?.kind !== 'script' && n?.text.startsWith(' ')) { r.text += ' '; n.text = n.text.slice(1); } });
    const runs = parts.filter(r => r.text).map(r => {
      const font = fonts[r.kind], m = metrics(r.text, font), run: Run = { text: r.text, kind: r.kind, font, x: cx, ...m };
      cx += m.w;
      return run;
    });
    const x0 = align === 'center' ? x - cx / 2 : x;
    runs.forEach(r => { r.x += x0; });
    return { i, base: base0 + i * pitch, x: x0, w: cx, runs };
  });
}

/* ---------- the callout ---------- */
export const DURATION = 2, OFFSET = 6.36;   // source time of t = 0 (bands)
export const BOX = { x: 156.5, y: 115.5, w: 829, h: 235, r: 35, line: 10, pitch: 76 };
export const ICON = { dx: 59, dy: 49, s: 136.5, r: 18, border: 9, rim: '#F570AD', fill: '#FAD5E5' };
const TEXT = { dx: 238, base: 105.5, size: 65, padR: 45 };

/* box (with the icon) rises 108 px, expo-out over 0.81 s (offsets 108 / 76 / 54 / 38 / 27 … a frame); each text row
   follows the same path 0.04 s later (its own offset, not added to the box's), masked by the box inside */
const RISE = { dy: 108, d: .81, step: .04 };
export const riseDy = (t: number, t0: number) => RISE.dy * 2 ** (-10 * ph(t, t0, RISE.d));

/** check mark (icon coords): 2 legs, 14 px round stroke, drawn 0.70 – 0.84 s */
export const TICK = { pts: [[39.5, 71.5], [57, 91.5], [101.5, 46.5]] as [number, number][], w: 14, t0: .7, d: .14 };
export const TICK_LEN = Math.hypot(17.5, 20) + Math.hypot(44.5, 45);

/* illustration: slow zoom ×1.05 about (1120, 1080) over 1.9 s (power-out 1.6). The default still is the card of the
   7.6 s frame (t = 1.24), its edges extended 60 px left / top / right so it still covers the card zoomed out at t = 0:
   box (8, 2, 1910×1017) */
export const ILL = { x: 8, y: 2, w: 1910, h: 1017, cx: 1120, cy: 1080, still: 1.24 };
const zoom = (t: number) => 1 + .05 * (1 - (1 - clamp(t / 1.9)) ** 1.6);
export const illScale = (t: number) => zoom(t) / zoom(ILL.still);

export function calloutFrame(t: number, v: Values) {
  const rows = linesOf(v.text);
  const lines = layoutLines(rows, { base: fontS(TEXT.size), script: fontSig(TEXT.size), bold: fontS(TEXT.size, 700) }, BOX.x + TEXT.dx, BOX.y + TEXT.base, BOX.pitch, 'left');
  const w = Math.max(BOX.w, TEXT.dx + Math.max(0, ...lines.map(l => l.w)) + TEXT.padR), h = BOX.h + Math.max(0, rows.length - 2) * BOX.pitch;
  const dy = riseDy(t, 0);
  return {
    box: { x: BOX.x, y: BOX.y + dy, w, h },
    lines: lines.map((l, i) => ({ ...l, dy: riseDy(t, RISE.step * (i + 1)), show: t >= RISE.step * (i + 1) })),
    tick: ph(t, TICK.t0, TICK.d),
  };
}

/** what the icon box shows: check / clock, or the text typed for it */
export const iconOf = (v: { icon: string; iconText: string }) => v.icon === 'text' ? v.iconText : v.icon;
