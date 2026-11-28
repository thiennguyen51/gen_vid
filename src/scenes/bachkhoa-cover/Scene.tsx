import type { CSSProperties, ReactNode } from 'react';
import type { SceneProps } from '../_kit/types';
import { useFontsVersion } from '../_momo/Cover';
import type { Values } from './config';
import { ASSET, BAND, bandCells, coverParts, type FOOTER, type Piece, type RunKind } from './shared';
import s from './scene.module.css';

/* Frame pieces (black, notched card, bands, footer) and text pieces. Fixed styling in scene.module.css; inline only
   what is computed (cell positions, text placement, colour / wipe of t). */

/** url() for a CSS custom property, made absolute: a relative url() in var() resolves against the stylesheet that
    uses it (assets/ in the build), not the page */
const cssUrl = (u: string) => `url(${new URL(u, document.baseURI).href})`;

/** black frame + the card filled with `fill` (default CARD_BG; children are clipped to the card) */
function Card({ fill, children }: { fill?: string; children?: ReactNode }) {
  return (
    <>
      <div className={s.black} />
      <div className={s.card} style={fill ? { '--fill': fill } as CSSProperties : undefined}>{children}</div>
    </>
  );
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

export function Scene({ t, values: v }: SceneProps<Values>) {
  useFontsVersion();
  const p = coverParts(t, v);
  return (
    <div className={s.root}>
      <Card>
        <Pieces pieces={p.title} cls={{ base: s.title, bold: s.title, script: s.titleScript }} />
        <Pieces pieces={p.sub} cls={{ base: s.sub, bold: s.subBold, script: s.subScript }} />
      </Card>
      <Bands ts={t} />
      <Footer badge={v.badge} />
    </div>
  );
}
