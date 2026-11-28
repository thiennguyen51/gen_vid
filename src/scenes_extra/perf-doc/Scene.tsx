/* Design (React) version: the MoMo performance ad in the doc frame, 1080×1920. Layout + motion: shared.ts (the
   measured spec; perfLayout / perfAt combine them per frame); fixed styling: scene.module.css (positions / sizes come
   from the layout or the motion, so they stay inline). Paint order: PerfBackground, PerfText (under the card: rows rise
   from behind its edge), PerfCta, PerfCard (+ KV, pop-out), PerfLogos, PerfBadge, PerfBands; dark (measured): the card
   before the text, which is painted over it. */
import { useId, useMemo, type CSSProperties, type ReactNode } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { sideHull, sideStripes } from '../../scenes/_momo/motion';
import { stripesCss, useFontsVersion, useImageSize } from '../../scenes/_momo/Cover';
import { BADGE_INK, BANDS_URL, BAND_TEX, CHIP_ST, TET_URL, bandCells, bandSolid, ctaGeom, lineBox, perfAt, perfLayout, textOverCard, waveStops, wavesD, type Chip, type LayoutValues, type PerfFrame, type PerfLayout, type Theme } from './shared';
import type { Values } from './config';
import css from './scene.module.css';

/** left / top / width / height (position: absolute is in each class) */
const box = (x: number, y: number, w: number, h: number): CSSProperties => ({ left: x, top: y, width: w, height: h });
const poly = (P: [number, number][]) => `polygon(${P.map(([x, y]) => `${x}px ${y}px`).join(', ')})`;
/** custom properties read by scene.module.css (config colours, Spec numbers) */
const vars = (o: Record<`--${string}`, string>) => o as CSSProperties;

function Text({ x, base, fam, size, color, w = 400, children }: { x: number; base: number; fam: 'D' | 'S'; size: number; color: string; w?: number; children: ReactNode }) {
  const lb = lineBox(fam, size);
  return <span className={fam === 'D' ? css.display : css.sans} style={{ left: x, top: base - lb.asc, lineHeight: `${lb.h}px`, fontSize: size, fontWeight: w, color }}>{children}</span>;
}

/* ---------- chip: opens from its centre, rides with its row, lifts once ---------- */
function Face({ c, x, y, th }: { c: Chip; x: number; y: number; th: Theme }) {
  const st = CHIP_ST(c.h);
  return <div className={css.chipFace} style={{ ...box(x, y, c.w, c.h), borderRadius: st.radius, background: stripesCss(th.chip, th.stripe, st) }} />;
}
function ChipView({ c, base, size, f, th, W, H }: { c: Chip; base: number; size: number; f: PerfFrame['chips'][number]['f']; th: Theme; W: number; H: number }) {
  const top = c.top + f.dy, b = base + f.dy;
  if (f.lift) {
    const L = f.lift, bx = c.x - L.dx, by = top - L.dy;
    return (
      <>
        <div className={css.chipSide} style={{ ...box(bx, by, c.w + L.dx, c.h + L.dy), background: stripesCss(th.stripe, th.chip, sideStripes(c.h)), clipPath: poly(sideHull(c.w, c.h, L.dx, L.dy)) }} />
        <Face c={c} x={bx} y={by} th={th} />
        <div className={css.chipBorder} style={{ ...box(bx - L.bw / 2, by - L.bw / 2, c.w + L.bw, c.h + L.bw), borderWidth: L.bw, borderColor: `rgba(255,255,255,${L.border})`, borderRadius: CHIP_ST(c.h).radius + L.bw / 2 }} />
        <Text x={c.textX - L.dx} base={b - L.dy} fam="D" size={size} color="#fff">{c.text}</Text>
      </>
    );
  }
  if (f.open <= 0) return null;
  const cx = c.x + c.w / 2, half = c.w * f.open / 2;
  return (
    <div className={css.chipClip} style={box(cx - half, top - 2, half * 2, c.h + 4)}>
      <div className={css.chipLayer} style={box(-(cx - half), -(top - 2), W, H)}>
        <Face c={c} x={c.x} y={top} th={th} />
        <Text x={c.textX + f.slide} base={b} fam="D" size={size} color="#fff">{c.text}</Text>
      </div>
    </div>
  );
}

