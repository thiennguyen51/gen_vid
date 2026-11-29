/* Shared by the Design (Scene.tsx) and Render (canvas.ts) versions: frame, wordmark and colour helpers, then the logo
   intro and its service icons — everything a pure function of t. */
import { EASE, clamp, lerp, ph } from '../../scenes/_kit/anim';
import { palette as setColors } from '../../scenes/_banner/layout';

export const W = 1080, H = 1920;

/** fixed pictures (public/momo/logo/) */
export const LOGO_ASSET = {
  wordmark: '/momo/logo/wordmark.png',            // white "momo", 274×252, cut from post2 0 s (alpha from the pink)
};
export const WORDMARK = { w: 274, h: 252 };

type Ease = (u: number) => number;
export type Keys = readonly (readonly [number, number])[];
/** value at t in a [t, v] table read from frames: eased between rows, held before the first / after the last */
export function keys(t: number, k: Keys, e: Ease = EASE.linear.fn) {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    if (t <= k[i][0]) { const [t0, v0] = k[i - 1], [t1, v1] = k[i]; return v0 + (v1 - v0) * e((t - t0) / (t1 - t0)); }
  }
  return k[k.length - 1][1];
}

/** #rrggbb with d added to each channel (a lighter / darker shade of the same colour) */
export function shift(hex: string, d: number) {
  const c = [1, 3, 5].map(i => Math.max(0, Math.min(255, parseInt(hex.slice(i, i + 2), 16) + d)));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}
/** sRGB mix of two #rrggbb colours, as #rrggbb (so it can be shaded / given an alpha again) */
export function mixHex(a: string, b: string, u: number) {
  const h = (s: string) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), A = h(a), B = h(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * u).toString(16).padStart(2, '0')).join('');
}
/** #rrggbb + alpha → rgba() */
export function rgba(hex: string, a: number) {
  return `rgba(${[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',')},${+a.toFixed(4)})`;
}

/* MoMo logo intro — "Post 2.mp4" 0 – 7 s (1080×1920, read at its 24 fps; radii / centres measured on the frames).
     0 – 2.37 s   pink frame, white "momo" centred, shrinking linearly 273 → 210 px wide (−24.4 px/s)
     2.37 – 2.64  the pink contracts as a soft-edged circle about (540, 825): r 1221 → 190 px, linear (−4056 px/s)
     2.64         it lands as the round 3D button (face r 174 at (534.5, 810)), pulse 1: dark ring + halo + thin ring,
                  the button swells ×1.067 (3.0 s) and settles (3.25 s)
     3.46 / 4.20  press 1 / press 2: the button squashes (motion blur, moves down 7 / 5.5 px), pulses 2 / 3; press 2 pops
                  it to ×1.14 seen from the front. Icon waves: see the service icons below. Faint orbit circles from 3.55 s.
     5.21         camera cut: the button jumps to ×1.14 and shrinks slowly (×1.067 at 6.4 s)
     6.47 – 6.79  end reveal: the next shot shows through the button, then a circle opens to the corners
   Everything is a pure function of t, shared by the Design and Render versions. */

export const DURATION = 7;

/* ---------- colours (sampled) ---------- */
export const DEF = { pink: '#E4388E', stage: '#F0E0E6', wipe: '#9ED258' };
/** the colours of the colour set: the opening frame = its `deep` (Hồng: the source's #E4388E), the stage behind = its `muted` (Hồng: #F0E0E6) */
export const colorsOf = (theme: string) => { const p = setColors(theme); return { pink: p.deep, stage: p.muted }; };
/** shades of the user colours: pink frame top / bottom (sampled #EB3F95 · #E4378D · #DF378A), button (face #E42785 →
    #D81877 toward the bottom-left, rim #F07CB6 → #C8467E, side #C23E78), pulse ring #D40C84, light stage #F1E2E7 → #E9D6DD */
export function palette(pink: string, stage: string) {
  const ring = mixHex(pink, '#C4007A', .7);
  return {
    pinkTop: shift(pink, 7), pinkBottom: shift(pink, -5),
    stageTop: shift(stage, 1), stage, stageBottom: shift(stage, -8),
    faceA: mixHex(pink, '#E0006E', .35), faceB: mixHex(pink, '#C8005F', .55), faceLine: mixHex(pink, '#8A0040', .7),
    rimA: mixHex(pink, '#FFFFFF', .3), rimB: mixHex(pink, '#B03070', .45), side: mixHex(pink, '#A0406A', .55),
    ring, shadow: mixHex(pink, '#5A0030', .5),
  };
}
export type Palette = ReturnType<typeof palette>;

