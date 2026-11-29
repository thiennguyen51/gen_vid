/* Design version of howto-end: the frame as JSX; what is on screen when comes from shared.ts (endAt), like the
   Render version's op list (canvas.ts).
   Fixed styling in scene.module.css, inline only what moves with t or is measured from text / pictures. The geometry
   comes from the same shared.ts helpers (*At) as the op list, element for element in the same order, so their numbers
   cannot drift. */
import { Fragment, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import type { SceneAssets, SceneProps, Values as KitValues } from '../../scenes/_kit/types';
import { IMAGE_FIELDS, type Values } from './config';
import {
  SRC, bandCellsAt, endAt, flightAt, illDx, panelD, rowsAt, sunburstX, type Fam, type Line, type Run, type Sizes, howtoLook, LOGO, type HowtoLook,
} from './shared';
import { useImageUrl } from '../../scenes/_kit/recolor';
import h from './scene.module.css';

/** the colour set's colours for the fixed CSS (scene.module.css var(--…, source colour)) */
const lookVars = (L: HowtoLook) => ({ '--panel': L.panel, '--chip': L.chip, '--stripe': L.stripe, '--script': L.script, '--solid': L.solid, '--tex': L.tex }) as CSSProperties;

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');
const vars = (o: Record<string, string>) => o as CSSProperties;

/* ---------- pictures + fonts ---------- */
/** pictures by key: the fixed assets (index.ts) or the image fields of the config; natural sizes once loaded */
type Pics = { url: (key: string) => string | undefined; size: Sizes };
function usePics<V extends KitValues>(assets: SceneAssets, v: V, imageFields: (keyof V & string)[]): Pics {
  useFonts();
  const url = (k: string) => (assets[k] ?? (imageFields.includes(k) ? v[k] : undefined)) || undefined;
  const sz = useSizes([...Object.keys(assets), ...imageFields].map(k => url(k) ?? ''));
  return { url, size: k => sz(url(k)) };
}

/** natural sizes of pictures (null until loaded) — the layout needs them for the screen strips, the tap point, the flight */
const sizeCache = new Map<string, { w: number; h: number }>();
function useSizes(urls: string[]) {
  const [, bump] = useState(0), key = urls.join('\n');
  useEffect(() => {
    let live = true;
    for (const u of urls) if (u && !sizeCache.has(u)) {
      const im = new Image();
      im.onload = () => { sizeCache.set(u, { w: im.naturalWidth, h: im.naturalHeight }); if (live) bump(x => x + 1); };
      im.src = u;
    }
    return () => { live = false; };
  }, [key]);   // eslint-disable-line react-hooks/exhaustive-deps
  return (u: string | undefined) => (u ? sizeCache.get(u) ?? null : null);
}

/** re-render once web fonts arrive (text widths come from font metrics) */
function useFonts() {
  const [, setV] = useState(0);
  useEffect(() => {
    const f = () => setV(x => x + 1);
    document.fonts.addEventListener('loadingdone', f); document.fonts.ready.then(f);
    return () => document.fonts.removeEventListener('loadingdone', f);
  }, []);
}

/* ---------- text ---------- */
const mctx = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d')! : null;
/** layout positions text by its baseline: the line box (line-height: normal) puts it the font's ascent below the top */
function ascOf(font: string) { mctx!.font = font; return mctx!.measureText('Hg').fontBoundingBoxAscent; }
const FAM: Record<Fam, string> = { D: h.display, S: h.sans, G: h.script };
/** a run of a row at baseline y: family class + fitted size (--size) */
function RunText({ run, y, color }: { run: Run; y: number; color?: string }) {
  return <span className={cx(h.text, FAM[run.fam])} style={{ left: run.x, top: y - ascOf(run.font), color, ...vars({ '--size': `${run.size}px` }) }}>{run.text}</span>;
}

/* ---------- frame ---------- */
const Bg = ({ src }: { src?: string }) => (src ? <img className={h.bg} src={src} alt="" /> : null);

/** illustration panel (grow fraction g) clipping its content over the panel fill — canvas.ts panelOp */
function Panel({ g, children }: { g: number; children?: ReactNode }) {
  return (
    <div className={h.panel} style={{ clipPath: `path('${panelD(g)}')` }}>
      <div className={h.panelFill} />
      {children}
    </div>
  );
}
/** illustration in the narrow panel, following the panel centre while it grows — canvas.ts illOp */
function Ill({ src, g = 0 }: { src?: string; g?: number }) {
  const dx = illDx(g);
  return src ? <img className={h.ill} src={src} alt="" style={dx ? vars({ '--dx': `${dx}px` }) : undefined} /> : null;
}
/** full-width picture — canvas.ts wideOp */
const Wide = ({ src }: { src?: string }) => (src ? <img className={h.wide} src={src} alt="" /> : null);
/** sunburst rays centred on the panel — canvas.ts sunburstOp */
const Sunburst = ({ src, g = 0 }: { src?: string; g?: number }) =>
  (src ? <img className={h.sunburst} src={src} alt="" style={{ left: sunburstX(g) }} /> : null);

/** "3 Bands" barcode — canvas.ts bandOps */
function Bands({ tSrc }: { tSrc: number }) {
  return <>{bandCellsAt(tSrc).map((c, i) => <div key={i} className={cx(h.cell, c.solid ? h.solid : h.tex)} style={{ left: c.x, top: c.y, width: c.w, height: c.h }} />)}</>;
}

/** text rows (rise + pink → black), handwritten words wiped in — canvas.ts rowsOps */
function Rows({ lines, t, S, wipe, flash }: { lines: Line[]; t: number; S: number; wipe?: { a: number; d: number }; flash: string }) {
  return (
    <>
      {rowsAt(lines, t, S, wipe, flash).map((r, i) => (
        <Fragment key={i}>
          {r.runs.map((run, j) => <RunText key={j} run={run} y={r.y} color={r.color} />)}
          {r.script.length > 0 && (
            <div className={h.wipe} style={{ clipPath: `path('${r.clip}')` }}>
              {r.script.map((run, j) => <RunText key={j} run={run} y={r.y} />)}
            </div>
          )}
        </Fragment>
      ))}
    </>
  );
}

/* ---------- end: paper plane carrying the envelope ---------- */
/** plane, envelope, and the plane's front wing again over the seated envelope — canvas.ts flightOps */
function Flight({ t, g, pics }: { t: number; g: number; pics: Pics }) {
  const f = flightAt(t, g, pics.size('envelope'), pics.size('plane')), env = pics.url('envelope'), src = pics.url('plane');
  const plane = f.plane && src ? <img className={h.plane} src={src} alt="" style={{ left: f.plane.x, top: f.plane.y, height: f.plane.h }} /> : null;
  return (
    <>
      {plane}
      {f.env && env && <img className={h.envelope} src={env} alt="" style={{ left: f.env.x, top: f.env.y, width: f.env.w, height: f.env.h }} />}
      {f.env && plane && <div className={h.wing} style={{ clipPath: `path('${f.wing}')` }}>{plane}</div>}
    </>
  );
}

export function Scene({ t, assets, values: v }: SceneProps<Values>) {
  const pics = usePics(assets, v, IMAGE_FIELDS), { url } = pics;
  const e = endAt(t, v), L = howtoLook(v.theme), bg = useImageUrl(L.bg), sun = useImageUrl(L.sunburst);
  return (
    <div className={h.root} style={lookVars(L)}>
      <Bg src={bg || undefined} />
      {L.logo && <img className={h.logo} src={LOGO.url} alt="" style={{ left: LOGO.x, top: LOGO.y, width: LOGO.w, height: LOGO.h }} />}
      <Panel g={e.g}>
        {e.part === 'flight' && <><Sunburst src={sun || undefined} g={e.g} />{L.logo && <img className={h.logo} src={LOGO.url} alt="" style={{ left: sunburstX(e.g), top: 55 + LOGO.sunY, width: LOGO.w, height: LOGO.h }} />}<Flight t={t} g={e.g} pics={pics} /></>}
        {e.part === 'team' && <Wide src={url('team')} />}
        {e.part === 'ill' && <Ill src={url(e.ill)} g={e.g} />}
      </Panel>
      <Bands tSrc={t + SRC} />
      {e.head && <Rows lines={e.head.lines} t={t} S={e.head.S} wipe={e.head.wipe} flash={L.flash} />}
    </div>
  );
}
