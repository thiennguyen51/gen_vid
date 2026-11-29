/* Canvas port of Scene.tsx — same pieces, same order; numbers from shared.ts, fixed styling from scene.module.css
   (comments name the rule). */
import { imageKey, parseImages, type DrawFn, type SceneImages } from '../../scenes/_kit/types';
import { drawFit, layer } from '../../scenes/_kit/canvas';
import {
  rgba, W, H, WORDMARK, HAND, ORBITS, RING_DY, THIN_W, TINT_STOPS, WIPE_BLUR, WIPE_C, buttonAt, handAt, orbitsAt, colorsOf, palette, pinkAt,
  pulsesAt, revealAt, tintColor, wordmarkAt, SLOTS, slotAt, type Button, type Palette,
} from './shared';
import type { Values } from './config';

type Ctx = CanvasRenderingContext2D;
const circle = (ctx: Ctx, x: number, y: number, r: number) => { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2); };
/** ring() in Scene.tsx (.orbit / .thin / .ring): border-box border w centred on radius r */
const strokeRing = (ctx: Ctx, x: number, y: number, r: number, w: number, c: string) => {
  circle(ctx, x, y, r); ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke();
};

/** canvas twin of CSS linear-gradient(<deg>, …) on the box x, y, w, h: the gradient line through the centre,
    long enough that the corners get the end colours (same rule as CSS) */
function cssLinear(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, deg: number, stops: [number, string][]) {
  const a = deg * Math.PI / 180, dx = Math.sin(a), dy = -Math.cos(a), half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
  const cx = x + w / 2, cy = y + h / 2, g = ctx.createLinearGradient(cx - dx * half, cy - dy * half, cx + dx * half, cy + dy * half);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}

type Pink = NonNullable<ReturnType<typeof pinkAt>>;
type Reveal = NonNullable<ReturnType<typeof revealAt>>;

/** pulses: .halo (disk), .thin (border 12 px = THIN_W), .ring (border ro − ri) */
function drawPulses(ctx: Ctx, t: number, b: Button, P: Palette) {
  for (const p of pulsesAt(t)) {
    const cy = b.y + RING_DY;
    if (p.halo > 0) { circle(ctx, b.x, cy, p.haloR); ctx.fillStyle = rgba(P.ring, p.halo); ctx.fill(); }
    if (p.thin > 0) strokeRing(ctx, b.x, cy, p.thinR, THIN_W, rgba(P.ring, p.thin));
    if (p.ring) strokeRing(ctx, b.x, cy, (p.ring.ro + p.ring.ri) / 2, p.ring.ro - p.ring.ri, rgba(P.ring, p.ring.a));
  }
}

/** .icon — <img> in a circle, object-fit: cover, opacity */
function drawIcons(ctx: Ctx, t: number, img: SceneImages, icons: string) {
  const n = parseImages(icons).length;
  if (n) SLOTS.forEach(s => {
    const at = slotAt(s, t), im = img[imageKey('icons', s.icon % n)];
    if (!at || !im) return;
    ctx.save(); ctx.globalAlpha = at.a;
    circle(ctx, at.x, at.y, at.r); ctx.clip();
    drawFit(ctx, im, at.x - at.r, at.y - at.r, 2 * at.r, 2 * at.r, 'cover');
    ctx.restore();
  });
}

/** the button: .shadow, .side, .rim, .face, .press, .logoSide, .logo */
function drawButton(ctx: Ctx, b: Button, P: Palette, img: SceneImages) {
  ctx.save(); ctx.filter = `blur(${b.shadow.blur}px)`; ctx.globalAlpha = .32;      // .shadow: opacity .32, filter blur
  circle(ctx, b.shadow.x, b.shadow.y, b.shadow.r); ctx.fillStyle = P.shadow; ctx.fill(); ctx.restore();
  circle(ctx, b.side.x, b.side.y, b.rim); ctx.fillStyle = P.side; ctx.fill();         // .side
  circle(ctx, b.x, b.y, b.rim);                                                       // .rim: linear-gradient(225deg)
  ctx.fillStyle = cssLinear(ctx, b.x - b.rim, b.y - b.rim, 2 * b.rim, 2 * b.rim, 225, [[0, P.rimA], [1, P.rimB]]); ctx.fill();
  circle(ctx, b.x, b.y, b.face);                                                      // .face: gradient + border 2.5 px (inside)
  ctx.fillStyle = cssLinear(ctx, b.x - b.face, b.y - b.face, 2 * b.face, 2 * b.face, 225, [[0, P.faceA], [1, P.faceB]]); ctx.fill();
  strokeRing(ctx, b.x, b.y, b.face - 1.25, 2.5, P.faceLine);
  // .press: #FFFFFF, opacity .3 × press
  if (b.press > 0) { ctx.save(); ctx.globalAlpha = .3 * b.press; circle(ctx, b.x, b.y, b.face); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.restore(); }
  const lw = b.logo.w, lh = lw * WORDMARK.h / WORDMARK.w;
  ctx.save(); if (b.logo.blur > 0) ctx.filter = `blur(${b.logo.blur}px)`;
  ctx.globalAlpha = b.extrude.a;                                                      // .logoSide: wordmark copy, opacity .72
  ctx.drawImage(img.wordmark, b.logo.x - lw / 2 + b.extrude.dx, b.logo.y - lh / 2 + b.extrude.dy, lw, lh);
  ctx.globalAlpha = 1;                                                                // .logo
  ctx.drawImage(img.wordmark, b.logo.x - lw / 2, b.logo.y - lh / 2, lw, lh); ctx.restore();
}

