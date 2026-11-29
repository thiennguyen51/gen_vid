/* The guide: floats next to what the user should look at, says one thing at a time. Picture: /momo/mascot.png when it
   exists, else a placeholder. `anchor`: a CSS selector — the mascot glides to the right of that element (the form field
   to fill next) and follows it when the panel scrolls or resizes; without it, the spot's fixed place.
   `onClose`: a ✕ on the bubble (the next message, if any, follows). */
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import './flow.css';

export type MascotSpot = 'form' | 'timeline' | 'render';
/** mascot picture size at a field (px) — its middle lines up with the field's middle */
const SIZE = 84, GAP = 14, EDGE = 8;

/** where to stand: right of the element, vertically centred on it, kept inside the window (`self`: the mascot, its height) */
function useAnchor(self: RefObject<HTMLDivElement>, selector?: string) {
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    if (!selector) { setPos(null); return; }
    let el: Element | null = null, raf = 0;
    const ro = new ResizeObserver(() => place());
    function place() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const next = document.querySelector(selector!);
        if (next !== el) { if (el) ro.unobserve(el); el = next; if (el) ro.observe(el); }
        if (!el) { setPos(null); return; }
        const r = el.getBoundingClientRect(), h = self.current?.offsetHeight || SIZE;
        const top = Math.min(innerHeight - h - EDGE, Math.max(EDGE, r.top + r.height / 2 - h / 2));
        const left = Math.min(r.right + GAP, innerWidth - SIZE - EDGE);
        setPos(p => p && p.left === left && p.top === top ? p : { left, top });
      });
    }
    // a new field to point at: bring it into view first (the form panel scrolls — the submit button is often below it)
    document.querySelector(selector)?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    place();
    // the field moves when the panel scrolls, the window resizes, or a field above it grows (textarea, upload chips)
    addEventListener('scroll', place, true); addEventListener('resize', place);
    const mo = new MutationObserver(place);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); removeEventListener('scroll', place, true); removeEventListener('resize', place); };
  }, [selector]);
  return pos;
}

export function Mascot({ spot, text, busy, onClose, anchor }: { spot: MascotSpot; text: string; busy?: boolean; onClose?: () => void; anchor?: string }) {
  const [img, setImg] = useState(true), self = useRef<HTMLDivElement>(null);
  const pos = useAnchor(self, anchor);
  if (!text) return null;
  return (
    <div ref={self} className={`mascot at-${spot}` + (pos ? ' at-anchor' : '') + (busy ? ' busy' : '') + (onClose ? ' closable' : '')}
      style={pos ? { left: pos.left, top: pos.top } : undefined} role="status" aria-live="polite">
      {img ? <img src="/momo/mascot.png" alt="" onError={() => setImg(false)} /> : <i aria-hidden>✨</i>}
      <p key={text}>{text}{onClose && <button className="mascot-x" onClick={onClose} title="Đóng" aria-label="Đóng lời nhắc">✕</button>}</p>
    </div>
  );
}
