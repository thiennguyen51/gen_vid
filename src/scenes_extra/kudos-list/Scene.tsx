/* Design version: title column + notched card paging through the names, a confetti burst per page. Fixed styling in
   scene.module.css; inline only what is computed (values of t, text placement from font metrics, cell positions, config
   colours as custom properties). Geometry + motion: shared.ts; canvas.ts draws the same. */
import type { CSSProperties, ReactNode } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { bandPattern } from '../../scenes/_momo/motion';
import { stripesCss, useFontsVersion } from '../../scenes/_momo/Cover';
import { useImageUrl } from '../../scenes/_kit/recolor';
import { BANDS, kudosLook, linesIn, type KudosLook, CHIP_STRIPES, NAMES, bandTick, cardPts, chipOpen, confetti, lineBox, listFrame, nameDx, roundPath,
  rowRise, userText, type Chip, type Fam, type Item, type Piece, type Pt, type TLine } from './shared';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
import s from './scene.module.css';

/** pen at (x, base): the line box is the font's ascent + descent (lineBox), so its top is base − ascent */
function pen(x: number, base: number, fam: Fam, size: number, weight = 400): CSSProperties {
  const lb = lineBox(fam, size, weight);
  return { left: x, top: base - lb.asc, lineHeight: `${lb.h}px` };
}
const textCls = (fam: Fam) => `${s.text} ${fam === 'D' ? s.display : s.sans}`;

function Text({ x, base, fam, size, weight = 400, color, children }: { x: number; base: number; fam: Fam; size: number; weight?: number; color: string; children: string }) {
  return <span className={textCls(fam)} style={{ ...pen(x, base, fam, size, weight), fontSize: size, fontWeight: weight === 400 ? undefined : weight, color }}>{children}</span>;
}

/** flat background + wave-stripe plate (bottom layer), in the colour set */
function Backdrop({ look }: { look: KudosLook }) {
  const plate = useImageUrl(look.plate);
  return (
    <>
      <div className={s.bg} style={{ background: look.bg }} />
      {plate && <img className={s.plate} src={plate} alt="" />}
    </>
  );
}
const Footer = ({ src }: { src: string }) => src ? <img className={s.footer} src={src} alt="" /> : null;

/** "3 Bands" strip: 3 groups × 2 columns × 8 cells, solid or "mo mo" texture, sharing one pattern */
function Bands({ t, look }: { t: number; look: KudosLook }) {
  const on = bandPattern(bandTick(t), 0), B = BANDS, tex = useImageUrl(look.bandTex);
  return (
    // absolute url: a relative url() substituted through var() resolves against the stylesheet (assets/ in the build)
    <div className={s.bands} style={{ '--tex': tex ? `url(${new URL(tex, document.baseURI).href})` : 'none' } as CSSProperties}>
      {B.groups.map((gy, g) => on.map((solid, i) => (
        <div key={`${g}-${i}`} className={`${s.cell} ${solid ? s.solid : s.tex}`} style={{ left: (i & 1) * B.cw, top: gy + (i >> 1) * B.ch, ...(solid ? { background: look.solid } : {}) }} />
      )))}
    </div>
  );
}

function ChipView({ c, base, dy, open, look }: { c: Chip; base: number; dy: number; open: number; look: KudosLook }) {
  if (open <= 0) return null;
  const w = c.w * open, left = c.x + (c.w - w) / 2, top = c.top + dy;
  const st = { period: CHIP_STRIPES.period, dark: CHIP_STRIPES.dark, phase: c.phase };
  return (
    <div className={s.chip} style={{ left, top, width: w, height: c.h }}>
      <div className={s.stripes} style={{ left: c.x - left, width: c.w, height: c.h, background: stripesCss(look.chipA, look.chipB, st) }} />
      <span className={`${textCls('D')} ${s.chipText}`} style={{ ...pen(c.textX - c.x, base - c.top, 'D', c.size), fontSize: c.size }}>{c.text}</span>
    </div>
  );
}

/** the text column: rows rise in one by one, chips open with their row */
function TextColumn({ lines, t, look }: { lines: TLine[]; t: number; look: KudosLook }) {
  return <>{lines.map(l => {
    const dy = rowRise(t, l.i);
    if (dy === null) return null;
    return (
      <div key={l.i}>
        {l.runs.map((r, k) => <Text key={k} x={r.x} base={l.base + dy} fam={l.fam} size={l.size} color={l.color}>{r.text}</Text>)}
        {l.chips.map((c, k) => <ChipView key={`c${k}`} c={c} base={l.base} dy={dy} open={chipOpen(t, l.i)} look={look} />)}
      </div>
    );
  })}</>;
}

/** notched card (clip-path in frame coordinates) */
function CardShape({ pts, color, children }: { pts: Pt[]; color: string; children?: ReactNode }) {
  const d = roundPath(pts);
  if (!d) return null;
  return <div className={s.card} style={{ '--card': color, clipPath: `path('${d}')` } as CSSProperties}>{children}</div>;
}

/** names of one page: bullet + NAME + (username) */
function Names({ t, x, items, s0, out, color, dx0 = 0 }: { t: number; x: number; items: Item[]; s0: number; out: number | null; color: string; dx0?: number }) {
  const N = NAMES;
  return <>{items.map((it, j) => {
    const dx = nameDx(t, s0, j, out);
    if (dx === null) return null;
    const tx = x + dx + dx0;
    return (
      <div key={j} style={{ '--name': color } as CSSProperties}>
        <div className={s.bullet} style={{ left: tx + N.bulletDx - N.bulletR, top: it.base - N.bulletUp - N.bulletR }} />
        <span className={`${s.text} ${s.name}`} style={pen(tx, it.base, 'S', N.size, 700)}>{it.name}</span>
        {it.user && <span className={`${s.text} ${s.user}`} style={pen(tx, it.base + N.userDy, 'S', N.size)}>{userText(it)}</span>}
      </div>
    );
  })}</>;
}

const PieceView = ({ p, color }: { p: Piece; color: string }) => (
  <div className={s.piece} style={{ background: color, left: p.x - p.w / 2, top: p.y - p.h / 2, width: p.w, height: p.h, opacity: p.a, transform: `rotate(${p.rot}rad) scaleY(${p.sy})` }} />
);
/** confetti bursts (over the card and its names) */
const Confetti = ({ t, starts, color }: { t: number; starts: number[]; color: string }) => (
  <>{starts.filter(s0 => t > s0).map((s0, k) => confetti(t, s0).map((p, i) => <PieceView key={`${k}-${i}`} p={p} color={color} />))}</>
);

export function Scene({ t, values }: SceneProps<Values>) {
  const v = fromSet(values, SET);
  useFontsVersion();
  const look = kudosLook(v.theme);
  const f = listFrame(v, t);
  return (
    <div className={s.root}>
      <Backdrop look={look} />
      <CardShape pts={cardPts(f.card.D, f.card.dy, f.card.k)} color={v.cardColor}>
        {f.pages.map((pg, p) => pg.on && <Names key={p} t={t} x={pg.x} items={pg.items} s0={pg.s0} out={pg.out} color={v.nameColor} dx0={f.card.dx0} />)}
      </CardShape>
      <Confetti t={t} starts={f.P.bursts} color={look.confetti} />
      <TextColumn lines={linesIn(f.lines, look)} t={t} look={look} />
      <Bands t={t} look={look} />
      <Footer src={v.footer} />
    </div>
  );
}
