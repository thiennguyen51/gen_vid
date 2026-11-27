/* Highlight picker (legacy: openZoomEditor). Zoom 100–400% (−/+, Ctrl/⌘ + wheel), scroll to pan, drag to draw a box,
   a single click makes a small box there. Opens at 220% on the existing box. */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Box } from '../types';
import { clamp } from '../lib/video';

type Props = { src: string; aspect: number; initial: Box | null; onCancel: () => void; onDone: (hl: Box | null) => void };
type Pt = { x: number; y: number };

export function HighlightEditor({ src, aspect: ar, initial, onCancel, onDone }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null), stageRef = useRef<HTMLDivElement>(null), zoomRef = useRef(1);
  const [zoom, setZoomLabel] = useState(1);
  const [hl, setHl] = useState<Box | null>(initial);
  const [drag, setDrag] = useState<{ p0: Pt; p1: Pt } | null>(null);

  const setZoom = useCallback((z: number, cx = .5, cy = .5) => {
    const wrap = wrapRef.current!, stage = stageRef.current!;
    // keep the image point under (cx, cy) of the viewport fixed while zooming
    const r0 = stage.getBoundingClientRect(), w0 = wrap.getBoundingClientRect();
    const fx = r0.width ? clamp((w0.left + w0.width * cx - r0.left) / r0.width) : .5, fy = r0.height ? clamp((w0.top + w0.height * cy - r0.top) / r0.height) : .5;
    zoomRef.current = clamp(z, 1, 4); setZoomLabel(zoomRef.current);
    const baseH = Math.min(wrap.clientHeight - 16, (wrap.clientWidth - 16) / ar);   // 100% = the whole picture fits
    const h = baseH * zoomRef.current, w = h * ar;
    Object.assign(stage.style, { height: h + 'px', width: w + 'px', marginTop: Math.max(8, (wrap.clientHeight - h) / 2) + 'px', marginBottom: '8px' });
    wrap.scrollLeft = stage.offsetLeft + fx * w - wrap.clientWidth * cx;
    wrap.scrollTop = stage.offsetTop + fy * h - wrap.clientHeight * cy;
  }, [ar]);

  useLayoutEffect(() => {
    setZoom(1);
    // start zoomed on the current box, so small buttons are easy to adjust
    if (initial) {
      const wrap = wrapRef.current!, stage = stageRef.current!;
      setZoom(2.2);
      wrap.scrollLeft = stage.offsetLeft + (initial.x + initial.w / 2) * stage.offsetWidth - wrap.clientWidth / 2;
      wrap.scrollTop = stage.offsetTop + (initial.y + initial.h / 2) * stage.offsetHeight - wrap.clientHeight / 2;
    }
  }, []);   // once, on open

  useEffect(() => {
    const wrap = wrapRef.current!;
    const onWheel = (ev: WheelEvent) => {
      if (!(ev.ctrlKey || ev.metaKey)) return;
      ev.preventDefault();
      const w0 = wrap.getBoundingClientRect();
      setZoom(zoomRef.current * Math.exp(-ev.deltaY * .01), (ev.clientX - w0.left) / w0.width, (ev.clientY - w0.top) / w0.height);
    };
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') onCancel(); };
    wrap.addEventListener('wheel', onWheel, { passive: false });
    document.addEventListener('keydown', onKey);
    return () => { wrap.removeEventListener('wheel', onWheel); document.removeEventListener('keydown', onKey); };
  }, [setZoom, onCancel]);

  const pt = (ev: React.PointerEvent): Pt => {
    const r = stageRef.current!.getBoundingClientRect();
    return { x: clamp((ev.clientX - r.left) / r.width), y: clamp((ev.clientY - r.top) / r.height) };
  };
  const onDown = (ev: React.PointerEvent) => { ev.preventDefault(); stageRef.current!.setPointerCapture(ev.pointerId); const p = pt(ev); setDrag({ p0: p, p1: p }); };
  const onMove = (ev: React.PointerEvent) => { if (drag) setDrag({ ...drag, p1: pt(ev) }); };
  const onUp = (ev: React.PointerEvent) => {
    if (!drag) return;
    const p = pt(ev), s = drag.p0;
    let x = Math.min(p.x, s.x), y = Math.min(p.y, s.y), w = Math.abs(p.x - s.x), h = Math.abs(p.y - s.y);
    if (w < .01 || h < .005) { w = .2; h = clamp(.035 / ar * .46, .03, .09); x = clamp(s.x - w / 2, 0, 1 - w); y = clamp(s.y - h / 2, 0, 1 - h); }   // a click → a small box there
    setHl({ x, y, w, h }); setDrag(null);
  };

  const shown: Box | null = drag
    ? { x: Math.min(drag.p0.x, drag.p1.x), y: Math.min(drag.p0.y, drag.p1.y), w: Math.abs(drag.p1.x - drag.p0.x), h: Math.abs(drag.p1.y - drag.p0.y) }
    : hl;

  return (
    <div className="modal on">
      <div className="mbox wide">
        <h3>Chọn chỗ cần highlight</h3>
        <div className="zed-bar">
          <span className="hint" style={{ margin: 0 }}>Kéo trên ảnh để khoanh · cuộn để di chuyển · Ctrl/⌘ + cuộn để phóng to</span>
          <span className="sp" />
          <button className="btn sec" onClick={() => setZoom(zoomRef.current / 1.4)}>−</button>
          <b style={{ minWidth: 44, textAlign: 'center' }}>{Math.round(zoom * 100)}%</b>
          <button className="btn sec" onClick={() => setZoom(zoomRef.current * 1.4)}>+</button>
          <button className="btn sec" onClick={() => setZoom(1)}>Vừa khung</button>
        </div>
        <div className="zed-wrap" ref={wrapRef}>
          <div className="zed-stage" ref={stageRef} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}>
            <img src={src} alt="" />
            {shown && <i className="box" style={boxStyle(shown)} />}
          </div>
        </div>
        <div className="mrow">
          <button className="lnk" onClick={() => setHl(null)}>Bỏ khung</button>
          <span style={{ flex: 1 }} />
          <button className="btn sec" onClick={onCancel}>Huỷ</button>
          <button className="btn pri" onClick={() => onDone(hl)}>Xong</button>
        </div>
      </div>
    </div>
  );
}

export const boxStyle = (b: Box): React.CSSProperties =>
  ({ left: b.x * 100 + '%', top: b.y * 100 + '%', width: b.w * 100 + '%', height: b.h * 100 + '%' });
