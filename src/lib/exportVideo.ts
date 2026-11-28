/* Export the clip (cover → steps → end) as an MP4, in the browser, frame by frame:
   each frame is drawn with the scene's canvas version (waiting for its video seeks to land), encoded to H.264 with
   WebCodecs and muxed by mp4-muxer — no real-time recording, so no dropped frames on a slow machine.
   Audio (optional): the items of the audio track (each at its start time, volume and speed — sped up / slowed down with
   the pitch kept, SoundTouch — LGPL-2.1, so loaded as its own chunk, only when an item is not at ×1; see
   THIRD_PARTY_NOTICES.txt) mixed into one stereo track, cut to the clip
   length with a short fade-out, encoded to AAC (Opus if the browser has no AAC encoder). */
import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { sceneById } from '../scenes/_kit/registry';
import { loadSceneResources } from '../scenes/_kit/stage';
import { withLeave } from '../scenes/_kit/leave';
import { defaultValues, durationOf, type Values } from '../scenes/_kit/types';

/** one block of the clip: a scene template and the inputs passed to it by field name (as in TemplatePreview) */
/** speed: how fast the block's animation plays (×2 = twice as fast, half as long; default 1) · transition: play the
    template's exit (leave) at its end — off by default */
export type ClipSegment = { sceneId: string; inputs: Values; speed?: number; transition?: boolean };

export const FPS = 30;
const BITRATE = 12e6;      // legacy MediaRecorder: 12 Mbps
const KEY_EVERY = FPS * 2;

export const canExportVideo = () => typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';

const valuesOf = (sceneId: string, inputs: Values) => {
  const v = defaultValues(sceneById(sceneId)!.config);
  for (const k of Object.keys(v)) if (k in inputs) v[k] = inputs[k];
  return v;
};

/** frames of a block: its template's length at its speed */
export const segFrames = (g: ClipSegment) => Math.max(1, Math.round(durationOf(sceneById(g.sceneId)!, valuesOf(g.sceneId, g.inputs)) / (g.speed || 1) * FPS));
/** total length (s) of the clip */
export const clipDuration = (segs: ClipSegment[]) => segs.reduce((s, g) => s + segFrames(g) / FPS, 0);

async function pickCodec(width: number, height: number) {
  // H.264 High / Main / Baseline, level 4.0 (1920×1080 @ 30)
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) {
    const config: VideoEncoderConfig = { codec, width, height, bitrate: BITRATE, framerate: FPS };
    if ((await VideoEncoder.isConfigSupported(config)).supported) return config;
  }
  throw new Error('Trình duyệt không mã hoá được H.264 — dùng Chrome hoặc Edge bản mới.');
}

/* ---------- audio ---------- */
const SR = 48000, FADE = .8;
/** volume of an audio item: 0 (muted) … 1 (as recorded) … 2 (twice as loud) */
export const VOLUME = { min: 0, max: 2 };
export const clampVolume = (v: number) => Math.round(Math.min(VOLUME.max, Math.max(VOLUME.min, v)) * 100) / 100;
/** speed of an audio item: ×0.5 (twice as long) … ×2 (half as long), the pitch kept */
export const AUDIO_SPEED = { min: .5, max: 2 };
export const clampAudioSpeed = (v: number) => Math.round(Math.min(AUDIO_SPEED.max, Math.max(AUDIO_SPEED.min, v)) * 100) / 100;
/** one item of the audio track: a file placed at `start` s of the clip, at `volume` and `speed` (default 1) —
    on the clip it lasts its file's length / speed */
export type AudioItem = { url: string; start: number; volume?: number; speed?: number };

