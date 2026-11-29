/* Families: the same design drawn for different frames (banner-ngang / banner-doc / banner-vuong…). When a block goes
   to another frame (the studio's main frame changes, Render plays the clip in every chosen frame), it takes the
   template of its family that is exactly that frame's size — the first one of the list that fits. A template in no
   family (or whose family has nothing of that size) falls back to the first template of its group there, then of its
   kind (App.sceneIn). To pair a new template with its other-frame versions: add it to a list here. */
import { sceneById } from './registry';

/** family → its template ids, best first */
export const FAMILIES: Record<string, string[]> = {
  banner: ['banner-ngang', 'banner-doc', 'banner-vuong', 'banner-a30', 'banner-finhub'],
  perf: ['perf-ngang', 'perf-doc', 'perf-vuong'],
  callout: ['callout-ngang', 'callout-doc'],
  clip: ['clip', 'clip-doc'],
  end: ['end', 'end-doc', 'logo-end-doc'],
  notice: ['notice-ngang', 'story-chip-doc'],
};

/** the family a template belongs to (null: none) */
export const familyOf = (sceneId: string) => Object.keys(FAMILIES).find(k => FAMILIES[k].includes(sceneId)) ?? null;

/** the template of the same family that is exactly this frame's size (the template itself when it is) — null: none */
export function variantIn(sceneId: string, frame: { w: number; h: number }): string | null {
  const fam = familyOf(sceneId), fits = (id: string) => { const sc = sceneById(id); return !!sc?.draw && sc.width === frame.w && sc.height === frame.h; };
  if (fits(sceneId)) return sceneId;
  return fam ? FAMILIES[fam].find(fits) ?? null : null;
}
