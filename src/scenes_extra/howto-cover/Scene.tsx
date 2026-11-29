/* Design version of howto-cover: the frame as JSX; what is on screen when comes from shared.ts (coverAt), like the
   Render version's op list (canvas.ts).
   Fixed styling in scene.module.css, inline only what moves with t or is measured from text / pictures. The geometry
   comes from the same shared.ts helpers (*At) as the op list, element for element in the same order, so their numbers
   cannot drift. */
import { Fragment, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import type { SceneAssets, SceneProps, Values as KitValues } from '../../scenes/_kit/types';
import { IMAGE_FIELDS, type Values } from './config';
import {
  Q_END, Q_WIPE, bandCellsAt, chipAt, coverAt, illDx, panelD, rowsAt, type ChipBlock, type Fam, type Line, type Run,
  type Sizes, howtoLook, LOGO, type HowtoLook,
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

/** striped chip opening from its centre, then its description rows — canvas.ts chipOps */
function Chip({ b, t, S, rise, flash }: { b: ChipBlock; t: number; S: number; rise: boolean; flash: string }) {
  const c = chipAt(b, t, S, rise);
  return (
    <>
      {c && (
        <div className={h.chipOpen} style={{ clipPath: `path('${c.open}')` }}>
          <div className={h.chipShape} style={{ clipPath: `path('${c.shape}')` }}>
            <div className={h.chip} style={{ left: c.x, top: c.top, width: c.w, height: c.h }} />
            <svg className={h.stripes}><path d={c.stripes} /></svg>
          </div>
          <span className={cx(h.text, h.chipText)} style={{ left: c.tx, top: c.base - ascOf(c.font) }}>{c.text}</span>
        </div>
      )}
      <Rows lines={b.rows} t={t} S={S} flash={flash} />
    </>
  );
}

export function Scene({ t, assets, values: v }: SceneProps<Values>) {
  const { url } = usePics(assets, v, IMAGE_FIELDS);
  const c = coverAt(t, v), L = howtoLook(v.theme), bg = useImageUrl(L.bg);
  return (
    <div className={h.root} style={lookVars(L)}>
      <Bg src={bg || undefined} />
      {L.logo && <img className={h.logo} src={LOGO.url} alt="" style={{ left: LOGO.x, top: LOGO.y, width: LOGO.w, height: LOGO.h }} />}
      <Panel g={0}>
        <Ill src={url(c.ill)} />
      </Panel>
      <Bands tSrc={t} />
      {c.question && <Rows lines={c.question} t={t} S={0} wipe={Q_WIPE} flash={L.flash} />}
      {c.chip && <Chip b={c.chip} t={t} S={Q_END} rise={false} flash={L.flash} />}
    </div>
  );
}
