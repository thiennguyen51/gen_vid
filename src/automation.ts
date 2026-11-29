/* Automation API for the MCP server (mcp/server.mjs): the server opens this app in a headless Chrome and calls
   window.studio.* — the same code the UI uses (scene registry, canvas versions, exportClip, the split of a recording).
   From Ask AI (yarn dev) the calls reach the user's own tab instead (bridge at the end), and loadTimeline puts a clip on
   its timeline. Local files reach the page as /__file/<encoded absolute path> (served by the server: a Playwright
   route, or the dev server);
   they are turned into blob: URLs here so <video> can seek them.
   Results too big for one call (MP4, screenshots) are kept in `results` and pulled in base64 chunks. */
import { SCENES, sceneById } from './scenes/_kit/registry';
import { loadSceneResources } from './scenes/_kit/stage';
import { accepts, defaultValues, durationOf, overLimit, parseImages, parseShots, posterOf, type SceneKind, type Values } from './scenes/_kit/types';
import { AUDIO_SPEED, clipDuration, canExportVideo, exportClip, FPS, VOLUME, type AudioItem, type ClipSegment } from './lib/exportVideo';
import library, { topics as libraryTopics } from 'virtual:library';
import { libraryMatches, libraryName } from './components/LibraryPanel';
import { FRAMES, SPEED, clipWideValues, firstFor, fitsFrame, sameSize, sharedOf, type FrameId } from './components/ClipBuilder';
import { detectScenes, wholeVideoUnit } from './lib/detectScenes';
import { refineTaps } from './lib/refineTaps';
import { groupUnits, SPLIT_LEVELS, type SplitLevel } from './lib/groupUnits';
import { clipStep, dropLeadingAuto } from './lib/stepClips';
import { freezeTime, snapThumbs } from './lib/screenshots';
import { probeVideo } from './lib/video';
import { idOf, refOf, studioApp, type AssetLite, type TimelineLoad } from './studioLink';
import { currentTips, openPlace } from './coach';
import { COVER_INPUTS, TEMP_TITLE, stepInputs } from './components/TemplatePreview';
import type { Unit, VideoInfo } from './types';
import { PRESETS } from './presets';

type Progress = (p: number) => void;
const progress = (job?: string): Progress => p => (window as unknown as { __studioProgress?: (j: string, p: number) => void }).__studioProgress?.(job ?? '', p);

/* ---------- local files ---------- */
const localURLs = new Map<string, string>();
async function localize(u: string) {
  if (!u.startsWith('/__file/')) return u;
  let b = localURLs.get(u);
  if (!b) {
    const r = await fetch(u);
    if (!r.ok) throw new Error(`Không đọc được file ${decodeURIComponent(u.slice(8))}`);
    b = URL.createObjectURL(await r.blob()); localURLs.set(u, b);
  }
  return b;
}

/* ---------- templates ---------- */
function sceneOf(id: string) {
  const s = sceneById(id);
  if (!s) throw new Error(`Không có template "${id}". Có: ${SCENES.map(x => x.id).join(', ')}`);
  return s;
}
/** template defaults + the given inputs (fields the template declares), local files resolved; unknown keys reported */
async function valuesOf(id: string, inputs: Values = {}) {
  const s = sceneOf(id), cfg = s.config ?? {}, v = defaultValues(cfg), unknown: string[] = [];
  for (const [k, val] of Object.entries(inputs)) {
    if (!(k in cfg)) { unknown.push(k); continue; }
    { const f = cfg[k], over = f.type === 'text' ? overLimit(f, String(val)) : f.type === 'shots' ? parseShots(String(val)).map((s, i) => { const o = overLimit(f, s.text); return o && `cảnh ${i + 1}: ${o}`; }).filter(Boolean).join('; ') : '';
      if (over) throw new Error(`"${k}" vượt giới hạn chữ của template ${id}: ${over}`); }
    if (!accepts(cfg[k], String(val))) { const f = cfg[k]; throw new Error(`"${k}" chỉ nhận: ${f.type === 'choice' ? f.options.map(o => o.value).join(', ') : f.type === 'number' ? `số từ ${f.min} đến ${f.max}` : ''}`); }
    v[k] = String(val);
  }
  for (const [k, f] of Object.entries(cfg)) {
    if (f.type === 'image' || f.type === 'video') v[k] = await localize(assetUrl(v[k] ?? '', `"${k}"`));
    if (f.type === 'images' || f.type === 'shots') {
      const items = f.type === 'images' ? parseImages(v[k]) : parseShots(v[k]);
      for (const it of items) it.src = await localize(assetUrl(it.src, `"${k}"`));
      v[k] = JSON.stringify(items);
    }
  }
  return { scene: s, values: v, unknown };
}

