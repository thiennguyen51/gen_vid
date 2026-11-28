/* Ask AI — from a description to a timeline. The model is called by /api/ai-plan; this is the page's side:
     1. the catalog   every scene of src/scenes that says what it is for (`ai` in its index.ts) and fits the clip's
                      frame, with its kind (cover / content / step / clip / end), its length and its input fields —
                      the scene's own definition is the format of the model's answer for it
     2. the call      askDraft sends the description + the catalog; the model answers with a brief and 2 storyboards:
                      which scene after which, each with the inputs of its template. For a picture it only says in a
                      few words what the scene needs — findPicture picks it (the user's pictures, then the Library)
     3. the check     inputs a template does not have are dropped, texts are tidied and re-broken to fit their limits;
                      what still does not fit goes back to the model once to be shortened ("fix")
     4. the timeline  buildPlan turns each storyboard into blocks: the cut clips / screenshots go to the step and clip
                      scenes, each block gets its length so the clip lasts what was asked, what is missing is noted.
                      The first storyboard is loaded; the second and the studio's own presets (PRESETS, a fixed
                      library scored with WEIGHTS) are the alternatives of "Đổi preset".
   Changing only the wanted length needs no AI: buildPlan again on the same draft. */
import library from 'virtual:library';
import { SCENES, sceneById } from '../scenes/_kit/registry';
import { accepts, defaultValues, durationOf, overLimit, type Field, type SceneKind, type TextLimit, type Values } from '../scenes/_kit/types';
import { FRAMES, SPEED, sameSize, type FrameId } from '../components/ClipBuilder';
import { LIB_ID, libraryName } from '../components/LibraryPanel';
import { autoInputs, clipSpan } from './blockInputs';
import { SCENARIOS, type Scenario } from './scenarios';
import type { Asset, ClipAsset, ImageAsset, VideoSource } from '../types';

export const AI_DURATION = { min: 5, max: 180, default: 30, choices: [15, 30, 45, 60] };
const MAX_PRESETS = 4, MAX_STEPS = 6, MAX_SHOTS = 12, SHOT_H = 384, DEFAULT_MAX = 160;

/* ---------- GĐ 3: the preset library ---------- */
/** what the clip is for (GĐ 1) — a preset suits some purposes better */
export type Purpose = 'guide' | 'promo' | 'notice' | 'intro';
const PURPOSES: Purpose[] = ['guide', 'promo', 'notice', 'intro'];
export const PURPOSE_LABEL: Record<Purpose, string> = { guide: 'Hướng dẫn', promo: 'Khuyến mãi', notice: 'Thông báo', intro: 'Giới thiệu' };

/** a scene of a preset → the template that plays it, one per frame (the first of the clip's frame is used) */
const TEMPLATES = {
  coverIcon: ['cover-icon3d'], coverMv: ['cover-mv'], banner: ['banner-ngang', 'banner-doc'],
  step: ['step'], clip: ['clip', 'clip-doc'], end: ['end', 'end-doc'],
} as const;
type Scene = keyof typeof TEMPLATES;
/** body: 'step' one Bước block per tap · 'clip' one full-frame Clip per cut · 'clipAll' the whole recording as one Clip
    purpose: how well the preset serves each purpose (0–100) · steps: the "Số bước" part (each step its own "Bước N" block) */
type PresetDef = { id: string; name: string; opening: Scene | null; body: 'step' | 'clip' | 'clipAll'; purpose: Record<Purpose, number>; steps: number };
export const PRESETS: PresetDef[] = [
  { id: 'p1', name: 'Hướng dẫn có bìa icon 3D', opening: 'coverIcon', body: 'step', purpose: { guide: 100, promo: 50, notice: 50, intro: 70 }, steps: 100 },
  { id: 'p2', name: 'Hướng dẫn có bìa main visual', opening: 'coverMv', body: 'step', purpose: { guide: 100, promo: 50, notice: 50, intro: 70 }, steps: 100 },
  { id: 'p4', name: 'Demo màn hình nhanh', opening: null, body: 'clip', purpose: { guide: 30, promo: 30, notice: 30, intro: 50 }, steps: 50 },
  { id: 'p3', name: 'Banner mở đầu và demo', opening: 'banner', body: 'clipAll', purpose: { guide: 50, promo: 100, notice: 100, intro: 80 }, steps: 40 },
];
/** Điểm = 0.3 × Thời lượng + 0.3 × Mục đích + 0.2 × Asset + 0.2 × Số bước (proposed weights — tune with real briefs) */
export const WEIGHTS = { duration: 30, purpose: 30, assets: 20, steps: 20 };
/** the "Asset" part: how much a need of the preset is met */
const ASSET_SCORE = { video: 100, screenshots: 80, noVideo: 40, ownPicture: 100, libraryPicture: 70, noPicture: 30 };

const tplOf = (s: Scene, frame: FrameId) => TEMPLATES[s].find(id => { const sc = sceneById(id); return !!sc?.draw && sameSize(sc, frame); }) ?? null;
const scenesOf = (p: PresetDef): Scene[] => [...(p.opening ? [p.opening] : []), p.body === 'step' ? 'step' : 'clip', 'end'];
/** the presets a clip of this frame can use, and the names of the ones it cannot (a template of another size) */
export function presetsFor(frame: FrameId) {
  const fits = (p: PresetDef) => scenesOf(p).every(s => tplOf(s, frame));
  return { usable: PRESETS.filter(fits), hidden: PRESETS.filter(p => !fits(p)).map(p => p.name) };
}

/* ---------- the templates a storyboard is composed from ----------
   Every scene of src/scenes that says what it is for (`ai` in its index.ts) and is of the clip's frame. The scene's
   own description (`description`) is a note on how it was drawn; `ai` is when to use it. Square scenes (letterboxed
   in a clip) and scenes whose content is not text + pictures have no `ai`, so they are not offered. */
