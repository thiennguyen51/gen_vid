/* The part of the recording a step covers (a → end of its last screen), played from the original video — the raw cut,
   before any template. Click to play / pause; it stops (and rewinds) at the end of the step. */
import { useEffect, useRef, useState } from 'react';

const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

export function StepClip({ src, a, b, aspect }: { src: string; a: number; b: number; aspect: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false), [t, setT] = useState(a);
  useEffect(() => { const v = ref.current; if (v) { v.currentTime = a; setT(a); } }, [a]);
  useEffect(() => {
    const v = ref.current; if (!v || !playing) return;
    let id = 0;
    const tick = () => {
      if (v.currentTime >= b) { v.pause(); v.currentTime = a; setT(a); setPlaying(false); return; }
      setT(v.currentTime); id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing, a, b]);
  const toggle = () => {
    const v = ref.current; if (!v) return;
    if (playing) { v.pause(); setPlaying(false); return; }
    if (v.currentTime < a || v.currentTime >= b - .05) v.currentTime = a;
    v.play().then(() => setPlaying(true)).catch(() => {});
  };
  return (
    <div className="stclip" onClick={toggle} title={playing ? 'Dừng' : 'Phát đoạn clip của bước'}>
      <div className="stclip-v" style={{ aspectRatio: String(aspect) }}>
        <video ref={ref} src={src} muted playsInline preload="auto" />
        {!playing && <span className="stpv-play on"><svg viewBox="0 0 24 24" fill="#fff"><path d="M7 4.5v15l13-7.5z" /></svg></span>}
      </div>
      <div className="stclip-bar"><i style={{ width: `${Math.max(0, Math.min(1, (t - a) / (b - a))) * 100}%` }} /></div>
      <div className="stclip-cap">Đoạn clip · {fmt(a)} – {fmt(b)} · {(b - a).toFixed(1)}s</div>
    </div>
  );
}
