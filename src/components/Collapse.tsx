/* Collapsible groups (Template / Library tabs): collapsed when they first show (openAtFirst: open). */
import { useState } from 'react';

export function useCollapsed(openAtFirst = false) {
  const [flipped, setFlipped] = useState<Set<string>>(() => new Set());   // groups toggled away from the first state
  const toggle = (g: string) => setFlipped(old => { const s = new Set(old); if (s.has(g)) s.delete(g); else s.add(g); return s; });
  return { isOpen: (g: string) => openAtFirst !== flipped.has(g), toggle };
}

/** header of a group: ▾ / ▸, label, count — click to collapse / expand */
export function GroupHead({ label, count, open, onToggle }: { label: string; count: number; open: boolean; onToggle: () => void }) {
  return (
    <button className={'grp-head' + (open ? ' open' : '')} onClick={onToggle} aria-expanded={open} title={open ? 'Thu gọn' : 'Mở ra'}>
      <i>▸</i><span>{label}</span><em>{count}</em>
    </button>
  );
}
