/* Design version: headline column + illustration rising in on the right (hard cut in, no exit). Fixed styling in
   scene.module.css; inline only what is computed (values of t, text placement from font metrics, cell positions).
   Geometry + motion: shared.ts; canvas.ts draws the same. */
import type { CSSProperties } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { bandPattern } from '../../scenes/_momo/motion';
import { stripesCss, useFontsVersion } from '../../scenes/_momo/Cover';
import { ASSET, BANDS, CHIP_A, CHIP_B, CHIP_STRIPES, ILLU, STAT_HEAD, bandTick, chipOpen, illuRise, lineBox, rowRise, textLines,
  type Chip, type Fam, type TLine } from './shared';
import type { Values } from './config';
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

/** flat background + wave-stripe plate (bottom layer) */
const Backdrop = () => (
  <>
    <div className={s.bg} />
    <img className={s.plate} src={ASSET.plate} alt="" />
  </>
);
const Footer = () => <img className={s.footer} src={ASSET.footer} alt="" />;

/** "3 Bands" strip: 3 groups × 2 columns × 8 cells, solid or "mo mo" texture, sharing one pattern */
function Bands({ t }: { t: number }) {
  const on = bandPattern(bandTick(t), 0), B = BANDS;
  return (
    // absolute url: a relative url() substituted through var() resolves against the stylesheet (assets/ in the build)
    <div className={s.bands} style={{ '--tex': `url(${new URL(ASSET.bandTex, document.baseURI).href})` } as CSSProperties}>
      {B.groups.map((gy, g) => on.map((solid, i) => (
        <div key={`${g}-${i}`} className={`${s.cell} ${solid ? s.solid : s.tex}`} style={{ left: (i & 1) * B.cw, top: gy + (i >> 1) * B.ch }} />
      )))}
    </div>
  );
}

function ChipView({ c, base, dy, open }: { c: Chip; base: number; dy: number; open: number }) {
  if (open <= 0) return null;
  const w = c.w * open, left = c.x + (c.w - w) / 2, top = c.top + dy;
  const st = { period: CHIP_STRIPES.period, dark: CHIP_STRIPES.dark, phase: c.phase };
  return (
    <div className={s.chip} style={{ left, top, width: w, height: c.h }}>
      <div className={s.stripes} style={{ left: c.x - left, width: c.w, height: c.h, background: stripesCss(CHIP_A, CHIP_B, st) }} />
      <span className={`${textCls('D')} ${s.chipText}`} style={{ ...pen(c.textX - c.x, base - c.top, 'D', c.size), fontSize: c.size }}>{c.text}</span>
    </div>
  );
}

/** the text column: rows rise in one by one, chips open with their row */
function TextColumn({ lines, t }: { lines: TLine[]; t: number }) {
  return <>{lines.map(l => {
    const dy = rowRise(t, l.i);
    if (dy === null) return null;
    return (
      <div key={l.i}>
        {l.runs.map((r, k) => <Text key={k} x={r.x} base={l.base + dy} fam={l.fam} size={l.size} color={l.color}>{r.text}</Text>)}
        {l.chips.map((c, k) => <ChipView key={`c${k}`} c={c} base={l.base} dy={dy} open={chipOpen(t, l.i)} />)}
      </div>
    );
  })}</>;
}

export function Scene({ t, values: v }: SceneProps<Values>) {
  useFontsVersion();
  const lines = textLines([[STAT_HEAD, v.headline]]), dy = illuRise(t);
  return (
    <div className={s.root}>
      <Backdrop />
      {v.illu && dy !== null && <img className={s.illu} src={v.illu} alt="" style={{ top: ILLU.y + dy }} />}
      <TextColumn lines={lines} t={t} />
      <Bands t={t} />
      <Footer />
    </div>
  );
}