/* ---------- presets: ready-made timelines by kind of content (src/presets.ts, tab Preset) ---------- */
/** the presets (of a group / frame), read-only: copies of their blocks in the shape open_in_studio / build_clip take, with
    each template's kind — to build from, never to edit (no tool changes a preset) */
function listPresets(group?: string, frame?: FrameId) {
  const list = PRESETS.filter(p => (!group || p.group === group) && (!frame || p.frame === frame));
  return {
    groups: [...new Set(PRESETS.map(p => p.group))],
    presets: list.map(p => ({ id: p.id, group: p.group, title: p.title, description: p.description, frame: p.frame,
      blocks: structuredClone(p.blocks).map(b => ({ ...b, kind: b.kind ?? sceneById(b.template)?.kind })) })),
  };
}

/* ---------- library: the pictures of public/library with their topics (MoMo services, public/library/tags.json) ---------- */
function listLibrary(topic?: string, query?: string, group?: string) {
  if (topic && !libraryTopics.includes(topic)) throw new Error(`Chủ đề "${topic}" không có — dùng: ${libraryTopics.join(', ')}`);
  const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
  const q = query ? fold(query) : '';
  const items = library.filter(it => (!topic || it.tags.includes(topic)) && (!group || it.group === group) &&
    (!q || fold(`${it.group} ${it.file} ${libraryName(it.file)} ${it.tags.join(' ')}`).includes(q)));
  return {
    topics: libraryTopics.map(t => ({ topic: t, count: library.filter(it => it.tags.includes(t)).length })),
    groups: [...new Set(library.map(it => it.group))],
    total: items.length,
    items: items.map(it => ({ path: decodeURI(it.url), name: libraryName(it.file), group: it.group, topics: it.tags, svg: /\.svg$/i.test(it.file) })),
  };
}

/** the Library tab opened for the user, filtered by topic and / or search text (they pick and drag from there) */
function showLibrary(topic?: string, query?: string) {
  if (topic && !libraryTopics.includes(topic)) throw new Error(`Chủ đề "${topic}" không có — dùng: ${libraryTopics.join(', ')}`);
  const f = { topic: topic ?? '', q: query ?? '' }, found = libraryMatches(f);
  openPlace({ library: f });
  return { shown: found.length, ...(topic ? { topic } : {}), ...(query ? { query } : {}), examples: found.slice(0, 6).map(it => libraryName(it.file)) };
}

const DATA_MAX = 400;
function listTemplates() {
  return SCENES.map(s => ({
    id: s.id, title: s.title, kind: s.kind ?? 'khác', width: s.width, height: s.height,
    frame: (Object.keys(FRAMES) as FrameId[]).find(f => sameSize(s, f)) ?? `khác (${s.width}×${s.height})`,
    duration: +durationOf(s, defaultValues(s.config)).toFixed(2), canRender: !!s.draw, isNew: !!s.isNew, beta: !!s.beta, transition: s.leave ?? null, description: s.description ?? '',
  }));
}
function describeTemplate(id: string) {
  const s = sceneOf(id);
  return {
    ...listTemplates().find(x => x.id === id),
    fields: Object.entries(s.config ?? {}).map(([name, f]) => ({
      name, type: f.type, label: f.label, ...(f.shared ? { shared: true } : {}),   // shared: one value for the whole clip (logo, badge, colour set)
      default: (f.default ?? '').length > DATA_MAX ? (f.default ?? '').slice(0, DATA_MAX) + '…' : (f.default ?? ''),
      ...(f.type === 'text' ? { multiline: !!f.multiline, ...(f.maxChars ? { maxChars: f.maxChars } : {}), ...(f.maxLines ? { maxLines: f.maxLines } : {}) } : {}),
      ...(f.type === 'shots' && (f.maxChars || f.maxLines) ? { textLimit: { maxChars: f.maxChars, maxLines: f.maxLines } } : {}),
      ...(f.type === 'number' ? { min: f.min, max: f.max, unit: f.unit } : {}),
      ...(f.type === 'choice' ? { options: f.options.map(o => ({ value: o.value, label: o.label })) } : {}),
      ...(f.type === 'box' || f.type === 'boxes' ? { image: f.image } : {}),
      ...(f.type === 'images' ? { boxes: f.boxes } : {}),
      ...(f.type === 'shots' ? { item: '{ src: đường dẫn ảnh / video, kind: "image" | "video" (bỏ trống = đoán theo đuôi file), text }', textLabel: f.textLabel } : {}),
    })),
  };
}

/* ---------- frames ---------- */
/* ---------- text layout probe (debug: text limits) ----------
   Where the canvas version draws its text: every fillText / strokeText on a frame-sized canvas (the scene's, or a layer
   of the same size) is recorded with its ink box in frame px and its font size on screen. One resource load for several
   input sets; each set is drawn at the given fractions of its duration (+ its poster frame). */
