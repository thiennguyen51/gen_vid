/* Pictures recoloured to a colour set — a gradient map (duotone): each pixel's place between the source's light and dark
   colours (0 … 1) picks the same place between two target colours; alpha kept. For one-or-two-tone art (waves, a "mo mo"
   texture), so it follows the clip's colour set (_banner THEMES) instead of staying pink.
   A recolour is named by a URL — recolorUrl({ src, from, to }) = "recolor:{…}" — that the scene loaders (stage.tsx)
   understand: a template lists it in `derived` (its draw gets the recoloured picture under that name) and its Dom
   version shows it with useImageUrl. The work is done once per picture + colours (a few ms), then cached. */
import { useEffect, useState } from 'react';

/** from: the source's light / dark colour (the same twice: a one-colour picture, every pixel takes to[0]) · to: the targets */
export type Ramp = { src: string; from: [string, string]; to: [string, string] };
export const RECOLOR = 'recolor:';
export const recolorUrl = (r: Ramp) => RECOLOR + JSON.stringify(r);

const rgb = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const cache = new Map<string, Promise<string>>();

async function make(r: Ramp) {
  const im = new Image(); im.crossOrigin = 'anonymous'; im.src = r.src; await im.decode();
  const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, 0, 0);
  const data = g.getImageData(0, 0, c.width, c.height), px = data.data;
  const L = rgb(r.from[0]), D = rgb(r.from[1]), A = rgb(r.to[0]), B = rgb(r.to[1]);
  const d = [D[0] - L[0], D[1] - L[1], D[2] - L[2]], dd = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
  for (let i = 0; i < px.length; i += 4) {
    // place on the light → dark line (projection), clamped
    const t = dd ? Math.min(1, Math.max(0, ((px[i] - L[0]) * d[0] + (px[i + 1] - L[1]) * d[1] + (px[i + 2] - L[2]) * d[2]) / dd)) : 0;
    px[i] = A[0] + (B[0] - A[0]) * t; px[i + 1] = A[1] + (B[1] - A[1]) * t; px[i + 2] = A[2] + (B[2] - A[2]) * t;
  }
  g.putImageData(data, 0, 0);
  const blob = await new Promise<Blob | null>(res => c.toBlob(res, 'image/png'));
  if (!blob) throw new Error(`Không tô lại được ${r.src}`);
  return URL.createObjectURL(blob);
}

/** a recolour URL → the blob: URL of the recoloured picture (made once); any other URL as it is */
export function resolveImageUrl(url: string): Promise<string> {
  if (!url.startsWith(RECOLOR)) return Promise.resolve(url);
  let p = cache.get(url);
  if (!p) { p = make(JSON.parse(url.slice(RECOLOR.length)) as Ramp); cache.set(url, p); p.catch(() => cache.delete(url)); }
  return p;
}

/** for <img src> / CSS url(): the picture's URL — a recolour's once it is made ('' meanwhile), others at once */
export function useImageUrl(url: string) {
  const [got, setGot] = useState<{ url: string; src: string } | null>(null);
  useEffect(() => {
    if (!url.startsWith(RECOLOR)) return;
    let live = true;
    resolveImageUrl(url).then(src => { if (live) setGot({ url, src }); }).catch(() => {});
    return () => { live = false; };
  }, [url]);
  return !url.startsWith(RECOLOR) ? url : got?.url === url ? got.src : '';
}
