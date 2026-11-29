/* Design (React) version of the QR end card. Geometry / motion: shared.ts; fixed styling: scene.module.css. */
import type { CSSProperties } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { stripesCss, useFontsVersion } from '../../scenes/_momo/Cover';
import { useImageUrl } from '../../scenes/_kit/recolor';
import { measureW, runAt, QR_TEXT, type CardText, type CardValues, type QrLook, CARD, CHIP, CTA, QR_FILL, qrLook, sideStripes, CW, CH, TEXT, bandCells, cardPath, cardRows, cardTop, chipReveal, ctaDepth, ctaGeom, qrScale, rowColor, stripesD } from './shared';
import type { Values } from './config';
import css from './scene.module.css';

function CardSlide({ t, v, L, ct = QR_TEXT }: { t: number; v: CardValues; L: QrLook; ct?: CardText }) {
  useFontsVersion();
  const top = cardTop(t), dy = top - CARD.top, rows = cardRows(v.headline, ct, v.sub ?? ''), T = TEXT;
  const qs = qrScale(t), d = ctaDepth(t), set = useImageUrl(L.fill), tex = useImageUrl(L.bandTex);
  const fill = v.fill === QR_FILL ? set : v.fill;     // the default gradient: in the colour set
  // bands texture cell (.band.tex): the image from code, its place / size in CSS
  const texImg: CSSProperties = tex ? { backgroundImage: `url(${tex})` } : {};
  return (
    <div className={css.slide} style={{ background: L.bg, '--chip': L.chip, '--chipStripe': L.chipStripe } as CSSProperties}>
      <svg width={CW} height={CH} className={css.ground}><path className={css.groundStripes} d={stripesD()} style={{ fill: L.stripe }} /></svg>
      {/* card: gradient map stretched over the card box, riding with the top edge; the content sits in its final
          place, clipped by the card */}
      <div className={css.cardClip} style={{ clipPath: `path('${cardPath(top)}')` }}>
        {v.fill && fill && <img src={fill} alt="" className={css.fill} style={{ top: CARD.box.y + dy }} />}
        {rows.map(r => r.segs.map((s, k) => {
          if (!s.chip) {
            const c = rowColor(t, r, v.ink, L.flash);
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
        {d != null && v.cta && <Cta d={d} text={v.cta} L={L} />}
      </div>
      {bandCells(t).map((c, i) => <div key={i} className={`${css.band} ${c.solid ? css.solid : css.tex}`} style={c.solid ? { left: c.x, top: c.y, background: L.band } : { left: c.x, top: c.y, ...texImg }} />)}
      {v.logo && <img src={v.logo} alt="" className={css.logo} />}
    </div>
  );
}

function Cta({ d, text, L }: { d: number; text: string; L: QrLook }) {
  const g = ctaGeom(d), C = CTA, fy = g.fy;
  const hull = `polygon(0 0, ${C.w}px 0, ${C.w + g.dx}px ${g.dy}px, ${C.w + g.dx}px ${C.h + g.dy}px, ${g.dx}px ${C.h + g.dy}px, 0 ${C.h}px)`;
  return (
    <>
      {d > .3 && <div className={css.ctaSide} style={{ left: g.fx, top: fy, width: C.w + g.dx, height: C.h + g.dy, clipPath: hull, background: stripesCss(L.ctaSide, C.sideStripe, sideStripes(C.h)) }} />}
      <div className={css.ctaFace} style={{ left: g.fx, top: fy, background: L.ctaFace }} />
      <div className={css.ctaLine} style={{ left: g.fx + 3, top: fy + 3 }} />
      <span className={`${css.run} ${css.white}`} style={runAt({ x: g.fx + C.w / 2 - measure(text) / 2, base: fy + (C.base - C.y), f: C.f, size: C.size, weight: C.w8 })}>{text}</span>
    </>
  );
}
const measure = (s: string) => measureW(s, CTA.f, CTA.size, CTA.w8);

export const Scene = ({ t, values }: SceneProps<Values>) => <div className={css.root}><CardSlide t={t} v={values} L={qrLook(values.theme)} /></div>;