type TextBox = { text: string; x0: number; y0: number; x1: number; y1: number; px: number };
async function textBoxes(id: string, sets: Values[], fracs: number[] = [.4, .55, .7, .85]) {
  const first = await valuesOf(id, sets[0] ?? {}), scene = first.scene;
  if (!scene.draw) throw new Error(`Template "${id}" chưa có bản canvas.`);
  const res = await loadSceneResources(scene, first.values);
  const c = document.createElement('canvas'); c.width = scene.width; c.height = scene.height;
  const ctx = c.getContext('2d')!, P = CanvasRenderingContext2D.prototype, fill = P.fillText, stroke = P.strokeText;
  let cur: TextBox[] = [];
  function rec(this: CanvasRenderingContext2D, text: string, x: number, y: number) {
    const s = String(text);
    if (!s.trim() || this.canvas.width !== scene.width || this.canvas.height !== scene.height || this.globalAlpha < .01) return;
    const m = this.measureText(s), T = this.getTransform();
    const pts = [[x - m.actualBoundingBoxLeft, y - m.actualBoundingBoxAscent], [x + m.actualBoundingBoxRight, y - m.actualBoundingBoxAscent],
      [x - m.actualBoundingBoxLeft, y + m.actualBoundingBoxDescent], [x + m.actualBoundingBoxRight, y + m.actualBoundingBoxDescent]]
      .map(([px, py]) => [T.a * px + T.c * py + T.e, T.b * px + T.d * py + T.f]);
    const size = parseFloat(/([\d.]+)px/.exec(this.font)?.[1] ?? '0') * Math.hypot(T.a, T.b);
    cur.push({ text: s, x0: Math.min(...pts.map(p => p[0])), y0: Math.min(...pts.map(p => p[1])), x1: Math.max(...pts.map(p => p[0])), y1: Math.max(...pts.map(p => p[1])), px: size });
  }
  P.fillText = function (this: CanvasRenderingContext2D, ...a: Parameters<typeof fill>) { rec.call(this, a[0], a[1], a[2]); return fill.apply(this, a); };
  P.strokeText = function (this: CanvasRenderingContext2D, ...a: Parameters<typeof stroke>) { rec.call(this, a[0], a[1], a[2]); return stroke.apply(this, a); };
  const out: { dur: number; frames: { t: number; boxes: TextBox[] }[] }[] = [];
  try {
    for (const inputs of sets) {
      const { values } = await valuesOf(id, inputs), dur = durationOf(scene, values);
      const times = [...fracs.map(f => f * dur), posterOf(scene, values)].map(t => Math.max(0, Math.min(dur, t)));
      const frames = [];
      for (const t of times) {
        cur = [];
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, c.width, c.height);
        ctx.save(); scene.draw(ctx, t, res.images, values, res.videos); ctx.restore();
        frames.push({ t: +t.toFixed(3), boxes: cur });
      }
      out.push({ dur, frames });
    }
  } finally { P.fillText = fill; P.strokeText = stroke; res.release(); }
  return { width: scene.width, height: scene.height, sets: out };
}

async function renderFrames(id: string, inputs: Values, times: (number | 'poster')[], maxSize: number, type: 'png' | 'jpeg') {
  const { scene, values, unknown } = await valuesOf(id, inputs);
  if (!scene.draw) throw new Error(`Template "${id}" chưa có bản canvas, chưa render được.`);
  const dur = durationOf(scene, values), res = await loadSceneResources(scene, values);
  const c = document.createElement('canvas'); c.width = scene.width; c.height = scene.height;
  const ctx = c.getContext('2d')!;
  const k = Math.min(1, maxSize / Math.max(scene.width, scene.height)), o = document.createElement('canvas');
  o.width = Math.round(scene.width * k); o.height = Math.round(scene.height * k);
  const out: { t: number; dataURL: string }[] = [];
  try {
    for (const tt of times) {
      const t = Math.max(0, Math.min(dur, tt === 'poster' ? posterOf(scene, values) : tt));
      for (let tries = 0; tries < 5; tries++) {
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, c.width, c.height);
        ctx.save(); scene.draw(ctx, t, res.images, values, res.videos); ctx.restore();
        const busy = Object.values(res.videos).filter(v => v.seeking);
        if (!busy.length) break;
        await Promise.all(busy.map(v => new Promise(r => v.addEventListener('seeked', r, { once: true }))));
      }
      o.getContext('2d')!.drawImage(c, 0, 0, o.width, o.height);
      out.push({ t, dataURL: o.toDataURL(`image/${type}`, .85) });
    }
  } finally { res.release(); }
  return { duration: dur, width: scene.width, height: scene.height, unknown, frames: out };
}

