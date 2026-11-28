/* Design (React) version: the slide on screen at t — card / qr = CardSlide, step = StepSlide (the _perf background /
   card / badge / bands pieces + the step text). Geometry / motion: shared.ts; fixed styling: scene.module.css (positions
   / sizes that come from the layout or the motion stay inline). */
import { useId, type CSSProperties, type ReactNode } from 'react';
import { parseImages, type SceneProps } from '../_kit/types';
import { stripesCss, useFontsVersion, useImageSize } from '../_momo/Cover';
import { BANDS_URL } from '../_banner/Banner';
import {
  measureW, runAt, parseSlides, slideAt, stepSize, stepValues, KV_VUONG,
  QR_TEXT, INTRO_TEXT, type CardText, type CardValues, CARD, CHIP, CTA, CW, CH, TEXT, cardBandCells, cardPath, cardRows, cardTop, chipReveal, ctaDepth, ctaGeom, qrScale, rowColor, stripesD,
  STEP_GEOM, enterDy, entered, stepLayout, stepRows, type KvGeom, type StepGeom,
  BAND_TEX, bandCells, bandSolid, waveStops, wavesD, perfAt, CHIP_ST, type LayoutValues, type PerfFrame, type PerfLayout, type PFmt,
} from './shared';
import type { Values } from './config';
import css from './scene.module.css';

/* ---------- card slide (intro card, QR end card) ---------- */

/** bands texture cell (.band.tex): the image from code, its place / size in CSS */
const TEX_IMG: CSSProperties = { backgroundImage: `url(${BANDS_URL})` };

function CardSlide({ t, v, ct = QR_TEXT }: { t: number; v: CardValues; ct?: CardText }) {
  useFontsVersion();
  const top = cardTop(t), dy = top - CARD.top, rows = cardRows(v.headline, ct, v.sub ?? ''), T = TEXT;
  const qs = qrScale(t), d = ctaDepth(t);
  return (
    <div className={css.slide}>
      <svg width={CW} height={CH} className={css.ground}><path className={css.groundStripes} d={stripesD()} /></svg>
      {/* card: gradient map stretched over the card box, riding with the top edge; the content sits in its final
          place, clipped by the card */}
      <div className={css.cardClip} style={{ clipPath: `path('${cardPath(top)}')` }}>
        {v.fill && <img src={v.fill} alt="" className={css.fill} style={{ top: CARD.box.y + dy }} />}
        {rows.map(r => r.segs.map((s, k) => {
          if (!s.chip) {
            const c = rowColor(t, r, v.ink);
            return c && <span key={`${r.i}-${k}`} className={css.run} style={{ ...runAt({ x: s.x, base: r.base, f: r.f, size: r.size, weight: r.w }), color: c }}>{s.text}</span>;
          }
          const h = T.chip.h * r.size, y = r.base - T.chip.up * r.size, st = CHIP.st(h), cx = s.x + s.w / 2, half = s.w * chipReveal(t, r) / 2, x0 = cx - half;
          return half > 0 && (
            <div key={`${r.i}-${k}`} className={css.chip} style={{ left: x0, top: y, width: half * 2, height: h }}>
              <div className={css.chipFace} style={{ left: s.x - x0, width: s.w, height: h, borderRadius: st.radius, background: stripesCss('var(--chip)', 'var(--chipStripe)', st) }} />
              <span className={`${css.run} ${css.white}`} style={runAt({ x: s.x + T.chip.pad * r.size - x0, base: r.base - y, f: r.f, size: r.size, weight: r.w })}>{s.text}</span>
            </div>
          );
        }))}
        {qs > 0 && v.qr && (
          <div className={css.qr} style={{ transform: `scale(${qs})` }}>
            {v.qr && <img src={v.qr} alt="" className={css.qrCode} />}
          </div>
        )}
        {d != null && v.cta && <Cta d={d} text={v.cta} />}
      </div>
      {cardBandCells(t).map((c, i) => <div key={i} className={`${css.band} ${c.solid ? css.solid : css.tex}`} style={c.solid ? { left: c.x, top: c.y } : { left: c.x, top: c.y, ...TEX_IMG }} />)}
      {v.logo && <img src={v.logo} alt="" className={css.logo} />}
    </div>
  );
}

