/* Time helpers shared by the DOM version and the canvas port, so both compute the exact same values. */

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** progress of t inside [a, a + d] → 0..1 (legacy: ph) */
export const ph = (t: number, a: number, d: number) => clamp((t - a) / d);

// legacy easings (polynomial) — use these when porting legacy/app/index.html
export const eOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const eIn = (t: number) => t * t * t;
export const eIO = (t: number) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const eBack = (t: number) => { const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

/** CSS cubic-bezier() as a function — same curve the browser uses, so a CSS animation can be ported exactly. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const bx = (u: number) => 3 * x1 * u * (1 - u) ** 2 + 3 * x2 * u * u * (1 - u) + u ** 3;
  const by = (u: number) => 3 * y1 * u * (1 - u) ** 2 + 3 * y2 * u * u * (1 - u) + u ** 3;
  const dx = (u: number) => 3 * x1 * (1 - u) ** 2 + 6 * (x2 - x1) * u * (1 - u) + 3 * (1 - x2) * u * u;
  return (x: number) => {
    if (x <= 0) return 0; if (x >= 1) return 1;
    let u = x;
    for (let i = 0; i < 8; i++) { const e = bx(u) - x, d = dx(u); if (Math.abs(e) < 1e-6) return by(u); if (Math.abs(d) < 1e-6) break; u -= e / d; }
    let lo = 0, hi = 1; u = x;                      // Newton failed: bisection
    for (let i = 0; i < 30; i++) { const v = bx(u); if (Math.abs(v - x) < 1e-6) break; if (v < x) lo = u; else hi = u; u = (lo + hi) / 2; }
    return by(u);
  };
}

const ease = (x1: number, y1: number, x2: number, y2: number) => ({ css: `cubic-bezier(${x1}, ${y1}, ${x2}, ${y2})`, fn: cubicBezier(x1, y1, x2, y2) });

/** Easings available to scenes as CSS variables (var(--e-out)…) and as functions (EASE.out.fn) for the port. */
export const EASE = {
  linear: { css: 'linear', fn: (t: number) => t },
  ease: ease(.25, .1, .25, 1),          // CSS default timing function
  in: ease(.55, .055, .675, .19),       // cubic in
  out: ease(.215, .61, .355, 1),        // cubic out
  inOut: ease(.645, .045, .355, 1),     // cubic in-out
  back: ease(.34, 1.56, .64, 1),        // overshoot
};

export const easeVars = Object.fromEntries(Object.entries(EASE).map(([k, v]) => [`--e-${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}`, v.css]));

/** sRGB mix of two #rrggbb colours (CSS interpolates colour animations the same way). */
export function mix(a: string, b: string, t: number) {
  const h = (s: string) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const A = h(a), B = h(b);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`;
}