/* ---------- results pulled by the server ---------- */
const results = new Map<string, Blob>();
let seq = 0;
const keep = (b: Blob) => { const k = `r${++seq}`; results.set(k, b); return k; };
async function pull(key: string, offset: number, len: number) {
  const b = results.get(key);
  if (!b) throw new Error('Kết quả không còn');
  const part = b.slice(offset, offset + len);
  const d = await new Promise<string>(r => { const f = new FileReader(); f.onload = () => r(f.result as string); f.readAsDataURL(part); });
  return d.slice(d.indexOf(',') + 1);
}

/* ---------- assets of the Asset tab ("asset:<id>", studioLink.ts) ---------- */
/** the asset a ref names (null: not a ref), of one of the kinds given */
function assetRef<K extends AssetLite['kind']>(ref: string | undefined, at: string, ...kinds: K[]): Extract<AssetLite, { kind: K }> | null {
  const id = ref ? idOf(ref) : null;
  if (id == null) return null;
  const a = studioApp().assets().find(x => x.id === id);
  if (!a) throw new Error(`${at}: không có asset "${ref}" — xem list_assets`);
  if (!kinds.includes(a.kind as K)) throw new Error(`${at}: ${ref} là ${a.kind}, ở đây chỉ nhận ${kinds.join(' / ')}`);
  return a as Extract<AssetLite, { kind: K }>;
}
/** an input value naming an asset → its URL (a picture, a recording); other values as they are */
const assetUrl = (v: string, at: string) => assetRef(v, at, 'image', 'clip', 'recording')?.url ?? v;
const r2 = (v: number) => +v.toFixed(2);
/** the Asset tab: pictures, audio, recordings with their clips (each "asset:<id>"), and whether the timeline uses them */
/** a picture's shape, as a hint of what it is for (the AI looks at it to be sure) */
const shapeOf = (w: number, h: number) => w / h >= 2 ? 'ngang dài — có thể là huy hiệu / logo dịch vụ'
  : h / w >= 1.6 ? 'dọc — có thể là ảnh chụp màn hình app' : 'vuông / ngang — hợp làm main visual, icon, minh hoạ';
function listAssets() {
  const app = studioApp(), all = app.assets(), tl = app.timeline();
  const used = new Set([...tl.blocks.map(b => b.asset), ...tl.audio.map(a => a.asset)]);
  const ref = (a: AssetLite) => ({ ref: refOf(a.id), name: a.name, ...(used.has(a.id) ? { on_timeline: true } : {}) });
  return {
    images: all.flatMap(a => a.kind === 'image' ? [{ ...ref(a), size: a.w ? `${a.w}×${a.h}` : undefined, ...(a.w ? { shape: shapeOf(a.w, a.h) } : {}), library: a.library || undefined }] : []),
    audio: all.flatMap(a => a.kind === 'audio' ? [{ ...ref(a), duration: r2(a.dur) }] : []),
    recordings: all.flatMap(a => a.kind !== 'recording' ? [] : [{
      ref: refOf(a.id), name: a.name, duration: r2(a.dur),
      clips: a.clips.map(id => all.find(c => c.id === id)).flatMap(c => c?.kind === 'clip' ? [{ ...ref(c), segment: c.n, start: r2(c.start), end: r2(c.end), screens: c.units.length }] : []),
    }]),
  };
}
/** pictures of assets: a clip's screens (freeze frames before each tap), or the picture itself — JPEG ≤ h px tall */
async function assetImages(refs: string[], h: number) {
  const out: { ref: string; screen: number; dataURL: string }[] = [];
  for (const ref of refs) {
    const a = assetRef(ref, ref, 'clip', 'image');
    if (!a) throw new Error(`"${ref}" không phải asset (dạng asset:<id>)`);
    if (a.kind === 'image') out.push({ ref, screen: 1, dataURL: await scaleJPEG(a.url, h) });
    else for (const [j, u] of a.units.entries()) if (u.thumbURL) out.push({ ref, screen: j + 1, dataURL: await scaleJPEG(u.thumbURL, h) });
  }
  return out;
}
/** what to do next on the clip, by priority — the tips of "Bước tiếp theo" (coach.ts), as plain text */
function nextSteps() {
  const tips = currentTips().map((t, i) => ({ order: i + 1, todo: t.text.replace(/\*\*/g, '').replace(/ ?\{play\}/g, ''), ...(t.wait ? { waiting: true } : {}) }));
  return { steps: tips, note: tips.length ? 'Việc đầu tiên là việc nên làm ngay; người dùng có thể đã bỏ qua vài việc (không còn trong danh sách).' : 'Không còn việc nào — clip đã xuất xong.' };
}
/** the timeline: frame, blocks (template, asset, edited inputs), audio, clip-wide inputs */
function getTimeline() {
  const t = studioApp().timeline(), names = new Map(studioApp().assets().map(a => [a.id, a.name]));
  return {
    frame: t.frame, shared_inputs: t.shared,
    blocks: t.blocks.map((b, i) => ({ index: i + 1, kind: b.kind, template: b.template, ...(b.asset ? { asset: refOf(b.asset), asset_name: names.get(b.asset) } : {}),
      inputs: b.inputs, ...(b.speed !== 1 ? { speed: b.speed } : {}), ...(b.transition ? { transition: true } : {}) })),
    audio: t.audio.map(a => ({ asset: refOf(a.asset), name: names.get(a.asset), start: r2(a.start), volume: a.volume, speed: a.speed })),
  };
}

