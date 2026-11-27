/* A step with several screens (legacy 'shots' step: subTimes, phoneCam keys).
   Screen k replaces the previous one at once (no transition), the camera eases to its target, its highlight + tap play,
   then the next screen. Pure functions of t, shared by Design and Render. */
import { eIO, lerp, ph } from '../_kit/anim';
import { CAM_REST, TAP_T, camAt, camFit, hlIn, hlRect, screenGeom, tapAt, tapRadius, type Box, type Cam } from './step.layout';

export type Shot = { hl: Box | null; pop: Box | null; w: number; h: number };   // w, h: the picture's natural size
export const CAM_MOVE = .6, HL_SETTLE = .6, HEAD_SWAP = .3, HEAD_READ = .6;
const HOLD_HL = 2.3, HOLD_LAST_HL = 2.55, HOLD_NONE = 1.3, HOLD_LAST = 1.8;

export type Plan = { starts: number[]; hls: (number | null)[]; dur: number; swap: number | null; cams: Cam[]; geoms: ReturnType<typeof screenGeom>[] };

/** hl0: first highlight (text read); swapIdx: screen whose tap brings headline 2 (null = one headline) */
export function plan(shots: Shot[], hl0: number, swapIdx: number | null): Plan {
  const starts = [0], hls: (number | null)[] = [], geoms = shots.map(s => screenGeom(s.w, s.h));
  let dur = 0;
  shots.forEach((s, k) => {
    const S = starts[k], last = k === shots.length - 1;
    const H = !s.hl ? null : k === 0 ? hl0 : S + HL_SETTLE + (k === swapIdx ? HEAD_SWAP + HEAD_READ : 0);   // camera settles first
    hls.push(H);
    const end = H != null ? H + (last ? HOLD_LAST_HL : HOLD_HL) : (k === 0 ? Math.max(hl0, HOLD_NONE) : S + (last ? HOLD_LAST : HOLD_NONE));
    if (last) dur = end; else starts.push(end);
  });
  return { starts, hls, dur, swap: swapIdx != null ? starts[swapIdx] : null, cams: shots.map((s, k) => camFit(geoms[k], s.hl, s.pop)), geoms };
}

const lerpCam = (a: Cam, b: Cam, e: number): Cam => ({ dy: lerp(a.dy, b.dy, e), z: lerp(a.z, b.z, e), cx: b.cx, cy: lerp(a.cy, b.cy, e) });

/** everything the phone needs at time t: the screen on show (k), its dim, its border + tap, the camera */
export function multiFrame(t: number, shots: Shot[], p: Plan) {
  let k = 0; p.starts.forEach((s, i) => { if (t >= s) k = i; });
  // camera: screen 0 like a single step, then ease from screen to screen
  let cam = p.hls[0] != null ? camAt(t, p.hls[0]!, p.cams[0]) : CAM_REST;
  for (let i = 1; i <= k; i++) cam = lerpCam(p.cams[i - 1], p.cams[i], eIO(ph(t, p.starts[i], CAM_MOVE)));
  const H0 = p.hls[k], R = shots[k].hl ? hlRect(shots[k].hl!, p.geoms[k]) : null;
  const a = H0 == null || !R ? 0 : hlIn(t, H0);
  const mark = a > 0 ? { R: R!, a, tap: tapAt(t - H0! - TAP_T, tapRadius(R!.h)), cx: R!.x + R!.w / 2, cy: R!.y + R!.h / 2 } : null;
  return { cam, k, dim: a, R, mark };
}
