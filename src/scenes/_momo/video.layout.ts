/* A step played from the screen recording itself (legacy video step: subTimes, videoTimeAt, phoneCam keys).
   The phone moves first, the video waits on its first frame: the phone rises + the camera frames the first screen, and
   before a later screen the camera eases to its new target — only then that screen plays.
   Each screen ("sub") plays a → b live, freezes on b − 0.06 s (the control still un-pressed) while its highlight + tap
   show, a switch keeps playing live tp → pend inside the highlight; the next screen starts at the press (its `a`), so the
   pressed state and the real screen change are played. Pure functions of t, shared by Design and Render. */
import { eIO, lerp, ph } from '../_kit/anim';
import { CAM_REST, TAP_T, camFit, hlIn, hlRect, screenGeom, tapAt, tapRadius, type Box, type Cam } from './step.layout';

/** one screen of a step, as found by the video split (src/types.ts → Unit) */
export type Sub = { a: number; b: number; end: number; tp: number | null; post: number; pend?: number; hl: Box | null; pop: Box | null };

const box = (b: number[] | null | undefined): Box | null => b && b.length === 4 ? { x: b[0], y: b[1], w: b[2], h: b[3] } : null;
const arr = (b: Box | null) => b ? [b.x, b.y, b.w, b.h].map(v => +v.toFixed(4)) : null;
/** compact JSON for a `data` field */
export const subsToJSON = (subs: Sub[]) => subs.map(s => ({ a: +s.a.toFixed(3), b: +s.b.toFixed(3), end: +s.end.toFixed(3), tp: s.tp == null ? null : +s.tp.toFixed(3),
  post: s.post, ...(s.pend != null ? { pend: +s.pend.toFixed(3) } : {}), hl: arr(s.hl), pop: arr(s.pop) }));
export function parseSubs(json: string): Sub[] {
  try {
    const d = JSON.parse(json);
    return Array.isArray(d) ? d.map(s => ({ a: +s.a, b: +s.b, end: +s.end, tp: s.tp == null ? null : +s.tp, post: +s.post || 0, pend: s.pend == null ? undefined : +s.pend, hl: box(s.hl), pop: box(s.pop) })) : [];
  } catch { return []; }
}

const HOLD_HL = 2.3, HOLD_LAST_HL = 2.55, HOLD_NONE = .15, HOLD_LAST = .8, POP_HOLD = .7, POP_LAST = 1.3, POST_HOLD = .35;
export const CAM_MOVE = .6, PHONE_IN = { at: .15, d: .8 };      // phoneDy: the phone rises over 0.15 → 0.95 s
export type VRow = { start: number; wait: number; play: number; hs: number; end: number; fin: number; post: number };
export type VPlan = { rows: VRow[]; dur: number; swap: number | null; cams: Cam[]; geom: ReturnType<typeof screenGeom> };

/** same framing (zoom 1: the anchor height does not matter) */
const sameCam = (a: Cam, b: Cam) => Math.abs(a.dy - b.dy) < .5 && Math.abs(a.z - b.z) < 1e-3 && (a.z === 1 || Math.abs(a.cy - b.cy) < .5);
const lerpCam = (a: Cam, b: Cam, e: number): Cam => ({ dy: lerp(a.dy, b.dy, e), z: lerp(a.z, b.z, e), cx: b.cx, cy: lerp(a.cy, b.cy, e) });

/** hl0: first highlight (text read); swapIdx / swapRead: screen bringing headline 2 and the time to read it */
export function videoPlan(subs: Sub[], vw: number, vh: number, hl0: number, swapIdx: number | null, swapRead: number): VPlan {
  const rows: VRow[] = [], geom = screenGeom(vw, vh);
  // camera target per screen: its control / popup; a screen with nothing to show keeps the previous view
  const cams: Cam[] = [];
  subs.forEach((u, i) => cams.push(u.hl || u.pop ? camFit(geom, u.hl, u.pop) : cams[i - 1] ?? CAM_REST));
  let t = 0, first = true;
  subs.forEach((u, i) => {
    const last = i === subs.length - 1, play = Math.max(.25, u.b - u.a), post = u.hl && u.post ? u.post : 0;
    const hold = u.hl ? (post ? TAP_T + .3 : last ? HOLD_LAST_HL : HOLD_HL) : u.pop ? (last ? POP_LAST : POP_HOLD) : (last ? HOLD_LAST : HOLD_NONE);
    // the video waits while the phone moves: its rise (first screen) or a camera move to a new target
    const wait = i === 0 ? PHONE_IN.at + PHONE_IN.d : sameCam(cams[i], cams[i - 1]) ? 0 : CAM_MOVE;
    let hs = t + wait + play;
    if (u.hl) {
      if (first) hs = Math.max(hs, hl0);                              // the first highlight waits for the text
      else if (i === swapIdx) hs = Math.max(hs, t + swapRead);         // and the one bringing headline 2
      first = false;
    }
    const end = hs + hold, fin = end + (post ? post + POST_HOLD : 0);
    rows.push({ start: t, wait, play, hs, end, fin, post });
    t = fin;
  });
  return { rows, dur: t, swap: swapIdx != null ? rows[swapIdx].start : null, cams, geom };
}


/** everything the phone needs at time t */
export function videoFrame(t: number, subs: Sub[], p: VPlan) {
  let i = p.rows.findIndex(r => t < r.fin); if (i < 0) i = p.rows.length - 1;
  const r = p.rows[i], u = subs[i];
  // source time in the recording
  let vt: number;
  const p0 = r.start + r.wait;                                                                                // the phone has stopped
  if (r.post && t >= r.end) vt = Math.min((u.tp ?? u.b) + Math.min(t - r.end, r.post), u.pend ?? u.end - .08);   // live after the tap
  else vt = u.a + Math.min(Math.max(0, t - p0), r.play) - (t >= p0 + r.play ? .06 : 0);                     // wait, play, then freeze
  // camera: frames the first screen while the phone rises, then eases to each new target during that screen's wait
  let cam = lerpCam(CAM_REST, p.cams[0], eIO(ph(t, PHONE_IN.at, PHONE_IN.d)));
  for (let j = 1; j <= i; j++) if (p.rows[j].wait > 0) cam = lerpCam(p.cams[j - 1], p.cams[j], eIO(ph(t, p.rows[j].start, CAM_MOVE)));
  const R = u.hl ? hlRect(u.hl, p.geom) : null, a = R ? hlIn(t, r.hs) : 0;
  const mark = a > 0 ? { R: R!, a, tap: tapAt(t - r.hs - TAP_T, tapRadius(R!.h)), cx: R!.x + R!.w / 2, cy: R!.y + R!.h / 2 } : null;
  return { vt, cam, dim: a, R, mark };
}