/* ---------- audio track: local files or audio assets ("asset:<id>"), each at its start (missing start → after the previous
   item), volume and speed ---------- */
type AudioIn = { url: string; start?: number; volume?: number; speed?: number };
const audioDur = (url: string) => new Promise<number>((res, rej) => {
  const a = new Audio(); a.preload = 'metadata';
  a.addEventListener('loadedmetadata', () => res(a.duration), { once: true });
  a.addEventListener('error', () => rej(new Error('Không đọc được file audio')), { once: true });
  a.src = url;
});
async function audioTrack(items: AudioIn[] = []): Promise<(AudioItem & { dur: number; asset?: string })[]> {
  const out: (AudioItem & { dur: number; asset?: string })[] = [];
  let cursor = 0;
  for (const it of items) {
    if (it.volume != null && !(it.volume >= VOLUME.min && it.volume <= VOLUME.max)) throw new Error(`audio ${out.length + 1}: volume chỉ nhận ${VOLUME.min} – ${VOLUME.max}`);
    if (it.speed != null && !(it.speed >= AUDIO_SPEED.min && it.speed <= AUDIO_SPEED.max)) throw new Error(`audio ${out.length + 1}: speed chỉ nhận ${AUDIO_SPEED.min} – ${AUDIO_SPEED.max}`);
    const a = assetRef(it.url, `audio ${out.length + 1}`, 'audio');
    const speed = it.speed ?? 1, url = a ? a.url : await localize(it.url), dur = (a ? a.dur : await audioDur(url)) / speed, start = it.start ?? cursor;
    out.push({ url, start, dur, volume: it.volume ?? 1, speed, ...(a ? { asset: a.id } : {}) }); cursor = start + dur;
  }
  return out;
}

/* ---------- video ---------- */
type Segment = { template: string; inputs?: Values; speed?: number; transition?: boolean };
async function segmentsOf(segs: Segment[]): Promise<{ segs: ClipSegment[]; unknown: string[]; size: { w: number; h: number } }> {
  const out: ClipSegment[] = [], unknown: string[] = [];
  // clip-wide fields (logo, colour set…): the first segment that sets one sets it for all
  const wide = clipWideValues(segs.map(g => ({ sceneId: g.template, inputs: g.inputs ?? {} })));
  for (const [i, g] of segs.entries()) {
    const r = await valuesOf(g.template, { ...g.inputs, ...sharedOf(g.template, wide) });
    out.push({ sceneId: g.template, inputs: r.values, speed: g.speed, transition: g.transition });
    unknown.push(...r.unknown.map(k => `đoạn ${i + 1} (${g.template}): ${k}`));
  }
  // every segment the same size — the video's (ngang, doc or vuong)
  const scs = out.map(g => sceneById(g.sceneId)!), sizes = new Set(scs.map(s => `${s.width}×${s.height}`));
  if (sizes.size > 1) throw new Error(`Các đoạn phải cùng khung hình, đang có: ${[...sizes].join(', ')}`);
  const s0 = scs[0];
  return { segs: out, unknown, size: { w: s0.width, h: s0.height } };
}
async function renderVideo(segs: Segment[], job?: string, audio?: AudioIn[]) {
  if (!canExportVideo()) throw new Error('Chrome này không có WebCodecs.');
  const r = await segmentsOf(segs), track = await audioTrack(audio);
  const blob = await exportClip(r.segs, progress(job), undefined, track, r.size);
  return { key: keep(blob), bytes: blob.size, duration: +clipDuration(r.segs).toFixed(2), width: r.size.w, height: r.size.h, fps: FPS, unknown: r.unknown, audio: track.length };
}

/* ---------- recording → steps ---------- */
type Analysis = { info: VideoInfo; units: Unit[]; steps: Unit[][]; level: SplitLevel };
const analyses = new Map<string, Analysis>();
const r3 = (v: number | null | undefined) => v == null ? null : +v.toFixed(3);
const boxOut = (b: Unit['hl']) => b ? { x: r3(b.x), y: r3(b.y), w: r3(b.w), h: r3(b.h) } : null;

async function scaleJPEG(dataURL: string, h: number) {
  const im = new Image(); im.src = dataURL; await im.decode();
  const k = Math.min(1, h / im.height), c = document.createElement('canvas');
  c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
  c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .8);
}

