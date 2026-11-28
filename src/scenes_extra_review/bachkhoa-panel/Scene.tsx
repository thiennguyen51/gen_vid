import type { CSSProperties, ReactNode } from 'react';
import type { SceneProps } from '../_kit/types';
import { useFontsVersion } from '../_momo/Cover';
import type { Values } from './config';
import { ASSET, BAND, FONT, HEAD, OFFSET, PANEL, POP, SHIELD_DOT, bandCells, glintPts, metrics, panelFrame, shieldD, type FOOTER, type Item, type Piece, type RunKind } from './shared';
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
function Footer({ at = 'card' }: { at?: keyof typeof FOOTER }) {
  const [logo, badge] = FOOT[at];
  return (
    <>
      <img className={logo} src={ASSET.logo} alt="" />
      <img className={badge} src={ASSET.badge} alt="" />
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

/** one line of text with its baseline at `base` (line box = font ascent + descent, as the canvas fillText);
    `font` = the font of its class (for the metrics) */
function T({ base, font, className, children }: { base: number; font: string; className: string; children: string }) {
  const m = metrics(children, font);
  return <span className={className} style={{ top: base - m.asc, lineHeight: `${m.asc + m.desc}px` }}>{children}</span>;
}

/** button (also the popped label): face + white text, scaled k about (ox, oy) of its box, optional glint */
function Button({ b, dy, k, ox, oy, glint }: { b: Extract<Item, { kind: 'button' }>; dy: number; k: number; ox: number; oy: number; glint: number | null }) {
  return (
    <div className={s.button} style={{ top: b.y + dy, width: b.w, transformOrigin: `${ox}px ${oy}px`, transform: `scale(${k})` }}>
      <div className={s.face}>
        {glint !== null && <div className={s.glint} style={{ clipPath: `polygon(${glintPts(b.w, b.h, glint).map(([x, y]) => `${x}px ${y}px`).join(', ')})` }} />}
      </div>
      <T base={b.base - b.y} font={FONT.button} className={s.buttonText}>{b.text}</T>
    </div>
  );
}

function ItemView({ it, dy, inK }: { it: Item; dy: number; inK: number }) {
  const y = it.y + dy;
  switch (it.kind) {
    case 'strip': return (
      <>
        <div className={s.strip} style={{ top: y }} />
        <T base={it.base + dy} font={FONT.strip} className={s.stripText}>{it.text}</T>
      </>);
    case 'card': { const sh = it.shield; return (
      <>
        <div className={s.cardBody} style={{ top: y }} />
        <T base={it.base + dy} font={FONT.card} className={s.cardText}>{it.text}</T>
        {inK > 0 && (
          <svg width={sh.w} height={sh.h} className={s.shield} style={{ top: sh.y + dy, transform: `scale(${inK})` }}>
            <path className={s.shieldFace} d={shieldD(sh.w, sh.h)} />
            <circle className={s.white} cx={sh.w * SHIELD_DOT.x} cy={sh.h * SHIELD_DOT.y} r={SHIELD_DOT.r} />
          </svg>
        )}
      </>); }
    case 'area': return <div className={s.area} style={{ top: y, height: it.h }} />;
    case 'bar': return <div className={s.bar} style={{ top: y }} />;
    case 'button': return null;
  }
}

export function Scene({ t, values: v }: SceneProps<Values>) {
  useFontsVersion();
  const f = panelFrame(t, v), P = PANEL, py = P.y + f.panelDy, L = P.line, H = HEAD;
  const inner = `inset(${py + L}px ${1920 - P.x - P.w + L}px ${1080 - py - P.h + L}px ${P.x + L}px round ${P.r - L}px)`;
  const pop = f.pop && t >= POP.t0 ? f.pop : null;
  return (
    <div className={s.root} style={{ '--accent': v.accent } as CSSProperties}>
      <Card>
        <Pieces pieces={f.pieces} cls={{ base: s.text, bold: s.text, script: s.textScript }} />
        <div className={s.panel} style={{ top: py }} />
        <div className={s.inner} style={{ clipPath: inner }}>
          <div className={s.bg} style={{ top: py }} />
          <div className={s.header} style={{ top: py }} />
          <svg width={P.w} height={P.head} className={s.headIcons} style={{ top: py }}>
            <circle className={s.white} cx={H.cx} cy={H.cy} r={H.cr} />
            <path className={s.cross} d={`M${H.cx - H.cross} ${H.cy - H.cross}L${H.cx + H.cross} ${H.cy + H.cross}M${H.cx + H.cross} ${H.cy - H.cross}L${H.cx - H.cross} ${H.cy + H.cross}`} />
            {H.dots.map(dx => <circle key={dx} className={s.white} cx={dx} cy={H.dotY} r={H.dotR} />)}
          </svg>
          <T base={py + H.titleBase} font={FONT.title} className={s.title}>{f.title}</T>
          {f.secs.map((sec, i) => sec.show && sec.items.map((it, j) => <ItemView key={`${i}-${j}`} it={it} dy={sec.dy} inK={sec.shieldK} />))}
          {f.secs.map((sec, i) => sec.show && sec.button && sec.inK > 0 && !(pop && pop.btn === sec.button) && (
            <Button key={i} b={sec.button} dy={sec.dy} k={sec.inK} ox={sec.button.w / 2} oy={sec.button.h / 2} glint={null} />
          ))}
        </div>
        {pop && <Button b={pop.btn} dy={pop.dy} k={pop.k} ox={POP.ox} oy={POP.oy} glint={pop.glint} />}
      </Card>
      <Bands ts={t + OFFSET} />
      <Footer />
    </div>
  );
}
