/* Canvas port of Scene.tsx + scene.module.css (same pieces, same order; numbers from shared.ts; the CSS rule each piece
   mirrors is named next to it). */
import type { DrawFn } from '../../scenes/_kit/types';
import { mix } from '../../scenes/_kit/anim';
import { drawFit } from '../../scenes/_kit/canvas';
import { fontStr, measureW, type Run, BTN, BULBS, COINS, F, HEAD, SIGN, VL, blockT, btnY, bulbLit, coinDx, coinsVis, confetti, dividerDots, dividerK, headLayout, jackpotNumber, signT, sizeFor, subA, subDy, wordT, endBgOf } from './shared';
import type { Values } from './config';

type Ctx = CanvasRenderingContext2D;
/** a run of text at its baseline (.run) */
function fillRun(ctx: Ctx, r: Run) {
  ctx.font = fontStr(r.f, r.size, r.weight); ctx.fillStyle = r.color; ctx.fillText(r.text, r.x, r.base);
}
const END_LOGO = { x: 447, y: 532, w: 306, h: 136 };     // = .endLogo in scene.module.css
const rr = (ctx: Ctx, x: number, y: number, w: number, h: number, r: number) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
const vgrad = (ctx: Ctx, y: number, h: number, a: string, b: string) => { const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, a); g.addColorStop(1, b); return g; };

function drawSign(ctx: Ctx, t: number, img: Parameters<DrawFn<Values>>[2], v: Values) {
  const st = signT(t), O = SIGN.outer, I = SIGN.inner, P = SIGN.pill, C = SIGN.center, lit = bulbLit(t);
  if (!st.vis) return;
  ctx.save();
  ctx.translate(st.cx, st.cy); ctx.rotate(st.rot * Math.PI / 180); ctx.scale(st.s, st.s); ctx.translate(-C.x, -C.y);   // .sign
  // .frame (linear-gradient sign +6 % white → +7 % black: --signTop / --signBottom)
  rr(ctx, O.x, O.y, O.w, O.h, O.r); ctx.fillStyle = vgrad(ctx, O.y, O.h, mix(v.sign, '#ffffff', .06), mix(v.sign, '#000000', .07)); ctx.fill();
  // .hl highlight line: 90deg gradient 0 → .95 (6 %) … .95 (94 %) → 0, radius 2
  const hx = O.x + 30, hw = O.w - 60, g = ctx.createLinearGradient(hx, 0, hx + hw, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.06, 'rgba(255,255,255,.95)'); g.addColorStop(.94, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  for (const y of SIGN.hl) { rr(ctx, hx, y, hw, 3, 2); ctx.fill(); }
  // .rim (--signRim), .panel, .edge
  rr(ctx, I.x - 2, I.y - 2, I.w + 4, I.h + 4, I.r + 2); ctx.fillStyle = mix(v.sign, '#000000', .2); ctx.fill();
  rr(ctx, I.x, I.y, I.w, I.h, I.r); ctx.fillStyle = vgrad(ctx, I.y, I.h, '#FAE2EB', '#F4D1DE'); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(I.x + I.r, I.y, I.w - I.r * 2, 2);
  // .bulb: .on (box-shadow 0 0 12px — shadowBlur is in device px, so × the current scale) / .off (inset 2px white ring)
  const R = SIGN.bulbR;
  BULBS.forEach(([x, y], i) => {
    ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2);
    if (lit[i]) {
      ctx.save(); ctx.shadowColor = 'rgba(255,255,255,.9)'; ctx.shadowBlur = 12 * st.s; ctx.fillStyle = '#FDF0F7'; ctx.fill(); ctx.restore();
    } else {
      ctx.fillStyle = '#F7CEE4'; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, R - 1, 0, Math.PI * 2); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke();
    }
  });
  // .pill (--btn) + texts (.run: .white, .accent)
  rr(ctx, P.x, P.y, P.w, P.h, P.h / 2); ctx.fillStyle = v.btn; ctx.fill();
  const ps = sizeFor(F.pill), pre = sizeFor(F.pre), big = sizeFor(F.big);
  if (v.pill) fillRun(ctx, { x: P.cx - measureW(v.pill, F.pill.f, ps, F.pill.w) / 2, base: P.base, text: v.pill, f: F.pill.f, size: ps, weight: F.pill.w, color: '#ffffff' });
  const num = jackpotNumber(t, v.from, v.to), sp = measureW(' ', F.big.f, big, F.big.w) * SIGN.big.gap;
  const gap = measureW(' ', F.pre.f, pre, F.pre.w) * .9;
  const wPre = v.prefix ? measureW(v.prefix, F.pre.f, pre, F.pre.w) + gap : 0, wNum = measureW(num, F.big.f, big, F.big.w);
  const wTail = wNum + (v.unit ? sp + measureW(v.unit, F.big.f, big, F.big.w) : 0);
  const x0 = SIGN.big.cx - (wPre + wTail) / 2;
  if (v.prefix) fillRun(ctx, { x: x0, base: SIGN.big.base, text: v.prefix, f: F.pre.f, size: pre, weight: F.pre.w, color: v.accent });
  fillRun(ctx, { x: x0 + wPre, base: SIGN.big.base, text: num, f: F.big.f, size: big, weight: F.big.w, color: v.accent });
  if (v.unit) fillRun(ctx, { x: x0 + wPre + wNum + sp, base: SIGN.big.base, text: v.unit, f: F.big.f, size: big, weight: F.big.w, color: v.accent });
  if (v.logos && img.logos) drawFit(ctx, img.logos, SIGN.logos.x, SIGN.logos.y, SIGN.logos.w, SIGN.logos.h);     // .logos
  const dx = coinDx(t);
  if (coinsVis(t) && v.coinL && img.coinL) drawFit(ctx, img.coinL, COINS.l.x + dx, COINS.l.y, COINS.l.w, COINS.l.h);     // .coinL
  if (coinsVis(t) && v.coinR && img.coinR) drawFit(ctx, img.coinR, COINS.r.x - dx, COINS.r.y, COINS.r.w, COINS.r.h);     // .coinR
  ctx.restore();
}

