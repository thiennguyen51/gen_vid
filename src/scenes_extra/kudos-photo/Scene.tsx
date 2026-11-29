/* Design version: text column + the card coming back from the right edge with the photo (the photo lags: 0.82 of the card's offset).
   Fixed styling in scene.module.css; inline only what is computed (values of t, text placement from font metrics, cell
   positions, config colours as custom properties). Geometry + motion: shared.ts; canvas.ts draws the same. */
import type { CSSProperties, ReactNode } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { bandPattern } from '../../scenes/_momo/motion';
import { stripesCss, useFontsVersion } from '../../scenes/_momo/Cover';
import { useImageUrl } from '../../scenes/_kit/recolor';
import { BANDS, kudosLook, linesIn, type KudosLook, CHIP_STRIPES, CONTENT_K, PHOTO, PHOTO_HEAD, PHOTO_SUB, bandTick, cardPts, chipOpen, lineBox,
  photoIn, roundPath, rowRise, textLines, type Chip, type Fam, type Pt, type TLine } from './shared';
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

export function Scene({ t, values }: SceneProps<Values>) {
  const v = fromSet(values, SET);
  useFontsVersion();
  const look = kudosLook(v.theme);
  const lines = textLines([[PHOTO_HEAD, v.headline], [PHOTO_SUB, v.sub]]);
  const D = photoIn(t);
  return (
    <div className={s.root}>
      <Backdrop look={look} />
      <CardShape pts={cardPts(D)} color={v.cardColor}>
        {v.photo && <img className={s.photo} src={v.photo} alt="" style={{ left: PHOTO.x + CONTENT_K * D }} />}
      </CardShape>
      <TextColumn lines={linesIn(lines, look)} t={t} look={look} />
      <Bands t={t} look={look} />
      <Footer src={v.footer} />
    </div>
  );
}