function Cta({ d, text }: { d: number; text: string }) {
  const g = ctaGeom(d), C = CTA, fy = g.fy;
  const hull = `polygon(0 0, ${C.w}px 0, ${C.w + g.dx}px ${g.dy}px, ${C.w + g.dx}px ${C.h + g.dy}px, ${g.dx}px ${C.h + g.dy}px, 0 ${C.h}px)`;
  return (
    <>
      {d > .3 && <div className={css.ctaSide} style={{ left: g.fx, top: fy, width: C.w + g.dx, height: C.h + g.dy, clipPath: hull }} />}
      <div className={css.ctaFace} style={{ left: g.fx, top: fy }} />
      <div className={css.ctaLine} style={{ left: g.fx + 3, top: fy + 3 }} />
      <span className={`${css.run} ${css.white}`} style={runAt({ x: g.fx + C.w / 2 - measure(text) / 2, base: fy + (C.base - C.y), f: C.f, size: C.size, weight: C.w8 })}>{text}</span>
    </>
  );
}
const measure = (s: string) => measureW(s, CTA.f, CTA.size, CTA.w8);

/* ---------- the _perf pieces a step slide draws: background, card (+ KV, pop-out), badge, bands ---------- */

/** left / top / width / height (position: absolute is in each class) */
const box = (x: number, y: number, w: number, h: number): CSSProperties => ({ left: x, top: y, width: w, height: h });
/** custom properties read by scene.module.css (config colours) */
const vars = (o: Record<`--${string}`, string>) => o as CSSProperties;
type P = { L: PerfLayout; F: PerfFrame };

/** background colour, waves */
function PerfBackground({ L }: { L: PerfLayout }) {
  const id = useId(), { S, th } = L, V = S.waves;
  return (
    <>
      <div className={css.bg} style={vars({ '--bg': th.bg })} />
      <svg className={css.waves} style={vars({ '--wave': th.wave })}>
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={V.a} y1={0} x2={V.b} y2={0}>
            {waveStops(S).map(([o, a]) => <stop key={o} className={css.waveStop} offset={o} stopOpacity={a} />)}
          </linearGradient>
        </defs>
        <path d={wavesD(S)} fill={`url(#${id})`} />
      </svg>
    </>
  );
}

/** the KV layer: frame-sized, scaled about the anchor with the card motion — children use frame coordinates */
function KvLayer({ L, F, children }: P & { children: ReactNode }) {
  const A = L.S.card.anchor;
  return <div className={css.kvLayer} style={{ transformOrigin: `${A[0]}px ${A[1]}px`, transform: `translate(0px, ${F.kvDy}px) scale(${F.cf.s})` }}>{children}</div>;
}
/** card (clip) filled with the wave colour + KV, then the pop-out above it. kv / popKv: the step's picture and the
    phone top, drawn inside KvLayer in frame coordinates (the KV box is L.vis) */
function PerfCard({ L, F, kv, popKv }: P & { kv?: ReactNode; popKv?: ReactNode }) {
  const { th } = L;
  return (
    <>
      <div className={css.card} style={{ clipPath: `path('${F.d}')`, ...vars({ '--wave': th.wave }) }}>
        {kv && <KvLayer L={L} F={F}>{kv}</KvLayer>}
      </div>
      {popKv && <KvLayer L={L} F={F}>{popKv}</KvLayer>}
    </>
  );
}

/** service badge: the icon picture (a step slide has no badge text: the MoMo logo is the badge) */
function PerfBadge({ L, icon }: { L: PerfLayout; icon?: string }) {
  const B = L.badge;
  if (!B) return null;
  return icon ? <img src={icon} alt="" className={css.badgeIcon} style={box(B.box.x, B.box.y, B.box.w, B.box.h)} /> : null;
}
/** "momo" bands on the right edge (texture / solid cells, a new draw every tick) */
function PerfBands({ L, F }: P) {
  const { S } = L, tex = (cw: number, ch: number) => `url(${BANDS_URL}) -${cw}px 0 / ${54 * cw / BAND_TEX.w}px ${947 * ch / BAND_TEX.h}px no-repeat`;
  return <>{bandCells(S).map((g, gi) => Array.from({ length: g.n }, (_, i) => {
    const b = box(S.bands.x + (i & 1) * g.cw, g.y + (i >> 1) * g.ch, g.cw, g.ch + .5);
    return bandSolid(F.tick, gi, i)
      ? <div key={`${gi}-${i}`} className={css.bandSolid} style={b} />
      : <div key={`${gi}-${i}`} className={css.stepBand} style={{ ...b, background: tex(g.cw, g.ch) }} />;
  }))}</>;
}

