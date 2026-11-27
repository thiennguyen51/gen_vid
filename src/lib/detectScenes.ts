/* Decode a screen recording (ported 1:1 from legacy/app/index.html → detectScenes; spec: legacy/docs/01_spec_goc.md
   "Video quay màn hình nhiều bước"). Keep the numbers — they were tuned on real recordings.
   1) screen changes = big jumps between grey thumbnails taken ≥0.12 s apart (→ step boundaries)
   2) the tapped control = the small area that changes in the 0.6 s right before each screen change
      (iOS shows a pressed state: button dims, toggle slides, row highlights) */
import type { Box, Unit } from '../types';
import { clamp, loadVideo, makeVideoEl, releaseVideo, seekTo, toGrey } from './video';

export const DW = 101, DH = 219;

type Frame = { t: number; g: Uint8Array };
type Region = { cnt: number; x0: number; y0: number; x1: number; y1: number };
type FrameCallback = (now: number, meta: { mediaTime: number }) => void;
type RVFCVideo = HTMLVideoElement & { requestVideoFrameCallback?: (cb: FrameCallback) => number };

/** onP: 0..1 during the real-time read, 1..2 during the tap search. */
export async function detectScenes(url: string, dur: number, onP?: (p: number) => void): Promise<Unit[]> {
  const v: RVFCVideo = makeVideoEl(url); await loadVideo(v);
  const c = document.createElement('canvas'); c.width = DW; c.height = DH;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const frames: Frame[] = []; let lastT = -1;
  const grab = (mt: number) => {
    if (mt - lastT < .03) return; lastT = mt;
    g.drawImage(v, 0, 0, DW, DH);
    frames.push({ t: mt, g: toGrey(g.getImageData(0, 0, DW, DH).data, DW * DH) });
    onP?.(mt / dur);
  };
  v.playbackRate = 1;     // real-time: one sample per displayed frame → the same taps are found on every read
  await new Promise<void>(res => {
    let id: ReturnType<typeof setInterval> | null = null;
    const end = () => { if (id) clearInterval(id); res(); };
    v.addEventListener('ended', end, { once: true });
    if (v.requestVideoFrameCallback) {
      const cb: FrameCallback = (_now, meta) => { grab(meta.mediaTime); if (!v.ended) v.requestVideoFrameCallback!(cb); };
      v.requestVideoFrameCallback(cb);
    } else id = setInterval(() => grab(v.currentTime), 30);
    v.play().catch(end);
    setTimeout(end, dur * 1000 + 8000);
  });
  releaseVideo(v);
  if (!frames.length) throw new Error('no frames');

  const top = Math.round(DH * .05);                       // ignore the status bar (clock, recording dot)
  const back = (k: number, gap: number) => { let j = k; while (j > 0 && frames[k].t - frames[j].t < gap) j--; return j; };
  const mad = (a: Uint8Array, b: Uint8Array) => { let s = 0; for (let i = top * DW; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / (a.length - top * DW); };

  // 1) scene changes
  const samples: { t: number; d: number }[] = []; let lastS = -1;
  frames.forEach((f, k) => { if (f.t - lastS < .12 || k === 0) return; lastS = f.t; const j = back(k, .12); if (j < k) samples.push({ t: f.t, d: mad(f.g, frames[j].g) }); });
  const ev = samples.filter(x => x.d > 6).map(x => x.t), groups: number[][] = [];
  ev.forEach(t => { if (groups.length && t - groups[groups.length - 1].at(-1)! <= .6) groups[groups.length - 1].push(t); else groups.push([t]); });
  const cuts = groups.map(gr => gr[0] - .1).filter(c => c > .5 && c < dur - .1);
  const b = [0, ...cuts, dur], segs: [number, number][] = [];
  for (let i = 0; i < b.length - 1; i++) {
    const tail = i === b.length - 2 && b[i + 1] - b[i] >= .1;    // a short screen at the very end (popup closed, toast) stays a unit, so the tap before it is found
    if (b[i + 1] - b[i] < .7 && !tail) { if (segs.length) segs[segs.length - 1][1] = b[i + 1]; else if (i + 1 < b.length - 1) b[i + 1] = b[i]; else segs.push([b[i], b[i + 1]]); continue; }
    segs.push([b[i], b[i + 1]]);
  }

  // 2) tapped control right before each change
  // connected regions of change (on a 3×3 px grid) so a press is not merged with what the app changes in reaction
  const GW = Math.ceil(DW / 3), GH = Math.ceil(DH / 3);
  const regions = (A: Uint8Array, B: Uint8Array) => {
    const cell = new Uint8Array(GW * GH), cnt = new Uint16Array(GW * GH);
    for (let y = top; y < DH; y++) for (let x = 0; x < DW; x++) { const i = y * DW + x; if (Math.abs(A[i] - B[i]) > 14) cnt[((y / 3) | 0) * GW + ((x / 3) | 0)]++; }
    for (let i = 0; i < cell.length; i++) cell[i] = cnt[i] >= 2 ? 1 : 0;
    const seen = new Uint8Array(GW * GH), out: Region[] = [];
    for (let s0 = 0; s0 < cell.length; s0++) {
      if (!cell[s0] || seen[s0]) continue;
      const q = [s0]; seen[s0] = 1; let gx0 = GW, gy0 = GH, gx1 = -1, gy1 = -1, n = 0;
      while (q.length) {
        const c = q.pop()!, cx = c % GW, cy = (c / GW) | 0; n += cnt[c];
        if (cx < gx0) gx0 = cx; if (cx > gx1) gx1 = cx; if (cy < gy0) gy0 = cy; if (cy > gy1) gy1 = cy;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue; const nc = ny * GW + nx; if (cell[nc] && !seen[nc]) { seen[nc] = 1; q.push(nc); } }
      }
      out.push({ cnt: n, x0: gx0 * 3, y0: gy0 * 3, x1: Math.min(DW - 1, gx1 * 3 + 2), y1: Math.min(DH - 1, gy1 * 3 + 2) });
    }
    return out;
  };
  // the tapped control = the FIRST compact region to change in the 0.8 s before the screen changes
  // (finger down → the control reacts first; the app's own reaction — enabling a button, new text — comes after)
  const tapBox = (endT: number, F: Frame[] = frames) => {
    const backF = (k: number, gap: number) => { let j = k; while (j > 0 && F[k].t - F[j].t < gap) j--; return j; };
    // window: 0.8 s before the estimated change … until the screen really starts changing (the estimate can be a
    // few frames early, and the press often shows only 1–3 frames before the new screen)
    const cands: (Region & { k: number; t: number })[] = []; let stop = Infinity;
    F.forEach((f, k) => {
      if (f.t < endT - .8 || f.t > endT + .3 || f.t >= stop) return;
      const j = backF(k, .12); if (j === k) return;
      if (f.t > endT - .2 && mad(f.g, F[j].g) > 6) { stop = f.t; return; }
      for (const r of regions(f.g, F[j].g)) {
        if (r.cnt < 8) continue;
        const w = r.x1 - r.x0 + 1, h = r.y1 - r.y0 + 1, cxn = (r.x0 + r.x1) / 2 / DW;
        if (r.y1 / DH < .13 && cxn > .3 && cxn < .7) continue;            // system HUD / dynamic island area, not a tap
        if (w * h / (DW * DH) >= .2 || h / DH >= .25) continue;
        cands.push({ ...r, k, t: f.t });
      }
    });
    if (!cands.length) return null;
    const t0 = Math.min(...cands.map(c => c.t));
    let best: (typeof cands)[number] | null = null;
    for (const c of cands) if (c.t <= t0 + .07 && (!best || c.cnt > best.cnt)) best = c;
    if (!best) return null;
    // press start: walk forward from ~0.45 s before the most-changed frame; the control is still "un-pressed"
    // while its region stays close to that reference (Ngân: highlight the button BEFORE it dims)
    const R = best, reg = (A: Uint8Array, B: Uint8Array) => { let s = 0, n = 0; for (let y = R.y0; y <= R.y1; y++) for (let x = R.x0; x <= R.x1; x++) { const i = y * DW + x; s += Math.abs(A[i] - B[i]); n++; } return s / n; };
    const ui = backF(best.k, .45), U = F[ui].g, dk = reg(F[best.k].g, U);
    let tp = F[ui].t;
    for (let i = ui; i <= best.k; i++) { if (reg(F[i].g, U) < dk * .25) tp = F[i].t; else break; }
    let w = (best.x1 - best.x0 + 1) / DW, h = (best.y1 - best.y0 + 1) / DH;
    const cx = best.x0 / DW + w / 2, cy = best.y0 / DH + h / 2;
    w = Math.max(w + .03, .14); h = Math.max(h + .015, .035);   // breathing room, minimum size (refined later at full res)
    return { box: { x: clamp(cx - w / 2, 0, 1 - w), y: clamp(cy - h / 2, 0, 1 - h), w, h } as Box, tp, tk: F[best.k].t };
  };
  // popup / bottom sheet on the same screen: the page dims (≈ uniform factor), the popup does not follow that factor
  const popBox = (P: Uint8Array, C: Uint8Array): Box | null => {
    const hist = new Uint32Array(64); let n = 0;
    for (let i = top * DW; i < C.length; i++) if (P[i] > 40) { hist[Math.min(63, Math.round(C[i] / P[i] * 32))]++; n++; }
    let acc = 0, m = 1; for (let b = 0; b < 64; b++) { acc += hist[b]; if (acc >= n / 2) { m = b / 32; break; } }
    if (m > .85) return null;                 // page not dimmed → not a popup (content just changed)
    const rows = new Uint16Array(DH), cols = new Uint16Array(DW);
    for (let y = top; y < DH; y++) for (let x = 0; x < DW; x++) { const i = y * DW + x; if (Math.abs(C[i] - m * P[i]) > 28) { rows[y]++; cols[x]++; } }
    let y0 = -1, y1 = -1, x0 = -1, x1 = -1;
    for (let y = top; y < DH; y++) if (rows[y] > DW * .06) { if (y0 < 0) y0 = y; y1 = y; }
    for (let x = 0; x < DW; x++) if (cols[x] > DH * .04) { if (x0 < 0) x0 = x; x1 = x; }
    if (y0 < 0 || x0 < 0) return null;
    const box = { x: x0 / DW, y: y0 / DH, w: (x1 - x0 + 1) / DW, h: (y1 - y0 + 1) / DH }, a = box.w * box.h;
    return a > .05 && a < .85 ? box : null;
  };
  // 3) same screen? compare the navigation-bar strip (5.5–11.5% of the height) with a brightness-invariant correlation,
  //    so a popup / bottom sheet that dims the page still counts as the same screen
  const at = (t: number) => { let best = frames[0]; for (const f of frames) { if (f.t <= t) best = f; else break; } return best.g; };
  const y0 = Math.round(DH * .055), y1 = Math.round(DH * .115);
  const ncc = (A: Uint8Array, B: Uint8Array) => {
    let ma = 0, mb = 0, n = 0; for (let i = y0 * DW; i < y1 * DW; i++) { ma += A[i]; mb += B[i]; n++; } ma /= n; mb /= n;
    let sab = 0, saa = 0, sbb = 0; for (let i = y0 * DW; i < y1 * DW; i++) { const a = A[i] - ma, b = B[i] - mb; sab += a * b; saa += a * a; sbb += b * b; }
    return saa * sbb > 0 ? sab / Math.sqrt(saa * sbb) : 1;
  };
  // Tap search on frames grabbed by seeking every 1/30 s in the 1.3 s before each screen change: playback sampling
  // drops frames unevenly, which made the same video give different taps from one read to the next
  const vs = makeVideoEl(url); await loadVideo(vs);
  const dense: Frame[][] = [];
  for (let i = 0; i < segs.length - 1; i++) {
    const e = segs[i][1], F: Frame[] = [];
    for (let t = Math.max(segs[i][0], e - 1.3); t <= Math.min(segs[i + 1][1] - .05, e + .35) + 1e-6; t += 1 / 30) {
      await seekTo(vs, t); g.drawImage(vs, 0, 0, DW, DH);
      F.push({ t, g: toGrey(g.getImageData(0, 0, DW, DH).data, DW * DH) });
    }
    dense.push(F); onP?.(1 + (i + 1) / (segs.length - 1));
  }
  releaseVideo(vs);

  // sharpness: mean |Laplacian| below the status bar. Blurred loading page ≈ 2–3, skeleton / blank screen low,
  // loaded page with text ≈ 20–30 (sample recording)
  const sharp = (G: Uint8Array) => {
    let s = 0, n = 0;
    for (let y = Math.max(1, top); y < DH - 1; y++) for (let x = 1; x < DW - 1; x++) { const i = y * DW + x; s += Math.abs(4 * G[i] - G[i - 1] - G[i + 1] - G[i - DW] - G[i + DW]); n++; }
    return s / n;
  };
  // the new screen has finished coming in (transition, app opening, loading blur / skeleton → loaded page):
  // the first time the picture stays still (d < 1) for ≥ 0.35 s AND is as sharp as the screen right before the tap
  // (≥ 85 % — a still blurred page or skeleton is still loading). Each sample compares with 0.12 s earlier, so the
  // still picture starts one gap before. A step's clip starts here.
  const settleAt = (a: number, b: number) => {
    if (a <= 0) return a;
    const xs = samples.filter(x => x.t > a && x.t < b), ref = sharp(at(b - .05)), loaded = (t: number) => sharp(at(t)) >= ref * .85;
    const k0 = xs.findIndex(x => x.d > 6), moving = k0 >= 0 && xs[k0].t - a <= .5;
    if (!moving && loaded(a + .05)) return a;                     // shown at once, already loaded
    const lim = (t: number) => clamp(t, a, Math.max(a, b - .3));
    for (let k = moving ? k0 + 1 : 0; k < xs.length; k++) {
      if (xs[k].d >= 1) continue;
      let j = k; while (j < xs.length && xs[j].d < 1) j++;
      if ((j < xs.length ? xs[j].t : b) - xs[k].t >= .35 && loaded(xs[k].t)) return lim(xs[k].t - .12);
      k = j;
    }
    return lim(b);
  };
  const units: Unit[] = segs.map(([a, e], i) => {
    let tap = i < segs.length - 1 ? tapBox(e, dense[i].length > 6 ? dense[i] : frames) : null;
    if (tap && i > 0 && tap.tk < a + .5) tap = null;   // peak change right after a new screen appeared = animation settling, not a user tap
    const tp = tap ? clamp(tap.tp, a + .3, e - .05) : e;
    const mot = samples.filter(x => x.t > a && x.t < Math.min(e, tp) - .13 && x.d > 1.5);
    const out = Math.min(e, tp, Math.max(a + 1.2, mot.length ? mot[mot.length - 1].t + .9 : a + 1.2));
    const same = i > 0 ? ncc(at(segs[i - 1][1] - .15), at(Math.min(a + 1, e - .1))) > .6 : false;
    const pop = same ? popBox(at(segs[i - 1][1] - .15), at(tap ? tp - .05 : Math.min(a + 1.2, e - .1))) : null;
    // the page stays put after the press and only the control changes (switch, checkbox…) → keep the highlight on
    // while it changes (Ngân: highlight until the switch is green)
    let postD: number | null = null;
    if (tap) {
      const A = at(tp - .03), B = at(Math.min(tp + .4, dur - .05)), bx = tap.box;
      const X0 = Math.floor(bx.x * DW), X1 = Math.ceil((bx.x + bx.w) * DW), Y0 = Math.floor(bx.y * DH), Y1 = Math.ceil((bx.y + bx.h) * DH);
      let s = 0, n = 0;
      for (let y = top; y < DH; y++) for (let x = 0; x < DW; x++) { if (x >= X0 && x <= X1 && y >= Y0 && y <= Y1) continue; const k = y * DW + x; s += Math.abs(A[k] - B[k]); n++; }
      postD = s / n;
    }
    const b = tap ? Math.min(out, tp) : out;
    return { postD, a, b, end: e, settle: settleAt(a, b), hl: tap ? tap.box : null, tp: tap ? tp : null, tk: tap ? tap.tk : null, post: 0, same, pop };
  });
  // the next clip starts at the press (or after the live window), so the pressed state + screen change are played, not skipped
  // live window: the next clip is the same screen (no popup) and the page around the control barely moved
  for (let i = 0; i < units.length - 1; i++) {
    const u = units[i], n = units[i + 1];
    if (u.hl && n.same && !n.pop && u.postD != null && u.postD < 25) { u.post = .75; u.pend = Math.min(u.tp! + .75, n.b - .3); }
  }
  for (let i = 1; i < units.length; i++) { const p = units[i - 1]; if (p.hl) units[i].a = Math.min(units[i].b - .3, p.post ? p.pend! : p.tp!); }
  return units;
}

/** The whole video as one screen (fallback when nothing could be split). */
export const wholeVideoUnit = (dur: number): Unit =>
  ({ a: 0, b: dur, end: dur, hl: null, tp: null, tk: null, post: 0, postD: null, same: false, pop: null });