/* ---------- CTA button: face with a white line 2 px in (.ctaFace / .ctaLine); 3D striped side of depth d ---------- */
function CtaView({ L, d }: { L: PerfLayout; d: number }) {
  const g = ctaGeom(L, d), th = L.th, c = L.tl.cta!;
  return (
    <>
      {g.side && <div className={css.ctaSide} style={{ ...box(g.fx, g.fy, c.w + g.dx, c.h + g.dy), background: stripesCss(th.ctaSide, th.ctaSideStripe, sideStripes(c.h)), clipPath: poly(sideHull(c.w, c.h, g.dx, g.dy)) }} />}
      <div className={css.ctaFace} style={{ ...box(g.fx, g.fy, c.w, c.h), ...vars({ '--cta': th.cta }) }} />
      <div className={css.ctaLine} style={box(g.fx + g.rim, g.fy + g.rim, c.w - 2 * g.rim, c.h - 2 * g.rim)} />
      <Text x={c.textX + g.fx - c.x} base={c.base + g.fy - c.y} fam="D" size={c.size} color="#fff">{c.text}</Text>
    </>
  );
}

/* ---------- pieces ---------- */
type P = { L: PerfLayout; F: PerfFrame };

/** background colour, Tết clouds, waves */
function PerfBackground({ L }: { L: PerfLayout }) {
  const id = useId(), { S, th } = L, V = S.waves;
  return (
    <>
      <div className={L.style === 'dark' ? css.bgDark : css.bg} style={vars({ '--bg': th.bg })} />
      {L.style === 'tet' && <img src={TET_URL} alt="" className={css.tet} />}
      {L.framed && (
        <svg className={css.waves} style={vars({ '--wave': th.wave })}>
          <defs>
            <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={V.a} y1={0} x2={V.b} y2={0}>
              {waveStops(S).map(([o, a]) => <stop key={o} className={css.waveStop} offset={o} stopOpacity={a} />)}
            </linearGradient>
          </defs>
          <path d={wavesD(S)} fill={`url(#${id})`} />
        </svg>
      )}
    </>
  );
}

/** headline / subline rows and their chips */
const PerfText = ({ L, F }: P) => (
  <>
    {F.pieces.map((p, i) => <Text key={i} x={p.x} base={p.base + p.dy} fam={p.fam} size={p.size} color={p.color} w={p.w}>{p.text}</Text>)}
    {F.chips.map(({ l, c, f }) => <ChipView key={l.i} c={c} base={l.base} size={l.size} f={f} th={L.th} W={L.S.W} H={L.S.H} />)}
  </>
);
const PerfCta = ({ L, F }: P) => F.cta != null ? <CtaView L={L} d={F.cta} /> : null;

/** the KV layer: frame-sized, moved by the KV slide (dark) and scaled about the anchor with the card motion — children
    use frame coordinates */
function KvLayer({ L, F, children }: P & { children: ReactNode }) {
  const A = L.S.card.anchor;
  return <div className={css.kv} style={{ transformOrigin: `${A[0]}px ${A[1]}px`, transform: `translate(0px, ${F.kvDy}px) scale(${F.cf.s})` }}>{children}</div>;
}
/** card (clip) + backdrop + KV, then the pop-out above it; the pictures are drawn inside KvLayer, in frame coordinates
    (the KV box is L.vis). Dark (measured): frame card with the dark fill, KV clipped to it, white border on top.
    Tet: no card. */
function PerfCard({ L, F, visual, pop }: P & { visual?: string; pop?: string }) {
  const { S, th, vis } = L;
  const img = (src: string, fit: 'cover' | 'contain') => <img src={src} alt="" className={fit === 'cover' ? css.kvCover : css.kvContain} style={box(vis.x, vis.y, vis.w, vis.h)} />;
  const kvFit = L.framed || L.darkCard ? 'cover' : 'contain';
  const k = visual ? img(visual, kvFit) : null, pk = pop ? img(pop, 'cover') : null;
  if (L.darkCard) {
    const c = L.card;
    return (
      <>
        <div className={css.darkCard} style={{ clipPath: `path('${F.d}')` }}>
          <div className={css.darkFill} style={box(c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0)} />
          {k && <KvLayer L={L} F={F}>{k}</KvLayer>}
        </div>
        <svg className={css.darkBorder} style={vars({ '--bw': `${S.dark!.card.border}px` })}><path d={F.d} /></svg>
        {pk && <KvLayer L={L} F={F}>{pk}</KvLayer>}
      </>
    );
  }
  return (
    <>
      {L.framed ? (
        <div className={css.card} style={{ clipPath: `path('${F.d}')`, ...vars({ '--wave': th.wave }) }}>
          {L.style === 'red' && <div className={css.red} style={{ left: L.card.x0, width: L.card.x1 - L.card.x0 }} />}
          {k && <KvLayer L={L} F={F}>{k}</KvLayer>}
        </div>
      ) : k && <KvLayer L={L} F={F}>{k}</KvLayer>}
      {pk && <KvLayer L={L} F={F}>{pk}</KvLayer>}
    </>
  );
}

