/* "HÓNG HÀ NỘI NEWS" vertical (honghanoi.mp4, 1080×1920, 30 fps) — measured on its frames, shared by both versions.
   The frame never moves (per-frame activity over 0–53 s: only the footage and the captions change):
     media window 0–1020 (footage, cuts inside it), red tag "HÓNG HÀ NỘI | NEWS" and a red "HÓNG HÀ NỘI" sticker over
     the footage, the static lower panel below 1020 (one image: red ground, Hà Nội lettering, the translucent gradient
     caption box with its sketch and drop shadow, the light bar under the tag). The box is kept in the image: it is
     white → #991e21 and translucent (the lettering shows through its lower half), x 115..964 × 1085..1868, r 22, shadow
     ~5 px right / down; the caption rows were repainted from the text-free column x 140 (rows are uniform).
   Captions are hard cuts: each new caption is complete on its first frame and the old one gone (no fade / pop / slide;
   one-frame change at every switch 0–16 s: 3.5, 4.5, 5.767, 7.167, 9.867, 12.767, 13.7, 15.967 s). */
import { FS } from '../_kit/canvas';

export const W = 1080, H = 1920, FPS = 30;
/** frame red = highlight red: #c62029 sampled on the ground and inside highlighted strokes; text #000 */
export const RED = '#C62029', INK = '#000000';   // CSS twins: .tag / .fade0 / .fade1 / .hl, .txt

export const ASSET = {
  plate: 'momo/news/frame.webp',       // 1080×900 lower panel (lossless: its flat red meets the tag's red at y 1020)
  tagText: 'momo/news/tag_text.png',   // white logo + NEWS, alpha keyed off the flat red tag
  logo: 'momo/news/corner_logo.png',   // red sticker (fill from frames over white app screens) + soft white glow
};
export const STILL = 'momo/news/still.webp';   // footage at 1.0 s, 1080×1020 (has the source's own sticker, drawn again on top)

/* CSS twins of these boxes: .win, .plate, .tagText, .logo */
export const WIN = { x: 0, y: 0, w: 1080, h: 1020 };            // footage ends at y 1020 (row 1020 = blend row)
export const PLATE = { x: 0, y: 1020, w: 1080, h: 900 };
export const TAG_TEXT = { x: 62, y: 936, w: 310, h: 84 };       // logo glyphs 66..170 × 940..1016, NEWS 246..368 × 967..1009
export const LOGO = { x: 776, y: 139, w: 187, h: 143 };         // sticker glyphs 784..954 × 147..273 (+ 8 px glow)

type Pt = [number, number];
/* tag blocks (flat RED): edges from the temporal spread map of 25 frames (static = tag), at half spread; slanted
   edges lean right ~1/3 px per px going down */
export const TAG: { left: Pt[]; news: Pt[]; strip: Pt[]; fade: [number, number] } = {
  left: [[0, 921.5], [165.5, 921.5], [198, 1020], [0, 1020]],
  news: [[182.2, 954.7], [413, 954.7], [436.2, 1020], [204, 1020]],
  /** thin bar above NEWS, transparent → RED along x 291 → 400 (alpha read off the spread: linear) */
  strip: [[291, 934.5], [406.7, 934.5], [411.7, 949.5], [291, 949.5]],
  fade: [291, 400],
};
export const polyD = (P: Pt[]) => 'M' + P.map(([x, y]) => `${x} ${y}`).join(' L') + ' Z';

/* ---------- captions ---------- */
/** caption box (in the plate): x 115..964, white at the top */
export const BOX = { x0: 115, x1: 964, cx: 539.5 };
/** body (sentence case, #000): cap height ~31 px, stems 4.6 px, centred on x 539.5, block centred on baseline 1202
    (1 line: 1202.5 · 2 lines: 1176 / 1227.5 → pitch 51.5); a broken line keeps its trailing space when centred
    (line 1 of 3 of the 4 two-line captions sits ~5 px left of line 2). The source face (Proxima-like) is a bit wider
    than Momo Trust Sans: 500 weight + 1.1 px letter-spacing match its stems and line widths (±2 %) */
export const BODY = { size: 42, weight: 500, fam: FS, ls: 1.1, pitch: 51.5, mid: 1202, maxW: 790, sx: 1 };   // CSS twin: .body
/** headline (all caps, black / RED): condensed heavy caps, cap height 46 px, left at x 164, baselines 1189.5 /
    1270.5 / 1352.5. Momo Trust Sans 800 squeezed sx .808 so the 3 lines span 730 / 443 / 691 px as in the source */
export const HEAD = { size: 61, weight: 800, fam: FS, ls: 0, x: 164, base0: 1189.5, pitch: 81.5, maxW: 760, sx: .808 };   // CSS twin: .head

export type Run = { text: string; hl: boolean };
export type Caption = { a: number; b: number; head: boolean; lines: Run[][] };

