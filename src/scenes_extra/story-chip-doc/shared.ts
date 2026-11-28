/* Story headline over an illustration (POST 1 "Thành quả của 1 chạm nhỏ bé tới đời thực", 900×1600 25 fps, 8–29 s).
   Measured on the 900 px frames, ×1.2 for the 1080×1920 frame. Pure functions of t, shared by Design (Scene.tsx) and
   Render (canvas.ts).

   Layout: 1 or 2 centred lines (centres 448–449.5 in h1 / h3 / h4 → 538.5; h2's line 2 sits at 443). Baselines
   325 / 410.5 (→ 390 / 492.6); a lone line sits at 389 (→ 466.8, "Trao nhịp thở"). Momo Trust Display 61 px (→ 73.2:
   cap 47 px, widths of 4 lines agree ±1 %).
   Chip [..]: Display ×1.075 (65.6 px, widths of "95.000" / "153 hecta"), box from baseline −62…−64 to +12…+13
   (→ −77, 91.5 tall), 15 px padding (→ 18: 13–17 px in the clip, the chips are hand-sized), 45° yarn stripes of the
   chip colour (#E8388F light / #C01870 dark, period 26.5 px along x). A space of the line's font before / after it.
   Script word *..*: Momo Signature at the same size (x-height 38 px, widths of "nhịp thở" / "trẻ em vùng cao"), chip
   colour, a Signature space around it.

   Motion (each new piece of text, 25 fps reads of 10.12 / 8.36 / 14.0 / 25.32 s):
     plain text  appears at its start s 40 px low (→ 48) and rises with cubic-out in 0.35 s (±1 px), while its colour
                 goes from the chip pink to ink linearly in 0.26 s (mean colour e7→07 over 6.5 frames)
     chip        the box opens from its centre from s + 0.015 (cubic-bezier(0, .5, .2, 1), 0.38 s: 45 / 65 / 78 / 81 / 91 %
                 per frame); the white text rises inside it like plain text, 1 frame later (s + 0.04)
     script      written left → right by two hard-edged wipes: a 45 % "ghost" from s − 0.02, the full colour 0.09 s
                 behind; ~0.17 s for "nhịp thở" (348 px), longer words a bit slower (w / 2000 px/s, ≤ 0.4 s)
   Order: a line's plain text (+ its chips) is one step, each script word is the next step. Steps are 0.24 s apart in
   most headlines (h1, h2, h3); h4 0.16, h5 0.20, h6 / h7 0.04 — a config field. Leaving: hard cut (none animated). */
import { FD } from '../../scenes/_kit/canvas';
import { EASE, clamp, cubicBezier, mix, ph } from '../../scenes/_kit/anim';

/* ---------- fonts + text measuring (Momo Trust Display headlines, Momo Signature script words) ----------
   Positions come from canvas metrics, which are the font's own metrics in CSS too (a line box with line-height =
   ascent + descent puts the baseline at top + ascent). */
export const FSIG = "'Momo Signature',cursive";
export type Fam = 'D' | 'SIG';
export const fontOf = (fam: Fam, size: number) => `400 ${size}px ${fam === 'D' ? FD : FSIG}`;

const mctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d')! : null;
export function measure(text: string, fam: Fam, size: number) { mctx!.font = fontOf(fam, size); return mctx!.measureText(text).width; }
/** CSS line box of the font: ascent (top → baseline) and height */
export function lineBox(fam: Fam, size: number) {
  mctx!.font = fontOf(fam, size); const m = mctx!.measureText('Hg');
  return { asc: m.fontBoundingBoxAscent, h: m.fontBoundingBoxAscent + m.fontBoundingBoxDescent };
}

/** a markup line: [..] = chip, *..* = script word (Momo Signature), the rest plain headline text */
export type Seg = { kind: 'text' | 'chip' | 'script'; text: string };
const MARKS = new Map<string, { close: string; kind: Seg['kind'] }>([['[', { close: ']', kind: 'chip' }], ['*', { close: '*', kind: 'script' }]]);
/** index scanner (no backtracking regex): a "[" / "*" pairs with the first "]" / "*" after it; unpaired ones stay text */
export function parseLine(s: string): Seg[] {
  const out: Seg[] = [], unpaired = new Set<string>();
  const push = (kind: Seg['kind'], t: string) => { const v = t.trim(); if (v) out.push({ kind, text: v }); };
  let last = 0, q = 0;
  while (q < s.length) {
    const ch = s[q], m = unpaired.has(ch) ? undefined : MARKS.get(ch);
    const end = m ? s.indexOf(m.close, q + 1) : -1;
    if (!m || end < 0) {
      if (m) unpaired.add(ch);   // no closer after q: none after any later q either
      q++;
      continue;
    }
    push('text', s.slice(last, q));
    push(m.kind, s.slice(q + 1, end));
    last = end + 1;
    q = last;
  }
  push('text', s.slice(last));
  return out;
}

/* ---------- headline ---------- */
export const W = 1080, H = 1920;
export const HL = {
  cx: 538.5,
  base2: [390, 492.6] as const, base1: 466.8,
  size: 73.2,
  chip: { k: 1.075, up: 77, h: 91.5, pad: 18 },
  rise: 48, riseD: .35, flashD: .26,
  open: { delay: .015, d: .38 }, chipText: .04,
  script: { ghost: .45, lead: -.02, lag: .09, speed: 2000, min: .17, max: .4, margin: .15 },
};
export const INK = '#050505';
export const T0 = .12;            // first piece (the scene starts 0.12 s before the headline, as 10.0 → 10.12 s in the clip)
const OPEN = cubicBezier(0, .5, .2, 1);