/** `buf` played `speed` times faster with the same pitch (WSOLA of SoundTouch), as a new buffer of ctx */
async function stretch(ctx: BaseAudioContext, buf: AudioBuffer, speed: number): Promise<AudioBuffer> {
  const { SimpleFilter, SoundTouch } = await import('soundtouchjs');
  const L = buf.getChannelData(0), R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L, n = L.length;
  const st = new SoundTouch(); st.tempo = speed;
  const filter = new SimpleFilter({
    extract(target, frames, pos) {   // past the end: silence (the pipe keeps a tail back until it is pushed through)
      for (let i = 0; i < frames; i++) { const k = pos + i; target[i * 2] = k < n ? L[k] : 0; target[i * 2 + 1] = k < n ? R[k] : 0; }
      return Math.max(0, Math.min(frames, n + SR / 2 - pos));
    },
  }, st);
  const len = Math.ceil(n / speed), out = ctx.createBuffer(2, len, buf.sampleRate), oL = out.getChannelData(0), oR = out.getChannelData(1);
  const chunk = new Float32Array(4096 * 2);
  for (let at = 0; at < len;) {
    const got = filter.extract(chunk, Math.min(4096, len - at));
    if (!got) break;
    for (let i = 0; i < got; i++) { oL[at + i] = chunk[i * 2]; oR[at + i] = chunk[i * 2 + 1]; }
    at += got;
  }
  return out;
}
type Audio = { buf: AudioBuffer; channels: number; config: AudioEncoderConfig; codec: 'aac' | 'opus' };
async function prepareAudio(items: AudioItem[], seconds: number): Promise<Audio> {
  const len = Math.max(1, Math.round(seconds * SR)), mix = new OfflineAudioContext(2, len, SR);
  for (const it of items) {
    const data = await (await fetch(it.url)).arrayBuffer();
    const src = mix.createBufferSource();
    const raw = await mix.decodeAudioData(data), speed = clampAudioSpeed(it.speed ?? 1);   // resampled to 48 kHz
    src.buffer = speed === 1 ? raw : await stretch(mix, raw, speed);
    const gain = mix.createGain(); gain.gain.value = clampVolume(it.volume ?? 1);
    src.connect(gain).connect(mix.destination);
    if (it.start < 0) src.start(0, -it.start); else src.start(it.start);
  }
  const buf = await mix.startRendering(), channels = 2;
  for (const [codec, c] of [['aac', 'mp4a.40.2'], ['opus', 'opus']] as const) {
    const config: AudioEncoderConfig = { codec: c, sampleRate: SR, numberOfChannels: channels, bitrate: 160_000 };
    if (typeof AudioEncoder !== 'undefined' && (await AudioEncoder.isConfigSupported(config)).supported) return { buf, channels, config, codec };
  }
  throw new Error('Trình duyệt không mã hoá được audio (AAC / Opus).');
}
async function encodeAudio(a: Audio, seconds: number, add: (c: EncodedAudioChunk, m?: EncodedAudioChunkMetadata) => void) {
  let failed: Error | null = null;
  const enc = new AudioEncoder({ output: (c, m) => add(c, m), error: e => { failed = e as Error; } });
  enc.configure(a.config);
  const total = Math.min(a.buf.length, Math.round(seconds * SR)), fadeFrom = total - FADE * SR, CH = 4800;
  const src = Array.from({ length: a.channels }, (_, c) => a.buf.getChannelData(c));
  for (let off = 0; off < total; off += CH) {
    const n = Math.min(CH, total - off), data = new Float32Array(n * a.channels);
    for (let c = 0; c < a.channels; c++) for (let i = 0; i < n; i++) {
      const k = off + i;
      data[c * n + i] = src[c][k] * (k > fadeFrom ? Math.max(0, (total - k) / (FADE * SR)) : 1);
    }
    const ad = new AudioData({ format: 'f32-planar', sampleRate: SR, numberOfFrames: n, numberOfChannels: a.channels, timestamp: Math.round(off * 1e6 / SR), data });
    enc.encode(ad); ad.close();
    if (failed) throw failed;
  }
  await enc.flush(); enc.close();
  if (failed) throw failed;
}

/** onP: 0..1 over all frames. signal: stop early (throws AbortError). audio: the audio track (cut to the clip).
    size: the video's frame (default: the first block's size); a block of another size (a square template) is drawn
    centred in it, as large as fits, black around (letterbox). */
