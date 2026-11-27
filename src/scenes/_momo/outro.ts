/* End (outro) motion — legacy drawOutro / drawLogos(fly) / logoRows, layout from legacy/design/Outro.png:
   the step card fades away, the badge fades out, the momo logo flies from the logo row to the centre
   (253×235 at (834, 422)); while flying its two "mo" rows move apart, then they bounce like the ref
   "Logo-Momo-Animation" (measured per frame at 30 fps, offsets in logo heights). */
import { eIn, eIO, lerp, ph } from '../_kit/anim';
import { LOGOS, W, H } from './layout';

export const LOGO_T = 1.25;                       // landing (fly-in ends)
const TOP = [-14, -14, -11, -4, 0, -4, -10, -14, -14, -14, -14, -11, -4, 0].map(v => v / 117);
const BOT = [14, 10, 4, 0, 5, 11, 14, 10, 4, 0, 0, 0, 0, 0].map(v => v / 117);
export const END = { w: 253, h: 235 };            // Outro.png

function logoRows(t: number, flyE: number) {
  if (t < 0) return { top: TOP[0] * flyE, bot: BOT[0] * flyE };
  const f = t * 30, i = Math.floor(f);
  if (i >= TOP.length - 1) return { top: 0, bot: 0 };
  const u = f - i; return { top: lerp(TOP[i], TOP[i + 1], u), bot: lerp(BOT[i], BOT[i + 1], u) };
}

export type Rect = { x: number; y: number; w: number; h: number };
/** the logo flying from `from` to `to` (0.25 – 1.25 s), its two rows apart while flying, bouncing after landing;
    top / bot: offsets of the top / bottom half */
export function logoFly(tl: number, from: Rect, to: Rect) {
  const fly = ph(tl, .25, 1), e = eIO(fly), w = lerp(from.w, to.w, e), h = lerp(from.h, to.h, e), r = logoRows(tl - LOGO_T, e);
  return { fly, x: lerp(from.x, to.x, e), y: lerp(from.y, to.y, e), w, h, top: r.top * h, bot: r.bot * h };
}

export function outroAt(tl: number) {
  const o = eIn(ph(tl, 0, .5)), badgeA = 1 - ph(tl, 0, .35);
  const L = logoFly(tl, { x: LOGOS.x, y: LOGOS.y + 3, w: LOGOS.logoW, h: LOGOS.logoH }, { x: W / 2 - END.w / 2, y: H / 2 - END.h / 2, ...END });
  return {
    card: { a: 1 - o, s: 1 - .03 * o },
    badge: badgeA,
    logo: { ...L, a: L.fly > 0 ? 1 : badgeA },
  };
}
