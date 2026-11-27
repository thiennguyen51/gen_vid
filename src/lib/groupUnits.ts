/* How screen changes become "Bước" (steps) — legacy: groupUnits / SPLIT_LEVELS:
   - one step = one tap (user action). A screen change with no tap is not a step: in the middle it leads into the next
     tap (loading → the screen you tap on); at the end it is the result of the last tap (toast, auto-return)
   - "Gọn" (default): taps on the same screen (incl. its popups / bottom sheets) are grouped, max 2 taps per step
   - "Chi tiết": every tap is its own step */
import type { Unit } from '../types';

export const SPLIT_LEVELS = { detail: { label: 'Chi tiết', max: 1 }, mid: { label: 'Gọn', max: 2 } } as const;
export type SplitLevel = keyof typeof SPLIT_LEVELS;

export function groupUnits(units: Unit[], level: SplitLevel): Unit[][] {
  const max = SPLIT_LEVELS[level].max;
  const blocks: { units: Unit[]; same: boolean }[] = []; let lead: Unit[] = [];
  units.forEach(u => { if (u.hl) { blocks.push({ units: [...lead, u], same: u.same && !lead.length }); lead = []; } else lead.push(u); });
  if (lead.length) { if (blocks.length) blocks[blocks.length - 1].units.push(...lead); else blocks.push({ units: lead, same: false }); }
  const groups: { units: Unit[]; taps: number }[] = [];
  blocks.forEach(bk => {
    const g = groups[groups.length - 1];
    if (g && bk.same && g.taps < max) { g.units.push(...bk.units); g.taps++; }
    else groups.push({ units: [...bk.units], taps: 1 });
  });
  return groups.map(g => g.units);
}
