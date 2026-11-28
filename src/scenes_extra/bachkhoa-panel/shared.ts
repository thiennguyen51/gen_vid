/* Text + app panel of bachkhoa2 13.40 – 19.12 s ("Đôi tay con trẻ…" + "Cài đặt tài khoản", the "Đã kích hoạt" button
   pops into a big label); same panel style in bachkhoa1 3.0 s ("Dùng thử dịch vụ" / "Dùng thử miễn phí").
   Measured at 15.0 s. Text: Display 53 px at x 116.8, baselines 477 / 551 / 624.5. Panel 715.5×829 at (934.5, 122.5),
   r 45, 4.5 px #E83F92 border, #FDEBF4 inside, header #F164A7 174 px tall: ⓧ (white r 27 at +86 / +104.5), title Sans
   700 44.6 px white at x +144.4, base +117.5, 3 white dots r 6.5. Sections: white strip 570×85 (pink Sans 700 47 px,
   base +57), body below it: pink card #F059A1 176 tall (white Sans 700 37 px at +47, shield) or #F9C8DE area with white
   bars 35 tall and the button #ED4799 394×84.5 (white Sans 700 56.8 px). The Design version's fixed numbers are mirrored
   in scene.module.css (change both).
   The frame of "Bách khoa Toàn Thư Xài App Thời Nay" (bachkhoa1–3.mp4, 1920×1080, 25 fps), measured on the clips:
   black frame, light pink card with 3 notches (logo row bottom-left), "momo" barcode bands on the card's right edge,
   white momo logo + "An toàn Bảo mật" badge in the bottom-left notch. Text: Display / Sans + pink handwritten words
   (Momo Signature). Shared by the Design and Render versions; the Design version's fixed numbers are mirrored in
   scene.module.css (change both). */
import { FD, FS } from '../_kit/canvas';
import { EASE, clamp, lerp, mix, ph } from '../_kit/anim';
import { notchD, type Notched } from '../_momo/layout';
import type { Values } from './config';

export const W = 1920, H = 1080;
export const BLACK = '#000000', CARD_BG = '#FDEBF4', PINK = '#EA3C95', INK = '#000000';

export const ASSET = {
  logo: 'momo/bachkhoa/logo.png',        // white momo logo on black, cropped 102×94 at (69, 924)
  badge: 'momo/bachkhoa/badge.png',      // "An toàn Bảo mật" badge, cropped 238×94 at (206, 924)
  bandTex: 'momo/bachkhoa/band_tex.png', // one texture cell of /momo/bands.png (27×26) recoloured #EA3C95, alpha ×1.45
};

/* ---------- card: x 68–1858, y 62–1019; notches 40×90 (top-left), 92×90 (top-right, under the bands), 401×125
   (bottom-left, logo row); corners r ≈ 5 ---------- */
export const CARD_SHAPE: Notched = { x0: 68, y0: 62, x1: 1858, y1: 1019, tl: [40, 90], tr: [92, 90], bl: [401, 125] };
export const CARD_D = notchD(CARD_SHAPE, 5);

