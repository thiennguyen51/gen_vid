import { useMemo, useRef, useState } from 'react';
import type { Asset, AudioAsset, Box, ClipAsset, ImageAsset, Unit, VideoInfo, VideoSource } from './types';
import { clamp, isVideoFile, probeVideo } from './lib/video';
import { detectScenes, wholeVideoUnit } from './lib/detectScenes';
import { refineTaps } from './lib/refineTaps';
import { groupUnits, SPLIT_LEVELS, type SplitLevel } from './lib/groupUnits';
import { clipStep, dropLeadingAuto } from './lib/stepClips';
import { durationOf, overLimit, type SceneKind, type TextLimit, type Values } from './scenes/_kit/types';
import { captureFrames, freezeTime, saveBlob, snapThumbs } from './lib/screenshots';
import { HighlightEditor } from './components/HighlightEditor';
import { ScreenFigure } from './components/ScreenFigure';
import { StepClip } from './components/StepClip';
import { ASSET_MIME, ClipBuilder, FRAMES, FRAME_ORDER, firstFor, fitsFrame, sameSize, type AssetRef, type AudioClip, type ClipBlock, type FrameId } from './components/ClipBuilder';
import { autoInputs, clipSpan } from './lib/blockInputs';
import { sceneById, scenesOfKind } from './scenes/_kit/registry';
import { variantIn } from './scenes/_kit/families';
import { groupOf } from './scenes/_kit/groups';
import { IMAGE_MIME } from './scenes/_kit/ConfigPanel';
import { LIB_ID, libraryName } from './components/LibraryPanel';
import { askDraft, beatTemplates, buildPlan, libraryFor, PLACEHOLDER_SCREEN, presetDraft, refitSpeeds, scenarioFitsAll, type Draft, type Plan } from './lib/aiPlan';
import { StyleContext, styleLabel, type ClipStyle } from './lib/visualStyle';
import { BUMPER_MAX, scenarioById, type Purpose } from './lib/scenarios';
import { autoValues } from './components/TemplateInputs';
import { valuesOf } from './components/clipStage';
import { aiFrameIssue, EMPTY_NEED, missing, NeedForm, nextSpot, pickPreset, primaryFrame, sampleOnly, styleOf, type Need, type NeedSpot } from './components/NeedForm';
import { PresetGallery } from './components/PresetGallery';
import { Mascot } from './components/Mascot';
import { RenderStep } from './components/RenderStep';

const fmtT = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const slug = (s: string) => s.replace(/\.[^.]+$/, '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'clip';
const shotName = (base: string, i: number, j: number) => `${base}_doan-${String(i + 1).padStart(2, '0')}_man-${j + 1}.png`;
const isImage = (f: File) => /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|avif)$/i.test(f.name);
const isAudio = (f: File) => /^audio\//.test(f.type) || /\.(mp3|m4a|aac|wav|ogg|flac)$/i.test(f.name);
/** asset list → timeline (ClipBuilder reads it on drop) */
const dragAsset = (kind: Asset['kind'], id: string, url?: string) => ({
  draggable: true,
  onDragStart: (e: React.DragEvent) => {
    e.dataTransfer.setData(ASSET_MIME, `${kind}|${id}`); e.dataTransfer.effectAllowed = 'copy';
    if (url) e.dataTransfer.setData(IMAGE_MIME, url);   // a picture also fits an image input of the Stock tab
  },
});

/** a block of the clip as the user set it: template + (step) the clip / image asset it takes · beat: the templates of the
    preset beat it plays (another frame takes its template there when its own has no family version) */
type BlockSpec = { key: string; kind: SceneKind; sceneId: string; asset: string | null; speed?: number; transition?: boolean; beat?: string[] };
type AudioSpec = { key: string; asset: string; start: number; volume?: number; speed?: number };
/** what the AI put in a block: its template, its asset, its inputs — the block / a field keeps the AI tag while it still holds them */
type AiFill = { sceneId: string; asset: string | null; values: Values };
/** need form → detail panel (the clip in the main frame) → every frame + export */
type Step = 'need' | 'edit' | 'render';
const STAGE = { prepare: 'đọc asset', write: 'viết nội dung', fix: 'rút gọn chữ cho vừa' } as const;
/** what the guide says next to each field of step 1 */
const FIELD_TIP: Record<NeedSpot, string> = {
  product: 'Chào bạn! Video này nói về sản phẩm nào?',
  purpose: 'Video này để làm gì: hướng dẫn sử dụng, quảng cáo, thông tin sản phẩm hay truyền thông nội bộ?',
  mode: 'Bạn muốn AI tự chọn đường dây, hay tự chọn một preset có sẵn?',
  preset: 'Chọn một đường dây bên phải nhé — bấm vào thẻ để chọn.',
  description: 'Mô tả ngắn nội dung bạn muốn nói — AI dựa vào đây để viết chữ cho từng cảnh.',
  duration: 'Video dài bao lâu?',
  frames: 'Chọn kích thước — chọn nhiều cũng được, mình chỉnh trên khung chính (Ngang → Vuông → Dọc) trước, cuối cùng xuất đủ các khung.',
  files: '', submit: '',
};
/** step 1, a preset with no description: the guide at the description field (it is optional there) */
const SAMPLE_TIP = 'Có mô tả thì AI viết chữ theo nội dung của bạn, để trống thì dùng chữ mẫu có sẵn của preset.';
const HELLO = 'AI đã suggest flow video phù hợp nhất với bạn. Muốn sửa scene nào, click vào scene đó nhé.';
/** the greeting of a preset built with its sample texts (no AI) */
const HELLO_SAMPLE = 'Đã dựng đường dây với chữ, hình mẫu của preset. Click vào scene để sửa chữ, thay hình nhé.';
let seq = 0;
/** what a field is for, across templates that name it differently: a swap carries a value from one to the other */
const ROLES: [string, RegExp][] = [
  ['title', /^(headline|title|text)$/], ['sub', /^(sub|subline)$/], ['chip', /^(chip|kicker)$/], ['cta', /^(cta)$/],
  ['picture', /^(visual|mv|kv|art|footage|image|illu|photo|still|icon)$/],
];
/** small fixed marks of a template (badge, logo, QR…): never the scene's picture */
const MARK_FIELD = /badge|logo|qr|camp|fill/i;
/** edits of a block whose template changes from `from` to `to`: each value the block set (by the AI or the user) on a
    field of `from` goes to the field of `to` with the same role, when `to` has no value of its own for it there.
    null: nothing to carry. */
