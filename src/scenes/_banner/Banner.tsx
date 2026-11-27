/* Design (React) version of the MoMo banners — the 5 templates share it (fmt). Positions: layout.ts, motion: motion.ts. */
import { useId, type CSSProperties } from 'react';
import type { SceneProps } from '../_kit/types';
import { lineBox } from '../_momo/layout';
import { chipStripes, sideHull, sideStripes } from '../_momo/motion';
import { stripesCss, useFontsVersion, useImageSize } from '../_momo/Cover';
import { BAND_SOLID, BAND_TEX, SPECS, bandCells, bannerLines, roundPoly, themeOf, waveFade, wavesD, type Chip, type Fmt } from './layout';
import { CARET, CARET_GHOST, bandSolid, bandTick, cardPts, chipMotion, chipT0, glintPts, textFrame, visualIn, type Caret, type Piece } from './motion';
import type { BannerValues } from './config';

export const BANDS_URL = '/momo/bands.png';
const box = (x: number, y: number, w: number, h: number): CSSProperties => ({ position: 'absolute', left: x, top: y, width: w, height: h });
export type Theme = ReturnType<typeof themeOf>;
const poly = (P: [number, number][]) => `polygon(${P.map(([x, y]) => `${x}px ${y}px`).join(', ')})`;

/** logo / badge: fixed height, natural width (≤ maxW) — shared with the canvas through this function */
export function logoRect(fmt: Fmt, size: { w: number; h: number } | null) {
  const L = SPECS[fmt].logo;
  if (!size) return null;
  let h = L.h, w = size.w * h / size.h;
  if (w > L.maxW) { w = L.maxW; h = size.h * w / size.w; }
  return { x: L.x, y: L.y + (L.h - h) / 2, w, h };
}

function Text({ x, base, fam, size, color, opacity = 1, children }: { x: number; base: number; fam: 'D' | 'S'; size: number; color: string; opacity?: number; children: string }) {
  const lb = lineBox(fam, size);
  return (
    <span style={{ position: 'absolute', left: x, top: base - lb.asc, lineHeight: `${lb.h}px`, fontSize: size, whiteSpace: 'pre', color, opacity,
      fontFamily: fam === 'D' ? 'var(--fd)' : 'var(--f)', fontWeight: 400 }}>{children}</span>
  );
}
const PieceView = ({ p }: { p: Piece }) => <Text x={p.x} base={p.base + p.dy} fam={p.fam} size={p.size} color={p.color} opacity={p.a}>{p.text}</Text>;
const CaretView = ({ c }: { c: Caret }) => (
  <>
    <div style={{ ...box(c.x - c.w * 1.6, c.top, c.w * 1.6, c.h), background: CARET_GHOST, opacity: c.ghost * .8 }} />
    <div style={{ ...box(c.x, c.top, c.w, c.h), background: CARET }} />
  </>
);

function Face({ c, x, y, th }: { c: Chip; x: number; y: number; th: Theme }) {
  const st = chipStripes(c.h);
  return <div style={{ ...box(x, y, c.w, c.h), borderRadius: st.radius, background: stripesCss(th.chip, th.stripe, st) }} />;
}

function ChipView({ c, base, size, t, t0, th, W, H }: { c: Chip; base: number; size: number; t: number; t0: number; th: Theme; W: number; H: number }) {
  const m = chipMotion(t, t0, c.h);
  if (m.lift) {
    const L = m.lift, bx = c.x - L.dx, by = c.top - L.dy;
    return (
      <>
        <div style={{ ...box(bx, by, c.w + L.dx, c.h + L.dy), background: stripesCss(th.stripe, th.chip, sideStripes(c.h)), clipPath: poly(sideHull(c.w, c.h, L.dx, L.dy)) }} />
        <Face c={c} x={bx} y={by} th={th} />
        <div style={{ ...box(bx - L.bw / 2, by - L.bw / 2, c.w + L.bw, c.h + L.bw), boxSizing: 'border-box',
          border: `${L.bw}px solid rgba(255,255,255,${L.border})`, borderRadius: chipStripes(c.h).radius + L.bw / 2 }} />
        <Text x={c.textX - L.dx} base={base - L.dy} fam="D" size={size} color="#fff">{c.text}</Text>
      </>
    );
  }
  if (m.open <= 0) return null;
  const cx = c.x + c.w / 2, half = c.w * m.open / 2;
  return (
    <div style={{ ...box(cx - half, c.top - 2, half * 2, c.h + 4), overflow: 'hidden' }}>
      <div style={{ ...box(-(cx - half), -(c.top - 2), W, H) }}>
        <Face c={c} x={c.x} y={c.top} th={th} />
        <Text x={c.textX} base={base} fam="D" size={size} color="#fff">{c.text}</Text>
        {m.glint !== null && (
          <div style={{ ...box(c.x, c.top, c.w, c.h), overflow: 'hidden', borderRadius: chipStripes(c.h).radius }}>
            <div style={{ ...box(0, 0, c.w, c.h), background: '#fff', clipPath: poly(glintPts(c.w, c.h, m.glint)) }} />
          </div>
        )}
      </div>
    </div>
  );
}