export const draw: DrawFn<Values> = (ctx, t, img, v) => {
  ctx.fillStyle = endBgOf(v.theme); ctx.fillRect(0, 0, VL.W, VL.H);     // .root (--endBg)
  if (t >= VL.END) {
    if (v.endLogo && img.endLogo) drawFit(ctx, img.endLogo, END_LOGO.x, END_LOGO.y, END_LOGO.w, END_LOGO.h);   // .endLogo
    return;
  }
  if (v.bg && img.bg) drawFit(ctx, img.bg, 0, 0, VL.W, VL.H, 'cover');     // .bg

  // .head: translate(A − L) scale(s) about L (its transform-origin)
  const bt = blockT(t), hl = headLayout(v.headline, v.sub, v.ink, v.accent);
  ctx.save();
  ctx.translate(bt.ax, bt.ay); ctx.scale(bt.s, bt.s); ctx.translate(-bt.lx, -bt.ly);
  for (const w of hl.words) if (t >= wordT(w.k)) fillRun(ctx, w);     // .run
  ctx.fillStyle = v.ink;     // .dot (--ink)
  for (const x of dividerDots(dividerK(t))) { ctx.beginPath(); ctx.arc(x, HEAD.div.y, HEAD.div.d / 2, 0, Math.PI * 2); ctx.fill(); }
  const sa = subA(t);
  if (hl.sub && sa > 0) { ctx.globalAlpha = sa; fillRun(ctx, { ...hl.sub, base: hl.sub.base + subDy(t) }); ctx.globalAlpha = 1; }
  ctx.restore();

  drawSign(ctx, t, img, v);

  const by = btnY(t);
  if (by < VL.H) {
    rr(ctx, BTN.x, by, BTN.w, BTN.h, BTN.r); ctx.fillStyle = v.btn; ctx.fill();     // .btn (--btn)
    const bs = sizeFor(F.btn);
    fillRun(ctx, { x: BTN.cx - measureW(v.cta, F.btn.f, bs, F.btn.w) / 2, base: by + BTN.baseDy, text: v.cta, f: F.btn.f, size: bs, weight: F.btn.w, color: '#ffffff' });
  }
  for (const p of confetti(t)) {     // .piece
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot * Math.PI / 180); ctx.scale(1, p.flip);
    ctx.fillStyle = p.color; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
  }
};
