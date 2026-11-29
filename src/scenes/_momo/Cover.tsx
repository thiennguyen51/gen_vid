/* Design (React) building blocks of the MoMo cover. Positions come from layout.ts, motion from motion.ts. */
import { useContext, useEffect, useId, useState, type CSSProperties } from 'react';
import { ASSET, CARD, CARD_FILL, INK, KHUNG, LOGOS, W, H, lineBox, notchD, type Chip, type Row } from './layout';
import { MomoLookContext, cardTone, type MomoLook } from './look';
import { useImageUrl } from '../_kit/recolor';
import { BAND, COVER_REVEAL, bands, cardIn, chipLift, chipStripes, iconMotion, khungIn, logosIn, mvPlacement, patternDx, rowOut, rowReveal, sideHull, sideStripes, type Reveal } from './motion';

const CARD_D = notchD(CARD), KHUNG_D = notchD(KHUNG);
const box = (x: number, y: number, w: number, h: number): CSSProperties => ({ position: 'absolute', left: x, top: y, width: w, height: h });
const full: CSSProperties = { position: 'absolute', left: 0, top: 0, width: W, height: H };

/** 45° "/" stripes as a CSS background: (X + Y) mod period ∈ [phase, phase + dark] is the stripe colour. */
export function stripesCss(base: string, stripe: string, s: { period: number; dark: number; phase: number }) {
  const k = Math.SQRT1_2, P = s.period, a = ((s.phase % P) + P) % P, b = a + s.dark, u = (v: number) => `${(v * k).toFixed(3)}px`;
  return b <= P
    ? `repeating-linear-gradient(135deg, ${base} 0 ${u(a)}, ${stripe} ${u(a)} ${u(b)}, ${base} ${u(b)} ${u(P)})`
    : `repeating-linear-gradient(135deg, ${stripe} 0 ${u(b - P)}, ${base} ${u(b - P)} ${u(a)}, ${stripe} ${u(a)} ${u(P)})`;
}

/** Re-render once web fonts (or a new subset) arrive — text widths come from font metrics. */
export function useFontsVersion() {
  const [v, setV] = useState(0);
  useEffect(() => {
    const f = () => setV(x => x + 1);
    document.fonts.addEventListener('loadingdone', f); document.fonts.ready.then(f);
    return () => document.fonts.removeEventListener('loadingdone', f);
  }, []);
  return v;
}
const sizes = new Map<string, { w: number; h: number }>();
export function useImageSize(url: string) {
  const [, bump] = useState(0);
  useEffect(() => {
    if (!url || sizes.has(url)) return;
    const im = new Image(); im.onload = () => { sizes.set(url, { w: im.naturalWidth, h: im.naturalHeight }); bump(x => x + 1); }; im.src = url;
  }, [url]);
  return url ? sizes.get(url) ?? null : null;
}

/** sizes of several pictures (null while one is loading) — for a list whose length changes */
export function useImageSizes(urls: string[]) {
  const [, bump] = useState(0), key = urls.join('\n');
  useEffect(() => {
    let live = true;
    urls.filter(u => u && !sizes.has(u)).forEach(u => {
      const im = new Image(); im.onload = () => { sizes.set(u, { w: im.naturalWidth, h: im.naturalHeight }); if (live) bump(x => x + 1); }; im.src = u;
    });
    return () => { live = false; };
  }, [key]);   // eslint-disable-line react-hooks/exhaustive-deps
  return urls.map(u => u ? sizes.get(u) ?? null : null);
}

/* ---------- pieces ---------- */
/** k: how much of the pattern drift shows (1; a step eases it to 0 as it leaves) */
export function Background({ t, k = 1 }: { t: number; k?: number }) {
  const look = useContext(MomoLookContext), pattern = useImageUrl(look.pattern);
  return (
    <div style={{ ...full, background: look.bg }}>
      {pattern && <img src={pattern} alt="" style={box(917 + patternDx(t) * k, 0, 1103, 1080)} />}
    </div>
  );
}

const f = CARD_FILL, g = f.glow;
/** the card's gradient + corner glow in a look */
const cardBg = (look: MomoLook) => {
  const glow = cardTone(look, g.w).join(',');
  return [
    `radial-gradient(circle ${g.r}px at ${g.x}px ${g.y}px, rgba(${glow},1), rgba(${glow},0))`,
    `linear-gradient(${f.cssAngle}deg, ${f.stops.map(s => `rgb(${cardTone(look, s.w).join(',')}) ${s.u.toFixed(1)}px`).join(', ')})`,
  ].join(', ');
};