export async function exportClip(segs: ClipSegment[], onP?: (p: number) => void, signal?: AbortSignal, audio?: AudioItem[], size?: { w: number; h: number }): Promise<Blob> {
  if (!canExportVideo()) throw new Error('Trình duyệt chưa hỗ trợ xuất video (WebCodecs) — dùng Chrome hoặc Edge bản mới.');
  const scenes = segs.map(g => sceneById(g.sceneId));
  if (!segs.length || scenes.some(s => !s?.draw)) throw new Error('Có template chưa có bản canvas, chưa xuất được.');
  const width = size?.w ?? scenes[0]!.width, height = size?.h ?? scenes[0]!.height;
  const config = await pickCodec(width, height);

  const mixed = audio?.length ? await prepareAudio(audio, clipDuration(segs)) : null;
  const muxer = new Muxer({
    target: new ArrayBufferTarget(), video: { codec: 'avc', width, height, frameRate: FPS }, fastStart: 'in-memory',
    ...(mixed ? { audio: { codec: mixed.codec, numberOfChannels: mixed.channels, sampleRate: SR } } : {}),
  });
  let failed: Error | null = null;
  const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: e => { failed = e as Error; } });
  enc.configure(config);

  const c = document.createElement('canvas'); c.width = width; c.height = height;
  const ctx = c.getContext('2d')!;
  const total = Math.round(clipDuration(segs) * FPS);
  let n = 0;
  try {
    for (let s = 0; s < segs.length; s++) {
      const scene = scenes[s]!, values = withLeave(valuesOf(segs[s].sceneId, segs[s].inputs), !!segs[s].transition);
      const res = await loadSceneResources(scene, values);
      try {
        const frames = segFrames(segs[s]), speed = segs[s].speed || 1, natural = durationOf(scene, values);
        // another size: drawn on its own canvas, then contained in the frame
        const own = scene.width === width && scene.height === height ? null : Object.assign(document.createElement('canvas'), { width: scene.width, height: scene.height });
        const g = own ? own.getContext('2d')! : ctx, k = Math.min(width / scene.width, height / scene.height);
        const paint = (t: number) => {
          g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.filter = 'none'; g.globalCompositeOperation = 'source-over';
          g.clearRect(0, 0, scene.width, scene.height);
          g.save(); scene.draw!(g, t, res.images, values, res.videos); g.restore();
          if (own) {
            ctx.fillStyle = '#000'; ctx.fillRect(0, 0, width, height);
            ctx.drawImage(own, (width - scene.width * k) / 2, (height - scene.height * k) / 2, scene.width * k, scene.height * k);
          }
        };
        for (let f = 0; f < frames; f++) {
          if (signal?.aborted) throw new DOMException('Đã dừng', 'AbortError');
          if (failed) throw failed;
          const t = Math.min(natural, f / FPS * speed);   // the template's own time
          // a draw asks its <video> to seek; the frame is right once the seek has landed → draw again
          for (let tries = 0; tries < 5; tries++) {
            paint(t);
            const busy = Object.values(res.videos).filter(v => v.seeking);
            if (!busy.length) break;
            await Promise.all(busy.map(v => new Promise(r => v.addEventListener('seeked', r, { once: true }))));
          }
          const frame = new VideoFrame(c, { timestamp: Math.round(n * 1e6 / FPS), duration: Math.round(1e6 / FPS) });
          enc.encode(frame, { keyFrame: n % KEY_EVERY === 0 });
          frame.close();
          n++;
          if (enc.encodeQueueSize > 8) await new Promise<void>(r => enc.addEventListener('dequeue', () => r(), { once: true }));
          if (n % 5 === 0) { onP?.(n / total); await new Promise(r => setTimeout(r)); }   // let the page repaint the progress
        }
      } finally { res.release(); }
    }
    await enc.flush();
    if (failed) throw failed;
    if (mixed) await encodeAudio(mixed, n / FPS, (c, m) => muxer.addAudioChunk(c, m));
    muxer.finalize();
    onP?.(1);
    return new Blob([muxer.target.buffer], { type: 'video/mp4' });
  } finally {
    if (enc.state !== 'closed') enc.close();
  }
}