function carryOver(from: string, to: string, e: Values): Values | null {
  const a = sceneById(from)?.config ?? {}, b = sceneById(to)?.config ?? {}, out = { ...e };
  const role = (k: string, t: string) => t === 'text' || t === 'image' ? ROLES.find(([r, re]) => re.test(k) && (r === 'picture') === (t === 'image') && !(t === 'image' && MARK_FIELD.test(k)))?.[0] : undefined;
  let moved = false;
  for (const [r] of ROLES) {
    const src = Object.keys(a).find(k => role(k, a[k].type) === r && !!e[k]);
    const dst = Object.keys(b).find(k => role(k, b[k].type) === r);
    if (!src || !dst || dst === src || dst in e) continue;
    // highlight marks differ between templates ("…" chips, *…* colour): keep only the ones the new field uses
    let v = e[src];
    if (b[dst].type === 'text') { const eg = b[dst].default ?? ''; for (const ch of ['"', '*', '[', ']']) if (!eg.includes(ch)) v = v.split(ch).join(''); }
    out[dst] = v; moved = true;
  }
  return moved ? out : null;
}
/** the first template of a kind in a frame (exactly its size — never a square one) */
const tplFor = (kind: SceneKind, f: FrameId) => firstFor(scenesOfKind(kind), f);
/** the first template of the scene's group (same kind) in a frame */
const groupFor = (id: string, kind: SceneKind, f: FrameId) => {
  const g = groupOf(sceneById(id));
  return g ? firstFor(scenesOfKind(kind).filter(sc => groupOf(sc) === g), f) : null;
};
/** the asset a block holds is used by a block of this kind: a clip block plays a cut clip, a step block shows a clip or a
    picture; other kinds take none (the block keeps it — swapping back to such a template uses it again) */
const kindUses = (kind: SceneKind, a: Asset | undefined) => !!a && (kind === 'clip' ? a.kind === 'clip' : kind === 'step' ? a.kind !== 'audio' : false);
/** an AI build with few Library pictures for its topic in its style, or pictures left on their placeholder: the guide
    says so (Stock tab) */
const THIN_LIBRARY = 3;
function libraryTip(product: string, d: Draft, placeholders: number) {
  const n = libraryFor(product, d.style).length, ph = placeholders ? `${placeholders} hình đang là placeholder` : '';
  if (n >= THIN_LIBRARY) return ph ? `${ph} — có thể tải thêm hình ở tab Stock.` : '';
  return `Library chỉ có ${n} hình${d.style ? ` ${styleLabel(d.style)}` : ''} cho chủ đề ${product}${ph ? ` (${ph})` : ''} — có thể tải thêm hình ở tab Stock.`;
}
/** the guide, when a template swap leaves a block's asset unused */
const ASSET_TIP = 'Scene này có video / ảnh màn hình nhưng template mới không dùng — đổi lại template cũ là có lại nhé.';
/** a block's template in a frame: kept when it is the frame's size; else the same design there (its family,
    families.ts), else the first template of its preset beat there, else kept when it plays there (square, letterboxed),
    else the first of its group, then of its kind (none → kept, flagged and skipped) */
const sceneIn = (b: { sceneId: string; kind: SceneKind; beat?: string[] }, f: FrameId) => {
  const sc = sceneById(b.sceneId);
  if (sameSize(sc, f)) return b.sceneId;
  const beat = b.beat ? beatTemplates(b.beat, f).find(id => sceneById(id)?.kind === b.kind) : undefined;
  return variantIn(b.sceneId, FRAMES[f]) ?? beat ?? (fitsFrame(sc, f) ? b.sceneId : null) ?? groupFor(b.sceneId, b.kind, f) ?? tplFor(b.kind, f) ?? b.sceneId;
};
const newBlock = (kind: SceneKind, f: FrameId, asset: string | null = null, sceneId?: string): BlockSpec | null => {
  const id = sceneId ?? tplFor(kind, f);
  return id ? { key: `b${++seq}`, kind, sceneId: id, asset } : null;
};

/** the recording being split: read → choose how to cut (review) → its clips go into the assets */
type Split = { source: string; video: VideoInfo; units: Unit[]; level: SplitLevel; phase: 'reading' | 'review'; progress: number; again: boolean };

function loadImage(f: File): Promise<ImageAsset> {
  const url = URL.createObjectURL(f), im = new Image();
  im.src = url;
  return im.decode().then(() => ({ kind: 'image' as const, id: `i${++seq}`, url, name: f.name, w: im.naturalWidth, h: im.naturalHeight }))
    .catch(e => { URL.revokeObjectURL(url); throw e; });
}
function loadAudio(f: File): Promise<AudioAsset> {
  const url = URL.createObjectURL(f), a = new Audio();
  a.preload = 'metadata'; a.src = url;
  return new Promise((res, rej) => {
    a.addEventListener('loadedmetadata', () => res({ kind: 'audio', id: `m${++seq}`, url, name: f.name, dur: a.duration }), { once: true });
    a.addEventListener('error', () => { URL.revokeObjectURL(url); rej(new Error(f.name)); }, { once: true });
  });
}