export type ChipBox = { x: number; top: number; w: number; h: number; textX: number; size: number };
export type Run = { kind: 'text' | 'chip' | 'script'; text: string; x: number; w: number; fam: Fam; size: number; start: number; chip?: ChipBox };
export type HLine = { base: number; runs: Run[] };

/** lines → runs with x positions and start times (steps `step` s apart from T0).
    size: font size of the plain text (73.2 = 61 px in the clip; the closing lines h6 / h7 are 72 px → 87); the chip box
    scales with it, the baselines stay (h6 / h7: 325 / 413 in the clip, 2.5 px off ours) */
export function headlineLayout(l1: string, l2: string, step: number, size = HL.size): HLine[] {
  const segs = [parseLine(l1), parseLine(l2)].filter(s => s.length);
  const bases = segs.length === 1 ? [HL.base1] : HL.base2;
  let k = 0;
  return segs.map((ss, i) => {
    const S = size, q = S / HL.size, gapD = measure(' ', 'D', S), gapS = measure(' ', 'SIG', S), cs = S * HL.chip.k, C = HL.chip;
    const lineStart = ss.some(s => s.kind !== 'script') ? T0 + step * k++ : 0;
    const runs: Run[] = [];
    let x = 0;
    ss.forEach((s, j) => {
      if (j) x += s.kind === 'script' || ss[j - 1].kind === 'script' ? gapS : gapD;
      if (s.kind === 'chip') {
        const w = measure(s.text, 'D', cs) + C.pad * 2 * q;
        runs.push({ kind: 'chip', text: s.text, x, w, fam: 'D', size: cs, start: lineStart, chip: { x, top: bases[i] - C.up * q, w, h: C.h * q, textX: x + C.pad * q, size: cs } });
        x += w;
      } else {
        const fam: Fam = s.kind === 'script' ? 'SIG' : 'D', w = measure(s.text, fam, S);
        runs.push({ kind: s.kind, text: s.text, x, w, fam, size: S, start: s.kind === 'script' ? T0 + step * k++ : lineStart });
        x += w;
      }
    });
    const dx = HL.cx - x / 2;
    for (const r of runs) { r.x += dx; if (r.chip) { r.chip.x += dx; r.chip.textX += dx; } }
    return { base: bases[i], runs };
  });
}

/* ---------- one frame ---------- */
const rise = (t: number, s: number) => HL.rise * (1 - EASE.out.fn(ph(t, s, HL.riseD)));
export type TextPiece = { text: string; x: number; base: number; fam: Fam; size: number; color: string };
/** open: the visible part of the box [x0, x0 + w] (from its centre) · text: null until it starts */
export type ChipPiece = { box: ChipBox; base: number; open: { x: number; w: number }; text: { s: string; base: number } | null };
/** full / ghost: [from, to] x ranges shown at full / ghost opacity */
export type ScriptPiece = { text: string; x: number; base: number; size: number; full: [number, number] | null; ghost: [number, number] | null };

function pushText(out: TextPiece[], r: Run, base: number, t: number, accent: string) {
  if (t < r.start) return;
  out.push({ text: r.text, x: r.x, base: base + rise(t, r.start), fam: r.fam, size: r.size, color: mix(accent, INK, ph(t, r.start, HL.flashD)) });
}
function pushChip(out: ChipPiece[], r: Run, c: ChipBox, base: number, t: number) {
  const s0 = r.start + HL.open.delay;
  if (t < s0) return;
  const o = OPEN(ph(t, s0, HL.open.d)), w = c.w * o;
  const ts = r.start + HL.chipText;
  out.push({ box: c, base, open: { x: c.x + (c.w - w) / 2, w }, text: t >= ts ? { s: r.text, base: base + rise(t, ts) } : null });
}
function pushScript(out: ScriptPiece[], r: Run, base: number, t: number) {
  const S = HL.script, d = clamp(r.w / S.speed, S.min, S.max), m = r.size * S.margin, x0 = r.x - m, span = r.w + 2 * m;
  const g = ph(t, r.start + S.lead, d), f = ph(t, r.start + S.lead + S.lag, d);
  if (g <= 0) return;
  const fe = x0 + span * f, ge = x0 + span * g;
  out.push({ text: r.text, x: r.x, base, size: r.size, full: f > 0 ? [x0, fe] : null, ghost: ge > fe ? [Math.max(x0, fe), ge] : null });
}

export function headlineFrame(lines: HLine[], t: number, accent: string) {
  const texts: TextPiece[] = [], chips: ChipPiece[] = [], scripts: ScriptPiece[] = [];
  for (const l of lines) for (const r of l.runs) {
    if (r.kind === 'text') pushText(texts, r, l.base, t, accent);
    else if (r.kind === 'chip' && r.chip) pushChip(chips, r, r.chip, l.base, t);
    else if (r.kind === 'script') pushScript(scripts, r, l.base, t);
  }
  return { texts, chips, scripts };
}

/** chip face: chip colour + darker yarn stripes (light #E8388F / dark #C01870 in the clip) */
export const chipStripe = (c: string) => mix(c, '#9A0050', .5);
export const stepOf = (s: string) => { const v = parseFloat(s); return isFinite(v) ? clamp(v, 0, 2) : .24; };
export const sizeOf = (s: string) => { const v = parseFloat(s); return isFinite(v) && v > 0 ? clamp(v, 20, 200) : HL.size; };