const LINE = /^\s*(\d+(?:[.,]\d+)?)\s*-\s*(\d+(?:[.,]\d+)?)\s*\|(.*)$/;
const num = (s: string) => parseFloat(s.replace(',', '.'));
const isSpace = (ch: string | undefined) => ch !== undefined && /\s/.test(ch);
/** body.split(/\s+\/\s+/) as a linear scan: breaks at a "/" with whitespace on both sides (both runs dropped) */
function splitBreaks(body: string): string[] {
  const out: string[] = [];
  let start = 0;
  for (let i = start; i < body.length; i++) {
    if (body[i] !== '/' || i <= start || !isSpace(body[i - 1]) || !isSpace(body[i + 1])) continue;
    let a = i - 1;
    while (a > start && isSpace(body[a - 1])) a--;
    let e = i + 1;
    while (isSpace(body[e])) e++;
    out.push(body.slice(start, a));
    start = e;
    i = e - 1;
  }
  out.push(body.slice(start));
  return out;
}
/** "start-end|text" per line; " / " breaks the line; *…* is highlighted (may span a break); all caps → headline */
export function parseCaptions(src: string): Caption[] {
  const out: Caption[] = [];
  for (const row of (src ?? '').split('\n')) {
    const m = LINE.exec(row);
    if (!m) continue;
    const a = num(m[1]), b = num(m[2]), body = m[3].trim();
    if (b <= a || !body) continue;   // a, b: digit strings, never NaN
    const plain = body.replace(/\*/g, '');
    const head = plain.toUpperCase() === plain && plain.toLowerCase() !== plain;
    let hl = false;
    const lines: Run[][] = splitBreaks(body).map(l => {
      const runs: Run[] = [];
      l.split('*').forEach((s, i) => {
        if (i) hl = !hl;
        if (s) runs.push({ text: s, hl });
      });
      return runs;
    });
    out.push({ a, b, head, lines: lines.filter(l => l.some(r => r.text.trim())) });
  }
  return out;
}
/** scene length: the end of the last caption (15.967 s for the default = the next caption of the source starts there) */
export const durationOf = (src: string) => {
  const c = parseCaptions(src);
  return c.length ? Math.max(1, ...c.map(x => x.b)) : 15;
};
/** caption on screen at t — compared in whole frames so 5.767 / 5.77 both mean frame 173 */
export function captionAt(caps: Caption[], t: number) {
  const f = Math.round(t * FPS);
  return caps.find(c => f >= Math.round(c.a * FPS) && f < Math.round(c.b * FPS)) ?? null;
}

/* ---------- layout (measured with a canvas, so the DOM and the canvas get the same lines and x) ---------- */
const mctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d')! : null;
export type Style = typeof BODY | typeof HEAD;
export const fontOf = (s: Style) => `${s.weight} ${s.size}px ${s.fam}`;
/** font + letter-spacing of a style (canvas: ctx.letterSpacing = CSS letter-spacing) */
export function setFont(c: CanvasRenderingContext2D, s: Style) { c.font = fontOf(s); c.letterSpacing = `${s.ls}px`; }
export function measure(text: string, s: Style) { setFont(mctx!, s); return mctx!.measureText(text).width * s.sx; }
/** CSS line box of the style (line-height = ascent + descent): top → baseline distance and height */
export function lineBox(s: Style) { setFont(mctx!, s); const m = mctx!.measureText('Hg'); return { asc: m.fontBoundingBoxAscent, h: m.fontBoundingBoxAscent + m.fontBoundingBoxDescent }; }

export type Piece = { x: number; base: number; text: string; hl: boolean };
type Word = { text: string; hl: boolean };

/** words of one written line (a word may change colour midway: split into parts sharing no space) */
function wordsOf(line: Run[]): Word[][] {
  const words: Word[][] = [[]];
  for (const r of line) r.text.split(/(\s+)/).forEach(p => {
    if (!p) return;
    if (/^\s+$/.test(p)) {
      if (words[words.length - 1].length) words.push([]);
      return;
    }
    words[words.length - 1].push({ text: p, hl: r.hl });
  });
  return words.filter(w => w.length);
}
/** greedy wrap of one written line at maxW (the source breaks are written by hand; this only catches long lines) */
function wrap(words: Word[][], s: Style): Word[][][] {
  const rows: Word[][][] = [];
  let cur: Word[][] = [];
  const text = (ws: Word[][]) => ws.map(w => w.map(p => p.text).join('')).join(' ');
  for (const w of words) {
    if (cur.length && measure(text([...cur, w]), s) > s.maxW) { rows.push(cur); cur = []; }
    cur.push(w);
  }
  if (cur.length) rows.push(cur);
  return rows;
}

/** pieces (runs of one colour) of a caption, with their x and baseline */
export function layCaption(c: Caption): { style: Style; pieces: Piece[] } {
  const s: Style = c.head ? HEAD : BODY;
  const rows = c.lines.flatMap(l => wrap(wordsOf(l), s));
  const n = rows.length, pieces: Piece[] = [];
  rows.forEach((ws, i) => {
    // runs: consecutive parts of one colour, spaces inside
    const runs: Run[] = [];
    ws.forEach((w, j) => w.forEach((p, k) => {
      const t = (j && !k ? ' ' : '') + p.text, last = runs[runs.length - 1];
      if (last && last.hl === p.hl) last.text += t; else runs.push({ text: t, hl: p.hl });
    }));
    const full = runs.map(r => r.text).join('');
    const base = c.head ? HEAD.base0 + i * HEAD.pitch : BODY.mid + (i - (n - 1) / 2) * BODY.pitch;
    const tail = i < n - 1 ? ' ' : '';   // a broken line keeps its trailing space when centred
    const x0 = c.head ? HEAD.x : BOX.cx - measure(full + tail, s) / 2;
    let pre = '';
    for (const r of runs) { pieces.push({ x: x0 + measure(pre, s), base, text: r.text, hl: r.hl }); pre += r.text; }
  });
  return { style: s, pieces };
}

/* ---------- media ---------- */
/** object-fit: cover of a w×h picture in the window */
export function coverRect(w: number, h: number) {
  const k = Math.max(WIN.w / w, WIN.h / h), dw = w * k, dh = h * k;
  return { x: WIN.x + (WIN.w - dw) / 2, y: WIN.y + (WIN.h - dh) / 2, w: dw, h: dh };
}
/** the clip plays from 0 with the scene; a shorter clip holds its last frame */
export const videoTime = (t: number, dur: number) => isFinite(dur) && dur > 0 ? Math.min(t, dur - .05) : t;