/* ---------- pink frame + contraction ---------- */
export const WIPE_C = { x: 540, y: 825 }, WIPE_BLUR = 24;   // edge 10–90 % over ~60 px at 2.58 s
const LAND = 2.64;                                         // circle r = 190: the button takes over
/** pink layer: 'full' frame, a soft circle of radius r, or gone */
export function pinkAt(t: number): { kind: 'full' } | { kind: 'circle'; r: number } | null {
  if (t >= LAND) return null;
  const r = 929 - 4056 * (t - 2.458);                      // r 929 / 760 / 591 / 425 / 260 at frames 59 … 63
  return r >= 1300 ? { kind: 'full' } : { kind: 'circle', r };
}
/** white wordmark while the frame is pink: centre (538.5, 818.5), width 273 − 24.4 t */
export const wordmarkAt = (t: number) => ({ x: 538.5, y: 818.5, w: 273 - 24.4 * Math.min(t, 2.583) });

/* ---------- button ---------- */
export const FACE = { x: 534.5, y: 810, r: 174 };          // face at rest (frame 80); rim / silhouette r 182
export const LOGO_OFF = { x: 6, y: 8, w: 210 };            // wordmark centre = face centre + off (× scale), 210 px wide
/** scale = logo width / 210, read every 2 frames */
const SCALE: Keys = [[2.583, 1], [2.667, 1.019], [2.75, 1.033], [2.833, 1.043], [2.917, 1.062], [3, 1.067], [3.083, 1.052],
  [3.167, 1.019], [3.25, 1], [3.48, 1], [3.583, 1.014], [3.667, .99], [3.75, 1.033], [3.833, 1.038], [3.917, 1.029], [4, 1.019],
  [4.083, 1.019], [4.167, 1.005], [4.25, 1.005], [4.333, 1.143], [4.417, 1.133], [4.5, 1.01], [4.583, .957], [4.667, 1],
  [4.75, 1.019], [4.833, 1.01], [4.917, 1], [5.125, 1], [5.167, 1.019], [5.25, 1.124], [5.333, 1.143], [5.417, 1.133],
  [5.5, 1.124], [5.583, 1.124], [5.667, 1.114], [5.75, 1.11], [5.833, 1.105], [6, 1.095], [6.167, 1.086], [6.333, 1.067],
  [6.417, 1.067], [6.5, 1.114], [6.583, 1.16]];
/** the button moves down with the presses (logo centre y 817.5 → 824.5 → 830.5) */
const DY: Keys = [[3.5, 0], [3.583, 7], [4.083, 7], [4.167, 10], [4.25, 8.5], [4.333, 14], [4.417, 13], [4.5, 12.5]];
/** squash (0..1): logo motion blur + lighter face, frames 83–85 and 100–102 */
const PRESS: Keys = [[3.44, 0], [3.48, 1], [3.56, 1], [3.6, 0], [4.15, 0], [4.18, 1], [4.27, 1], [4.3, 0]];
/** 3D side seen at the bottom-left (offset −9, +14 at rest) until press 2 turns the button to face the camera */
const TILT: Keys = [[4.27, 1], [4.32, .3]];

export function buttonAt(t: number) {
  if (t < LAND - .001) return null;
  const s = keys(t, SCALE), dy = keys(t, DY), p = keys(t, PRESS), tilt = keys(t, TILT);
  const x = FACE.x, y = FACE.y + dy;
  return {
    x, y, s, press: p,
    face: FACE.r * s, rim: 182 * s,
    side: { x: x - 9 * tilt * s, y: y + 14 * tilt * s },
    shadow: { x, y: y + 26 * s, r: 178 * s, blur: 34 * s },
    logo: { x: x + LOGO_OFF.x * s, y: y + LOGO_OFF.y * s, w: LOGO_OFF.w * s, blur: 4 * p },
    /** the letters' extruded sides show at their bottom-left: a light copy of the wordmark under it */
    extrude: { dx: -5 * s, dy: 4 * s, a: .72 },
  };
}
export type Button = NonNullable<ReturnType<typeof buttonAt>>;

/* ---------- pulses: dark ring (annulus ri..ro), translucent halo disk (r), soft thin ring (r) ----------
   radii from the ring centre = face centre + (0, 3.5), read on column x 534 every frame */
