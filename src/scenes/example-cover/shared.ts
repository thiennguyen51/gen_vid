/* Values computed from t, used by both Scene.tsx and canvas.ts (so the two versions cannot drift). */

export const blobs = (t: number) => [
  { x: 1450 + 60 * Math.sin(t * .9), y: 330 + 40 * Math.cos(t * .7), r: 260, color: 'rgba(249,83,150,.35)' },
  { x: 1700 + 50 * Math.cos(t * .6), y: 820 + 60 * Math.sin(t * .8), r: 260, color: 'rgba(165,0,100,.22)' },
];
