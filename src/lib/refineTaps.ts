/* Refine each tap box at full resolution (legacy: refineTaps): diff the un-pressed frame against the pressed one inside
   a window around the coarse box → the exact control (icon + label / button / switch), so the highlight sits on it,
   not beside it. Mutates units[i].hl. */
import type { Unit, VideoInfo } from '../types';
import { clamp, loadVideo, makeVideoEl, releaseVideo, seekTo, toGrey } from './video';

export async function refineTaps(info: VideoInfo, units: Unit[]) {
  const v = makeVideoEl(info.url); await loadVideo(v);
  const W = 360, H = Math.round(W * info.vh / info.vw), c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const grab = async (t: number) => { await seekTo(v, t); g.drawImage(v, 0, 0, W, H); return toGrey(g.getImageData(0, 0, W, H).data, W * H); };
  try {
    for (const u of units) {
      if (!u.hl || u.tp == null || u.tk == null) continue;
      const A = await grab(Math.max(u.a, u.tp - .03)), B = await grab(u.tk > u.tp + .02 ? u.tk : u.tp + .05);   // the frame where the press was seen (later frames may already be the next screen)
      const hb = u.hl, X0 = Math.max(0, Math.floor((hb.x - hb.w * .5) * W)), X1 = Math.min(W - 1, Math.ceil((hb.x + hb.w * 1.5) * W));
      const Y0 = Math.max(Math.round(H * .05), Math.floor((hb.y - hb.h * .5) * H)), Y1 = Math.min(H - 1, Math.ceil((hb.y + hb.h * 1.5) * H));
      const rows = new Uint16Array(H), cols = new Uint16Array(W);
      for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const i = y * W + x; if (Math.abs(A[i] - B[i]) > 16) { rows[y]++; cols[x]++; } }
      let y0 = -1, y1 = -1, x0 = -1, x1 = -1;
      const rmin = Math.max(2, (X1 - X0) * .03), cmin = Math.max(2, (Y1 - Y0) * .03);
      for (let y = Y0; y <= Y1; y++) if (rows[y] >= rmin) { if (y0 < 0) y0 = y; y1 = y; }
      for (let x = X0; x <= X1; x++) if (cols[x] >= cmin) { if (x0 < 0) x0 = x; x1 = x; }
      if (y0 < 0 || x0 < 0) continue;
      let w = (x1 - x0 + 1) / W, h = (y1 - y0 + 1) / H; const area = w * h, coarse = hb.w * hb.h;
      if (area < coarse * .08 || area > coarse * 2.5 || area > .2 || (y1 - y0 + 1) / H > .25) continue;
      const cx = (x0 + x1 + 1) / 2 / W, cy = (y0 + y1 + 1) / 2 / H;
      w = Math.max(w + .02, .09); h = Math.max(h + .01, .03);
      u.hl = { x: clamp(cx - w / 2, 0, 1 - w), y: clamp(cy - h / 2, 0, 1 - h), w, h };
    }
  } finally { releaseVideo(v); }
}