type Pulse = { ro: Keys; ri: Keys; ringA: Keys; halo: Keys; haloA: Keys; thin: Keys; thinA: Keys };
const PULSES: Pulse[] = [
  {   // 1 — the button lands (2.67 – 3.0 s)
    ro: [[2.667, 193], [2.708, 203.5], [2.75, 213.5], [2.792, 221.5], [2.833, 228.5], [2.875, 232.5]],
    ri: [[2.667, 187], [2.708, 192.5], [2.75, 195], [2.792, 202.5], [2.833, 208.5], [2.875, 214.5], [2.917, 222.5], [2.958, 228], [3, 230.5], [3.06, 232.5]],
    ringA: [[2.66, 0], [2.69, 1], [2.96, 1], [3.06, 0]],
    halo: [[2.646, 233], [2.708, 251.5], [2.75, 261.5], [2.792, 268.5], [2.833, 275.5], [2.875, 279.5], [2.917, 283.5], [2.958, 286], [3.1, 290]],
    haloA: [[2.64, 0], [2.646, 1], [2.875, 1], [3.03, 0]],
    thin: [[2.646, 306], [2.667, 312], [2.708, 324], [2.75, 333.5], [2.792, 341], [2.833, 347], [2.875, 352], [2.917, 356]],
    thinA: [[2.64, 0], [2.646, 1], [2.79, 1], [2.9, 0]],
  },
  {   // 2 — press 1 (3.42 – 3.71 s)
    ro: [[3.48, 238], [3.5, 246.5], [3.542, 258.5], [3.583, 266.5], [3.625, 268], [3.667, 268.5]],
    ri: [[3.48, 222], [3.5, 226.5], [3.542, 236.5], [3.583, 243.5], [3.625, 254], [3.667, 262.5], [3.708, 270]],
    ringA: [[3.5, 0], [3.54, 1]],           // frame 84: hardly there yet
    halo: [[3.4, 190], [3.417, 211], [3.458, 284], [3.5, 301.5], [3.542, 312.5], [3.583, 320.5], [3.625, 325.5], [3.667, 328]],
    haloA: [[3.4, 0], [3.42, 1], [3.6, 1], [3.7, 0]],
    thin: [[3.417, 355], [3.458, 372.5], [3.5, 386], [3.542, 396.5], [3.583, 404], [3.625, 411], [3.667, 415]],
    thinA: [[3.4, 0], [3.44, 1], [3.58, 1], [3.68, 0]],
  },
  {   // 3 — press 2 (4.21 – 4.59 s)
    ro: [[4.3, 236], [4.333, 248], [4.375, 262.5], [4.417, 272.5], [4.458, 280.5], [4.5, 283.5]],
    ri: [[4.3, 218], [4.333, 227], [4.375, 240], [4.417, 249.5], [4.458, 256.5], [4.5, 264.5], [4.542, 273.5], [4.583, 277], [4.625, 281]],
    ringA: [[4.31, 0], [4.333, 1], [4.54, 1], [4.63, 0]],   // frame 103 is the button's own motion-blurred edge
    halo: [[4.21, 200], [4.25, 257], [4.292, 270], [4.333, 280], [4.375, 292], [4.417, 300]],
    haloA: [[4.2, 0], [4.23, 1], [4.38, 1], [4.45, 0]],
    thin: [[4.25, 358], [4.292, 374.5], [4.333, 396], [4.375, 409.5], [4.417, 416]],
    thinA: [[4.23, 0], [4.27, 1], [4.38, 1], [4.45, 0]],
  },
];
export const RING_DY = 3.5;
export const HALO_A = .17, THIN_A = .16, THIN_W = 12;      // #E5BAD0 / #E5BFD4 over #F1E1E7 ≈ ring colour at 17 / 16 %
export function pulsesAt(t: number) {
  return PULSES.map(p => {
    const ro = keys(t, p.ro), ri = keys(t, p.ri), a = keys(t, p.ringA);
    return { ring: a > 0 && ri < ro ? { ro, ri, a } : null, halo: keys(t, p.haloA) * HALO_A, haloR: keys(t, p.halo), thin: keys(t, p.thinA) * THIN_A, thinR: keys(t, p.thin) };
  });
}

/* ---------- faint orbit circles about the button: r 275 / 395 / 530 / 690 × scale (at 5.0 s: 275, 395, 525, 700),
   2 px lines darkening the stage by ~10–12 levels; shown 3.55 – 4.30 s, gone through press 2, back from 4.55 s ---------- */
