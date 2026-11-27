/* Canvas equivalents of common CSS features, for porting scenes.
   `path` callbacks only ADD sub-paths (e.g. () => ctx.roundRect(...)) — they never call beginPath. */

export const FD = "'Momo Trust Display','Momo Trust Sans',system-ui,sans-serif";
export const FS = "'Momo Trust Sans',system-ui,-apple-system,'Segoe UI',sans-serif";
export const font = (fam: 'D' | 'S', size: number, weight = 400) => `${weight} ${size}px ${fam === 'D' ? FD : FS}`;

/** Baseline of a line of text in a CSS line box (half-leading model) — set ctx.font first. */
export function baselineIn(ctx: CanvasRenderingContext2D, top: number, lineHeight: number) {
  const m = ctx.measureText('Hg'), a = m.fontBoundingBoxAscent, d = m.fontBoundingBoxDescent;
  return top + (lineHeight - (a + d)) / 2 + a;
}

/** transform-origin: center + scale(s) */
export function scaleAbout(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  ctx.translate(cx, cy); ctx.scale(s, s); ctx.translate(-cx, -cy);
}

/** box-shadow (outer): painted only outside the box, like CSS. blur / offsets in CSS px of the current coords. */
export function outerShadow(ctx: CanvasRenderingContext2D, path: () => void, color: string, blur: number, ox = 0, oy = 0) {
  const m = ctx.getTransform(), k = Math.hypot(m.a, m.b), FAR = 100000;
  const W = ctx.canvas.width, H = ctx.canvas.height;
  ctx.save();
  ctx.beginPath();
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.rect(-W, -H, W * 3, H * 3);
  ctx.setTransform(m); path();
  ctx.clip('evenodd');                                         // everything except the box
  // the shape is drawn far to the left; only its shadow (offsets are in device px) lands here
  ctx.setTransform(m.a, m.b, m.c, m.d, m.e - FAR, m.f);
  ctx.shadowColor = color; ctx.shadowBlur = blur * k; ctx.shadowOffsetX = FAR + ox * k; ctx.shadowOffsetY = oy * k;
  ctx.beginPath(); path(); ctx.fillStyle = '#000'; ctx.fill();
  ctx.restore();
}

/** backdrop-filter: blur() — blurs what is already drawn (`source`, default this canvas), inside the box. */
export function backdropBlur(ctx: CanvasRenderingContext2D, path: () => void, blur: number, source: CanvasImageSource = ctx.canvas) {
  const k = Math.hypot(ctx.getTransform().a, ctx.getTransform().b);
  ctx.save();
  ctx.beginPath(); path(); ctx.clip();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.filter = `blur(${blur * k}px)`;
  ctx.drawImage(source, 0, 0);
  ctx.restore();
}

/** CSS `opacity` on an element: its parts are composited together first, then faded as one layer.
    (Drawing each part with globalAlpha would let overlapping parts show through each other.) */
const layers: HTMLCanvasElement[] = [];
let depth = 0;
export function layer(ctx: CanvasRenderingContext2D, alpha: number, fn: (g: CanvasRenderingContext2D) => void) {
  if (alpha <= 0) return;
  if (alpha >= 1) { ctx.save(); fn(ctx); ctx.restore(); return; }
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const c = layers[depth] ??= document.createElement('canvas');
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const g = c.getContext('2d')!;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
  g.setTransform(ctx.getTransform()); g.font = ctx.font;
  depth++;
  try { g.save(); fn(g); g.restore(); } finally { depth--; }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha *= alpha; ctx.drawImage(c, 0, 0); ctx.restore();
}

/** <img> with object-fit: contain | cover inside the box x, y, w, h (object-position: center). */
export function drawFit(ctx: CanvasRenderingContext2D, img: CanvasImageSource & { width: number; height: number }, x: number, y: number, w: number, h: number, fit: 'contain' | 'cover' = 'contain') {
  const k = (fit === 'contain' ? Math.min : Math.max)(w / img.width, h / img.height), dw = img.width * k, dh = img.height * k;
  ctx.save();
  if (fit === 'cover') { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); }
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
}