function stepsOf(units: Unit[], level: SplitLevel) {
  return units.length < 2 ? [units] : groupUnits(units, level).map(dropLeadingAuto).map(clipStep);
}
function analysisOut(id: string, a: Analysis) {
  return {
    analysis_id: id,
    video: { name: a.info.name, width: a.info.vw, height: a.info.vh, duration: r3(a.info.dur) },
    level: a.level,
    other_levels: Object.fromEntries((Object.keys(SPLIT_LEVELS) as SplitLevel[]).map(k => [k, stepsOf(a.units, k).length])),
    segments: a.steps.map((g, i) => ({
      segment: i + 1,
      start: r3(g[0].a), end: r3(g[g.length - 1].end),
      screens: g.map(u => ({ start: r3(u.a), freeze: r3(freezeTime(u)), change: r3(u.end), tap_at: r3(u.tp), tap_box: boxOut(u.hl), popup_box: boxOut(u.pop) })),
    })),
  };
}

async function analyze(fileURL: string, name: string, level: SplitLevel, job?: string) {
  const url = await localize(fileURL), onP = progress(job);
  const info = await probeVideo(url, name).catch(() => { throw new Error('Chrome không đọc được video này (video iPhone HEVC: xuất lại dạng H.264 / "Tương thích nhất").'); });
  let units: Unit[];
  try {
    units = await detectScenes(info.url, info.dur, p => onP(Math.min(1, p / 2) * .9));
    if (units.length < 2) units = [wholeVideoUnit(info.dur)];
    else try { await refineTaps(info, units); } catch { /* keep the coarse boxes */ }
  } catch { units = [wholeVideoUnit(info.dur)]; }
  await snapThumbs(info, units);
  onP(1);
  const id = `a${++seq}`, a: Analysis = { info, units, level, steps: stepsOf(units, level) };
  analyses.set(id, a);
  return analysisOut(id, a);
}
function relevel(id: string, level: SplitLevel) {
  const a = analyses.get(id);
  if (!a) throw new Error(`Không còn kết quả phân tích "${id}" — phân tích lại video.`);
  a.level = level; a.steps = stepsOf(a.units, level);
  return analysisOut(id, a);
}
/** screenshot of each step (its screens' freeze frames), JPEG data URLs ≤ h px tall */
async function stepImages(id: string, h: number, only?: number[]) {
  const a = analyses.get(id);
  if (!a) throw new Error(`Không còn kết quả phân tích "${id}".`);
  const out: { segment: number; screen: number; dataURL: string }[] = [];
  for (const [i, g] of a.steps.entries()) {
    if (only?.length && !only.includes(i + 1)) continue;
    for (const [j, u] of g.entries()) if (u.thumbURL) out.push({ segment: i + 1, screen: j + 1, dataURL: await scaleJPEG(u.thumbURL, h) });
  }
  return out;
}

/* ---------- the clip: blocks in a frame + audio track (as "Dựng clip" in the UI) ---------- */
/** one block: a template (or the first of `kind` in the frame), with an optional cut clip / image as its content.
    clip + no template → the full-frame Clip template; image → a step (the image in the phone). */
type BuildBlock = {
  kind?: SceneKind; template?: string;
  clip?: { analysis_id: string; segment: number }; image?: string; asset?: string;
  title?: string; title2?: string; label?: string; inputs?: Values; speed?: number; transition?: boolean;
};
const NO_ASSET: Values = { headline: TEMP_TITLE, headline2: '', video: '', subs: '[]', screens: '[]' };
const tplFor = (kind: SceneKind, f: FrameId) => firstFor(SCENES.filter(sc => sc.kind === kind), f);
/** a block resolved: its template, the clip / image it carries, the inputs the page fills in (`auto`, as the UI does for
    an asset) and the ones given (`given`: title / label → the template's fields, + inputs) */