export const ORBITS = [275, 395, 530, 690];
const ORBIT_A: Keys = [[3.55, 0], [3.75, 1], [4.17, 1], [4.3, 0], [4.55, 0], [4.8, 1]];
export function orbitsAt(t: number) {
  const a = keys(t, ORBIT_A);
  return a > 0 ? { a: a * .08 } : null;
}

/* ---------- end reveal: the next shot shows through the button from 6.47 s, fading in until 6.73 s (icons still show
   through it at 6.67 s), while a circle opens:
   r 211 → 1230 over 6.542 – 6.792 s, 1 − (1 − u)^1.15 (r 390 / 590 / 770 / 945 / 1100 at frames 158 … 162) ---------- */
export function revealAt(t: number, b: Button | null, shot: boolean) {
  if (t < 6.47) return null;
  // no next shot (post1 look): a solid circle of the wipe colour grows from the button centre instead
  const u = shot ? ph(t, 6.542, .25) : ph(t, 6.47, .32), r = lerp(shot ? 211 : 0, 1230, 1 - (1 - u) ** 1.15);
  return { x: b ? b.x : FACE.x, y: (b ? b.y : FACE.y) + 4, r, a: shot ? ph(t, 6.47, .26) : 1, glow: Math.sin(Math.PI * ph(t, 6.54, .3)) * .55, tint: ph(t, 6.47, .05) };
}
/** pink haze over the top of the frame from 6.5 s (#F0E2E7 → #EEC4D5 at the top, −16 levels at y 300, −12 at y 500):
    a light pink, alpha .375 / .2 / .15 / 0 at y 0 / 300 / 500 / 900 */
export const TINT_STOPS: [number, number][] = [[0, .375], [300, .2], [500, .15], [900, 0]];
export const tintColor = (pink: string) => mixHex(pink, '#FFFFFF', .45);

/* ---------- optional hand (post1 style): taps the button at the two presses ----------
   fingertip on the lower-right "o" as in post1 (face centre + (58, 69) × scale: post1 1.0 s offset (67, 79) px scaled
   to this button); rises 2.9 – 3.38 s, taps, lifts, taps, leaves 4.6 – 5.0 s */
export const HAND = { w: 667, h: 1225, tipX: 253 };        // hand.webp (post1 1.0 s ×1.2, forearm extended down), fingertip at (253, 0)
const HAND_Y: Keys = [[2.9, 1150], [3.38, 0], [3.44, 0], [3.5, 12], [3.62, 0], [3.85, -70], [4.08, -70], [4.2, 14], [4.32, 0], [4.6, 0], [5, 1150]];
export function handAt(t: number, b: Button | null) {
  if (!b || t < 2.9 || t > 5) return null;
  return { x: b.x + 58 * b.s - HAND.tipX, y: b.y + 69 * b.s + keys(t, HAND_Y, EASE.inOut.fn) };
}

/* ---------- service icons ----------
   Service icons of the logo intro (post2 3.4 – 7 s): 18 slots in 3 waves, each slot shows one of the 12 icon pictures.
   Read from the clip at 24 fps: every icon's disk centre + radius tracked frame by frame (disk = pixels ≥ 36 levels
   away from the local background, flood-filled), kept every 2nd frame (k: x, y, r from frame f0, step 2 frames;
   frame 125 — a motion-blurred cut — skipped; before / after the track: extrapolated with its first / last velocity).
     wave 1  fades in 3.45 – 3.63 s, the plane first, with press 1; fades out 4.10 s (0.19 s)
     wave 2  fades in 4.42 – 4.63 s, one after another, after press 2; at 5.21 s the whole field jumps (camera cut) —
             the orange plane fades out there (5.17 s, 0.1 s), wave 3 fades in (5.17 s, 0.09 s)
     from 6.46 s everything drifts outward (camera push into the button, under the end reveal) */

/** default pictures, cut round from the clip (disk fills the square) — index = Slot.icon */
export const ICONS = Array.from({ length: 12 }, () => '/momo/placeholder/icon_3d.svg');   // placeholders (the source's round service icons: public/momo/logo/icons)

