/* Cover of bachkhoa1 (0 – 2.96 s), same layout in bachkhoa2 / 3: two centred Display rows (74.5 px, baselines 470 / 566),
   handwritten words in Momo Signature 75 px, subline Sans 35.2 px (400 + 700) at baseline 647. Rows rise at 0.06 / 0.22,
   the subline at 0.46; "không lo" rises from 0.10 and writes on 0.11 – 0.42.
   The frame of "Bách khoa Toàn Thư Xài App Thời Nay" (bachkhoa1–3.mp4, 1920×1080, 25 fps), measured on the clips:
   black frame, light pink card with 3 notches (logo row bottom-left), "momo" barcode bands on the card's right edge,
   white momo logo + "An toàn Bảo mật" badge in the bottom-left notch. Text: Display / Sans + pink handwritten words
   (Momo Signature). Shared by the Design and Render versions; the Design version's fixed numbers are mirrored in
   scene.module.css (change both). */
import { FD, FS } from '../../scenes/_kit/canvas';
import { clamp, mix, ph } from '../../scenes/_kit/anim';
import { notchD, type Notched } from '../../scenes/_momo/layout';
import type { Values } from './config';

export const W = 1920, H = 1080;
export const BLACK = '#000000', CARD_BG = '#FDEBF4', PINK = '#EA3C95', INK = '#000000';

export const ASSET = {
  logo: '/momo/bachkhoa/logo.png',        // white momo logo on black, cropped 102×94 at (69, 924)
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
export const fontD = (size: number) => `400 ${size}px ${FD}`;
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

/* ---------- motion (25 fps reads of bachkhoa1–3; pure functions of t, used by both versions) ---------- */
export const eQuint = (p: number) => 1 - (1 - p) ** 5;

/* Text pieces (a row, or a handwritten word) appear at t0 already in the accent pink, 48 px low, rise with a quint-out
   over 0.56 s, and turn black linearly over 0.25 s from t0 + 0.02 (cover line 1: #EA3C95 at 0.08 → #080006 at 0.32;
   offsets 40 / 29 / 17 / 11 / 7 / 4 px at 0.08 … 0.28). */
export const RISE = { dy: 48, d: .56, colorAt: .02, colorD: .25 };
export function rise(t: number, t0: number, accent: string, toInk = true) {
  if (t < t0) return null;
  const p = ph(t, t0, RISE.d);
  return { dy: RISE.dy * (1 - eQuint(p)), color: toInk ? mix(accent, INK, ph(t, t0 + RISE.colorAt, RISE.colorD)) : accent };
}

/* Handwritten words write on left → right (a wipe across the ink box): cover "không lo" 366 px in 0.31 s, near linear. */
export const WRITE_SPEED = 1180;      // px / s
export const writeDur = (r: Run) => (r.inkL + r.inkR) / WRITE_SPEED;
/** x of the wipe front (page px) for a script run that starts writing at t0; null before it starts */
export function writeFront(r: Run, t: number, t0: number) {
  if (t < t0) return null;
  const a = r.x - r.inkL - 2, b = r.x + r.inkR + 2;
  return a + (b - a) * clamp((t - t0) / writeDur(r));
}

/** a piece of a line to draw: runs (a whole row, or one script word) + its offset / colour / wipe */
export type Piece = { runs: Run[]; base: number; dy: number; color: string; clipRight: number | null };

/** Rows rise one after another (t0s[i]); handwritten words have their own rise (sT0) and write on one after another
    from wT0. Script runs keep the accent colour. */
export function textPieces(lines: TextLine[], t: number, t0s: number[], accent: string, sT0: number, wT0: number): Piece[] {
  const out: Piece[] = [];
  let w = wT0;
  for (const l of lines) {
    const plain = l.runs.filter(r => r.kind !== 'script'), r = rise(t, t0s[l.i] ?? 0, accent);
    if (r && plain.length) out.push({ runs: plain, base: l.base, dy: r.dy, color: r.color, clipRight: null });
    for (const s of l.runs.filter(x => x.kind === 'script')) {
      const sr = rise(t, sT0, accent, false), f = writeFront(s, t, w);
      w += writeDur(s);
      if (sr && f !== null) out.push({ runs: [s], base: l.base, dy: sr.dy, color: accent, clipRight: f });
    }
  }
  return out;
}

/* ---------- the cover ---------- */
export const DURATION = 2.96;     // cut to the next shot at 2.96 s
const CX = 956.5, SUB_CX = 959.5, BASE0 = 469.5, PITCH = 96, SUB_GAP = 81;
const T0 = .06, STEP = .16, SUB_DELAY = .08, SCRIPT_T0 = .10, WRITE_T0 = .11;

/** title + subline pieces at t, apart (the Design version gives each block its font classes) */
export function coverParts(t: number, v: Values) {
  const rows = linesOf(v.title), base0 = BASE0 - (rows.length - 2) * PITCH / 2;
  // fonts mirrored in scene.module.css: .title / .titleScript, .sub / .subBold / .subScript
  const title = layoutLines(rows, { base: fontD(74.5), script: fontSig(75), bold: fontD(74.5) }, CX, base0, PITCH, 'center');
  const subBase = base0 + Math.max(0, rows.length - 1) * PITCH + SUB_GAP;
  const sub = layoutLines(linesOf(v.sub).slice(0, 1), { base: fontS(35.2), script: fontSig(35.2), bold: fontS(35.2, 700) }, SUB_CX, subBase, 0, 'center');
  const t0s = title.map((_, i) => T0 + i * STEP), subT0 = T0 + rows.length * STEP + SUB_DELAY;
  return { title: textPieces(title, t, t0s, v.accent, SCRIPT_T0, WRITE_T0), sub: textPieces(sub, t, [subT0], v.accent, subT0, subT0) };
}
export function coverFrame(t: number, v: Values) {
  const p = coverParts(t, v);
  return [...p.title, ...p.sub];
}
