import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { useFontsVersion } from '../../scenes/_momo/Cover';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
import { ASSET, BAND, badgeW, bandCells, cardD, coverParts, type FOOTER, type Piece, type RunKind } from './shared';
import s from './scene.module.css';

/* Frame pieces (black, notched card, bands, footer) and text pieces. Fixed styling in scene.module.css; inline only
   what is computed (cell positions, text placement, colour / wipe of t). */

/** url() for a CSS custom property, made absolute: a relative url() in var() resolves against the stylesheet that
    uses it (assets/ in the build), not the page */
const cssUrl = (u: string) => `url(${new URL(u, document.baseURI).href})`;

/** black frame + the card filled with `fill` (default CARD_BG; children are clipped to the card); `d`: its shape
    (the bottom-left notch as wide as the badge — cardD), else the one of scene.module.css */
function Card({ fill, d, children }: { fill?: string; d?: string; children?: ReactNode }) {
  return (
    <>
      <div className={s.black} />
      <div className={s.card} style={{ ...(fill ? { '--fill': fill } : {}), ...(d ? { clipPath: `path('${d}')` } : {}) } as CSSProperties}>{children}</div>
    </>
  );
}
/** the badge picture's width at the logo row's height, once loaded (null: none / loading) */
function useBadgeW(url: string) {
  const [got, setGot] = useState<{ url: string; w: number | null } | null>(null);
  useEffect(() => {
    if (!url) return;
    const im = new Image();
    im.onload = () => setGot({ url, w: badgeW(im) });
    im.src = url;
    return () => { im.onload = null; };
  }, [url]);
  return url && got?.url === url ? got.w : null;
}

/** bands on the right edge; ts = source time (scene t + clip offset) */
function Bands({ ts }: { ts: number }) {
  return (
    <div className={s.bands} style={{ '--tex': cssUrl(ASSET.bandTex) } as CSSProperties}>
      {bandCells(ts).map((c, i) => <div key={i} className={c.solid ? s.solid : s.tex} style={{ left: c.x, top: c.y - BAND.y0 }} />)}
    </div>
  );
}

const FOOT = { card: [s.logo, s.badge] };   // = FOOTER.card
function Footer({ at = 'card', badge: url }: { at?: keyof typeof FOOTER; badge: string }) {
  const [logo, badge] = FOOT[at];
  return (
    <>
      <img className={logo} src={ASSET.logo} alt="" />
      {url && <img className={badge} src={url} alt="" style={{ width: 'auto' }} />}
    </>
  );
}

/** text pieces (rows / handwritten words) at their offset and colour; a script word is wiped up to clipRight.
    `cls`: font class of each run kind (scene CSS, mirroring the run's font); a kind without one keeps r.font inline. */
function Pieces({ pieces, cls }: { pieces: Piece[]; cls?: Partial<Record<RunKind, string>> }) {
  return (
    <>
      {pieces.map((p, i) => p.runs.map((r, j) => {
        const c = cls?.[r.kind];
        return (
          <span key={`${i}-${j}`} className={c ? `${s.piece} ${c}` : s.piece} style={{ left: r.x, top: p.base + p.dy - r.asc, ...(c ? {} : { font: r.font }),
            lineHeight: `${r.asc + r.desc}px`, color: p.color, ...(p.clipRight !== null ? { clipPath: `inset(-100px ${r.w - (p.clipRight - r.x)}px -100px -100px)` } : {}) }}>{r.text}</span>
        );
      }))}
    </>
  );
}

export function Scene({ t, values }: SceneProps<Values>) {
  const v = fromSet(values, SET);
  useFontsVersion();
  const card = cardD(useBadgeW(v.badge));
  const p = coverParts(t, v);
  return (
    <div className={s.root}>
      <Card d={card}>
        <Pieces pieces={p.title} cls={{ base: s.title, bold: s.title, script: s.titleScript }} />
        <Pieces pieces={p.sub} cls={{ base: s.sub, bold: s.subBold, script: s.subScript }} />
      </Card>
      <Bands ts={t} />
      <Footer badge={v.badge} />
    </div>
  );
}