const storyTemplates = (frame: FrameId) => SCENES.filter(sc => !!sc.ai && !!sc.kind && !!sc.draw && sameSize(sc, frame)).map(sc => sc.id);

/* ---------- what the model gets ---------- */
const AI_FIELD = new Set<Field['type']>(['text', 'choice', 'image']);
const short = (s: string | undefined) => !s ? '' : s.length > DEFAULT_MAX ? s.slice(0, DEFAULT_MAX) + '…' : s;
const limitOf = (f: TextLimit) => ({ ...(f.maxChars ? { maxChars: f.maxChars } : {}), ...(f.maxLines ? { maxLines: f.maxLines } : {}) });
/** the fields of a template the model may fill: text, choice, picture — not the clip-wide brand ones (logo, colour set),
    positions, or the data of a recording */
const aiFields = (id: string) => Object.entries(sceneById(id)?.config ?? {}).filter(([, f]) => AI_FIELD.has(f.type) && !f.shared);
/** a scene as the model reads it: what it is for, how long it is, the inputs to write — the format of its answer for
    this scene is { "template": id, "inputs": { <field name>: value } } */
function templateOut(id: string) {
  const sc = sceneById(id)!;
  return {
    id, kind: sc.kind, use: sc.ai ?? '', seconds: +durationOf(sc, defaultValues(sc.config)).toFixed(1),
    fields: aiFields(id).map(([name, f]) => ({
      name, type: f.type, label: f.label,
      ...(f.type === 'text' ? { example: short(f.default), multiline: !!f.multiline, ...limitOf(f) } : {}),
      ...(f.type === 'choice' ? { options: f.options.map(o => ({ value: o.value, label: o.label })) } : {}),
    })),
  };
}

/** the user's own files (a Library picture put on the timeline is not one) */
const own = (assets: Asset[]) => assets.filter(a => !a.id.startsWith(LIB_ID));
const clipsOf = (assets: Asset[]) => own(assets).filter((a): a is ClipAsset => a.kind === 'clip');
/** a picture taller than wide by a phone's ratio is a screenshot (a step's screen); the others are pictures (icon, visual) */
const isScreenshot = (a: ImageAsset) => a.w > 0 && a.h >= a.w * 1.5;
const screenshotsOf = (assets: Asset[]) => own(assets).filter((a): a is ImageAsset => a.kind === 'image' && isScreenshot(a));
const picturesOf = (assets: Asset[]) => own(assets).filter((a): a is ImageAsset => a.kind === 'image' && !isScreenshot(a));
/** how many steps the assets fix (0: the model reads them from the description) */
const stepsFixed = (assets: Asset[]) => clipsOf(assets).length || screenshotsOf(assets).length;

/** a picture, at most h px tall, as a JPEG data URL (null: it cannot be read) */
async function shrink(src: string, h: number): Promise<string | null> {
  try {
    const im = new Image(); im.src = src; await im.decode();
    const k = Math.min(1, h / im.naturalHeight), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    const ctx = c.getContext('2d')!; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(im, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', .7);
  } catch { return null; }
}
/** what the model looks at: the screens of each step (the freeze frames of the cut clips, or the screenshots), then the
    user's pictures — the first MAX_SHOTS */
async function aiShots(assets: Asset[]) {
  const want: { label: string; src: string }[] = [];
  clipsOf(assets).forEach((a, i) => a.units.forEach((u, j) => { if (u.thumbURL) want.push({ label: `Bước ${i + 1} — màn ${j + 1}/${a.units.length}${u.hl ? ', có lần bấm' : ''}`, src: u.thumbURL }); }));
  if (!clipsOf(assets).length) screenshotsOf(assets).forEach((a, i) => want.push({ label: `Bước ${i + 1} — ảnh màn hình ${a.name}`, src: a.url }));
  picturesOf(assets).forEach(a => want.push({ label: `asset "${a.id}" (hình) — ${a.name}`, src: a.url }));
  const out: { label: string; dataURL: string }[] = [];
  for (const w of want.slice(0, MAX_SHOTS)) { const d = await shrink(w.src, SHOT_H); if (d) out.push({ label: w.label, dataURL: d }); }
  return out;
}

/* ---------- GĐ 1 + 4: the draft — what the AI read and wrote, checked ---------- */
/** title / sub: the clip's headline and subline in the AI's words (the studio's own presets open with them) */
export type Brief = { type: Purpose; purpose: string; service: string; message: string; chip: string; title: string; sub: string; steps: string[] };
export type Shared = { titleLong: string; titleShort: string; sub: string; chip: string };
export type PlanAudio = { asset: string; start: number; volume: number };
/** content: the inputs of each template (by id) · steps: the inputs of the step template, per step */
/** a storyboard the AI composed: its own chain of scenes, each a template of the studio with its inputs
    step: which step of the brief a "step" / "clip" scene shows (1-based; its recording and texts come from there) */
export type StoryScene = { sceneId: string; kind: SceneKind; step: number | null; inputs: Values };
export type Story = { name: string; why: string; scenes: StoryScene[] };
export type Draft = { brief: Brief; shared: Shared; content: Record<string, Values>; steps: Values[]; stories: Story[]; audio: PlanAudio[]; notes: string[]; model: string; sawImages: boolean };
/** a text over its template's limits: where it is (content.<template>.<field> / steps.<i>.<field>), what it must fit */
type Over = { id: string; template: string; field: string; label: string; value: string; maxChars?: number; maxLines?: number; problem: string; set: (v: string) => void };

const s = (v: unknown) => typeof v === 'string' ? v.trim() : '';
const obj = (v: unknown): Record<string, unknown> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};