type Planned = { kind: SceneKind; template: string; clip?: { id: string; a: Analysis; segment: number }; image?: string; asset?: string; auto: Values; given: Values; speed?: number; transition?: boolean };
function planClip(frame: FrameId, blocks: BuildBlock[]) {
  if (!FRAMES[frame]) throw new Error(`Khung "${frame}" không có — dùng ngang, doc hoặc vuong`);
  if (!blocks.length) throw new Error('Cần ít nhất 1 block');
  const rows: Planned[] = [], untitled: number[] = [];
  let n = 0;
  for (const [i, b] of blocks.entries()) {
    const at = `block ${i + 1}`;
    const as = assetRef(b.asset, at, 'clip', 'image');   // a clip / picture of the Asset tab
    if (as && (b.clip || b.image)) throw new Error(`${at}: chỉ một trong asset / clip / image`);
    const kind = b.template ? sceneOf(b.template).kind : b.kind ?? (b.clip || as?.kind === 'clip' ? 'clip' : b.image || as ? 'step' : undefined);
    if (!kind) throw new Error(`${at}: cần template, kind, asset, clip hoặc image`);
    if (as && !(kind === 'step' || (kind === 'clip' && as.kind === 'clip'))) throw new Error(`${at}: ${b.asset} (${as.kind}) chỉ gắn được vào block ${as.kind === 'clip' ? 'clip / step' : 'step'}`);
    const template = b.template ?? tplFor(kind, frame);
    if (!template) throw new Error(`${at}: chưa có template loại "${kind}" cho khung ${FRAMES[frame].label}`);
    const sc = sceneOf(template);
    if (!fitsFrame(sc, frame)) throw new Error(`${at}: template ${template} là ${sc.width}×${sc.height}, không hợp khung ${FRAMES[frame].label}`);
    let g: Unit[] | null = as?.kind === 'clip' ? as.units : null, a: Analysis | undefined;
    const video = as?.kind === 'clip' ? as.url : undefined;
    if (b.clip) {
      a = analyses.get(b.clip.analysis_id);
      if (!a) throw new Error(`${at}: không còn kết quả phân tích "${b.clip.analysis_id}" — phân tích lại video`);
      g = a.steps[b.clip.segment - 1] ?? null;
      if (!g) throw new Error(`${at}: video chỉ có ${a.steps.length} đoạn`);
    }
    const cfg = sc.config ?? {}, titleField = 'title' in cfg ? 'title' : 'headline' in cfg ? 'headline' : null;
    let auto: Values = {};
    const src = video ?? a?.info.url, pic = as?.kind === 'image' ? as.url : b.image;
    if (kind === 'clip') auto = g && src ? { video: src, start: g[0].a.toFixed(3), end: g[g.length - 1].end.toFixed(3) } : {};
    else if (kind === 'step') {
      const label = `Bước ${++n}`;
      auto = g && src ? stepInputs(g, n, src) : pic ? { ...NO_ASSET, label, screens: JSON.stringify([{ src: pic, hl: '', pop: '' }]) } : { ...NO_ASSET, label };
      auto.headline = TEMP_TITLE;
      if (b.title == null) untitled.push(i + 1);
    } else if (kind === 'cover' && 'title' in cfg) auto = { ...COVER_INPUTS };
    const given: Values = {};
    if (b.title != null && titleField) given[titleField] = b.title;
    if (b.title2 != null) given.headline2 = b.title2;
    if (b.label != null) given.label = b.label;
    // keep only the fields the template declares (automatic ones it does not use are not "unknown")
    const own = (v: Values) => Object.fromEntries(Object.entries(v).filter(([k]) => k in cfg));
    if (b.speed != null && !(b.speed >= SPEED.min && b.speed <= SPEED.max)) throw new Error(`${at}: speed chỉ nhận ${SPEED.min} – ${SPEED.max}`);
    rows.push({ kind, template, ...(b.clip && a ? { clip: { id: b.clip.analysis_id, a, segment: b.clip.segment } } : {}), ...(b.image ? { image: b.image } : {}), ...(as ? { asset: as.id } : {}),
      auto: own(auto), given: { ...own(given), ...b.inputs }, speed: b.speed, transition: b.transition });
  }
  return { rows, untitled };
}
async function buildClip(frame: FrameId, blocks: BuildBlock[], audio: AudioIn[] = [], job?: string) {
  const { rows, untitled } = planClip(frame, blocks);
  const segs: Segment[] = rows.map(r => ({ template: r.template, inputs: { ...r.auto, ...r.given }, speed: r.speed, transition: r.transition }));
  const r = await segmentsOf(segs), track = await audioTrack(audio);
  const total = clipDuration(r.segs);
  const F = FRAMES[frame], blob = await exportClip(r.segs, progress(job), undefined, track.filter(t => t.start < total), { w: F.w, h: F.h });
  return {
    key: keep(blob), bytes: blob.size, duration: +total.toFixed(2), width: F.w, height: F.h, fps: FPS,
    blocks: segs.map((g, i) => `${i + 1}. ${g.template}`), untitled, unknown: r.unknown,
    audio: track.map(t => ({ start: +t.start.toFixed(2), end: +Math.min(total, t.start + t.dur).toFixed(2), cut: t.start + t.dur > total, volume: t.volume, speed: t.speed })),
  };
}