export type Slot = { icon: number; in: number; inD: number; out?: number; outD?: number; f0: number; k: number[] };
export const SLOTS: Slot[] = [
  { icon: 0, in: 3.5, inD: 0.13, out: 4.1, outD: 0.19, f0: 82, k: [294,431,118,286,417,118,280,403,118,272,388,118,272,372,122,271,340,129,279,324,131,301,334,127,328,357,119,346,366,116,364,375,116,382,384,116] },   // w1_bulb
  { icon: 1, in: 3.47, inD: 0.13, out: 4.1, outD: 0.19, f0: 82, k: [797,537,80,811,534,80,825,531,80,839,528,82,858,521,86,864,527,85,856,546,82,844,565,78,846,572,77,848,581,76,850,590,76,852,599,76] },   // w1_bill
  { icon: 2, in: 3.45, inD: 0.13, out: 4.1, outD: 0.19, f0: 82, k: [158,853,103,145,846,103,132,839,103,119,832,104,102,824,108,101,817,109,119,810,105,140,803,99,144,796,98,147,789,98,150,782,98,153,775,98] },   // w1_plane
  { icon: 3, in: 3.48, inD: 0.13, out: 4.1, outD: 0.19, f0: 82, k: [944,805,110,954,816,110,964,827,110,974,838,110,991,848,113,997,852,117,974,860,110,956,868,108,952,872,106,948,896,106,944,914,106,940,934,106] },   // w1_drop
  { icon: 0, in: 3.5, inD: 0.13, out: 4.1, outD: 0.19, f0: 82, k: [908,1083,80,915,1099,80,922,1115,80,929,1131,80,936,1147,81,948,1178,85,945,1194,86,922,1192,84,889,1181,79,867,1180,76,845,1179,76,823,1178,76] },   // w1_bulbS
  { icon: 3, in: 3.5, inD: 0.13, out: 4.1, outD: 0.19, f0: 82, k: [280,1214,74,265,1223,74,250,1232,74,235,1241,74,220,1250,76,190,1264,80,172,1263,81,172,1236,80,182,1204,74,190,1181,74,198,1155,74,206,1129,74] },   // w1_dropS
  { icon: 4, in: 4.47, inD: 0.16, f0: 106, k: [254,418,125,254,400,125,254,382,125,251,360,125,254,346,128,251,323,133,256,313,135,273,323,131,293,343,125,298,336,125,284,434,113,288,434,112,300,448,108,314,465,102,319,467,101,322,467,100,326,467,100,328,466,100,332,467,100,335,467,99,339,468,99,342,468,98,346,469,97,350,472,96,354,472,96,346,454,100,334,424,104,322,398,104,310,370,104,298,344,104,286,316,104,274,290,104] },   // w2_bus
  { icon: 1, in: 4.42, inD: 0.12, f0: 106, k: [640,479,77,652,469,77,663,457,77,672,450,80,684,438,82,692,436,83,694,449,81,692,470,78,694,480,76,703,475,77,780,581,75,774,593,72,764,608,68,763,613,67,765,617,67,766,620,66,768,624,66,769,627,66,770,630,66,772,634,66,773,637,65,773,641,65,774,646,64,774,650,64,774,653,63,788,649,66,808,643,66,828,637,66,846,631,66,866,625,66,884,619,66,904,613,66] },   // w2_bill
  { icon: 5, in: 4.43, inD: 0.11, f0: 106, k: [163,896,100,154,891,100,145,886,100,136,881,101,121,877,105,114,870,106,124,862,104,144,854,98,152,848,97,144,842,98,71,881,95,72,878,94,90,874,90,112,868,86,116,865,85,117,862,85,119,859,84,120,856,84,122,853,84,122,850,84,125,847,83,127,844,83,130,842,82,134,839,81,136,836,81,115,834,84,83,834,88,53,834,88,23,834,88,-7,834,88,-37,834,88,-67,834,88] },   // w2_sim
  { icon: 6, in: 4.45, inD: 0.14, f0: 106, k: [895,762,103,905,768,103,915,774,103,925,780,105,940,784,108,946,790,110,936,798,108,916,806,102,909,812,100,916,818,102,1004,854,98,1002,858,98,984,859,94,961,860,89,957,862,89,954,866,88,952,868,88,951,871,87,949,873,87,947,876,87,945,878,86,942,880,86,939,883,85,934,886,84,932,888,84,951,894,88,982,902,92,1012,910,92,1040,918,92,1070,926,92,1098,934,92,1128,942,92] },   // w2_pig
  { icon: 7, in: 4.47, inD: 0.16, f0: 106, k: [178,1210,77,162,1206,77,146,1204,77,126,1204,77,112,1202,81,90,1210,83,79,1205,85,86,1186,83,102,1164,78,92,1164,78,123,1260,69,108,1272,70,108,1266,69,122,1244,67,139,1222,64,138,1217,63,138,1214,63,136,1208,62,136,1204,62,134,1200,62,134,1196,62,134,1192,61,134,1187,61,136,1180,60,135,1177,59,112,1196,59,70,1232,59,28,1268,59,-14,1304,59,-56,1340,59,-98,1376,59,-140,1412,59] },   // w2_phone
  { icon: 8, in: 4.47, inD: 0.16, out: 5.17, outD: 0.1, f0: 106, k: [803,1236,83,805,1254,83,807,1274,83,811,1296,83,809,1311,85,812,1334,88,807,1344,89,791,1333,87,771,1313,83,764,1320,82,757,1327,82,750,1334,82,743,1341,82] },   // w2_plane
  { icon: 9, in: 5.17, inD: 0.09, f0: 124, k: [432,72,84,436,67,84,440,62,84,444,50,86,450,49,86,457,62,84,464,80,82,470,87,81,475,89,81,480,90,81,486,91,81,490,92,80,496,96,80,501,100,80,507,104,79,512,105,79,516,68,82,518,-4,90,520,-76,90,522,-148,90,524,-220,90,526,-292,90,528,-364,90] },   // w3_wifi
  { icon: 8, in: 5.17, inD: 0.09, f0: 124, k: [990,212,96,998,212,96,1006,212,96,1016,208,98,1021,210,98,1016,224,96,1008,242,94,1008,251,93,1011,255,93,1014,260,92,1016,264,92,1019,270,92,1021,275,91,1022,281,91,1022,288,90,1025,292,90,1055,269,95,1096,226,99,1137,183,99,1178,140,99,1219,97,99,1260,54,99,1301,11,99] },   // w3_plane
  { icon: 3, in: 5.17, inD: 0.09, f0: 124, k: [12,294,50,6,278,50,0,262,52,-2,251,52,2,248,52,10,250,56,20,254,58,32,259,57,36,256,58,39,253,58,46,252,58,49,249,58,56,248,57,62,250,57,70,253,56,73,252,55,51,223,52,-14,162,54,-79,101,54,-144,40,54,-209,-21,54,-274,-82,54,-339,-143,54] },   // w3_drop
  { icon: 10, in: 5.17, inD: 0.09, f0: 124, k: [1030,1104,92,1043,1117,92,1056,1130,94,1051,1131,93,1027,1122,89,1002,1111,85,996,1112,84,993,1114,84,990,1116,84,986,1118,84,982,1120,83,978,1122,82,973,1124,82,968,1124,82,962,1124,81,958,1126,80,967,1136,81,973,1144,81,979,1152,81,985,1160,81,991,1168,81,997,1176,81,1003,1184,81] },   // w3_cap
  { icon: 0, in: 5.17, inD: 0.09, f0: 124, k: [733,1560,118,729,1566,118,725,1572,119,722,1582,120,718,1585,120,710,1574,118,700,1556,116,694,1550,114,688,1549,114,682,1548,114,677,1548,114,672,1547,113,666,1545,113,660,1542,112,655,1538,111,650,1538,111,650,1576,116,650,1648,117,652,1714,117,652,1778,117,654,1844,117,654,1908,117,656,1974,117] },   // w3_bulb
  { icon: 11, in: 5.17, inD: 0.09, f0: 124, k: [665,1822,110,659,1846,110,652,1864,110,647,1902,113,640,1934,116,629,1920,115,615,1873,110,602,1832,106,593,1829,105,583,1827,105,574,1822,104,564,1818,104,556,1812,104,546,1806,102,538,1796,102,528,1792,101,518,1840,106,506,1934,114,494,2028,114,482,2122,114,470,2216,114,458,2310,114,446,2404,114] },   // w3_tv
];

/** where slot s is at t (null when hidden): centre, disk radius, opacity */
export function slotAt(s: Slot, t: number) {
  const a = ph(t, s.in, s.inD) * (s.out === undefined ? 1 : 1 - ph(t, s.out, s.outD ?? .2));
  if (a <= 0) return null;
  const n = s.k.length / 3, f = clamp((t * 24 - s.f0) / 2, 0, n - 1), i = Math.min(n - 2, Math.floor(f)), u = f - i;
  const v = (j: number) => lerp(s.k[i * 3 + j], s.k[(i + 1) * 3 + j], u);
  return { x: v(0), y: v(1), r: v(2), a };
}