/* ---------- pictures: the model says in a few words what a scene needs, the page finds it ---------- */
const fold = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
const STOP = new Set(['momo', 'hinh', 'anh', 'icon', 'minh', 'hoa', 'app', 'tren', 'cua', 'cho', 'va', 'nguoi', 'dung', 'mot', 'cac', 'voi', 'trong']);
/** words: what the clip is about — the picture to look for when the model named none */
type Pics = { assets: Asset[]; preferred: string[]; used: Set<string>; words: string };
/** small fixed marks of a template (a partner badge, a QR code, a campaign logo…): never a picture of the topic — left empty */
const MARK = /badge|logo|qr|camp|fill/i;
/** want: the model's words for the picture · f: the field it goes in (an icon looks in the icon groups, a background /
    main visual in the photos and illustrations). The user's own picture when the words name it; else the Library
    picture whose topics / name match best — one not used yet first. null: nothing matches (the placeholder stays). */
function findPicture(want: string, name: string, f: Field, p: Pics): string | null {
  const q = fold(want.replace(/^asset:/, '')).trim();
  if (!q) return null;
  const mine = picturesOf(p.assets).find(a => a.id === q || fold(a.name) === q || fold(a.name.replace(/\.[a-z0-9]+$/i, '')) === q);
  if (mine) return mine.url;
  const exact = library.find(it => fold(decodeURI(it.url)) === q);
  if (exact) return exact.url;
  const words = q.split(/[^a-z0-9]+/).filter(w => w.length > 1 && !STOP.has(w)), icon = /icon/i.test(name + ' ' + f.label);
  let best: { url: string; score: number } | null = null;
  for (const it of library) {
    const tags = it.tags.map(fold), hay = `${tags.join(' ')} ${fold(libraryName(it.file))}`;
    const topic = tags.filter(tg => tg.split(' & ').some(part => q.includes(part) || (part.length > 3 && part.split(' ').every(w => words.includes(w))))).length;
    const hits = words.filter(w => hay.split(/[^a-z0-9]+/).includes(w)).length;
    if (!topic && hits < 2) continue;   // one loose word is not a match
    const group = /^(3D|BU Icon)$/.test(it.group) === icon ? 1.5 : -1.5;
    const score = topic * 3 + hits + group + (p.preferred.includes(it.url) ? 3 : 0) - (p.used.has(it.url) ? 6 : 0);   // another picture of the topic before the same one again
    if (!best || score > best.score) best = { url: it.url, score };
  }
  return best && best.score > 0 ? best.url : null;
}