/* ---------- the clip onto the Studio's own timeline (Ask AI in the page: the tools run in the user's tab) ---------- */
const fileName = (u: string) => decodeURIComponent(u.startsWith('/__file/') ? u.slice(8) : u).split('/').pop() || 'file';
/** blocks + audio onto the timeline (App, studioLink.ts): replace it, or append (before its end block, if it has one) */
async function loadTimeline(frame: FrameId, blocks: BuildBlock[], audio: AudioIn[] = [], mode: 'replace' | 'append' = 'replace') {
  const app = studioApp();
  if (mode === 'append' && app.timeline().frame !== frame) throw new Error(`Timeline đang là khung ${app.timeline().frame} — nối thêm phải cùng khung`);
  const { rows, untitled } = planClip(frame, blocks), unknown: string[] = [], analysesOut: TimelineLoad['analyses'] = {};
  const out: TimelineLoad['blocks'] = [];
  for (const [i, r] of rows.entries()) {
    // checked as for a render (text limits, choices); local files of the given inputs → blob: URLs
    const v = await valuesOf(r.template, r.given), cfg = sceneOf(r.template).config ?? {};
    unknown.push(...v.unknown.map(k => `block ${i + 1} (${r.template}): ${k}`));
    const inputs = Object.fromEntries(Object.keys(r.given).filter(k => k in cfg).map(k => [k, v.values[k]]));
    if (r.clip) analysesOut[r.clip.id] = { info: r.clip.a.info, units: r.clip.a.units, steps: r.clip.a.steps };
    out.push({ kind: r.kind, template: r.template, inputs, speed: r.speed, transition: r.transition,
      ...(r.asset ? { asset: r.asset } : {}),
      ...(r.clip ? { clip: { analysis: r.clip.id, segment: r.clip.segment } } : {}),
      ...(r.image ? { image: { url: await localize(r.image), name: fileName(r.image) } } : {}) });
  }
  const track = await audioTrack(audio);
  app.load({ frame, mode, blocks: out, analyses: analysesOut,
    audio: track.map((t, i) => ({ ...(t.asset ? { asset: t.asset } : {}), url: t.url, name: fileName(audio[i].url), dur: t.dur * (t.speed ?? 1), start: t.start, volume: t.volume ?? 1, speed: t.speed ?? 1 })) });
  return { mode, blocks: rows.map((r, i) => `${i + 1}. ${r.template}${r.asset ? ` (${refOf(r.asset)})` : ''}`), untitled, unknown, audio: track.map(t => ({ start: +t.start.toFixed(2), end: +(t.start + t.dur).toFixed(2), volume: t.volume, speed: t.speed })) };
}

/** shortcut: [cover] → every segment of a recording (as steps, or full-frame clips) → [end] */
type StepIn = { title?: string; title2?: string; label?: string; template?: string; inputs?: Values };
type Block = { template: string; inputs?: Values };
function tutorial(id: string, steps: StepIn[], cover: Block | null, end: Block | null, stepTemplate: string | null, as: 'step' | 'clip', frame: FrameId, audio: AudioIn[], job?: string) {
  const a = analyses.get(id);
  if (!a) throw new Error(`Không còn kết quả phân tích "${id}" — phân tích lại video.`);
  const blocks: BuildBlock[] = [
    ...(cover ? [{ template: cover.template, inputs: cover.inputs }] : []),
    ...a.steps.map((_, i): BuildBlock => ({
      kind: as, ...(as === 'step' && (steps[i]?.template ?? stepTemplate) ? { template: steps[i]?.template ?? stepTemplate! } : {}),
      clip: { analysis_id: id, segment: i + 1 },
      ...(as === 'step' ? { title: steps[i]?.title, title2: steps[i]?.title2, label: steps[i]?.label } : {}), inputs: steps[i]?.inputs,
    })),
    ...(end ? [{ template: end.template, inputs: end.inputs }] : []),
  ];
  return buildClip(frame, blocks, audio, job);
}

const studio = {
  ready: true,
  listTemplates, describeTemplate, renderFrames, renderVideo, textBoxes, listLibrary, listPresets,
  analyze, relevel, stepImages, buildClip, tutorial, loadTimeline, listAssets, assetImages, getTimeline, nextSteps, showLibrary,
  pull, drop: (key: string) => results.delete(key),
};
(window as unknown as { studio: typeof studio }).studio = studio;
export type Studio = typeof studio;

/* ---------- Ask AI bridge (yarn dev): the MCP server of a prompt calls window.studio of the tab that sent it, through
   the dev server (scripts/ask-claude.ts) and Vite's HMR socket — ack at once, then the result or the error ---------- */
const w = window as unknown as { __momoTab?: string };
/** this tab, for the dev server to reach it (kept across hot updates) */
export const TAB = w.__momoTab ??= Math.random().toString(36).slice(2, 10);
if (import.meta.hot) {
  const hot = import.meta.hot;
  hot.on('momo:call', async (m: { id: string; tab: string; fn: string; args: unknown[] }) => {
    if (m.tab !== TAB) return;
    hot.send('momo:ack', { id: m.id });
    try {
      const fn = (studio as Record<string, unknown>)[m.fn];
      if (typeof fn !== 'function') throw new Error(`Không có lệnh ${m.fn}`);
      hot.send('momo:result', { id: m.id, value: await fn(...m.args) });
    } catch (e) { hot.send('momo:result', { id: m.id, error: String((e as Error)?.message ?? e) }); }
  });
}
