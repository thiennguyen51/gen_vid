import type { VideoInfo } from '../types';

export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export function makeVideoEl(url: string) {
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  return v;
}

export function loadVideo(v: HTMLVideoElement) {
  return new Promise<void>((res, rej) => {
    if (v.readyState >= 2) return res();
    v.addEventListener('loadeddata', () => res(), { once: true });
    v.addEventListener('error', rej, { once: true });
  });
}

/** Resolves on 'seeked', or after 2 s if the browser never reports it. */
export function seekTo(v: HTMLVideoElement, t: number) {
  return new Promise<void>(r => {
    const done = () => r();
    v.addEventListener('seeked', done, { once: true });
    v.currentTime = t;
    setTimeout(done, 2000);
  });
}

export function releaseVideo(v: HTMLVideoElement) { v.pause(); v.removeAttribute('src'); v.load(); }

/** RGBA → luma (same weights as the legacy tool, truncated to 0..255). */
export function toGrey(d: Uint8ClampedArray, n: number) {
  const o = new Uint8Array(n);
  for (let i = 0; i < n; i++) o[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11;
  return o;
}

/** Open a video file and read its size / duration. Throws when the browser cannot decode it (e.g. HEVC on Windows). */
export async function probeVideo(url: string, name: string): Promise<VideoInfo> {
  const v = makeVideoEl(url);
  try {
    await loadVideo(v);
    if (!isFinite(v.duration) || !v.videoWidth) throw new Error('unreadable');
    return { url, name, vw: v.videoWidth, vh: v.videoHeight, dur: v.duration };
  } finally { releaseVideo(v); }
}

export const isVideoFile = (f: File) => /^video\//.test(f.type) || /\.(mov|mp4|m4v|webm|hevc)$/i.test(f.name);