/* ---------- step slide: the _perf pieces + the step text ---------- */

const place = (b: KvGeom['box']): CSSProperties => ({ left: b.x, top: b.y, width: b.w, height: b.h });

function StepSlide({ fmt, lt, v, size, g, kv, K, logo, enter }: {
  fmt: PFmt; lt: number; v: LayoutValues; size: number; g: StepGeom; kv: string; K: KvGeom; logo: string; enter: number;
}) {
  useFontsVersion();
  const lo = useImageSize(logo), L = stepLayout(fmt, v, { logo: null, partner: null, badgeIcon: lo }, size, g);
  const F = entered(L, perfAt(L, lt, { text0: 0, rest: true }), enter), rows = stepRows(L, lt), { S } = L, th = L.th;
  const chipVars = { '--chip': th.chip, '--chipStripe': th.stripe } as CSSProperties;
  const pic = kv ? <img src={kv} alt="" className={css.kv} style={place(K.box)} /> : null;
  // the phone's top above the card: the same picture inside the phone outline (radius on the top corners)
  const pop = kv ? (
    <div className={css.pop} style={{ ...place(K.phone), borderRadius: `${K.phone.r}px ${K.phone.r}px 0 0` }}>
      <img src={kv} alt="" className={css.kv} style={place({ ...K.box, x: K.box.x - K.phone.x, y: K.box.y - K.phone.y })} />
    </div>
  ) : null;
  return (
    <div className={css.step} style={{ width: S.W, height: S.H }}>
      <PerfBackground L={L} />
      {rows.map(r => (
        <div key={r.i} style={chipVars}>
          {r.runs.map((u, k) => <span key={k} className={css.run} style={{ ...runAt({ x: u.x, base: r.base + r.dy, f: u.fam, size: r.size, weight: u.w }), color: r.color }}>{u.text}</span>)}
          {r.chip && r.chip.open > 0 && (() => {
            const c = r.chip, st = CHIP_ST(c.h), half = c.w * c.open / 2, x0 = c.x + c.w / 2 - half;
            return (
              <div className={css.chip} style={{ left: x0, top: c.top, width: half * 2, height: c.h }}>
                <div className={css.chipFace} style={{ left: c.x - x0, width: c.w, height: c.h, borderRadius: st.radius, background: stripesCss('var(--chip)', 'var(--chipStripe)', st) }} />
                <span className={`${css.run} ${css.white}`} style={runAt({ x: c.textX - x0, base: r.base + r.dy - c.top, f: 'D', size: r.size, weight: 400 })}>{c.text}</span>
              </div>
            );
          })()}
        </div>
      ))}
      <PerfCard L={L} F={F} kv={pic} popKv={pop} />
      <PerfBadge L={L} icon={logo} />
      <PerfBands L={L} F={F} />
    </div>
  );
}

export function Scene({ t, values: v }: SceneProps<Values>) {
  const slides = parseSlides(v.slides), { s, lt, prev, kv: kvi } = slideAt(slides, t);
  if (!s) return null;
  const qr = s.type === 'qr';
  return (
    <div className={css.root}>
      {s.type === 'step'
        ? <StepSlide fmt="vuong" lt={lt} v={stepValues(s, v)} size={stepSize(s, v)} g={STEP_GEOM.vuong!} K={KV_VUONG}
            kv={parseImages(v.kvs)[kvi]?.src ?? ''} logo={v.logo} enter={!prev || prev.type !== 'step' ? enterDy(lt) : 0} />
        : <CardSlide t={lt} ct={qr ? QR_TEXT : INTRO_TEXT}
            v={{ headline: s.head, sub: qr ? '' : s.sub, qr: qr ? v.qr : '', cta: qr ? s.sub : '', ink: '#000000', fill: v.fill, logo: v.logo }} />}
    </div>
  );
}