/** how long a row is, as the limits count it (markup not counted) */
const bare = (x: string) => x.replace(/[*"“”_\[\]{}]/g, '').trim().length;
/** the same words broken into rows that fit the field's limits (null: they cannot — too long, a single-row field, or a
    "…" chip would be cut in two). Models count characters badly; the words are often fine and only the breaks are off. */
function rewrap(f: TextLimit & { multiline?: boolean }, v: string): string | null {
  if (!f.maxChars || !f.multiline) return null;
  const rows: string[] = [];
  let cur = '';
  for (const w of v.split(/\s+/).filter(Boolean)) {
    const next = cur ? `${cur} ${w}` : w;
    if (!cur || bare(next) <= f.maxChars) cur = next; else { rows.push(cur); cur = w; }
  }
  if (cur) rows.push(cur);
  const out = rows.join('\n');
  return overLimit(f, out) || rows.some(r => (r.match(/"/g) ?? []).length % 2) ? null : out;
}
/** a model's text as the template wants it: straight double quotes around a highlight (when the field uses them), no
    "…" copied from the instructions, rows trimmed; re-broken when it is over the limits and the words can fit */
function tidy(f: Field & TextLimit & { multiline?: boolean }, raw: string): string {
  const eg = f.default ?? '';
  let v = raw.replace(/[“”]/g, '"').replace(/"…\s*/g, '"').replace(/\s*…"/g, '"');
  // the emphasis marks of this field are the ones its own sample text shows: ** ↔ * follows it, the others are dropped
  if (!eg.includes('**')) v = v.replace(/\*\*(.+?)\*\*/g, eg.includes('*') ? '*$1*' : '$1');
  else if (!/(^|[^*])\*[^*]/.test(eg)) v = v.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1**$2**');
  for (const ch of ['*', '[', ']', '_', '{', '}']) if (!eg.includes(ch)) v = v.split(ch).join('');
  if ((f.default ?? '').includes('"') && !v.includes('"')) v = v.replace(/['‘’]…?\s*([^'‘’\n]{1,40}?)…?['‘’]/g, '"$1"');
  v = (f.multiline ? v.split('\n').map(l => l.trim()).filter(Boolean).join('\n') : v.replace(/\s*\n\s*/g, ' ')).trim();
  return overLimit(f, v) ? rewrap(f, v) ?? v : v;
}
/** the model's values for one template → the ones the template takes; texts over its limits are listed in `over` */
function checkInputs(id: string, raw: unknown, at: string, pics: Pics, over: Over[], words?: string): Values {
  const fields = new Map(aiFields(id)), out: Values = {};
  for (const [k, val] of Object.entries(obj(raw))) {
    const f = fields.get(k);
    if (!f || val == null) continue;
    if (f.type === 'text') {
      const v = tidy(f, typeof val === 'string' ? val : String(val));
      out[k] = v;
      const problem = overLimit(f, v);
      if (problem) over.push({ id: `${at}.${k}`, template: id, field: k, label: f.label, value: v, maxChars: f.maxChars, maxLines: f.maxLines, problem, set: x => { out[k] = x; } });
    } else if (f.type === 'choice') {
      const v = String(typeof val === 'object' ? obj(val).value ?? '' : val);   // some models answer with the whole option
      if (accepts(f, v)) out[k] = v;
    } else if (f.type === 'image') {
      const u = MARK.test(k) ? null : findPicture(String(val), k, f, pics);
      if (u) { out[k] = u; pics.used.add(u); }
    }
  }
  // a picture the model did not name (or that was not found): one about the clip's topic; a template's small mark: none
  for (const [k, f] of fields) if (f.type === 'image' && !(k in out)) {
    if (MARK.test(k)) { out[k] = ''; continue; }
    // a picture the user brought and that is not placed yet, then what the beat asks for, then the clip's topic
    const mine = picturesOf(pics.assets).find(a => !pics.used.has(a.url))?.url;
    const u = mine ?? (words ? findPicture(words, k, f, pics) : null) ?? findPicture(pics.words, k, f, pics);
    if (u) { out[k] = u; pics.used.add(u); }
  }
  // a text the AI left out stays empty: the template's own default is sample text ("Tiêu đề dòng 1"), not content
  for (const [k, f] of fields) if (f.type === 'text' && !(k in out) && k !== 'label') out[k] = '';
  return out;
}

async function call(body: unknown, signal?: AbortSignal) {
  let r: Response;
  try { r = await fetch('/api/ai-plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal }); }
  catch (e) { if (signal?.aborted) throw e; throw new Error('Không gọi được /api/ai-plan — kiểm tra mạng.'); }
  const out = await r.json().catch(() => null) as { data?: unknown; model?: string; sawImages?: boolean; error?: string } | null;
  if (!r.ok || !out) throw new Error(out?.error ?? (r.status === 404 ? 'Chưa có /api/ai-plan — chạy bằng yarn dev, hoặc deploy lên Vercel.' : `Lỗi ${r.status} từ /api/ai-plan.`));
  return out;
}

/** a scene filled from the brief alone: its chip / title / subline, a picture of the topic */
const fromBrief = (id: string, b: Brief) => Object.fromEntries(aiFields(id).map(([k, f]) => [k,
  f.type === 'image' ? `${b.service} ${b.chip}` : k === 'chip' ? b.chip : k === 'sub' ? b.sub : /^(title|headline)$/.test(k) ? (b.title || b.service || b.chip) : null]));
export type AskInput = { description: string; frame: FrameId; duration: number; assets: Asset[]; sources: VideoSource[]; pictures: string[] };
const OPEN_APP = /^m[ởo]\s+(app|ứng dụng)/i;
/** One call: the brief + 2 storyboards (which scene after which, each with the inputs of its template). Then the
    rewrite of the texts that do not fit. onStage: what is running. */
export async function askDraft(inp: AskInput, onStage: (stage: 'prepare' | 'write' | 'fix') => void, signal?: AbortSignal): Promise<Draft> {
  const F = FRAMES[inp.frame], offered = new Set(storyTemplates(inp.frame));
  // the scenarios this frame can play (each beat that is not optional has a scene of the frame), and the scenes they use
  const inFrame = (ids: string[]) => ids.filter(id => offered.has(id));
  const scenarios: Scenario[] = SCENARIOS.filter(sc => sc.beats.every(b => b.optional || inFrame(b.templates).length));
  const catalog = [...new Set(scenarios.flatMap(sc => sc.beats.flatMap(b => inFrame(b.templates))))];
  if (!scenarios.length) throw new Error(`Chưa có kịch bản nào cho khung ${F.label}.`);
  onStage('prepare');
  const shots = await aiShots(inp.assets), fixed = stepsFixed(inp.assets);
  onStage('write');
  const r = await call({
    mode: 'plan', description: inp.description, duration: inp.duration, frame: `${F.label} (${F.w}×${F.h})`,
    steps_count: fixed || null, max_steps: MAX_STEPS,
    scenarios: scenarios.map(sc => ({ id: sc.id, name: sc.name, when: sc.when, beats: sc.beats.map(b => ({
      id: b.id, goal: b.goal, templates: inFrame(b.templates),
      ...(b.repeat === 'steps' ? { scenes: 'một cảnh cho mỗi bước' } : b.repeat ? { scenes: `1–${b.repeat} cảnh` } : {}), ...(b.optional ? { optional: true } : {}),
    })).filter(b => b.templates.length) })),
    templates: catalog.map(templateOut),
    pictures: picturesOf(inp.assets).map(a => a.name),   // the user's own pictures, by name (blob URLs stay in the page)
    shots,
  }, signal);

  const d = obj(r.data), b0 = obj(d.brief), over: Over[] = [], notes: string[] = [];
  const pics: Pics = { assets: inp.assets, preferred: inp.pictures, used: new Set(), words: '' };
  const type = PURPOSES.includes(b0.type as Purpose) ? b0.type as Purpose : 'guide';
  const brief: Brief = { type, purpose: s(b0.purpose), service: s(b0.service), message: s(b0.message), chip: s(b0.chip), title: s(b0.title), sub: s(b0.sub),
    steps: (Array.isArray(b0.steps) ? b0.steps : []).map(s).filter(Boolean) };
  pics.words = `${brief.service} ${brief.chip}`;
  // "mở app" is not a tap of the recording: when the steps come from the description, it is not a step
  const dropOpen = !fixed && brief.steps.length > 1 && OPEN_APP.test(brief.steps[0]);
  if (dropOpen) brief.steps.shift();

  // the plans: a scenario + one scene per beat (a scene of the beat's own list), each with the inputs its template takes
  const stories: Story[] = [];
  for (const [i, pl] of (Array.isArray(d.plans) ? d.plans : []).slice(0, 3).map(obj).entries()) {
    const sc = scenarios.find(x => x.id === s(pl.scenario));
    if (!sc) { notes.push(`Bỏ phương án ${i + 1}: không có kịch bản "${s(pl.scenario)}".`); continue; }
    if (stories.length === 2 || stories.some(st => st.name === sc.name)) continue;   // two different scenarios
    const rows: { beat: number; scene: StoryScene }[] = [];
    pics.used.clear();   // a plan is a clip of its own
    for (const [j, x] of (Array.isArray(pl.scenes) ? pl.scenes : []).slice(0, 16).map(obj).entries()) {
      const tid = s(x.template);
      let bi = sc.beats.findIndex(b => b.id === s(x.beat));
      if (bi < 0) bi = sc.beats.findIndex(b => b.templates.includes(tid));
      if (bi < 0) continue;
      // the scene must be one of the beat's: another one → the beat's first (inputs it does not have are dropped)
      const beat = sc.beats[bi], own = inFrame(beat.templates), id = own.includes(tid) ? tid : own[0];
      if (!id) continue;
      const max = beat.repeat === 'steps' ? (fixed || MAX_STEPS) : beat.repeat ?? 1;
      if (rows.filter(r => r.beat === bi).length >= max) continue;
      const n = Number(x.step);
      rows.push({ beat: bi, scene: { sceneId: id, kind: sceneById(id)!.kind!, step: Number.isInteger(n) && n >= 1 ? n : null, inputs: checkInputs(id, x.inputs, `plan.${i}.${j}`, pics, over, beat.picture) } });
    }
    // a beat the model left out (and the story needs): its first scene, saying the brief
    sc.beats.forEach((beat, bi) => {
      const id = inFrame(beat.templates)[0];
      if (!id || beat.optional || beat.repeat === 'steps' || rows.some(r => r.beat === bi)) return;
      rows.push({ beat: bi, scene: { sceneId: id, kind: sceneById(id)!.kind!, step: null, inputs: checkInputs(id, fromBrief(id, brief), `plan.${i}.b${bi}`, pics, over, beat.picture) } });
    });
    const scenes = rows.map((r, k) => ({ ...r, k })).sort((a, b) => a.beat - b.beat || a.k - b.k).map(r => r.scene);
    // the step scenes in order: number them, and drop the "mở app" one with the brief's
    let k = 0;
    for (const sc of scenes) if (sc.kind === 'step' || sc.kind === 'clip') k = sc.step ??= k + 1;
    const open = scenes.findIndex(sc => sc.kind === 'step' && sc.step === 1 && OPEN_APP.test(sc.inputs.headline ?? ''));
    if (!fixed && open >= 0 && scenes.filter(sc => sc.kind === 'step').length > 1) {
      scenes.splice(open, 1);
      for (const sc of scenes) if (sc.step) sc.step--;
    }
    if (scenes.length) stories.push({ name: sc.name, why: s(pl.why), scenes });
  }
  if (!stories.length) throw new Error('AI không chọn được kịch bản nào dùng được — thử mô tả rõ hơn, hoặc gửi lại.');

  // the texts of each step: the first storyboard's step scenes (the studio's own presets show the same steps)
  const stepTpl = tplOf('step', inp.frame), steps: Values[] = [];
  for (const sc of stories.find(st => st.scenes.some(x => x.kind === 'step'))?.scenes ?? []) if (sc.kind === 'step' && sc.step) steps[sc.step - 1] = sc.inputs;
  if (stepTpl && !steps.length) brief.steps.slice(0, fixed || MAX_STEPS).forEach((h, i) => { steps[i] = checkInputs(stepTpl, { headline: h }, `steps.${i}`, pics, over); });
  for (let i = 0; i < steps.length; i++) steps[i] ??= {};

  // the studio's own presets (the alternatives): their opening says the brief's title / subline / chip
  const title = brief.title || brief.service || brief.chip, content: Record<string, Values> = {};
  if (type === 'guide' && !brief.steps.length && !stories.some(st => st.scenes.some(x => x.kind === 'step'))) brief.type = 'intro';   // a how-to has steps
  pics.used.clear();
  for (const id of new Set(presetsFor(inp.frame).usable.flatMap(p => p.opening ? [tplOf(p.opening, inp.frame)!] : []))) {
    content[id] = checkInputs(id, fromBrief(id, brief), `content.${id}`, pics, over);
  }
  // audio: the first file as it is (the voice), the others under it (music)
  const audio: PlanAudio[] = own(inp.assets).flatMap((a, i) => a.kind === 'audio' ? [{ asset: a.id, start: 0, volume: i ? .3 : 1 }] : []);

  if (over.length) {   // the texts that do not fit go back once
    onStage('fix');
    const fixes = await call({ mode: 'fix', items: over.map(o => ({ id: o.id, template: o.template, field: o.label, value: o.value, maxChars: o.maxChars, maxLines: o.maxLines, problem: o.problem })) }, signal)
      .then(x => obj(obj(x.data).fixes)).catch(e => { if (signal?.aborted) throw e; return {} as Record<string, unknown>; });
    for (const o of over) {
      const f = sceneById(o.template)!.config![o.field] as Field & TextLimit;
      const v = [s(fixes[o.id])].filter(Boolean).map(x => tidy(f, x)).find(x => !overLimit(f, x));
      if (v) o.set(v);
      else notes.push(`${sceneById(o.template)!.title} · ${o.label}: ${o.problem} — sửa ở Inspector.`);
    }
  }
  const shared: Shared = { titleLong: title, titleShort: title, sub: brief.sub, chip: brief.chip };
  return { brief, shared, content, steps, stories, audio, notes: [...new Set(notes)], model: r.model ?? '', sawImages: !!r.sawImages };
}

/** another version of one text of a block (Inspector → "Viết lại"), within the field's limits */
export async function rewriteField(sceneId: string, field: string, value: string, context: string): Promise<string> {
  const sc = sceneById(sceneId), f = sc?.config?.[field];
  if (!sc || f?.type !== 'text') throw new Error('Ô này không viết lại được.');
  const r = await call({ mode: 'rewrite', context, template: sc.title, field: f.label, value, example: short(f.default), multiline: !!f.multiline, ...limitOf(f) });
  const v = tidy(f, s(obj(r.data).value));
  if (!v) throw new Error('AI không trả về chữ mới — thử lại.');
  const problem = overLimit(f, v);
  if (problem) throw new Error(`AI viết lại nhưng còn vượt giới hạn (${problem}) — thử lại.`);
  if (v === value) throw new Error('AI trả về đúng chữ cũ — thử lại.');
  return v;
}

/* ---------- GĐ 3 + 5: score the presets, put each one together ---------- */
/** role: what the block is in the clip ("cover", "step:2", "clip:1", "end") — a text the user edited follows its role
    when the preset changes · natural: the block's own length · seconds: on the timeline (natural / speed) */
export type PlanBlock = { role: string; name: string; sceneId: string; kind: SceneKind; asset: string | null; inputs: Values; natural: number; speed: number; seconds: number };
export type Parts = { duration: number; purpose: number; assets: number; steps: number };
export type PlanPreset = { id: string; name: string; score: number; parts: Parts; why: string[]; need: string[]; blocks: PlanBlock[]; seconds: number };
export type Plan = { frame: FrameId; target: number; presets: PlanPreset[]; hidden: string[]; skipped: string[] };
/** a preset loaded into the timeline · kept: inputs the user had edited that were carried over */
/** what the clip is about, for a later "Viết lại" of one field */
export const contextOf = (description: string, d: Draft) =>
  `Mô tả: ${description}\nDịch vụ: ${d.brief.service}\nThông điệp: ${d.brief.message}\nChữ chip: ${d.shared.chip}\nTiêu đề: ${d.shared.titleLong}\nCác bước: ${d.brief.steps.map((x, i) => `${i + 1}. ${x}`).join(' · ')}`;
export type Applied = { blocks: number; kept: number };

/** the screen of a step block that has no clip / screenshot yet */
export const PLACEHOLDER_SCREEN = JSON.stringify([{ src: '/momo/placeholder/screen.svg', hl: '', pop: '' }]);
const clampTo = (v: number, min: number, max: number) => Math.round(Math.min(max, Math.max(min, v)) * 100) / 100;
const pictureField = (id: string) => aiFields(id).find(([, f]) => f.type === 'image')?.[0] ?? null;
const PICTURE_NAME: Record<string, string> = { icon: 'icon 3D', mv: 'main visual', visual: 'main visual' };

/** GĐ 5's timing: the opening and the end keep their own pace, the blocks between them share what is left of the wanted
    length — within SPEED; a full-frame clip is never slowed down (no slow motion). What still does not fit goes to the
    opening / end. */
/** an opening / end is slowed to ×0.6 at most (a 3 s cover → 5 s): a still frame held longer than that reads as stuck */
const EDGE_MIN = .6;
function fit(blocks: PlanBlock[], target: number) {
  const edge = (b: PlanBlock) => b.kind === 'cover' || b.kind === 'end';
  const sum = (list: PlanBlock[]) => list.reduce((t, b) => t + b.natural, 0);
  const mid = blocks.filter(b => !edge(b)), edges = blocks.filter(edge);
  const set = (list: PlanBlock[], want: number) => {   // one pace for the group
    const n = sum(list);
    if (!n) return 0;
    const k = want > 0 ? n / want : SPEED.max;
    let total = 0;
    for (const b of list) {
      b.speed = Math.abs(k - 1) < .03 ? 1 : clampTo(k, b.kind === 'clip' ? 1 : edge(b) ? EDGE_MIN : SPEED.min, SPEED.max);
      b.seconds = b.natural / b.speed; total += b.seconds;
    }
    return total;
  };
  if (!mid.length || target - sum(edges) <= 1) return set(blocks, target);
  const used = set(mid, target - sum(edges));
  return used + set(edges, target - used);
}

export function buildPlan(draft: Draft, frame: FrameId, target: number, assets: Asset[], sources: VideoSource[]): Plan {
  const { usable, hidden } = presetsFor(frame), skipped: string[] = [];
  const clips = clipsOf(assets), shots = screenshotsOf(assets), srcOf = (id: string) => sources.find(x => x.id === id);
  const n = clips.length || shots.length || Math.min(MAX_STEPS, draft.steps.length || draft.brief.steps.length);
  /** a block: its template, what it takes, how long it is on its own */
  const block = (role: string, name: string, scene: Scene, a: Asset | undefined, inputs: Values, stepNo = 0): PlanBlock => {
    const id = tplOf(scene, frame)!, sc = sceneById(id)!, src = a?.kind === 'clip' ? srcOf(a.source) : undefined;
    const all = { ...autoInputs(sc.kind!, id, a, src, stepNo), ...inputs }, v = defaultValues(sc.config);
    for (const k of Object.keys(v)) if (k in all && accepts(sc.config![k], all[k])) v[k] = all[k];
    return { role, name, sceneId: id, kind: sc.kind!, asset: a?.id ?? null, inputs, natural: durationOf(sc, v), speed: 1, seconds: 0 };
  };

  /** the 4 parts → the score */
  const total = (x: Parts) => Math.round((x.duration * WEIGHTS.duration + x.purpose * WEIGHTS.purpose + x.assets * WEIGHTS.assets + x.steps * WEIGHTS.steps) / 100);
  const durationPart = (natural: number, seconds: number) => { const off = Math.abs(seconds - target);
    return Math.round(Math.max(0, Math.min(100 * (1 - Math.abs(Math.log2(natural / target))), 100 * (1 - (off > 1 ? off / target : 0))))); };

  const presets: PlanPreset[] = [];
  // the AI's own storyboards: scenes it chose among all the templates of the frame, for this description
  for (const [si, st] of draft.stories.entries()) {
    const why: string[] = [], need: string[] = [], blocks: PlanBlock[] = [], pics: number[] = [], usedSteps = new Set<number>();
    let content = 0, nextStep = 0, skippedClips = 0;
    for (const sc of st.scenes) {
      if (sc.kind === 'step' || sc.kind === 'clip') {
        const i = sc.step ? sc.step - 1 : nextStep; nextStep = i + 1;
        const a = clips[i] ?? (sc.kind === 'step' ? shots[i] : undefined);
        if (sc.kind === 'clip' && !a) { skippedClips++; continue; }   // nothing to play
        if (usedSteps.has(i) && sc.kind === 'step') continue;
        usedSteps.add(i);
        const scene = sc.kind === 'step' ? 'step' : 'clip';
        blocks.push(block(`${sc.kind}:${i + 1}`, sc.kind === 'step' ? `Bước ${i + 1}` : `Clip ${i + 1}`, scene, a,
          sc.kind === 'step' ? { ...draft.steps[i], ...sc.inputs, ...(a ? {} : { screens: PLACEHOLDER_SCREEN }) } : {}, i + 1));
        continue;
      }
      const first = sc.kind === 'cover' && !blocks.some(b => b.role === 'cover'), last = sc.kind === 'end' && sc === st.scenes[st.scenes.length - 1];
      const role = first ? 'cover' : last ? 'end' : `content:${++content}`, title = sceneById(sc.sceneId)!.title.split(' · ')[0];
      const b = block(role, first ? 'Mở đầu' : last ? 'Kết' : title, 'end', undefined, sc.inputs);   // 'end': placeholder scene, replaced below
      const own = sceneById(sc.sceneId)!, all = { ...autoInputs(own.kind!, sc.sceneId, undefined, undefined, 0), ...sc.inputs }, v = defaultValues(own.config);
      for (const k of Object.keys(v)) if (k in all && accepts(own.config![k], all[k])) v[k] = all[k];
      blocks.push({ ...b, sceneId: sc.sceneId, kind: own.kind!, natural: durationOf(own, v) });
      for (const [k, f] of aiFields(sc.sceneId)) if (f.type === 'image') { const u = sc.inputs[k] ?? ''; pics.push(!u ? ASSET_SCORE.noPicture : u.startsWith('/library/') ? ASSET_SCORE.libraryPicture : ASSET_SCORE.ownPicture); }
    }
    if (!blocks.length) continue;
    if (!blocks.some(b => b.role === 'end') && tplOf('end', frame)) blocks.push(block('end', 'Kết', 'end', undefined, {}));   // a clip ends on the logo
    const kinds = new Set(blocks.map(b => b.sceneId)).size, stepBlocks = blocks.filter(b => b.kind === 'step' || b.kind === 'clip').length;
    why.push(`${blocks.length} cảnh · ${kinds} template khác nhau`);
    if (stepBlocks && clips.length) why.push(`Dùng ${Math.min(stepBlocks, clips.length)} đoạn video`);
    const missing = pics.filter(x => x === ASSET_SCORE.noPicture).length;
    if (missing) need.push(`${missing} hình chưa có (đang là placeholder)`);
    if (stepBlocks && !clips.length && !shots.length) need.push('Bước chưa có video');
    if (clips.length && usedSteps.size < clips.length) need.push(`Chưa dùng ${clips.length - usedSteps.size} đoạn video`);
    const natural = blocks.reduce((x, b) => x + b.natural, 0), seconds = fit(blocks, target);
    if (Math.abs(seconds - target) <= 1) why.push(`Vừa ${target} giây`); else need.push(`Dài ${seconds.toFixed(1)} giây (mục tiêu ${target})`);
    const assetParts = [...(pics.length ? [pics.reduce((x, y) => x + y, 0) / pics.length] : []),
      ...(clips.length ? [100 * usedSteps.size / clips.length] : stepBlocks ? [shots.length ? ASSET_SCORE.screenshots : ASSET_SCORE.noVideo] : [])];
    const parts: Parts = {
      duration: durationPart(natural, seconds), purpose: 100,   // composed for this description
      assets: Math.round(assetParts.length ? assetParts.reduce((x, y) => x + y, 0) / assetParts.length : 100),
      // a guide shows every step in a scene of its own; another kind of clip has no steps to cover
      steps: draft.brief.type === 'guide' && n ? Math.round(100 * Math.min(1, usedSteps.size / n)) : 100,
    };
    presets.push({ id: `ai${si + 1}`, name: st.name, score: total(parts), parts, why: st.why ? [st.why, ...why] : why, need, blocks, seconds });
  }
  for (const p of usable) {
    const why: string[] = [], need: string[] = [], blocks: PlanBlock[] = [], asset: number[] = [];
    if (p.opening) {
      const id = tplOf(p.opening, frame)!, inputs = draft.content[id] ?? {}, pf = pictureField(id);
      blocks.push(block('cover', p.opening === 'banner' ? 'Banner' : 'Bìa', p.opening, undefined, inputs));
      if (p.opening === 'banner') why.push('Mở bằng banner');
      if (pf) {
        const u = inputs[pf] ?? '', mine = !!u && !u.startsWith('/library/');
        asset.push(!u ? ASSET_SCORE.noPicture : mine ? ASSET_SCORE.ownPicture : ASSET_SCORE.libraryPicture);
        if (!u) need.push(`Cần ${PICTURE_NAME[pf] ?? 'hình'}`); else why.push(mine ? `Dùng ${PICTURE_NAME[pf] ?? 'hình'} đã tải lên` : `${PICTURE_NAME[pf] ?? 'Hình'} lấy từ Library`);
      }
    }
    if (p.body === 'step') {
      // a preset keeps its chain of scenes whatever is missing: no step in the description → one Bước block to fill in
      if (!n) need.push('Mô tả không có bước — điền nội dung cho Bước 1');
      for (let i = 0; i < Math.max(1, n); i++) {
        const a = clips[i] ?? shots[i];
        // nothing to show yet: the phone stays, on the placeholder screen, so the scene is not text alone — a clip or
        // screenshot put on the block later takes its place (App: onAsset drops this input)
        blocks.push(block(`step:${i + 1}`, `Bước ${i + 1}`, 'step', a, { ...draft.steps[i], ...(a ? {} : { screens: PLACEHOLDER_SCREEN }) }, i + 1));
      }
      asset.push(clips.length ? ASSET_SCORE.video : shots.length ? ASSET_SCORE.screenshots : ASSET_SCORE.noVideo);
      if (!n) { /* said above */ } else if (clips.length) why.push(`Dùng ${n} đoạn video cho ${n} bước`); else if (shots.length) why.push(`Dùng ${n} ảnh màn hình cho ${n} bước`); else need.push('Bước chưa có video');
    } else if (!clips.length) {
      // no recording yet: the Clip block stays, empty (its placeholder) — drop a video on it in the Inspector
      blocks.push(block('clip:1', p.body === 'clip' ? 'Clip 1' : 'Clip toàn khung', 'clip', undefined, {}));
      need.push('Chưa có video cho block Clip');
      asset.push(0);
    } else {
      if (p.body === 'clip') {
        clips.forEach((c, i) => blocks.push(block(`clip:${i + 1}`, `Clip ${i + 1}`, 'clip', c, {})));
        why.push('Dùng toàn bộ video'); need.push('Clip không có chữ');
      } else {   // the whole recording as one clip: from its first cut to its last
        [...new Set(clips.map(c => c.source))].forEach((sid, i) => {
          const mine = clips.filter(c => c.source === sid), src = srcOf(sid);
          const span = { a: clipSpan(mine[0].units).a, b: clipSpan(mine[mine.length - 1].units).b };
          blocks.push(block(`clip:${i + 1}`, 'Clip toàn khung', 'clip', undefined, src ? { video: src.video.url, start: span.a.toFixed(3), end: span.b.toFixed(3) } : {}));
        });
        if (clips.length > 1) need.push('Không chia bước');
      }
      asset.push(ASSET_SCORE.video);
    }
    blocks.push(block('end', 'End', 'end', undefined, draft.content[tplOf('end', frame)!] ?? {}));

    const natural = blocks.reduce((t, b) => t + b.natural, 0), seconds = fit(blocks, target), off = Math.abs(seconds - target);
    if (off <= 1) why.push(`Vừa ${target} giây`); else need.push(`Dài ${seconds.toFixed(1)} giây (mục tiêu ${target})`);
    const parts: Parts = {
      // how far the preset's own length is from the wanted one (×2 or ÷2 = 0), less what stretching could not make up
      duration: durationPart(natural, seconds),
      purpose: p.purpose[draft.brief.type],
      assets: Math.round(asset.reduce((t, x) => t + x, 0) / asset.length),
      steps: p.body === 'step' && !n ? 0 : p.steps,
    };
    presets.push({ id: p.id, name: p.name, score: total(parts), parts, why, need, blocks, seconds });
  }
  // the AI's storyboard for this description leads; the library's presets follow by score (the alternatives)
  const ai = presets.filter(p => p.id.startsWith('ai')), lib = presets.filter(p => !p.id.startsWith('ai')).sort((a, b) => b.score - a.score);
  return { frame, target, presets: [...ai, ...lib].slice(0, MAX_PRESETS), hidden, skipped };
}

/* ---------- switching preset: what stays, what changes, what is set aside ---------- */
export function diffPresets(cur: PlanPreset, next: PlanPreset, target: number) {
  const part = (p: PlanPreset) => ({
    cover: p.blocks.find(b => b.role === 'cover'), steps: p.blocks.filter(b => b.kind === 'step'), clips: p.blocks.filter(b => b.kind === 'clip'), end: p.blocks.find(b => b.role === 'end'),
  });
  const a = part(cur), b = part(next), keep: string[] = [], chg: string[] = [], park: string[] = [];
  const title = (x?: PlanBlock) => x ? sceneById(x.sceneId)?.title ?? x.sceneId : '', pic = (x?: PlanBlock) => x ? pictureField(x.sceneId) : null;
  if (a.cover && b.cover) {
    keep.push('Headline, subline, chữ chip');
    if (a.cover.sceneId !== b.cover.sceneId) chg.push(`Mở đầu: ${title(a.cover)} → ${title(b.cover)}`);
    const pa = pic(a.cover), pb = pic(b.cover);
    if (pb && pb !== pa) chg.push(b.cover.inputs[pb] ? `${PICTURE_NAME[pb] ?? 'Hình'}: AI đã chọn ở GĐ 4` : `${PICTURE_NAME[pb] ?? 'Hình'}: cần chọn`);
    if (pa && pa !== pb && a.cover.inputs[pa]) park.push(`${PICTURE_NAME[pa] ?? 'Hình'} của bìa`);
  } else if (a.cover) park.push('Headline, subline, chữ chip', ...(pic(a.cover) ? [`${PICTURE_NAME[pic(a.cover)!] ?? 'Hình'} của bìa`] : []));
  else if (b.cover) chg.push(`Thêm mở đầu: ${title(b.cover)}`);
  if (a.steps.length && b.steps.length) keep.push(`${b.steps.length} block Bước: nhãn, headline, video, điểm bấm`);
  else if (a.steps.length) { park.push(`Chữ của ${a.steps.length} bước`); chg.push(b.clips.length > 1 ? `${a.steps.length} bước → ${b.clips.length} clip toàn khung, không chữ` : `${a.steps.length} bước nối thành 1 clip ${b.clips[0]?.seconds.toFixed(0) ?? ''} giây`); }
  else if (b.steps.length) chg.push(`${a.clips.length} clip → ${b.steps.length} block Bước có chữ`);
  else if (a.clips.length !== b.clips.length) chg.push(b.clips.length === 1 ? `${a.clips.length} đoạn video nối thành 1 clip` : `1 clip → ${b.clips.length} clip, mỗi đoạn một block`);
  else if (a.clips.length) keep.push(`${a.clips.length} đoạn video`);
  const ca = cur.blocks.filter(x => x.kind === 'content').length, cb = next.blocks.filter(x => x.kind === 'content').length;
  if (ca && !cb) park.push(`${ca} cảnh nội dung của storyboard`); else if (cb && ca !== cb) chg.push(`${cb} cảnh nội dung mới (chữ do AI viết riêng cho storyboard)`);
  if (a.end && b.end) keep.push('Block End');
  if (Math.abs(next.seconds - cur.seconds) > .5) chg.push(`Tổng ${next.seconds.toFixed(1)} giây (đang ${cur.seconds.toFixed(1)}, mục tiêu ${target})`);
  return { keep, chg, park };
}
