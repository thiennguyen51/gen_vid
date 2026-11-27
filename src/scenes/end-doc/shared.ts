/* Motion of the portrait end, shared by both versions: the service logo (logo slot of the portrait banner) fades out
   while the momo logo fades in at the same place (0 – 0.35 s), flies to the centre and lands ×1.25 the landscape end's
   size, then its two "mo" rows bounce (as ../end, _momo/outro.ts). */
import { ph } from '../_kit/anim';
import { SPECS } from '../_banner/layout';
import { END, logoFly } from '../_momo/outro';

export const S = SPECS.doc;
export const DURATION = 3;
const LAND = { w: END.w * 1.25, h: END.h * 1.25 };
const FROM = { x: S.logo.x, y: S.logo.y, w: S.logo.h * END.w / END.h, h: S.logo.h };
const TO = { x: S.W / 2 - LAND.w / 2, y: S.H / 2 - LAND.h / 2, ...LAND };

export function endDocAt(t: number) {
  const a = ph(t, 0, .35);
  return { service: 1 - a, logo: { ...logoFly(t, FROM, TO), a } };
}