/** background waves (theme colours), fading in toward the bottom-right */
export function Waves({ fmt, th }: { fmt: Fmt; th: Theme }) {
  const S = SPECS[fmt], id = useId(), wf = waveFade(S.W, S.H);
  return (
    <svg width={S.W} height={S.H} style={box(0, 0, S.W, S.H)}>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={wf.x0} y1={wf.y0} x2={wf.x1} y2={wf.y1}>
          <stop offset="0" stopColor={th.wave} stopOpacity={0} /><stop offset="1" stopColor={th.wave} stopOpacity={1} />
        </linearGradient>
      </defs>
      <path d={wavesD(S.W, S.H)} fill={`url(#${id})`} />
    </svg>
  );
}

/** "momo" barcode bands on the right edge, cells changing every 0.25 s */
export function Bands({ fmt, t }: { fmt: Fmt; t: number }) {
  const S = SPECS[fmt], bc = bandCells(fmt), tick = bandTick(t);
  const tex = `url(${BANDS_URL}) -${bc.cw}px 0 / ${54 * bc.cw / BAND_TEX.w}px ${947 * bc.ch / BAND_TEX.h}px no-repeat`;
  return <>{bc.groups.map((g, gi) => Array.from({ length: g.rows * 2 }, (_, i) => (
    <div key={`${gi}-${i}`} style={{ ...box(S.bands.x + (i & 1) * bc.cw, g.y + (i >> 1) * bc.ch, bc.cw, bc.ch + .5), background: bandSolid(tick, gi, i) ? BAND_SOLID : tex }} />
  )))}</>;
}

export function Banner({ fmt, t, values: v }: SceneProps<BannerValues> & { fmt: Fmt }) {
  useFontsVersion();
  const S = SPECS[fmt], th = themeOf(v.theme);
  const logo = logoRect(fmt, useImageSize(v.logo)), vis = useImageSize(v.visual);
  const lines = bannerLines(fmt, v.headline, v.sub, logo ? logo.y + logo.h : S.logo.y + S.logo.h);
  const cb = S.card.box, vi = visualIn(fmt, t), pts = cardPts(fmt, vi), tf = textFrame(fmt, lines, t), t0 = chipT0(fmt, lines);
  const visStyle: CSSProperties = { ...box(cb.x0, cb.y0, cb.x1 - cb.x0, cb.y1 - cb.y0), objectFit: pts ? 'cover' : 'contain', opacity: vi.a,
    transformOrigin: `${vi.ax - cb.x0}px ${vi.ay - cb.y0}px`, transform: `translate(${vi.dx}px, ${vi.idy}px) scale(${vi.s})` };
  return (
    <div style={{ ...box(0, 0, S.W, S.H), overflow: 'hidden', background: th.bg }}>
      <Waves fmt={fmt} th={th} />
      {pts ? (
        <div style={{ ...box(0, 0, S.W, S.H), clipPath: `path('${roundPoly(pts)}')`, background: th.wave }}>
          {v.visual && vis && <img src={v.visual} alt="" style={visStyle} />}
        </div>
      ) : v.visual && vis && <img src={v.visual} alt="" style={visStyle} />}
      {v.logo && logo && <img src={v.logo} alt="" style={box(logo.x, logo.y, logo.w, logo.h)} />}
      <Bands fmt={fmt} t={t} />
      {tf.pieces.map((p, i) => <PieceView key={i} p={p} />)}
      {tf.carets.map((c, i) => <CaretView key={i} c={c} />)}
      {lines.map(l => l.chip && <ChipView key={l.i} c={l.chip} base={l.base} size={l.size} t={t} t0={t0} th={th} W={S.W} H={S.H} />)}
    </div>
  );
}
