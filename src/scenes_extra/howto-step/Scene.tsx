/* Design version of howto-step: the frame as JSX; the step's content comes from shared.ts (stepAt), like the Render
   version's op list (canvas.ts).
   Fixed styling in scene.module.css, inline only what moves with t or is measured from text / pictures. The geometry
   comes from the same shared.ts helpers (*At) as the op list, element for element in the same order, so their numbers
   cannot drift. */
import { Fragment, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import type { SceneAssets, SceneProps, Values as KitValues } from '../_kit/types';
import { IMAGE_FIELDS, type Values } from './config';
import {
  CARD, SCREEN_D, SRC, bandCellsAt, chipAt, fontOf, panelD, phoneAt, rowsAt, stepAt, stripsAt, sunburstX, veilFill,
  type CardRow, type ChipBlock, type Fam, type Line, type Run, type Sizes,
} from './shared';
import h from './scene.module.css';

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
/** sunburst rays centred on the panel — canvas.ts sunburstOp */
const Sunburst = ({ src, g = 0 }: { src?: string; g?: number }) =>
  (src ? <img className={h.sunburst} src={src} alt="" style={{ left: sunburstX(g) }} /> : null);

/** "3 Bands" barcode — canvas.ts bandOps */
function Bands({ tSrc }: { tSrc: number }) {
  return <>{bandCellsAt(tSrc).map((c, i) => <div key={i} className={cx(h.cell, c.solid ? h.solid : h.tex)} style={{ left: c.x, top: c.y, width: c.w, height: c.h }} />)}</>;
}

/** text rows (rise + pink → black), handwritten words wiped in — canvas.ts rowsOps */
function Rows({ lines, t, S, wipe }: { lines: Line[]; t: number; S: number; wipe?: { a: number; d: number } }) {
  return (
    <>
      {rowsAt(lines, t, S, wipe).map((r, i) => (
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
function Chip({ b, t, S, rise }: { b: ChipBlock; t: number; S: number; rise: boolean }) {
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
      <Rows lines={b.rows} t={t} S={S} />
    </>
  );
}

/* ---------- step: hand + phone ---------- */
/** one strip of the screenshot: the picture part s = [sx, sy, sw, sh] stretched into the strip's box */
function Strip({ src, n, x, y, w, h: hh, s }: { src: string; n: { w: number; h: number }; x: number; y: number; w: number; h: number; s: [number, number, number, number] }) {
  const [sx, sy, sw, sh] = s, kx = w / sw, ky = hh / sh;
  return (
    <div className={h.strip} style={{ left: x, top: y, width: w, height: hh }}>
      <img className={h.shot} src={src} alt="" style={{ left: -sx * kx, top: -sy * ky, width: n.w * kx, height: n.h * ky }} />
    </div>
  );
}

const TITLE_FONT = fontOf('S', CARD.title.size, CARD.title.weight), DESC_FONT = fontOf('S', CARD.desc.size, CARD.desc.weight);
/** popup card: frosted rim, white card, lavender group, rows with title, description and radio — canvas.ts cardOps */
function Card({ card }: { card: NonNullable<ReturnType<typeof phoneAt>['popup']> }) {
  const R = CARD.row;
  return (
    <div className={h.popup} style={{ transform: `matrix(${card.m.join(',')})`, opacity: card.alpha }}>
      <div className={h.frost} style={{ clipPath: `path('${card.rim}')` }} />
      <svg className={h.rim}><path d={card.rim} /></svg>
      <div className={h.card} style={{ height: card.h }} />
      <div className={h.cardGroup} style={{ height: card.h - 16 }} />
      {card.rows.map((r, i) => (
        <Fragment key={i}>
          <div className={cx(h.cardRow, r.pressed && h.pressed)} style={{ top: r.y, height: r.h }} />
          <span className={cx(h.text, h.cardTitle)} style={{ top: r.y + R.title - ascOf(TITLE_FONT) }}>{r.title}</span>
          {r.desc.map((d, j) => <span key={j} className={cx(h.text, h.cardDesc)} style={{ top: r.y + R.desc0 + j * R.descPitch - ascOf(DESC_FONT) }}>{d}</span>)}
          <div className={cx(h.radio, r.on && h.on)} style={{ top: r.cy - CARD.radio.r }} />
          {r.on && <div className={h.dot} style={{ top: r.cy - 8 }} />}
        </Fragment>
      ))}
    </div>
  );
}

/** the phone side of a step: camera push on hand + phone (screenshot in perspective, veiled under the popup), the popup
    card, the tap ripple, the tapping hand — canvas.ts phoneOps */
function Phone({ t, pics, screen, rows, tap }: { t: number; pics: Pics; screen: string; rows: CardRow[]; tap: { u: number; v: number } | null }) {
  const p = phoneAt(t, rows, tap), shot = pics.url(screen), n = pics.size(screen), phone = pics.url('phone'), finger = pics.url('finger');
  return (
    <>
      <div className={h.cam} style={{ transform: `matrix(${p.cam.join(',')})` }}>
        <div className={h.screen} style={{ clipPath: `path('${SCREEN_D}')` }}>
          {shot && n && stripsAt(n).map((r, i) => <Strip key={i} src={shot} n={n} {...r} />)}
          {p.veil > 0 && <svg className={h.veil}><path d={SCREEN_D} fill={veilFill(p.veil)} /></svg>}
        </div>
        {phone && <img className={h.phone} src={phone} alt="" />}
      </div>
      {p.popup && <Card card={p.popup} />}
      {p.ripple && (
        <div className={h.ripple} style={{ left: p.ripple.x, top: p.ripple.y, width: p.ripple.r * 2, height: p.ripple.r * 2,
          borderRadius: p.ripple.r, background: p.ripple.fill, borderColor: p.ripple.stroke }} />
      )}
      {p.finger && finger && <img className={h.finger} src={finger} alt="" style={{ left: p.finger.x, top: p.finger.y }} />}
    </>
  );
}

export function Scene({ t, assets, values: v }: SceneProps<Values>) {
  const pics = usePics(assets, v, IMAGE_FIELDS);
  const st = stepAt(v, pics.size);
  return (
    <div className={h.root}>
      <Bg src={pics.url('bg')} />
      <Panel g={0}>
        <Sunburst src={pics.url('sunburst')} />
        <Phone t={t} pics={pics} screen={st.screen} rows={st.rows} tap={st.tap} />
      </Panel>
      <Bands tSrc={t + SRC} />
      <Chip b={st.chip} t={t} S={0} rise />
    </div>
  );
}
