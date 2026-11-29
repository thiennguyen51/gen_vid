/* Space = play / pause of a player (the studio preview, a Render frame, the preset sample), like a video app.
   Typing keeps its Space (inputs, textareas, selects). A focused control keeps its own Space too (template tiles,
   panel buttons) — except the timeline blocks, the play buttons and the seek bars, which are about the clip. */
import { useEffect, useRef } from 'react';

const TYPING = 'input, textarea, select, [contenteditable=""], [contenteditable="true"]';
const CONTROL = 'button, [role="button"], [role="slider"], a[href]';
/** controls whose Space means the clip anyway (a native button would otherwise "click" itself on Space) */
const CLIP = '.cb-blk, .play, .rd-bar, .pp-bar, .cb-ruler';

export function useSpaceKey(on: boolean, toggle: () => void) {
  const fn = useRef(toggle);
  fn.current = toggle;
  useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
      const el = e.target instanceof Element ? e.target : null;
      if (el?.closest(TYPING)) return;
      if (el?.closest(CONTROL) && !el.closest(CLIP)) return;
      e.preventDefault();   // no page scroll, no "click" of a focused play button on key up
      fn.current();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [on]);
}