export default function App() {
  const [sources, setSources] = useState<VideoSource[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [split, setSplit] = useState<Split | null>(null);
  const queue = useRef<File[]>([]), busy = useRef(false);
  const [queued, setQueued] = useState(0);
  const [editing, setEditing] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  /** clip asset opened in the Asset tab (player + screenshots) */
  const [opened, setOpened] = useState<string | null>(null);
  // the clip: blocks the user puts together (a step block may take one clip / image asset) + the audio track
  const [specs, setSpecs] = useState<BlockSpec[]>([]);     // starts empty: cover / end / steps are all optional
  const [track, setTrack] = useState<AudioSpec[]>([]);
  const [frame, setFrame] = useState<FrameId>('ngang');
  /** another frame: each block takes its template there (sceneIn: its family's version — end ↔ end-doc, banner-ngang ↔
      banner-doc ↔ banner-vuong… —, else its beat's, group's, kind's first).
      Not an edit: the AI's template moves along, so its blocks keep the AI tag. */
  function changeFrame(f: FrameId) {
    setFrame(f);
    setSpecs(list => list.map(b => ({ ...b, sceneId: sceneIn(b, f) })));
    setAiFill(m => Object.fromEntries(Object.entries(m).map(([k, x]) => {
      const b = specs.find(y => y.key === k);
      return [k, b && b.sceneId === x.sceneId ? { ...x, sceneId: sceneIn(b, f) } : x];
    })));
  }
  // template inputs changed by the user, per block key, over the automatic ones
  const [edits, setEdits] = useState<Record<string, Values>>({});
  // clip-wide inputs (logo, colour set…): one value for every block
  const [shared, setShared] = useState<Values>({});
  // the flow: the step shown, what the clip is about (the need form)
  const [step, setStep] = useState<Step>('need');
  const [need, setNeed] = useState<Need>(EMPTY_NEED);
  /** what the AI was last asked with, and its answer (re-used when only the duration / frames change) */
  const asked = useRef<{ need: Need; draft: Draft } | null>(null);
  const [busyAI, setBusyAI] = useState(false), [stage, setStage] = useState(''), [aiErr, setAiErr] = useState('');
  const abort = useRef<AbortController | null>(null);
  // what the AI put in each block it made (by block key), the colour set it chose
  const [aiFill, setAiFill] = useState<Record<string, AiFill>>({});
  const [aiTheme, setAiTheme] = useState<string | null>(null);
  /** the clip's visual style (Library filter, Template tab chip) */
  const [clipStyle, setClipStyle] = useState<ClipStyle>({ style: null, by: null });
  /** the guide's note on the Library after an AI build (thin topic × style, placeholders left) */
  const [libTip, setLibTip] = useState('');
  /** the guide's messages the user closed (✕) or got past — the next one shows */
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const dismiss = (m: string) => setSeen(s => s.has(m) ? s : new Set(s).add(m));
  /** a template swap left a block's asset unused (ASSET_TIP shows again, even if closed before) */
  const [assetTip, setAssetTip] = useState(false);
  /** the block selected in the studio (the guide follows it) */
  const [selKey, setSelKey] = useState<string | null>(null);

  const groups = useMemo(() => split ? groupUnits(split.units, split.level).map(dropLeadingAuto) : [], [split?.units, split?.level]);
  const counts = useMemo(() => split ? (Object.keys(SPLIT_LEVELS) as SplitLevel[]).map(k => [k, groupUnits(split.units, k).length] as const) : [], [split?.units]);

  /* ---------- adding files ---------- */
  async function handleFiles(list: FileList | File[] | null) {
    if (!list) return;
    const skipped: string[] = [];
    for (const f of [...list]) {
      if (isVideoFile(f)) queue.current.push(f);
      else if (isImage(f)) await loadImage(f).then(a => setAssets(x => [...x, a])).catch(() => skipped.push(f.name));
      else if (isAudio(f)) await loadAudio(f).then(a => setAssets(x => [...x, a])).catch(() => skipped.push(f.name));
      else skipped.push(f.name);
    }
    setNotice(skipped.length ? `Không dùng được: ${skipped.join(', ')} — nhận video quay màn hình, hình ảnh, audio.` : '');
    setQueued(queue.current.length);
    if (!busy.current) nextVideo();
  }

  /** split the next recording of the queue */
  async function nextVideo() {
    const f = queue.current.shift(); setQueued(queue.current.length);
    if (!f) { busy.current = false; return; }
    busy.current = true;
    const url = URL.createObjectURL(f);
    let info: VideoInfo;
    try { info = await probeVideo(url, f.name); }
    catch {
      URL.revokeObjectURL(url);
      setNotice(`Chưa đọc được video "${f.name}". Video quay màn hình iPhone thường ở định dạng HEVC: mở tool bằng Safari hoặc Chrome trên máy Mac, hoặc trên iPhone chọn Cài đặt → Camera → Định dạng → Tương thích nhất rồi quay lại.`);
      return nextVideo();
    }
    const source = `v${++seq}`;
    setSplit({ source, video: info, units: [], level: 'mid', phase: 'reading', progress: 0, again: false });
    try {
      const us = await detectScenes(info.url, info.dur, p => setSplit(s => s && { ...s, progress: clamp(p / 2) }));
      if (us.length < 2) { setNotice(`"${f.name}": không thấy chỗ chuyển màn hình nào — giữ cả video thành 1 đoạn.`); return keepWhole(source, info, us); }
      try { await refineTaps(info, us); } catch { /* keep the coarse boxes */ }
      await snapThumbs(info, us);
      setSplit(s => s && { ...s, units: us, phase: 'review' });
    } catch {
      setNotice(`"${f.name}": không đọc được video — giữ cả video thành 1 đoạn.`);
      return keepWhole(source, info, []);
    }
  }

  /** the clips of a recording go into the assets. A new cut of the same recording replaces its clips; ids stay
      `<source>:<n>`, so the blocks keep "Đoạn n". */
  function commit(source: string, video: VideoInfo, units: Unit[], clips: Unit[][]) {
    setSources(s => [...s.filter(x => x.id !== source), { id: source, video, units }]);
    setAssets(a => {
      const fresh: ClipAsset[] = clips.map((g, i) => ({ kind: 'clip', id: `${source}:${i + 1}`, source, n: i + 1, units: g }));
      const at = a.findIndex(x => x.kind === 'clip' && x.source === source);
      const rest = a.filter(x => !(x.kind === 'clip' && x.source === source));
      const pos = at < 0 ? rest.filter(x => x.kind === 'clip').length : at;
      return [...rest.slice(0, pos), ...fresh, ...rest.slice(pos)];
    });
    setSplit(null); setEditing(null);
    busy.current = false; nextVideo();
  }
  async function keepWhole(source: string, video: VideoInfo, units: Unit[]) {
    const one = [wholeVideoUnit(video.dur)];
    await snapThumbs(video, one).catch(() => {});
    commit(source, video, units.length ? units : one, [one]);
  }
  function confirmSplit() {
    if (!split) return;
    commit(split.source, split.video, split.units, groups.map(g => clipStep(g).map(u => ({ ...u, hlAuto: !!u.hl && !u.hlUser }))));
  }
  function cancelSplit() {
    if (!split) return;
    if (!split.again) URL.revokeObjectURL(split.video.url);
    setSplit(null); setEditing(null); busy.current = false; nextVideo();
  }
  function reSplit(src: VideoSource) {
    if (busy.current) { setNotice('Đang tách một video khác — chờ xong rồi chọn lại.'); return; }
    busy.current = true;
    setSplit({ source: src.id, video: src.video, units: src.units, level: 'mid', phase: 'review', progress: 1, again: true });
  }
  const updateUnit = (i: number, hl: Box | null) =>
    setSplit(s => s && { ...s, units: s.units.map((u, k) => k === i ? { ...u, hl, hlUser: true, hlAuto: false } : u) });
  const removeUnit = (i: number) => setSplit(s => s && s.units.length > 1 ? { ...s, units: s.units.filter((_, k) => k !== i) } : s);

  /* ---------- removing assets (blocks that used them fall back to text only; audio items go) ---------- */
  function removeAsset(id: string) {
    const a = assets.find(x => x.id === id); if (!a) return;
    const left = assets.filter(x => x.id !== id);
    setAssets(left);
    setTrack(tr => tr.filter(x => x.asset !== id));
    if (a.kind !== 'clip') { if (a.url.startsWith('blob:')) URL.revokeObjectURL(a.url); }   // a Library picture is not a blob
    else if (!left.some(x => x.kind === 'clip' && x.source === a.source)) dropSource(a.source);
  }
  function dropSource(id: string) {
    const s = sources.find(x => x.id === id); if (!s) return;
    setSources(list => list.filter(x => x.id !== id));
    setAssets(list => list.filter(x => !(x.kind === 'clip' && x.source === id)));
    URL.revokeObjectURL(s.video.url);
  }

  /* ---------- downloads ---------- */
  async function saveShots(video: VideoInfo, list: { u: Unit; name: string }[]) {
    if (saving) return;
    setSaving(true);
    try {
      const blobs = await captureFrames(video, list.map(x => freezeTime(x.u)));
      blobs.forEach((b, k) => saveBlob(b, list[k].name));
    } catch { setNotice('Không chụp được ảnh từ video, thử lại nhé.'); }
    finally { setSaving(false); }
  }
  function saveJSON(src: VideoSource, clips: ClipAsset[]) {
    const base = slug(src.video.name);
    const data = {
      video: { name: src.video.name, width: src.video.vw, height: src.video.vh, duration: src.video.dur },
      segments: clips.map((c, i) => ({
        segment: c.n, ...clipSpan(c.units),
        screens: c.units.map(({ thumbURL: _t, ...u }, j) => ({ ...u, freeze: freezeTime(u), screenshot: shotName(base, i, j) })),
      })),
    };
    saveBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `${base}_assets.json`);
  }

  /* ---------- the clip ---------- */
  const srcOf = (id: string) => sources.find(s => s.id === id);
  const clips = assets.filter((a): a is ClipAsset => a.kind === 'clip');
  /** a screen recording was cut (AI: the scenarios made for one count) */
  const hasVideo = clips.length > 0;
  /** a cut clip dropped / added to the clip: a "clip" block (full-frame video), else a step block */
  const clipKind: SceneKind = tplFor('clip', frame) ? 'clip' : 'step';
  const images = assets.filter((a): a is ImageAsset => a.kind === 'image');
  const audios = assets.filter((a): a is AudioAsset => a.kind === 'audio');
  const clipLabel = (c: ClipAsset) => `Đoạn ${c.n}` + (sources.length > 1 ? ` · ${srcOf(c.source)?.video.name ?? ''}` : '') +
    ` · ${fmtT(clipSpan(c.units).a)}–${fmtT(clipSpan(c.units).b)}`;

  /** the blocks of the timeline: each spec with its label and the inputs its asset gives it */
  const blocksOf = (specs: BlockSpec[], assets: Asset[]): ClipBlock[] => {
    let n = 0, m = 0, c = 0;
    return specs.map(b => {
      const a = assets.find(x => x.id === b.asset), src = a?.kind === 'clip' ? srcOf(a.source) : undefined;
      const label = b.kind === 'clip' ? `Clip ${++m}` : b.kind === 'step' ? `Bước ${++n}` : b.kind === 'cover' ? 'Cover' : b.kind === 'end' ? 'End' : `Cảnh ${++c}`;
      const asset = b.kind === 'clip' ? (a?.kind === 'clip' ? a.id : null) : b.kind === 'step' ? (a && a.kind !== 'audio' ? a.id : null) : undefined;
      return { key: b.key, kind: b.kind, label, sceneId: b.sceneId, ...(asset !== undefined ? { asset } : {}), auto: autoInputs(b.kind, b.sceneId, a, src, n) };
    }).map((x, i): ClipBlock => ({ ...x, speed: specs[i].speed ?? 1, transition: !!specs[i].transition }));
  };
  const blocks = blocksOf(specs, assets);
  /** add a block: cover first, end last, a step / clip before the end (or at `index`) */
  function addBlock(kind: SceneKind, asset: string | null = null, index?: number, sceneId?: string) {
    const b = newBlock(kind, frame, asset, sceneId); if (!b) return;
    setSpecs(list => {
      if (index != null) return [...list.slice(0, index), b, ...list.slice(index)];
      if (kind === 'cover') return [b, ...list];
      if (kind === 'end') return [...list, b];
      const e = list.length && list[list.length - 1].kind === 'end' ? list.length - 1 : list.length;
      return [...list.slice(0, e), b, ...list.slice(e)];
    });
  }
  const patch = (key: string, p: Partial<BlockSpec>) => setSpecs(list => list.map(b => b.key === key ? { ...b, ...p } : b));
  /** another template for a block (Template tab: same section, the kind may differ — step → notice, clip → kudos…):
      the block takes the template's kind (label "Bước n" / "Clip n" / "Cảnh n", automatic inputs, asset). Its asset stays
      on the block even when the new kind does not use it — swapping back brings it back; the guide says so. */
  function setTemplate(key: string, sceneId: string) {
    const b = specs.find(x => x.key === key), kind = sceneById(sceneId)?.kind;
    if (!b || !kind) return;
    const a = assets.find(x => x.id === b.asset);
    if (kindUses(b.kind, a) && !kindUses(kind, a)) {
      setAssetTip(true);
      setSeen(s => { if (!s.has(ASSET_TIP)) return s; const n = new Set(s); n.delete(ASSET_TIP); return n; });
    }
    // the words and the picture the scene already has go along, by role (headline ↔ title, visual ↔ mv…)
    setEdits(m => { const next = carryOver(b.sceneId, sceneId, m[key] ?? {}); return next ? { ...m, [key]: next } : m; });
    // a template outside the preset beat: the beat no longer says what the block is in another frame
    patch(key, { sceneId, kind, ...(b.beat && !b.beat.includes(sceneId) ? { beat: undefined } : {}) });
  }
  const reorder = (key: string, index: number) => setSpecs(list => {
    const b = list.find(x => x.key === key); if (!b) return list;
    const rest = list.filter(x => x.key !== key);
    return [...rest.slice(0, index), b, ...rest.slice(index)];
  });
  /** a Library picture used on the timeline becomes an image asset (once: id lib:<url>) */
  function libraryAsset(url: string, name = libraryName(decodeURIComponent(url.split('/').pop() ?? url))) {
    const id = LIB_ID + url;
    if (!assets.some(a => a.id === id)) {
      setAssets(x => x.some(a => a.id === id) ? x : [...x, { kind: 'image', id, url, name, w: 0, h: 0 }]);
      const im = new Image();
      im.onload = () => setAssets(x => x.map(a => a.id === id && a.kind === 'image' ? { ...a, w: im.naturalWidth, h: im.naturalHeight } : a));
      im.src = url;
    }
    return id;
  }
  /** the blocks of the clip in another frame: each template's version there (as changeFrame does) */
  const blocksIn = (f: FrameId) => blocksOf(specs.map(b => ({ ...b, sceneId: sceneIn(b, f) })), assets);
  /** a block's own length: its template's duration with the values it plays with */
  const naturalOf = (b: ClipBlock) => { const sc = sceneById(b.sceneId); return sc ? durationOf(sc, valuesOf(b, edits[b.key] ?? {}, shared)) : 0; };

  /* ---------- the AI: tags ---------- */
  /** the block still holds what the AI put there: same template, same asset, every field of the template (but the
      clip-wide ones) at the AI's value. Reorder / stretch do not count as edits. */
  const isAiBlock = (key: string) => {
    const f = aiFill[key], b = blocks.find(x => x.key === key);
    if (!f || !b || b.sceneId !== f.sceneId || (b.asset ?? null) !== f.asset) return false;
    const cfg = sceneById(b.sceneId)?.config ?? {}, base = autoValues(b.sceneId, b.auto), e = edits[key] ?? {};
    return Object.keys(cfg).every(k => cfg[k].shared || (k in e ? e[k] : base[k]) === (k in f.values ? f.values[k] : base[k]));
  };
  const aiOf = (key: string) => aiFill[key] ? { values: aiFill[key].values, sceneId: aiFill[key].sceneId } : undefined;
  /** texts the AI left over their limits (its one shortening failed), while the block still shows them */
  const longNotes = blocks.flatMap(b => {
    const f = aiFill[b.key];
    if (!f || f.sceneId !== b.sceneId) return [];
    const cfg = sceneById(b.sceneId)?.config ?? {}, base = autoValues(b.sceneId, b.auto), e = edits[b.key] ?? {};
    return Object.entries(cfg).flatMap(([k, fd]) => {
      const v = k in e ? e[k] : base[k];
      const problem = fd.type === 'text' && k in f.values && v === f.values[k] ? overLimit(fd as TextLimit, v) : '';
      return problem ? [`Scene ${b.label} chữ hơi dài (${fd.label}: ${problem}) — sửa ở tab Text.`] : [];
    });
  });

  /* ---------- the AI: building the clip from the need ---------- */
  /** a plan becomes the timeline: it replaces the blocks, their inputs and the audio track · ai: the AI wrote it (its
      blocks and colour set get the AI tag; a preset's sample texts do not) */
  function loadPlan(plan: Plan, d: Draft, f: FrameId, ai = true) {
    const ed: Record<string, Values> = {}, fill: Record<string, AiFill> = {};
    const list = plan.blocks.flatMap(b => {
      const spec = newBlock(b.kind, f, b.asset, b.sceneId); if (!spec) return [];
      if (b.beat) spec.beat = b.beat;
      ed[spec.key] = { ...b.inputs };
      if (ai) fill[spec.key] = { sceneId: b.sceneId, asset: b.asset, values: b.inputs };
      return [b.speed === 1 ? spec : { ...spec, speed: b.speed }];
    });
    setSpecs(list); setEdits(ed); setAiFill(fill);
    setShared(s => d.theme ? { ...s, theme: d.theme } : s); setAiTheme(d.theme);
    setClipStyle({ style: d.style, by: d.styleBy });
    setLibTip(ai ? libraryTip(need.product, d, plan.placeholders) : '');
    setTrack(d.audio.map(a => ({ key: `a${++seq}`, asset: a.asset, start: a.start, volume: a.volume })));
    setSeen(new Set()); setAssetTip(false);   // a new clip: the guide starts over
  }
  /** the clip is built again (by the AI, or from a preset's samples when it has no description — sampleOnly) when what it
      is about or how it is built (AI / which preset) changes, the visual style changes, the duration goes to / from the
      bumper, or a chosen frame cannot play the scenario it follows */
  const needsAI = (n: Need) => {
    const a = asked.current?.need, sc = asked.current && scenarioById(asked.current.draft.story.id);
    return !a || a.product !== n.product || a.purpose !== n.purpose || a.description.trim() !== n.description.trim() ||
      a.mode !== n.mode || a.preset !== n.preset || a.style !== n.style || (a.duration <= BUMPER_MAX) !== (n.duration <= BUMPER_MAX) ||
      !sc || !scenarioFitsAll(sc, n.frames);
  };
  /** the user changed what the AI made (a block edited, added or removed) */
  const edited = specs.some(b => !isAiBlock(b.key)) || Object.keys(aiFill).some(k => !specs.some(b => b.key === k));
  async function submitNeed() {
    const f = primaryFrame(need.frames), prev = asked.current?.need;
    if (aiFrameIssue(need, hasVideo)) return;   // no scenario every chosen frame can play: the form says which to drop
    if (f !== frame) changeFrame(f);
    if (!needsAI(need) && specs.length) {   // only the duration / frames changed: re-pace the blocks, no AI
      if (prev && (prev.duration !== need.duration || primaryFrame(prev.frames) !== f)) {
        // the blocks as they will be in the frame (changeFrame above), only those that play there count
        const bs = blocksIn(f), plays = bs.map(b => fitsFrame(sceneById(b.sceneId), f));
        const sp = refitSpeeds(bs.filter((_, i) => plays[i]).map(b => ({ kind: b.kind, natural: naturalOf(b) })), need.duration);
        let j = 0;
        const speeds = plays.map(ok => ok ? sp[j++] : null);
        setSpecs(list => list.map((b, i) => speeds[i] == null ? b : { ...b, speed: speeds[i]! }));
      }
      asked.current = asked.current && { ...asked.current, need }; setAiErr(''); setStep('edit'); return;
    }
    if (sampleOnly(need)) {   // a preset with no description: its chain with the templates' own texts, no AI
      try {
        const mine = assets.filter(a => !a.id.startsWith(LIB_ID)), d = presetDraft(need.preset, f, mine, styleOf(need), need.frames);
        loadPlan(buildPlan(d, f, need.duration, mine, sources, !!scenarioById(need.preset)?.noEnd), d, f, false);
        asked.current = { need, draft: d }; setAiErr(''); setStep('edit');
      } catch (e) { setAiErr(e instanceof Error ? e.message : 'Không dựng được preset.'); }
      return;
    }
    const ac = new AbortController(); abort.current = ac; setBusyAI(true); setAiErr('');
    try {
      const mine = assets.filter(a => !a.id.startsWith(LIB_ID));
      const d = await askDraft({ product: need.product, purpose: need.purpose as Purpose, description: need.description.trim(), frame: f, frames: need.frames,
        duration: need.duration, assets: mine, sources, style: styleOf(need), ...(need.mode === 'preset' ? { scenarioId: need.preset } : {}) }, s => setStage(STAGE[s]), ac.signal);
      if (ac.signal.aborted) return;
      const sc = scenarioById(d.story.id);
      loadPlan(buildPlan(d, f, need.duration, mine, sources, !!sc?.noEnd), d, f);
      asked.current = { need, draft: d }; setStep('edit');
    } catch (e) { if (!ac.signal.aborted) setAiErr(e instanceof Error ? e.message : 'Có lỗi khi gọi AI.'); }
    finally { if (abort.current === ac) { setBusyAI(false); setStage(''); abort.current = null; } }
  }
  const addAudio = (asset: string, start?: number) => setTrack(tr => {
    // default: after the last item on the track
    const s = start ?? tr.reduce((m, x) => Math.max(m, x.start + (audios.find(a => a.id === x.asset)?.dur ?? 0) / (x.speed ?? 1)), 0);
    return [...tr, { key: `a${++seq}`, asset, start: s }];
  });

  const assetRefs: AssetRef[] = [
    ...clips.map(c => ({ id: c.id, label: clipLabel(c), kind: 'clip' as const })),
    ...images.map(i => ({ id: i.id, label: i.name, kind: 'image' as const })),
  ];
  const audioClips: AudioClip[] = track.flatMap(x => {
    const a = audios.find(y => y.id === x.asset);
    return a ? [{ key: x.key, asset: a.id, label: a.name, url: a.url, dur: a.dur / (x.speed ?? 1), start: x.start, volume: x.volume ?? 1, speed: x.speed ?? 1 }] : [];
  });
  // in use: what the blocks show (an asset a block keeps but its template does not use is not)
  const used = new Set<string | null>([...blocks.map(b => b.asset ?? null), ...track.map(x => x.asset)]);
  const editU = split && editing != null ? split.units[editing] : null;

  /* ---------- the files the user brought (Stock tab → "File đã tải · Library"; uploads come from the slots / mock-up / form) ---------- */
  const assetPanel = (
    <div className="ap">
      {notice && <div className="notice">{notice}<button className="lnk asset-x" onClick={() => setNotice('')} title="Đóng">✕</button></div>}

      {split?.phase === 'reading' && (
        <div className="ap-reading">
          <b>Đang đọc {split.video.name}…</b>
          <span className="hint">Tìm chỗ chuyển màn hình và nút đã bấm — mất khoảng bằng độ dài video, giữ tab mở.{queued > 0 && ` Còn ${queued} video chờ.`}</span>
          <div className="prog"><i style={{ width: (split.progress * 100).toFixed(0) + '%' }} /></div>
        </div>
      )}
      {split?.phase === 'review' && <div className="hint">Đang chờ chọn cách tách {split.video.name}…</div>}

      {/* clips, per recording */}
      {sources.map(src => {
        const cs = clips.filter(c => c.source === src.id), base = slug(src.video.name);
        if (!cs.length) return null;
        return (
          <div className="ap-grp" key={src.id}>
            <div className="ap-h">
              <b title={src.video.name}>🎞 {src.video.name}</b>
              <span className="hint">{src.video.vw}×{src.video.vh} · {fmtT(src.video.dur)} · {cs.length} đoạn</span>
            </div>
            <div className="ap-acts">
              <button className="lnk" onClick={() => cs.forEach(c => addBlock(clipKind, c.id))}>+ Thêm tất cả</button>
              {src.units.length > 1 && <button className="lnk" onClick={() => reSplit(src)}>Chọn lại cách tách</button>}
              <button className="lnk" disabled={saving} onClick={() => saveShots(src.video, cs.flatMap((c, i) => c.units.map((u, j) => ({ u, name: shotName(base, i, j) }))))}>{saving ? 'Đang chụp…' : '⬇ Ảnh'}</button>
              <button className="lnk" onClick={() => saveJSON(src, cs)}>⬇ JSON</button>
              <button className="lnk" onClick={() => dropSource(src.id)}>Bỏ video</button>
            </div>
            {cs.map((c, i) => { const span = clipSpan(c.units), open = opened === c.id; return (
              <div className={'ap-item' + (open ? ' open' : '')} key={c.id}>
                <div className="ap-row asset-drag" {...dragAsset('clip', c.id)} onClick={() => setOpened(open ? null : c.id)} onDoubleClick={() => addBlock(clipKind, c.id)}
                  title="Kéo vào track Video · bấm để xem · bấm đúp để thêm">
                  <div className="ap-thumbs">{c.units.slice(0, 3).map((u, j) => u.thumbURL ? <img key={j} src={u.thumbURL} alt="" /> : <i key={j} />)}</div>
                  <div className="ap-txt"><b>Đoạn {c.n}</b><span>{c.units.length} màn · {fmtT(span.a)}–{fmtT(span.b)}</span></div>
                  {used.has(c.id) && <span className="sc-tag ok">dùng</span>}
                  <button className="lnk asset-x" onClick={e => { e.stopPropagation(); removeAsset(c.id); }} title="Bỏ đoạn này khỏi asset">✕</button>
                </div>
                {open && (
                  <div className="ap-detail">
                    <StepClip src={src.video.url} a={span.a} b={span.b} aspect={src.video.vw / src.video.vh} />
                    <div className="shots">
                      {c.units.map((u, j) => (
                        <div className="shot" key={j}>
                          <ScreenFigure unit={u} caption={`${u.hl ? 'bấm' : 'kết quả'} · ${fmtT(freezeTime(u))}`} />
                          <button className="lnk" disabled={saving} onClick={() => saveShots(src.video, [{ u, name: shotName(base, i, j) }])}>Tải ảnh</button>
                        </div>
                      ))}
                    </div>
                    <button className="lnk" onClick={() => addBlock(clipKind, c.id)}>+ Thêm vào timeline</button>
                  </div>
                )}
              </div>
            ); })}
          </div>
        );
      })}

      {images.length > 0 && (
        <div className="ap-grp">
          <div className="ap-h"><b>🖼 Hình ảnh</b><span className="hint">{images.length} hình · màn hình cho block bước</span></div>
          <div className="ap-imgs">
            {images.map(im => (
              <div className="ap-img asset-drag" key={im.id} {...dragAsset('image', im.id, im.url)} onDoubleClick={() => addBlock('step', im.id)} title={`${im.name} · ${im.w}×${im.h} — kéo vào track Video, bấm đúp để thêm`}>
                <img src={im.url} alt="" />
                <span>{im.name}</span>
                {used.has(im.id) && <span className="sc-tag ok">dùng</span>}
                <button className="xbtn" onClick={() => removeAsset(im.id)} title="Bỏ hình">✕</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {audios.length > 0 && (
        <div className="ap-grp">
          <div className="ap-h"><b>♪ Audio</b><span className="hint">{audios.length} file · đặt lên track Audio</span></div>
          {audios.map(au => (
            <div className="ap-aud asset-drag" key={au.id} {...dragAsset('audio', au.id)} title="Kéo vào track Audio của timeline">
              <div className="ap-row">
                <div className="ap-txt"><b title={au.name}>{au.name}</b><span>{fmtT(au.dur)}</span></div>
                {used.has(au.id) ? <span className="sc-tag ok">dùng</span> : <button className="lnk" onClick={() => addAudio(au.id)}>+ Track</button>}
                <button className="lnk asset-x" onClick={() => removeAsset(au.id)} title="Bỏ audio">✕</button>
              </div>
              <audio src={au.url} controls preload="metadata" />
            </div>
          ))}
        </div>
      )}
    </div>
  );

  /* ---------- the flow: need form · Render · the guide ---------- */
  const fileName = sources[0] ? slug(sources[0].video.name) : 'clip';
  const splitting = !!split || queued > 0;
  const rebuild = needsAI(need);
  const submitLabel = aiErr ? 'Thử lại' : !asked.current ? 'Tạo video' : rebuild ? 'Dựng lại' : 'Cập nhật';
  /** a rebuild would replace what the user changed */
  const overwrite = !!asked.current && edited && rebuild;
  function cancelAI() {
    abort.current?.abort(); abort.current = null;
    setBusyAI(false); setStage('');
  }
  const onNeed = (n: Need) => { setNeed(n); setAiErr(''); if (!specs.length && n.frames.length) setFrame(primaryFrame(n.frames)); };
  const needPanel = (
    <NeedForm need={need} busy={busyAI} err={aiErr} onNeed={onNeed}
      onFiles={handleFiles} uploads={assets.filter(a => a.kind !== 'audio' && !a.id.startsWith(LIB_ID))} splitting={splitting}
      notice={notice} onNoticeClose={() => setNotice('')}
      reading={split?.phase === 'reading' ? { name: split.video.name, progress: split.progress } : null}
      warn={overwrite ? `${sampleOnly(need) ? 'Timeline sẽ được dựng lại' : 'AI sẽ dựng lại'} và thay các chỗ bạn đã sửa.` : ''}
      onSubmit={submitNeed} onCancel={cancelAI} submitLabel={submitLabel} hasVideo={hasVideo} />
  );
  const needPreview = step === 'need' && <PresetGallery need={need} busy={busyAI} onPick={id => onNeed(pickPreset(need, id))} />;
  const renderPanel = step === 'render' && (
    <RenderStep frames={FRAME_ORDER.filter(f => need.frames.includes(f)).map(f => ({ frame: f, blocks: f === frame ? blocks : blocksIn(f) }))}
      edits={edits} shared={shared} audio={audioClips} fileName={fileName} onBack={() => setStep('edit')} />
  );
  const left = missing(need), frameErr = aiFrameIssue(need, hasVideo);
  /** edit step, in order: the greeting (until a scene is clicked), the asset a template swap left unused (until closed /
      swapped back), the HDSD placeholder reminder, the long texts — each until closed / fixed */
  const hiddenAsset = specs.some(b => { const a = assets.find(x => x.id === b.asset); return !!a && !kindUses(b.kind, a); });
  const hello = asked.current && !asked.current.draft.model ? HELLO_SAMPLE : HELLO;
  const tips = [
    ...(selKey ? [] : [hello]),
    ...(libTip ? [libTip] : []),
    ...(assetTip && hiddenAsset ? [ASSET_TIP] : []),
    ...(need.purpose === 'guide' && blocks.some(b => b.kind === 'step' && !b.asset) ? ['Thả video quay màn hình ở tab Stock để thay màn hình mẫu nhé.'] : []),
    ...longNotes,
  ].filter(m => !seen.has(m));
  /** step 1: the guide stands next to the field to fill next and says what it is for */
  const spot = nextSpot(need);
  const mascotText = step === 'need'
    ? busyAI ? `Đang dựng video: ${stage || 'chuẩn bị'}`
      : left.length ? FIELD_TIP[spot]
      : frameErr ? frameErr
      : aiErr ? `Ôi, có lỗi: ${aiErr}`
      : splitting ? 'Đang tách video quay màn hình — duyệt cách tách xong là tạo video được nhé.'
      : overwrite ? `${sampleOnly(need) ? 'Timeline sẽ được dựng lại' : 'AI sẽ dựng lại cả timeline'} và thay các chỗ bạn đã sửa — bấm "${submitLabel}" nếu chắc nhé.`
      : need.purpose === 'guide' && !assets.some(a => a.kind === 'clip' && !a.id.startsWith(LIB_ID))
        ? `Đủ rồi! Có video quay màn hình thì thả vào ô phía trên để AI viết đúng từng bước, không thì bấm "${submitLabel}" luôn nhé.`
        : sampleOnly(need) ? `${SAMPLE_TIP} Bấm "${submitLabel}" khi sẵn sàng nhé.`
        : need.mode === 'preset' ? `Xong rồi! Bấm "${submitLabel}" để AI viết nội dung theo đường dây "${scenarioById(need.preset)?.name ?? ''}" nhé.`
        : `Xong rồi! Bấm "${submitLabel}" để AI dựng flow video nhé.${need.style ? '' : ' Chưa chọn phong cách hình thì AI tự chọn một phong cách cho cả video.'}`
    : step === 'edit' ? tips[0] ?? ''
      : `Xem lại ${need.frames.length} khung rồi bấm Xuất nhé.`;

  return (
    <>
      <StyleContext.Provider value={clipStyle}>
        <ClipBuilder
          blocks={blocks} edits={edits} fileName={fileName}
          assetPanel={assetPanel} assetCount={assets.length} onFiles={handleFiles}
          frame={frame} step={step} needPanel={needPanel} needPreview={needPreview} renderPanel={renderPanel}
          mascot={<Mascot spot={step === 'need' ? 'form' : step === 'edit' ? 'timeline' : 'render'} text={mascotText} busy={busyAI}
            anchor={step === 'need' ? `[data-nf="${busyAI ? 'submit' : left.length ? spot : frameErr ? 'frames' : mascotText.startsWith(SAMPLE_TIP) ? 'description' : 'submit'}"]` : undefined}
            onClose={step === 'edit' ? () => dismiss(mascotText) : undefined} />}
          onBack={() => setStep('need')} onApply={() => setStep('render')}
          aiOf={aiOf} isAiBlock={isAiBlock} aiTheme={aiTheme} onSelect={k => { setSelKey(k); if (k) dismiss(hello); }}
          onEdits={(key, e) => setEdits(m => ({ ...m, [key]: e }))}
          shared={shared} onShared={setShared}
          onTemplate={setTemplate}
          onAdd={(kind, id, index) => addBlock(kind, null, index, id)}
          onRemove={key => { setSpecs(list => list.filter(b => b.key !== key)); setEdits(m => { const { [key]: _, ...rest } = m; return rest; }); }}
          onReorder={reorder}
          onSpeed={(key, speed) => patch(key, { speed })}
          onTransition={(key, on) => patch(key, { transition: on })}
          assets={assetRefs}
          onAsset={(key, asset) => {
            patch(key, { asset });
            // an AI-made step shown on the placeholder screen: the asset's own screens take over
            setEdits(m => m[key]?.screens === PLACEHOLDER_SCREEN ? { ...m, [key]: Object.fromEntries(Object.entries(m[key]).filter(([k]) => k !== 'screens')) } : m);
          }}
          onDropAsset={(asset, index) => asset.startsWith(LIB_ID) ? addBlock('step', libraryAsset(asset.slice(LIB_ID.length)), index)
            : addBlock(assets.find(a => a.id === asset)?.kind === 'clip' ? clipKind : 'step', asset, index)}
          onLibrary={(url, name) => addBlock('step', libraryAsset(url, name))}
          audio={audioClips}
          audioAssets={audios.map(a => ({ id: a.id, label: `${a.name} · ${fmtT(a.dur)}`, kind: 'audio' as const }))}
          onAudioAdd={(asset, start) => addAudio(asset, start)}
          onAudioFiles={async files => {
            for (const f of [...files]) {
              if (!isAudio(f)) continue;
              const a = await loadAudio(f).catch(() => null);
              if (a) { setAssets(x => [...x, a]); addAudio(a.id); }
            }
          }}
          onAudioMove={(key, start) => setTrack(tr => tr.map(x => x.key === key ? { ...x, start } : x))}
          onAudioVolume={(key, volume) => setTrack(tr => tr.map(x => x.key === key ? { ...x, volume } : x))}
          onAudioSpeed={(key, speed) => setTrack(tr => tr.map(x => x.key === key ? { ...x, speed } : x))}
          onAudioRemove={key => setTrack(tr => tr.filter(x => x.key !== key))}
        />
      </StyleContext.Provider>

      {/* choosing how to cut a recording: a dialog over the studio */}
      {split?.phase === 'review' && (
        <div className="modal on">
          <div className="mbox wide">
            <h3>{split.video.name}: tách thành {groups.length} đoạn?</h3>
            {queued > 0 && <span className="hint">Còn {queued} video chờ.</span>}
            <div className="hint" style={{ margin: 0 }}><b>Chi tiết</b>: mỗi lần bấm là 1 đoạn. <b>Gọn</b>: 2 lần bấm trên cùng một màn hình (kể cả popup) gộp thành 1 đoạn. Màn hình tự chuyển (loading, thông báo) không thành đoạn riêng. Khung nét đứt là nút tool dò được — bấm "✎ Chỉnh" để sửa, ✕ để bỏ màn hình đó.</div>
            <div className="seg" style={{ alignSelf: 'flex-start' }}>
              {counts.map(([k, n]) => <button key={k} className={k === split.level ? 'on' : ''} onClick={() => setSplit(s => s && { ...s, level: k })}>{SPLIT_LEVELS[k].label} · {n} đoạn</button>)}
            </div>
            <div className="split">
              {groups.map((g, i) => (
                <div className="grp" key={i}>
                  <div className="grp-h"><b>Đoạn {i + 1}</b></div>
                  <div className="row">
                    {g.map(u => { const k = split.units.indexOf(u); return (
                      <ScreenFigure key={k} unit={u} caption={u.hl ? 'bấm' : 'kết quả'}
                        onEdit={() => setEditing(k)} onRemove={split.units.length > 1 ? () => removeUnit(k) : undefined} />
                    ); })}
                  </div>
                </div>
              ))}
            </div>
            <div className="mrow">
              <button className="btn sec" onClick={cancelSplit}>{split.again ? 'Huỷ' : 'Bỏ video này'}</button>
              <button className="btn sec" onClick={() => keepWhole(split.source, split.video, split.units)}>Giữ cả video 1 đoạn</button>
              <button className="btn pri" onClick={confirmSplit}>Tách thành {groups.length} đoạn</button>
            </div>
          </div>
        </div>
      )}

      {editU && editU.thumbURL && split && (
        <HighlightEditor
          src={editU.thumbURL} aspect={split.video.vw / split.video.vh} initial={editU.hl}
          onCancel={() => setEditing(null)}
          onDone={hl => { updateUnit(editing!, hl); setEditing(null); }}
        />
      )}
    </>
  );
}
