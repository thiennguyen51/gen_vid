/* Screenshots from the video: the freeze frame of every unit (what the highlight sits on — the control is still
   un-pressed there). Thumbnails ≤ 900 px tall for the UI (legacy: snapThumbs), full resolution PNG for export. */
import type { Unit, VideoInfo } from '../types';
import { loadVideo, makeVideoEl, releaseVideo, seekTo } from './video';

export const freezeTime = (u: Unit) => Math.max(u.a, u.b - .06);

/** Sets u.thumbURL on every unit. */
export async function snapThumbs(info: VideoInfo, units: Unit[], maxH = 900) {
  const v = makeVideoEl(info.url); await loadVideo(v);
  const k = Math.min(1, maxH / info.vh), c = document.createElement('canvas');
  c.width = Math.round(info.vw * k); c.height = Math.round(info.vh * k);
  try {
    for (const u of units) {
      await seekTo(v, freezeTime(u));
      c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height);
      u.thumbURL = c.toDataURL('image/jpeg', .8);
    }
  } finally { releaseVideo(v); }
}

/** Full-resolution PNG of each time, in order (one decoder for the whole batch). */
export async function captureFrames(info: VideoInfo, times: number[]): Promise<Blob[]> {
  const v = makeVideoEl(info.url); await loadVideo(v);
  const c = document.createElement('canvas'); c.width = info.vw; c.height = info.vh;
  const g = c.getContext('2d')!, out: Blob[] = [];
  try {
    for (const t of times) {
      await seekTo(v, t);
      g.drawImage(v, 0, 0, c.width, c.height);
      out.push(await new Promise<Blob>((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('toBlob failed')), 'image/png')));
    }
  } finally { releaseVideo(v); }
  return out;
}

export function saveBlob(blob: Blob, filename: string) {
  const a = document.createElement('a'), url = URL.createObjectURL(blob);
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