export function Card({ tl }: { tl: number }) {
  const { a, s } = cardIn(tl), look = useContext(MomoLookContext);
  return (
    <div style={{ ...full, opacity: a, transform: `scale(${s})`, transformOrigin: `${(CARD.x0 + CARD.x1) / 2}px ${(CARD.y0 + CARD.y1) / 2}px`,
      clipPath: `path('${CARD_D}')`, backgroundColor: look.card.base, backgroundImage: cardBg(look) }} />
  );
}

export function Khung({ tl }: { tl: number }) {
  const { a, s } = khungIn(tl), id = useId(), k = KHUNG, c = useContext(MomoLookContext).khung;
  return (
    <div style={{ ...full, opacity: a, transform: `scale(${s})`, transformOrigin: `${(k.x0 + k.x1) / 2}px ${(k.y0 + k.y1) / 2}px` }}>
      <svg width={W} height={H} style={full}>
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={k.x1} y1={k.y1} x2={k.x0 + (k.x1 - k.x0) * .55} y2={k.y0}>
            <stop offset="0" stopColor={c[0]} /><stop offset=".55" stopColor={c[1]} /><stop offset="1" stopColor={c[2]} />
          </linearGradient>
        </defs>
        <path d={KHUNG_D} fill={`url(#${id})`} />
      </svg>
    </div>
  );
}

export function MainVisual({ url, tl }: { url: string; tl: number }) {
  const size = useImageSize(url);
  if (!url || !size) return null;
  const m = mvPlacement(KHUNG, size.w, size.h, tl);
  if (m.a <= 0) return null;
  return (
    <div style={{ ...full, opacity: m.a, clipPath: `path('${KHUNG_D}')` }}>
      <img src={url} alt="" style={{ ...box(0, 0, m.w, m.h), transformOrigin: '0 0', transform: `translate(${m.cx}px, ${m.cy}px) scale(${m.s}) translate(${-m.w / 2}px, ${-m.h / 2}px)` }} />
    </div>
  );
}

export function Icon3D({ url, tl }: { url: string; tl: number }) {
  const size = useImageSize(url);
  if (!url || !size) return null;
  const m = iconMotion(tl, size.w, size.h);
  if (!m.visible) return null;
  const sh = m.shadow;
  return (
    <>
      <div style={{ ...box(m.cx - sh.rx, sh.cy - sh.rx * .16, sh.rx * 2, sh.rx * .32), opacity: sh.a, background: 'radial-gradient(ellipse closest-side, rgba(120,0,70,1), rgba(120,0,70,0))' }} />
      <img src={url} alt="" style={{ ...box(0, 0, m.w, m.h), opacity: m.a, transformOrigin: '0 0',
        transform: `translate(${m.cx}px, ${m.foot - m.lift}px) rotate(${m.rot}rad) scale(${m.sx}, ${m.sy}) translate(${-m.w / 2}px, ${-m.h}px)` }} />
    </>
  );
}

/** the logo row: the service badge (its URL; '' = none) beside the momo logo */
export function Logos({ tl, badge }: { tl: number; badge: string }) {
  const { a, dy } = logosIn(tl);
  if (a <= 0) return null;
  return (
    <div style={{ ...full, opacity: a }}>
      {badge && <img src={badge} alt="" style={{ ...box(LOGOS.badgeX, LOGOS.y + dy, LOGOS.badgeW, LOGOS.badgeH), objectFit: 'contain', objectPosition: 'left center' }} />}
      <img src={ASSET.logo} alt="" style={box(LOGOS.x, LOGOS.y + 3 + dy, LOGOS.logoW, LOGOS.logoH)} />
    </div>
  );
}

export function Bands({ tl, mv }: { tl: number; mv: boolean }) {
  const b = bands(tl, mv), look = useContext(MomoLookContext), art = useImageUrl(look.bands);
  if (b.a <= 0 || !art) return null;
  const tex = `url(${art}) -${BAND.cw}px 0 / 54px ${947 * (BAND.ch + .5) / 26}px no-repeat`;   // texture cell = artwork (27, 0, 27×26)
  return (
    <div style={{ ...box(b.x, b.y, 54, 947 * b.a), opacity: b.a, overflow: 'hidden' }}>
      {!b.cells ? <img src={art} alt="" style={box(0, 0, 54, 947)} /> : b.cells.map(({ gy, on }, g) =>
        on.map((solid, i) => (
          <div key={`${g}-${i}`} style={{ ...box((i & 1) * BAND.cw, gy + (i >> 1) * BAND.ch, BAND.cw, BAND.ch + .5), background: solid ? look.bandSolid : tex }} />
        )))}
    </div>
  );
}

