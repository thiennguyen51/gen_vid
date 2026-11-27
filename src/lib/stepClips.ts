/* From the screens grouped into steps (groupUnits) to what each step's clip plays — every time decision of the split
   is made here, so the review, the screenshots, the JSON and the templates all use the same steps:
   - screens with no tap ahead of the step's first tap (loading, splash — groupUnits puts them at the head of the next
     step) are dropped
   - the step opens on its own screen once it has come in (`settle`: transition over, page still and sharp —
     detectScenes), not at the previous step's press (`a`) */
import type { Unit } from '../types';

/** the step without its leading no-tap screens (same objects, so the review can still find them in `units`) */
export function dropLeadingAuto(g: Unit[]): Unit[] {
  const k = g.findIndex(u => u.hl);
  return k > 0 ? g.slice(k) : g;
}

/** the step as its clip plays it: the first screen starts at `settle` */
export function clipStep(g: Unit[]): Unit[] {
  return g.map((u, j) => j === 0 && u.settle != null && u.settle > u.a ? { ...u, a: u.settle } : u);
}
