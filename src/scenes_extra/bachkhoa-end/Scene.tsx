import type { CSSProperties } from 'react';
import type { SceneProps } from '../../scenes/_kit/types';
import { useFontsVersion, useImageSize } from '../../scenes/_momo/Cover';
import { SET, type Values } from './config';
import { fromSet } from '../../scenes/_banner/config';
import { ASSET, BUTTONS, CARET, FONT, GLOW_D, HL, PHONE, RIM_W, SCREEN, TOP_LIGHT, endLook, endText, glowStops, metrics, phoneDy, screenLayout, type FOOTER } from './shared';
import { useImageUrl } from '../../scenes/_kit/recolor';
import s from './scene.module.css';

/** url() for a CSS custom property, made absolute: a relative url() in var() resolves against the stylesheet that
    uses it (assets/ in the build), not the page */
const cssUrl = (u: string) => `url(${new URL(u, document.baseURI).href})`;

const FOOT = { end: [s.logoEnd, s.badgeEnd] };   // = FOOTER.end
function Footer({ at = 'end', badge: url }: { at?: keyof typeof FOOTER; badge: string }) {
  const [logo, badge] = FOOT[at];
  return (
    <>
      <img className={logo} src={ASSET.logo} alt="" />
      {url && <img className={badge} src={url} alt="" style={{ width: 'auto' }} />}
    </>
  );
}

const KEYS = [s.key1, s.key2, s.key3, s.key4];   // = BUTTONS

export function Scene({ t, values }: SceneProps<Values>) {
  const v = fromSet(values, SET), look = endLook(v.theme), tex = useImageUrl(look.bandTex);
  useFontsVersion();
  const size = useImageSize(v.screen), rows = endText(t, v), dy = phoneDy(t), sc = screenLayout(t, v, size);
  const S = SCREEN, P = PHONE, sy = S.y + dy, lb = metrics('Hg', FONT);
  const img = (y: number) => v.screen && size && <img className={s.shot} src={v.screen} alt="" style={{ top: y, height: sc.h }} />;
  // --tex through cssUrl (absolute): var() would resolve a relative url() against the stylesheet, not the page
  return (
    <div className={s.root} style={{ '--accent': v.accent, '--tex': tex ? cssUrl(tex) : 'none' } as CSSProperties}>
      {/* glow card: black + radial pink, the phone inside it, then its outline */}
      <div className={s.glow} style={{ background: `radial-gradient(660px 880px at 1455px 1060px, ${glowStops(look.glow).map(([u, c]) => `${c} ${u * 100}%`).join(', ')}), #000` }}>
        <div className={s.rim} style={{ top: P.y + dy }} />
        <div className={s.body} style={{ top: P.y + RIM_W + dy }} />
        {BUTTONS.map(([, y], i) => <div key={i} className={`${s.key} ${KEYS[i]}`} style={{ top: y + dy }} />)}
        <div className={s.bezel} style={{ top: P.y + P.rim + dy }} />
        <div className={s.screen} style={{ top: sy }}>
          <div className={s.page} style={{ top: -sy }}>
            {img(sy)}
            {sc.dim > 0 && <div className={s.dim} style={{ top: sy, background: `rgba(0,0,0,${sc.dim})` }} />}
            {sc.hl.map((h, i) => h && h.a > 0 && (
              <div key={i} className={s.hl} style={{ left: h.x, top: h.y + dy, width: h.w, height: h.h, borderRadius: Math.min(h.h / 2, 30), opacity: h.a }}>
                <div className={s.hlPage} style={{ left: -h.x, top: -h.y - dy }}>{img(sy)}</div>
              </div>
            ))}
          </div>
        </div>
        {sc.hl.map((h, i) => h && h.a > 0 && (
          <div key={i} className={s.hlLine} style={{ left: h.x - HL.line / 2, top: h.y + dy - HL.line / 2, width: h.w + HL.line, height: h.h + HL.line,
            borderRadius: Math.min(h.h / 2, 30) + HL.line / 2, opacity: h.a }} />
        ))}
        <div className={s.topLight} style={{ top: TOP_LIGHT.cy + dy - TOP_LIGHT.ry, background: `radial-gradient(closest-side, ${look.top.map(([u, c]) => `${c} ${u * 100}%`).join(', ')})` }} />
      </div>
      <svg width={1920} height={1080} className={s.outline}><path className={s.outlinePath} d={GLOW_D} /></svg>
      {rows.map((r, i) => r.a > 0 && (
        <div key={i} className={s.row} style={{ opacity: r.a }}>
          {r.runs.map((run, j) => (
            <span key={j} className={run.pink ? `${s.word} ${s.pink}` : s.word} style={{ left: run.x, top: r.base + r.dy - lb.asc, lineHeight: `${lb.asc + lb.desc}px`,
              ...(run.pink ? {} : { color: r.color }) }}>{run.shown}</span>
          ))}
          {r.caret && <div className={s.caret} style={{ left: r.caret.x, top: r.base + r.dy - CARET.up }} />}
        </div>
      ))}
      <Footer at="end" badge={v.badge} />
    </div>
  );
}