/** .pinkFrame / .pinkCircle (blurred), .wordmark */
function drawPink(ctx: Ctx, t: number, pink: Pink, P: Palette, pinkHex: string, img: SceneImages) {
  const g = ctx.createLinearGradient(0, 0, 0, H);                                     // linear-gradient(--pink-top, --pink 50 %, --pink-bottom), frame-fixed
  g.addColorStop(0, P.pinkTop); g.addColorStop(.5, pinkHex); g.addColorStop(1, P.pinkBottom);
  ctx.save(); ctx.fillStyle = g;
  if (pink.kind === 'full') ctx.fillRect(0, 0, W, H);
  else { ctx.filter = `blur(${WIPE_BLUR}px)`; circle(ctx, WIPE_C.x, WIPE_C.y, pink.r); ctx.fill(); }
  ctx.restore();
  const wm = wordmarkAt(t), wh = wm.w * WORDMARK.h / WORDMARK.w;
  ctx.drawImage(img.wordmark, wm.x - wm.w / 2, wm.y - wh / 2, wm.w, wh);
}

/** reveal: .reveal (clip-path circle, --wipe, opacity) + .next (object-fit: cover); .glow circle: white edge blurred 10 px */
function drawReveal(ctx: Ctx, rv: Reveal, v: Values, img: SceneImages) {
  if (rv.tint > 0) {                                                                  // .tint: linear-gradient in px stops, opacity
    const g = ctx.createLinearGradient(0, 0, 0, H), c = tintColor(colorsOf(v.theme).pink);
    TINT_STOPS.forEach(([y, a]) => g.addColorStop(y / H, rgba(c, a))); g.addColorStop(1, rgba(c, 0));
    ctx.save(); ctx.globalAlpha = rv.tint; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
  }
  layer(ctx, rv.a, g => {                                                             // the div's opacity covers colour + picture
    circle(g, rv.x, rv.y, rv.r); g.clip();
    g.fillStyle = v.wipe; g.fillRect(0, 0, W, H);
    if (v.next && img.next) drawFit(g, img.next, 0, 0, W, H, 'cover');
  });
  // .glow circle: stroke-width 26 at r + 6
  if (rv.glow > 0) { ctx.save(); ctx.filter = 'blur(10px)'; strokeRing(ctx, rv.x, rv.y, rv.r + 6, 26, `rgba(255,255,255,${rv.glow.toFixed(3)})`); ctx.restore(); }
}

export const draw: DrawFn<Values> = (ctx, t, img, v) => {
  const P = palette(colorsOf(v.theme).pink, colorsOf(v.theme).stage), b = buttonAt(t), pink = pinkAt(t), orb = orbitsAt(t), rv = revealAt(t, b, !!v.next);
  // .root: linear-gradient(--stage-top 0, --stage 30 %, --stage-bottom 100 %)
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, P.stageTop); bg.addColorStop(.3, P.stage); bg.addColorStop(1, P.stageBottom);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

  if (b) {
    // .orbit: 2 px, ring colour × alpha
    if (orb) for (const r of ORBITS) strokeRing(ctx, b.x, b.y, r * b.s, 2, rgba(P.ring, orb.a));
    drawPulses(ctx, t, b, P);
  }
  drawIcons(ctx, t, img, v.icons);
  if (b) drawButton(ctx, b, P, img);
  if (pink) drawPink(ctx, t, pink, P, colorsOf(v.theme).pink, img);

  // .hand: 667 px wide (= HAND.w)
  const hand = v.hand.trim() === '1' && img.handImg ? handAt(t, b) : null;
  if (hand) ctx.drawImage(img.handImg, hand.x, hand.y, HAND.w, HAND.w * img.handImg.naturalHeight / img.handImg.naturalWidth);

  if (rv) drawReveal(ctx, rv, v, img);
};
