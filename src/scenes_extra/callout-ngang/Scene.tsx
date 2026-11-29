/* Design version: the picture (footage, caption card, "Ví Trả Sau" pill) zoomed about (962, 571). Fixed styling:
   scene.module.css; positions / zoom: shared.ts. canvas.ts draws the same things. */
import { useId, useLayoutEffect, useRef, type CSSProperties } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { useFontsVersion } from '../../scenes/_momo/Cover';
import { LOGO_WHITE, NGANG, NGANG_BAR, WAVE, layoutOf, lineBox, texCss, tilesFor, wavesD, zoomCopies, type CardGeom, type Frame, type Piece, type pillGeom } from './shared';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
import s from './scene.module.css';
import { Dim } from '../../scenes/_kit/dim';

const rect = (x: number, y: number, w: number, h: number): CSSProperties => ({ left: x, top: y, width: w, height: h });
/** the frame size, read by the CSS as --fw / --fh */
const frame = (W: number, H: number) => ({ '--fw': `${W}px`, '--fh': `${H}px` }) as CSSProperties;

/** footage: the video (seeked to `vt`, no playback) when set, else the still — object-fit: cover over the frame */
function Footage({ img, video, vt, W, H }: { img: string; video: string; vt: number; W: number; H: number }) {
  const ref = useRef<HTMLVideoElement>(null);
  useLayoutEffect(() => {
    const v = ref.current;
    if (v && v.readyState >= 1 && Math.abs(v.currentTime - vt) > 1e-3) v.currentTime = Math.min(vt, Math.max(0, (v.duration || vt) - .01));
  });
  const st = frame(W, H);
  if (video) return <video ref={ref} className={s.footage} src={video} muted playsInline preload="auto" style={st} onLoadedData={e => { e.currentTarget.currentTime = vt; }} />;
  return img ? <img className={s.footage} src={img} alt="" style={st} /> : <div className={`${s.footage} ${s.blank}`} style={st} />;
}

function Text({ p }: { p: Piece }) {
  const lb = lineBox(p.size, p.weight);
  return <span className={s.text} style={{ left: p.x, top: p.base - lb.asc, lineHeight: `${lb.h}px`, fontSize: p.size, fontWeight: p.weight, color: p.color }}>{p.text}</span>;
}

/** bar cells (2 columns), each solid or the "momo" texture */
function Bar({ bar, solid, color }: { bar: CardGeom['bar']; solid: boolean[]; color: string }) {
  const tex = texCss(bar.cw, bar.ch);
  return <>{Array.from({ length: bar.rows * 2 }, (_, i) => (
    <div key={i} className={s.cell} style={{ ...rect(bar.x + (i & 1) * bar.cw, bar.y + (i >> 1) * bar.ch, bar.cw, bar.ch + .5), background: solid[i] ? color : tex }} />
  ))}</>;
}

/** the card at one frame: white rounded box (clips the bar), rows clipped to bar → card edge; whole thing faded as one */
function Card({ f, solid, barColor, waves, W, H }: { f: Frame; solid: boolean[]; barColor: string; waves: boolean; W: number; H: number }) {
  const gid = useId();
  if (!f.card || f.alpha <= 0) return null;
  const c = f.card, k = f.clip;
  return (
    <div className={s.layer} style={{ ...frame(W, H), opacity: f.alpha }}>
      <div className={s.card} style={{ ...rect(c.x, c.y, c.w, c.h), borderRadius: c.r }}>
        <div className={s.unclip} style={{ left: -c.x, top: -c.y }}>
          {waves && (
            <svg className={s.waves}>
              <defs>
                <linearGradient id={gid} gradientUnits="userSpaceOnUse" x1={c.x + c.w * WAVE.fade0} y1={0} x2={c.x + c.w * WAVE.fade1} y2={0}>
                  <stop offset="0" className={s.wave0} /><stop offset="1" className={s.wave1} />
                </linearGradient>
              </defs>
              <path className={s.wave} d={wavesD(c.x, c.y, c.w, c.h)} stroke={`url(#${gid})`} />
            </svg>
          )}
          {f.bar && <Bar bar={f.bar} solid={solid} color={barColor} />}
        </div>
      </div>
      <div className={s.clip} style={rect(k.x0, k.y0, Math.max(0, k.x1 - k.x0), k.y1 - k.y0)}>
        <div className={s.unclip} style={{ left: -k.x0, top: -k.y0 }}>
          {f.pieces.map((p, i) => <Text key={i} p={p} />)}
        </div>
      </div>
    </div>
  );
}

/** "Ví Trả Sau" pill: white part (soft pink edges) with the label, pink square with the white momo logo, light ring */
function Pill({ g, label, ink, logo }: { g: ReturnType<typeof pillGeom>; label: string; ink: string; logo: string }) {
  const lb = lineBox(g.size, 700);
  return (
    <div className={s.pill} style={{ ...rect(g.x, g.y, g.w, g.h), borderRadius: g.r, '--ink': ink } as CSSProperties}>
      <span className={s.label} style={{ left: g.textX - g.x, top: g.base - g.y - lb.asc, lineHeight: `${lb.h}px`, fontSize: g.size }}>{label}</span>
      <div className={s.square} style={{ left: g.sq.x - g.x, width: g.sq.w }} />
      <img className={s.logo} src={logo} alt="" style={rect(g.logo.x - g.x, g.logo.y - g.y, g.logo.w, g.logo.h)} />
    </div>
  );
}

const { W, H } = NGANG;
/** tile (tx, ty) of the mirrored picture: −1 = mirrored to the left / top of the frame, 1 = to the right / bottom */
const mirror = (tx: number, ty: number) => `translate(${tx === 1 ? 2 * W : 0}px, ${ty === 1 ? 2 * H : 0}px) scale(${tx ? -1 : 1}, ${ty ? -1 : 1})`;

function Picture({ t, v }: { t: number; v: Values }) {
  const L = layoutOf(v);
  return (
    <>
      <Footage img={v.footage} video={v.video} vt={t} W={W} H={H} />
      <Dim dim={v.dim} w={W} h={H} />
      <Card f={L.f} solid={NGANG_BAR} barColor={v.bar} waves W={W} H={H} />
      <Pill g={L.pill} label={v.label} ink="#000000" logo={LOGO_WHITE} />
    </>
  );
}

export function Scene({ t, values }: SceneProps<Values>) {
  const v = fromSet(values, SET);
  useFontsVersion();
  return (
    <div className={s.root}>
      {zoomCopies(t).map((sc, i) => (   // averaged copies (opacity 1/(i+1) over the previous ones = mean) → zoom streaks
        <div key={i} className={s.copy} style={{ opacity: 1 / (i + 1), transform: `scale(${sc})` }}>
          {tilesFor(sc).flatMap(ty => tilesFor(sc).map(tx => (
            <div key={`${tx},${ty}`} className={s.tile} style={{ transform: mirror(tx, ty) }}>
              <Picture t={t} v={v} />
            </div>
          )))}
        </div>
      ))}
    </div>
  );
}