/* ---------- footer (on black): ink of the logo 71–168 × 926–1015, badge 208–441 × 926–1015 ---------- */
export type Rect = { x: number; y: number; w: number; h: number };
export const FOOTER = {
  card: { logo: { x: 69, y: 924, w: 102, h: 94 }, badge: { x: 206, y: 924, w: 238, h: 94 } },
} satisfies Record<string, { logo: Rect; badge: Rect }>;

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
export const TEXT_RISE = { dy: 48, d: .56, colorAt: .02, colorD: .25 };
export function rise(t: number, t0: number, accent: string, toInk = true) {
  if (t < t0) return null;
  const p = ph(t, t0, TEXT_RISE.d);
  return { dy: TEXT_RISE.dy * (1 - eQuint(p)), color: toInk ? mix(accent, INK, ph(t, t0 + TEXT_RISE.colorAt, TEXT_RISE.colorD)) : accent };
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

/* ---------- the text + panel ---------- */
export const DURATION = 5.72, OFFSET = 13.40;   // cut to the end card at 19.12 s
export const C = {
  border: '#E83F92', bg: '#FDEBF4', header: '#F164A7', card: '#F059A1', area: '#F9C8DE', button: '#ED4799', white: '#FFFFFF',
};
export const PANEL = { x: 934.5, y: 122.5, w: 715.5, h: 829, r: 45, line: 4.5, head: 174 };
export const HEAD = { cx: 86, cy: 104.5, cr: 27, cross: 8, crossW: 4.5, titleX: 144.4, titleBase: 117.5, dots: [609.5, 628.5, 647.5], dotY: 103.5, dotR: 6.5 };
const SEC = { x: 74, w: 570, y0: 196.5, strip: 85, stripR: 14, textX: 34, textBase: 57, gap: 24, bodyR: 22 };
const CARD = { h: 176, textBase: 47, shield: { dx: 384.5, dy: 16, w: 135, h: 147 } };
const AREA = { padT: 21, padB: 15, bar: 35, barGap: 15, barX: 27, barW: 520.5, btnGap: 20.5, btnX: 28.5, btnH: 84.5, btnPad: 22.5, btnR: 10 };
export const FONT = { title: fontS(44.6, 700), strip: fontS(47, 700), card: fontS(37, 700), button: fontS(56.8, 700) };

export type Item =
  | { kind: 'strip'; x: number; y: number; w: number; h: number; text: string; base: number }
  | { kind: 'card'; x: number; y: number; w: number; h: number; text: string; base: number; shield: { x: number; y: number; w: number; h: number } }
  | { kind: 'area'; x: number; y: number; w: number; h: number }
  | { kind: 'bar'; x: number; y: number; w: number; h: number }
  | { kind: 'button'; x: number; y: number; w: number; h: number; text: string; base: number };
export type Section = { items: Item[]; button: Extract<Item, { kind: 'button' }> | null; shield: boolean };

/** rows of the config → sections (positions at rest, page px) */
export function sections(rows: string): Section[] {
  const out: { title: string; body: string[] }[] = [];
  for (const l of linesOf(rows)) {
    if (l.startsWith('#')) out.push({ title: l.slice(1).trim(), body: [] });
    else (out[out.length - 1] ?? (out.push({ title: '', body: [] }), out[0])).body.push(l);
  }
  const X = PANEL.x + SEC.x, W = SEC.w;
  let y = PANEL.y + SEC.y0;
  return out.map(s => {
    const items: Item[] = [];
    let button: Section['button'] = null, shield = false;
    if (s.title) { items.push({ kind: 'strip', x: X, y, w: W, h: SEC.strip, text: s.title, base: y + SEC.textBase }); y += SEC.strip; }
    const card = s.body.find(b => b.startsWith('>'));
    if (card !== undefined) {
      items.push({ kind: 'card', x: X, y, w: W, h: CARD.h, text: card.slice(1).trim(), base: y + CARD.textBase,
        shield: { x: X + CARD.shield.dx, y: y + CARD.shield.dy, ...CARD.shield } });
      shield = true;
      y += CARD.h;
    } else if (s.body.length) {
      const area: Item = { kind: 'area', x: X, y, w: W, h: 0 };
      items.push(area);
      let cy = y + AREA.padT, prev = '';
      for (const b of s.body) {
        const btn = b.match(/^\[(.*)\]$/);
        if (btn) {
          if (prev) cy += AREA.btnGap - AREA.barGap;
          const w = metrics(btn[1], FONT.button).w + AREA.btnPad * 2;
          button = { kind: 'button', x: X + AREA.btnX, y: cy, w, h: AREA.btnH, text: btn[1], base: cy + 60.5 };
          items.push(button);
          cy += AREA.btnH + AREA.barGap; prev = 'button';
        } else {
          items.push({ kind: 'bar', x: X + AREA.barX, y: cy, w: AREA.barW, h: AREA.bar });
          cy += AREA.bar + AREA.barGap; prev = 'bar';
        }
      }
      area.h = cy - AREA.barGap + AREA.padB - y;
      y += area.h;
    }
    y += SEC.gap;
    return { items, button, shield };
  });
}
export const STRIP_R = SEC.stripR, BODY_R = SEC.bodyR, BTN_R = AREA.btnR, BTN_PAD = AREA.btnPad, TEXT_X = SEC.textX;

/* ---------- motion (t = source − 13.40) ----------
   panel rises 810 px, expo-out 0.8 s from 0.04 (offset ×0.705 a frame: 810 / 572 / 404 / 285 …); each section follows
   the same path 0.125 s after the previous one, masked by the panel; its shield / button pops in (back, 0.24 s)
   0.29 / 0.32 s after it. Text rows rise as the cover's (quint 48 px) from 0.06, 0.08 apart. The last button grows ×2.13 about
   (+144.4, +36.7) — expo-out 0.5 s at 2.89 —, a white "/" glint crosses it 3.46 – 4.12, it shrinks back 4.29 – 4.56. */
const RISE = { dy: 810, d: .8, t0: .04, step: .125, shieldAfter: .29, buttonAfter: .32, popIn: .24 };
const expo = (t: number, t0: number, d: number) => t < t0 ? 0 : 1 - 2 ** (-10 * ph(t, t0, d));
export const riseDy = (t: number, t0: number) => RISE.dy * (1 - expo(t, t0, RISE.d));
const popIn = (t: number, t0: number) => t < t0 ? 0 : EASE.back.fn(ph(t, t0, RISE.popIn));
export const POP = { t0: 2.89, d: .5, k: 2.13, ox: 144.4, oy: 36.7, glint: [3.46, 4.12], back: [4.29, .27] };
export const TEXT = { x: 116.8, mid: 551, pitch: 73.75, size: 53, t0: .06, step: .08 };

export function panelFrame(t: number, v: Values) {
  const secs = sections(v.rows);
  const rows = linesOf(v.text), base0 = TEXT.mid - (rows.length - 1) * TEXT.pitch / 2;
  const lines = layoutLines(rows, { base: fontD(TEXT.size), script: fontSig(TEXT.size), bold: fontD(TEXT.size) }, TEXT.x, base0, TEXT.pitch, 'left');
  const pieces = textPieces(lines, t, lines.map((_, i) => TEXT.t0 + i * TEXT.step), v.accent, TEXT.t0, TEXT.t0 + .04);
  const panelDy = riseDy(t, RISE.t0);
  const secFrames = secs.map((s, k) => {
    const t0 = RISE.t0 + RISE.step * (k + 1);
    return { ...s, show: t >= t0, dy: riseDy(t, t0), shieldK: popIn(t, t0 + RISE.shieldAfter), inK: popIn(t, t0 + RISE.buttonAfter) };
  });
  const last = [...secFrames].reverse().find(s => s.button);
  const grow = expo(t, POP.t0, POP.d), back = EASE.inOut.fn(ph(t, POP.back[0], POP.back[1]));
  const pop = last?.button ? {
    btn: last.button, dy: last.dy, inK: last.inK,
    k: lerp(1, POP.k, grow * (1 - back)),
    glint: t > POP.glint[0] && t < POP.glint[1] ? ph(t, POP.glint[0], POP.glint[1] - POP.glint[0]) : null,
  } : null;
  return { pieces, panelDy, secs: secFrames, pop, title: v.title };
}

/** glint: white "/" band (20 px wide at ×2.13, top 0.27·h right of its bottom) across the button face w×h */
export function glintPts(w: number, h: number, g: number): [number, number][] {
  const bw = 9.4, sl = .27 * h, c = lerp(-sl - bw, w + bw, g);
  return [[c + sl / 2, 0], [c + sl / 2 + bw, 0], [c - sl / 2 + bw, h], [c - sl / 2, h]];
}
/** shield (box w×h, white .85) with a white dot */
export const shieldD = (w: number, h: number) =>
  `M${w / 2} 0 L${w} ${h * .15} L${w} ${h * .5} Q${w} ${h * .82} ${w / 2} ${h} Q0 ${h * .82} 0 ${h * .5} L0 ${h * .15} Z`;
export const SHIELD_DOT = { x: .5, y: .46, r: 22 };