/* ---------- text ---------- */
function Text({ x, base, fam, size, color, children }: { x: number; base: number; fam: 'D' | 'S'; size: number; color: string; children: string }) {
  const lb = lineBox(fam, size);   // line-height = ascent + descent → the baseline sits `asc` below the top
  return (
    <span style={{ position: 'absolute', left: x, top: base - lb.asc, lineHeight: `${lb.h}px`, fontSize: size, whiteSpace: 'pre', color,
      fontFamily: fam === 'D' ? 'var(--fd)' : 'var(--f)', fontWeight: 400 }}>{children}</span>
  );
}

function ChipFace({ c, x, y }: { c: Chip; x: number; y: number }) {
  const st = chipStripes(c.h), look = useContext(MomoLookContext);
  return <div style={{ ...box(x, y, c.w, c.h), borderRadius: st.radius, background: stripesCss(look.chipA, look.chipB, st) }} />;
}

function ChipView({ c, wipe, tl, canLift }: { c: Chip; wipe: number; tl: number; canLift: boolean }) {
  const lift = canLift ? chipLift(tl, wipe, c.h) : null, cut = c.top + c.h * (1 - wipe), look = useContext(MomoLookContext);
  return (
    <>
      <Text x={c.textX} base={c.textBase} fam="D" size={c.size} color={INK}>{c.text}</Text>
      {lift ? (
        <>
          <div style={{ ...box(c.x - lift.dx, c.top - lift.dy, c.w + lift.dx, c.h + lift.dy), background: stripesCss(look.chipB, look.chipA, sideStripes(c.h)),
            clipPath: `polygon(${sideHull(c.w, c.h, lift.dx, lift.dy).map(([px, py]) => `${px}px ${py}px`).join(', ')})` }} />
          <ChipFace c={c} x={c.x - lift.dx} y={c.top - lift.dy} />
          <div style={{ ...box(c.x - lift.dx - lift.bw / 2, c.top - lift.dy - lift.bw / 2, c.w + lift.bw, c.h + lift.bw), boxSizing: 'border-box',
            border: `${lift.bw}px solid rgba(255,255,255,${lift.border})`, borderRadius: chipStripes(c.h).radius + lift.bw / 2 }} />
          <Text x={c.textX - lift.dx} base={c.textBase - lift.dy} fam="D" size={c.size} color="#fff">{c.text}</Text>
        </>
      ) : wipe > 0 && (
        <div style={{ ...box(c.x - 2, cut, c.w + 4, c.top + c.h - cut + 1), overflow: 'hidden' }}>
          <div style={{ ...full, left: -(c.x - 2), top: -cut }}>
            <ChipFace c={c} x={c.x} y={c.top} />
            <Text x={c.textX} base={c.textBase} fam="D" size={c.size} color="#fff">{c.text}</Text>
          </div>
        </div>
      )}
    </>
  );
}

/** out: seconds since the block started leaving (undefined = staying) */
export function TextRows({ rows, tl, reveal = COVER_REVEAL, out }: { rows: Row[]; tl: number; reveal?: Reveal; out?: number }) {
  const flash = useContext(MomoLookContext).flash;
  return (
    <>
      {rows.map((row, j) => {
        const r = rowReveal(row, tl, reveal, flash), o = rowOut(row, j, out);
        if (r.e <= 0 || o.a <= 0) return null;
        const top = r.clip ? r.clip.top : 0;
        return (
          <div key={row.i} style={{ ...(r.clip ? { ...box(0, top, W, r.clip.h), overflow: 'hidden' } : full), opacity: o.a }}>
            <div style={{ ...full, top: -top + r.dy + o.dy }}>
              {row.text && <Text x={row.x} base={row.base} fam={row.fam} size={row.size} color={r.color}>{row.text}</Text>}
              {row.chip && <ChipView c={row.chip} wipe={r.wipe} tl={tl} canLift={reveal.lift} />}
              {row.tail && <Text x={row.tail.x} base={row.base} fam={row.fam} size={row.size} color={r.color}>{row.tail.text}</Text>}
            </div>
          </div>
        );
      })}
    </>
  );
}