/** MoMo logo + partner logo */
function PerfLogos({ L, logo, partner }: { L: PerfLayout; logo?: string; partner?: string }) {
  const g = L.logos;
  return (
    <>
      {g.logo && logo && <img src={logo} alt="" className={css.logo} style={box(g.logo.x, g.logo.y, g.logo.w, g.logo.h)} />}
      {g.partner && partner && <img src={partner} alt="" className={css.logo} style={box(g.partner.x, g.partner.y, g.partner.w, g.partner.h)} />}
    </>
  );
}
/** service badge: white pill (theme border) with icon + 2 lines, or the icon picture alone */
function PerfBadge({ L, icon }: { L: PerfLayout; icon?: string }) {
  const B = L.badge;
  if (!B) return null;
  if (B.image) return icon ? <img src={icon} alt="" className={css.badgeIcon} style={box(B.box.x, B.box.y, B.box.w, B.box.h)} /> : null;
  return (
    <>
      <div className={css.badge} style={{ ...box(B.box.x, B.box.y, B.box.w, B.box.h), ...vars({ '--chip': L.th.chip, '--bw': `${L.S.badge.border}px` }) }} />
      {B.icon && icon && <img src={icon} alt="" className={css.badgeIcon} style={box(B.icon.x, B.icon.y, B.icon.w, B.icon.h)} />}
      {B.lines.map((b, i) => <Text key={i} x={b.x} base={b.base} fam="S" size={B.size} color={BADGE_INK} w={500}>{b.text}</Text>)}
    </>
  );
}
/** "momo" bands on the right edge (texture / solid cells, a new draw every tick) */
function PerfBands({ L, F }: P) {
  const { S } = L, tex = (cw: number, ch: number) => `url(${BANDS_URL}) -${cw}px 0 / ${54 * cw / BAND_TEX.w}px ${947 * ch / BAND_TEX.h}px no-repeat`;
  return <>{bandCells(S).map((g, gi) => Array.from({ length: g.n }, (_, i) => {
    const b = box(S.bands.x + (i & 1) * g.cw, g.y + (i >> 1) * g.ch, g.cw, g.ch + .5);
    return bandSolid(F.tick, gi, i)
      ? <div key={`${gi}-${i}`} className={css.bandSolid} style={b} />
      : <div key={`${gi}-${i}`} className={css.band} style={{ ...b, background: tex(g.cw, g.ch) }} />;
  }))}</>;
}

/** layout of the values (image sizes loaded here), memoised per input */
function usePerfLayout(v: LayoutValues & { logo: string; partner: string; badgeIcon: string }) {
  const fv = useFontsVersion(), lo = useImageSize(v.logo), pa = useImageSize(v.partner), bi = useImageSize(v.badgeIcon);
  return useMemo(() => perfLayout(v, { logo: lo, partner: pa, badgeIcon: bi }),
    [fv, lo, pa, bi, v.headline, v.sub, v.cta, v.badge, v.theme, v.bg, v.wave, v.ctaColor, v.style, v.textX, v.headSize, v.subSize, v.subWeight, v.cardBox, v.logoY, v.accentRows]);   // eslint-disable-line react-hooks/exhaustive-deps
}

/** the whole 6 s ad */
function Perf({ t, values: v }: SceneProps<Values>) {
  const L = usePerfLayout(v), F = perfAt(L, t), over = textOverCard(L);
  return (
    <div className={css.ad}>
      <PerfBackground L={L} />
      {over && <PerfCard L={L} F={F} visual={v.visual} pop={v.pop} />}
      <PerfText L={L} F={F} />
      <PerfCta L={L} F={F} />
      {!over && <PerfCard L={L} F={F} visual={v.visual} pop={v.pop} />}
      <PerfLogos L={L} logo={v.logo} partner={v.partner} />
      <PerfBadge L={L} icon={v.badgeIcon} />
      <PerfBands L={L} F={F} />
    </div>
  );
}

export const Scene = (p: SceneProps<Values>) => <div className={css.root}><Perf {...p} /></div>;
