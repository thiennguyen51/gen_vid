/* Ask AI — from the user's need to a timeline. The model is called by /api/ai-plan; this is the page's side:
     1. the catalog   every scene of src/scenes that says what it is for (`ai` in its index.ts) and fits the clip's
                      frame, with its kind (cover / content / step / clip / end), its length and its input fields —
                      the scene's own definition is the format of the model's answer for it
     2. the call      askDraft sends the product, purpose and description + the scenarios of that purpose (or only the
                      preset the user chose) and their scenes; the model answers with a brief, a colour set and 1 storyboard: which scene after which,
                      each with the inputs of its template. For a picture it only says in a few words what the scene
                      needs — findPicture picks it (the user's pictures, then the Library, the product's first)
     3. the check     inputs a template does not have are dropped, texts are tidied and re-broken to fit their limits;
                      what still does not fit goes back to the model once to be shortened ("fix")
     4. the timeline  buildPlan turns the storyboard into blocks: the cut clips / screenshots go to the step and clip
                      scenes, each block gets its length so the clip lasts what was asked, what is missing is noted.
                      The blocks are loaded into the timeline.
   Changing only the wanted length needs no AI: refitSpeeds re-paces the blocks on the timeline. */
import library from 'virtual:library';
import { SCENES, sceneById, scenesOfKind } from '../scenes/_kit/registry';
import { accepts, defaultValues, durationOf, overLimit, type Field, type SceneKind, type TextLimit, type Values } from '../scenes/_kit/types';
import { THEMES, type ThemeId } from '../scenes/_banner/layout';
import { FRAMES, SPEED, firstFor, sameSize, type FrameId } from '../components/ClipBuilder';
import { LIB_ID, libraryName } from '../components/LibraryPanel';
import { autoInputs, clipSpan } from './blockInputs';
import { PURPOSES, scenarioById, scenariosFor, type Purpose, type Scenario } from './scenarios';
import { ANY_STYLE, STYLES, styleAllows, styleOfGroup, type VisualStyle } from './visualStyle';
import type { Asset, ClipAsset, ImageAsset, VideoSource } from '../types';

export const AI_DURATION = { choices: [6, 15, 30, 60], default: 15 };
const MAX_STEPS = 6, MAX_SHOTS = 12, SHOT_H = 384, DEFAULT_MAX = 160, LIB_SHORTLIST = 24;

/* ---------- the templates a storyboard is composed from ----------
   Every scene of src/scenes that says what it is for (`ai` in its index.ts) and is of the clip's frame. The scene's
   own description (`description`) is a note on how it was drawn; `ai` is when to use it. A scene without `ai` is not
   offered; a square one only in Vuông (exactly the frame's size, as everywhere). */
const storyTemplates = (frame: FrameId) => SCENES.filter(sc => !!sc.ai && !!sc.kind && !!sc.draw && sameSize(sc, frame)).map(sc => sc.id);
/** the scenes of a beat the clip's frame can use, best first */
export const beatTemplates = (ids: string[], frame: FrameId) => { const ok = new Set(storyTemplates(frame)); return ids.filter(id => ok.has(id)); };
/** a scenario this frame can play: every beat that is not optional has a scene of the frame */
export const scenarioFits = (sc: Scenario, frame: FrameId) => sc.beats.every(b => b.optional || beatTemplates(b.templates, frame).length > 0);
/** a scenario every chosen frame can play (the only ones offered: the clip is built in the main frame, Render plays it in
    the others) */
export const scenarioFitsAll = (sc: Scenario, frames: FrameId[]) => frames.every(f => scenarioFits(sc, f));

/* ---------- what the model gets ---------- */
const AI_FIELD = new Set<Field['type']>(['text', 'choice', 'image']);
const short = (s: string | undefined) => !s ? '' : s.length > DEFAULT_MAX ? s.slice(0, DEFAULT_MAX) + '…' : s;
const limitOf = (f: TextLimit) => ({ ...(f.maxChars ? { maxChars: f.maxChars } : {}), ...(f.maxLines ? { maxLines: f.maxLines } : {}) });
/** a picture field whose default is a real asset (the MoMo logo, a card gradient, a hand), not a placeholder: fixed */
const fixedPicture = (f: Field) => f.type === 'image' && !!f.default && !f.default.includes('/placeholder/');
/** the fields of a template the model may fill: text, choice, picture — not the clip-wide brand ones (logo, colour set),
    fixed pictures, positions, or the data of a recording */
const aiFields = (id: string) => Object.entries(sceneById(id)?.config ?? {}).filter(([, f]) => AI_FIELD.has(f.type) && !f.shared && !fixedPicture(f));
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

/* ---------- the draft — what the AI read and wrote, checked ---------- */
/** title / sub: the clip's headline and subline in the AI's words (a beat the model left out says them) */
export type Brief = { service: string; message: string; chip: string; title: string; sub: string; steps: string[] };
export type PlanAudio = { asset: string; start: number; volume: number };
/** a storyboard the AI composed: its own chain of scenes, each a template of the studio with its inputs
    step: which step of the brief a "step" / "clip" scene shows (1-based; its recording and texts come from there) ·
    whole: a Clip scene playing the whole recording (one block, not one per cut) */
export type StoryScene = { sceneId: string; kind: SceneKind; step: number | null; inputs: Values; whole?: boolean; /** the scenario's beat it plays */ beat?: string };
/** id / name: the scenario it follows */
export type Story = { id: string; name: string; why: string; scenes: StoryScene[] };
/** theme: the colour set the model chose for the clip (an id of THEMES; null: it named none) · style: the clip's visual
    style — the one asked, else the model's, else the one the first Library picture fixed (null: none) · styleBy: who */
export type Draft = { brief: Brief; story: Story; theme: ThemeId | null; style: VisualStyle | null; styleBy: 'user' | 'ai' | 'first' | null; audio: PlanAudio[]; notes: string[]; model: string; sawImages: boolean };
/** a text over its template's limits: where it is (plan.<i>.<field>), what it must fit */
type Over = { id: string; template: string; field: string; label: string; value: string; maxChars?: number; maxLines?: number; problem: string; set: (v: string) => void };

const s = (v: unknown) => typeof v === 'string' ? v.trim() : '';
const obj = (v: unknown): Record<string, unknown> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};

/* ---------- pictures: the model names a Library picture of its shortlist (or says in a few words what a scene needs), the
   page finds it ---------- */
type LibItem = (typeof library)[number];
const fold = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
const STOP = new Set(['momo', 'hinh', 'anh', 'icon', 'minh', 'hoa', 'app', 'tren', 'cua', 'cho', 'va', 'nguoi', 'dung', 'mot', 'cac', 'voi', 'trong']);
/** words that mean one thing together ("điện thoại" is not "điện"): a token each — these + the 2-word parts of the
    Library topics */
const COMPOUNDS = new Set([
  'dien thoai', 'hoa don', 'chuyen tien', 'nap tien', 'vi tra sau', 'the tin dung', 'tiet kiem', 'bao hiem', 'giao thong',
  'du lich', 'thanh toan', 'ngan hang', 'may bay', 'xe buyt', 'xe khach', 'tau hoa', 'khuon mat', 'chi tieu', 'khuyen mai',
  'giam gia', 'qua tang', 'li xi', 'than tai', 'ca phe', 'cong vien', 'nha mang', 'lua dao', 'tai chinh', 'dau tu', 'giai tri',
  'uu dai', 'voucher', 'ma qr', 'quet ma', 'hop qua', 'tien mat',
  ...library.flatMap(it => it.tags.flatMap(t => t.split(' & ').map(fold).filter(x => x.split(' ').length === 2))),
]);
const hasMarks = (w: string) => fold(w) !== w.toLowerCase();
/** the words of a text, lower case, compounds joined by "_" (the longest first, up to 3 words) */
function tokens(x: string): string[] {
  const ws = x.normalize('NFC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean), out: string[] = [];
  for (let i = 0; i < ws.length;) {
    const n = [3, 2].find(k => i + k <= ws.length && COMPOUNDS.has(fold(ws.slice(i, i + k).join(' '))));
    out.push(n ? ws.slice(i, i + n).join('_') : ws[i]); i += n ?? 1;
  }
  return out;
}
/** two words are the same: with their marks when both have some (a topic), else folded (file names have none) */
const sameWord = (a: string, b: string) => hasMarks(a) && hasMarks(b) ? a === b : fold(a) === fold(b);
/** the name a Library picture is known by (its file's words; an svg twin of a png gets " (svg)") — unique */
const LIB_NAME = new Map<LibItem, string>();
for (const it of library) {
  const base = libraryName(it.file);
  LIB_NAME.set(it, [...LIB_NAME.values()].includes(base) ? `${base} (${it.file.split('.').pop()})` : base);
}
const libName = (it: LibItem) => LIB_NAME.get(it) ?? libraryName(it.file);
/** the Library pictures a style allows */
export const libraryOf = (style: VisualStyle | null) => library.filter(it => styleAllows(style, it.group));
/** the pictures of a product a style allows (not the service icons, which every style may use) */
export const libraryFor = (product: string, style: VisualStyle | null) => libraryOf(style).filter(it => it.tags.includes(product) && !ANY_STYLE.includes(it.group));
/** what the model picks pictures from: the Library pictures the style allows (all groups when the model chooses the style),
    the product's first, then those whose topic / name the description mentions, then the others — at most n */
function shortlist(product: string, description: string, style: VisualStyle | null, n = LIB_SHORTLIST) {
  const words = tokens(`${product} ${description}`).filter(w => !STOP.has(fold(w)));
  const rank = (it: LibItem) => (it.tags.includes(product) ? 4 : 0)
    + (it.tags.some(t => t.split(' & ').some(part => tokens(part).every(w => words.some(x => sameWord(w, x))))) ? 2 : 0)
    + Math.min(2, tokens(`${libName(it)} ${it.tags.join(' ')}`).filter(h => words.some(w => sameWord(w, h))).length);
  return libraryOf(style).map((it, i) => ({ it, r: rank(it), i })).sort((a, b) => b.r - a.r || a.i - b.i).slice(0, n).map(x => x.it);
}
/** words: what the clip is about — the picture to look for when the model named none · style: the Library groups allowed
    (visualStyle.ts; null: any) · auto: no style asked — the first picture outside BU Icon fixes it */
type Pics = { assets: Asset[]; preferred: string[]; used: Set<string>; words: string; style: VisualStyle | null; auto: boolean };
/** small fixed marks of a template (a partner badge / logo, a QR code, a campaign logo, the part popping out of a card…):
    never a picture of the topic — left empty */
const MARK = /badge|logo|qr|camp|fill|partner|^pop$/i;
/** want: the model's answer for the picture — the name of a Library picture of its shortlist / of the user's, else a few
    words · f: the field it goes in (an icon looks in the icon groups first; a picture filling the scene / a card — a
    background, key visual, footage — never takes a service icon). The user's own picture when the answer names
    it; the Library picture it names (when the clip's style allows its group); else the Library picture whose topics /
    name match the words best, among the groups the style allows (never another group). Compounds count as one word
    ("điện" does not match "điện thoại"); one loose word is no match. A picture already used is taken again only when no
    other matches as well. null: nothing matches (the placeholder stays). */
function findPicture(want: string, name: string, f: Field, p: Pics): string | null {
  const raw = want.replace(/^asset:/, '').trim(), q = fold(raw);
  if (!q) return null;
  const mine = picturesOf(p.assets).find(a => a.id === raw || fold(a.name) === q || fold(a.name.replace(/\.[a-z0-9]+$/i, '')) === q);
  if (mine) return mine.url;
  const wide = /\/(visual_|clip_|main_visual)/.test(f.default ?? '');
  const pool = libraryOf(p.style).filter(it => !(wide && ANY_STYLE.includes(it.group)));
  /** a Library picture taken: with no style yet, the first one outside BU Icon fixes the clip's style */
  const take = (it: LibItem) => { if (p.auto && !p.style) p.style = styleOfGroup(it.group); return it.url; };
  const named = pool.find(it => fold(libName(it)) === q || fold(decodeURI(it.url)) === q);
  if (named) return take(named);
  const words = tokens(raw).filter(w => w.length > 1 && !STOP.has(fold(w))), icon = /icon/i.test(`${name} ${f.label} ${f.default ?? ''}`);
  const has = (list: string[], w: string) => list.some(h => sameWord(w, h));
  let best: { it: LibItem; score: number; used: boolean } | null = null;
  for (const it of pool) {
    const hay = tokens(`${it.tags.join(' ')} ${libraryName(it.file)}`);
    const topic = it.tags.filter(tg => tg.split(' & ').some(part => { const ws = tokens(part); return ws.length > 0 && ws.every(w => has(words, w)); })).length;
    const hits = words.filter(w => has(hay, w)).length;
    if (!topic && hits < 2) continue;   // one loose word is not a match
    const group = icon ? (/^(3D|BU Icon)$/.test(it.group) ? 1.5 : -1.5) : it.group === 'BU Icon' ? -1.5 : 0;
    const score = topic * 3 + hits + group + (p.preferred.includes(it.url) ? 3 : 0), used = p.used.has(it.url);
    // the same picture again only when nothing else matches as well
    if (!best || score > best.score || (score === best.score && best.used && !used)) best = { it, score, used };
  }
  return best && best.score > 0 ? take(best.it) : null;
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
/** product: a Library topic (its pictures come first) · purpose: picks the scenarios (with the duration: 6 s → bumper) ·
    scenarioId: the preset the user chose — the model gets only that one and must follow it */
/** frame: the main one (the clip is built there) · frames: every chosen one (default: frame) — a scenario must fit all ·
    style: the visual style asked (null: Tự động) */
export type AskInput = { product: string; purpose: Purpose; description: string; frame: FrameId; frames?: FrameId[]; duration: number; assets: Asset[]; sources: VideoSource[]; scenarioId?: string; style?: VisualStyle | null };
const OPEN_APP = /^m[ởo]\s+(app|ứng dụng)/i;
const isTheme = (t: string): t is ThemeId => Object.prototype.hasOwnProperty.call(THEMES, t);
/** One call: the brief + the colour set + 1 storyboard (which scene after which, each with the inputs of its template).
    Then the rewrite of the texts that do not fit. onStage: what is running. */
export async function askDraft(inp: AskInput, onStage: (stage: 'prepare' | 'write' | 'fix') => void, signal?: AbortSignal): Promise<Draft> {
  const F = FRAMES[inp.frame], offered = new Set(storyTemplates(inp.frame)), frames = inp.frames?.length ? inp.frames : [inp.frame];
  // the preset chosen, else the scenarios of the purpose (the ones made for a recording only when there is one); those this
  // frame can play (each beat that is not optional has a scene of the frame), and the scenes they use
  const inFrame = (ids: string[]) => ids.filter(id => offered.has(id));
  const chosen = inp.scenarioId ? scenarioById(inp.scenarioId) : undefined;
  if (inp.scenarioId && !chosen) throw new Error(`Không có đường dây "${inp.scenarioId}".`);
  const pool = chosen ? [chosen] : scenariosFor(inp.purpose, inp.duration).filter(sc => !sc.needsVideo || clipsOf(inp.assets).length > 0);
  const scenarios: Scenario[] = pool.filter(sc => scenarioFitsAll(sc, frames));
  const catalog = [...new Set(scenarios.flatMap(sc => sc.beats.flatMap(b => inFrame(b.templates))))];
  const labels = frames.map(f => FRAMES[f].label).join(', ');
  if (!scenarios.length) throw new Error(chosen ? `Đường dây "${chosen.name}" chưa có đủ template các khung ${labels}.` : `Chưa có kịch bản nào cho mục đích này dùng được ở các khung ${labels}.`);
  onStage('prepare');
  const shots = await aiShots(inp.assets), fixed = stepsFixed(inp.assets);
  onStage('write');
  const r = await call({
    mode: 'plan', product: inp.product, purpose: PURPOSES.find(p => p.id === inp.purpose)?.label ?? inp.purpose,
    description: inp.description, duration: inp.duration, frame: `${F.label} (${F.w}×${F.h})`,
    steps_count: fixed || null, max_steps: MAX_STEPS, ...(chosen ? { scenario_chosen: chosen.id } : {}),
    ...(inp.style ? { visual_style: inp.style } : {}),
    visual_styles: STYLES.map(x => ({ id: x.id, label: x.label, groups: x.groups })),
    scenarios: scenarios.map(sc => ({ id: sc.id, name: sc.name, when: sc.when, beats: sc.beats.map(b => ({
      id: b.id, goal: b.goal, templates: inFrame(b.templates),
      ...(b.repeat === 'steps' ? { scenes: 'một cảnh cho mỗi bước' } : b.repeat ? { scenes: `1–${b.repeat} cảnh` } : {}), ...(b.optional ? { optional: true } : {}),
    })).filter(b => b.templates.length) })),
    templates: catalog.map(templateOut),
    themes: Object.entries(THEMES).map(([id, t]) => ({ id, label: t.label })),
    pictures: picturesOf(inp.assets).map(a => a.name),   // the user's own pictures, by name (blob URLs stay in the page)
    // the Library pictures it may name (the style's groups; all when it chooses the style)
    library: shortlist(inp.product, inp.description, inp.style ?? null).map(it => ({ name: libName(it), group: it.group, topics: it.tags })),
    shots,
  }, signal);

  const d = obj(r.data), b0 = obj(d.brief), over: Over[] = [], notes: string[] = [];
  // the Library pictures of the product come first when a picture is looked for
  const pics: Pics = { assets: inp.assets, preferred: library.filter(it => it.tags.includes(inp.product)).map(it => it.url), used: new Set(), words: '',
    style: inp.style ?? null, auto: !inp.style };
  const brief: Brief = { service: s(b0.service), message: s(b0.message), chip: s(b0.chip), title: s(b0.title), sub: s(b0.sub),
    steps: (Array.isArray(b0.steps) ? b0.steps : []).map(s).filter(Boolean) };
  pics.words = `${inp.product} ${brief.service} ${brief.chip}`;
  // "mở app" is not a tap of the recording: when the steps come from the description, it is not a step
  const dropOpen = !fixed && brief.steps.length > 1 && OPEN_APP.test(brief.steps[0]);
  if (dropOpen) brief.steps.shift();
  const t = s(d.theme), theme = isTheme(t) ? t : null;
  // no style asked: the model's, else the first Library picture's (findPicture)
  const vs = s(d.visual_style), mine = STYLES.find(x => x.id === vs || x.label.toLowerCase() === vs.toLowerCase())?.id;
  if (!pics.style && mine) { pics.style = mine; pics.auto = false; }
  const styleBy = inp.style ? 'user' as const : mine ? 'ai' as const : null;

  // the plan: a scenario + one scene per beat (a scene of the beat's own list), each with the inputs its template takes
  const pl = obj(d.plan ?? (Array.isArray(d.plans) ? d.plans[0] : null)), want = s(pl.scenario);
  // only one scenario offered (a preset, the bumper): a misspelt id still means it
  const sc = scenarios.find(x => x.id === want || x.name === want) ?? (scenarios.length === 1 ? scenarios[0] : undefined);
  if (!sc) throw new Error(`AI chọn kịch bản "${want}" không có trong danh sách — thử mô tả rõ hơn, hoặc gửi lại.`);
  const rows: { beat: number; scene: StoryScene }[] = [];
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
    rows.push({ beat: bi, scene: { sceneId: id, kind: sceneById(id)!.kind!, step: Number.isInteger(n) && n >= 1 ? n : null, inputs: checkInputs(id, x.inputs, `plan.${j}`, pics, over, beat.picture), beat: beat.id, ...(beat.whole ? { whole: true } : {}) } });
  }
  sc.beats.forEach((beat, bi) => {
    const ids = inFrame(beat.templates);
    if (!ids.length || rows.some(r => r.beat === bi)) return;
    if (beat.repeat === 'steps') {   // the steps the model wrote in the brief but not as scenes: one step scene each
      const id = ids.find(x => sceneById(x)!.kind === 'step') ?? ids[0];
      brief.steps.slice(0, fixed || MAX_STEPS).forEach((h, i) => rows.push({ beat: bi,
        scene: { sceneId: id, kind: sceneById(id)!.kind!, step: i + 1, inputs: checkInputs(id, { headline: h }, `plan.s${i}`, pics, over), beat: beat.id } }));
      return;
    }
    // a beat the model left out (and the story needs): its first scene, saying the brief
    if (beat.optional) return;
    rows.push({ beat: bi, scene: { sceneId: ids[0], kind: sceneById(ids[0])!.kind!, step: null, inputs: checkInputs(ids[0], fromBrief(ids[0], brief), `plan.b${bi}`, pics, over, beat.picture), beat: beat.id, ...(beat.whole ? { whole: true } : {}) } });
  });
  const scenes = rows.map((r, k) => ({ ...r, k })).sort((a, b) => a.beat - b.beat || a.k - b.k).map(r => r.scene);
  // the step scenes in order: number them, and drop the "mở app" one with the brief's
  let k = 0;
  for (const x of scenes) if (x.kind === 'step' || x.kind === 'clip') k = x.step ??= k + 1;
  const open = scenes.findIndex(x => x.kind === 'step' && x.step === 1 && OPEN_APP.test(x.inputs.headline ?? ''));
  if (!fixed && open >= 0 && scenes.filter(x => x.kind === 'step').length > 1) {
    scenes.splice(open, 1);
    for (const x of scenes) if (x.step) x.step--;
  }
  if (!scenes.length) throw new Error('AI không dựng được cảnh nào dùng được — thử mô tả rõ hơn, hoặc gửi lại.');
  const story: Story = { id: sc.id, name: sc.name, why: s(pl.why), scenes };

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
      else notes.push(`Scene ${sceneById(o.template)!.title} chữ hơi dài (${o.label}: ${o.problem}) — sửa ở tab Text.`);
    }
  }
  return { brief, story, theme, style: pics.style, styleBy: styleBy ?? (pics.style ? 'first' : null), audio, notes: [...new Set(notes)], model: r.model ?? '', sawImages: !!r.sawImages };
}

/* ---------- a preset with no description: its chain with the templates' own sample texts, no AI ---------- */
/** how many step scenes a "steps" beat gets with no recording / screenshot */
const SAMPLE_STEPS = 2;
/** The Draft of a preset without the AI: one scene per beat (its first template of the frame — optional beats too), a
    "steps" beat one scene per cut clip / screenshot (else SAMPLE_STEPS), the whole-recording beat as one; each with the
    template's own sample texts (the ones the page would put over them — a cover's temporary title — are set back to the
    template's) and pictures. No brief, no colour set; the user's audio as askDraft puts it. buildPlan does the rest. */
export function presetDraft(scenarioId: string, frame: FrameId, assets: Asset[], style: VisualStyle | null = null, frames: FrameId[] = [frame]): Draft {
  const sc = scenarioById(scenarioId);
  if (!sc || !scenarioFitsAll(sc, frames)) throw new Error(`Đường dây này chưa có đủ template các khung ${frames.map(f => FRAMES[f].label).join(', ')}.`);
  const fixed = stepsFixed(assets), scenes: StoryScene[] = [];
  /** the template's own texts where the page's automatic inputs would cover them (not a step's "Bước n" label) */
  const sampleTexts = (id: string): Values => {
    const t = sceneById(id)!, cfg = t.config ?? {};
    return Object.fromEntries(Object.keys(autoInputs(t.kind!, id, undefined, undefined, 0))
      .filter(k => cfg[k]?.type === 'text' && k !== 'label').map(k => [k, cfg[k].default ?? '']));
  };
  let step = 0;
  for (const b of sc.beats) {
    const id = beatTemplates(b.templates, frame)[0];
    if (!id) continue;
    const kind = sceneById(id)!.kind!, n = b.repeat === 'steps' && !b.whole ? fixed || SAMPLE_STEPS : 1;
    for (let i = 0; i < n; i++)
      scenes.push({ sceneId: id, kind, step: kind === 'step' || kind === 'clip' ? ++step : null, inputs: sampleTexts(id), beat: b.id, ...(b.whole ? { whole: true } : {}) });
  }
  const audio: PlanAudio[] = own(assets).flatMap((a, i) => a.kind === 'audio' ? [{ asset: a.id, start: 0, volume: i ? .3 : 1 }] : []);
  return { brief: { service: '', message: '', chip: '', title: '', sub: '', steps: [] }, story: { id: sc.id, name: sc.name, why: '', scenes },
    theme: null, style, styleBy: style ? 'user' : null, audio, notes: [], model: '', sawImages: false };
}

/* ---------- the storyboard → the timeline's blocks ---------- */
/** natural: the block's own length · seconds: on the timeline (natural / speed) · beat: the templates of the scenario's
    beat it plays (Render takes the one of another frame from there when its own has no family version) */
export type PlanBlock = { sceneId: string; kind: SceneKind; asset: string | null; inputs: Values; natural: number; speed: number; seconds: number; beat?: string[] };
/** need: what is missing (shown to the user) · placeholders: picture fields left on the template's placeholder */
export type Plan = { blocks: PlanBlock[]; seconds: number; need: string[]; placeholders: number };

/** the screen of a step block that has no clip / screenshot yet */
export const PLACEHOLDER_SCREEN = JSON.stringify([{ src: '/momo/placeholder/screen.svg', hl: '', pop: '' }]);
const clampTo = (v: number, min: number, max: number) => Math.round(Math.min(max, Math.max(min, v)) * 100) / 100;

/** The timing: the opening and the end keep their own pace, the blocks between them share what is left of the wanted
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

/** noEnd: no End logo added (the bumper) */
export function buildPlan(draft: Draft, frame: FrameId, target: number, assets: Asset[], sources: VideoSource[], noEnd = false): Plan {
  const clips = clipsOf(assets), shots = screenshotsOf(assets), srcOf = (id: string) => sources.find(x => x.id === id);
  const endTpl = firstFor(scenesOfKind('end').filter(sc => !!sc.draw), frame), scenario = scenarioById(draft.story.id);
  /** the story scene being placed (its beat goes on its blocks) */
  let cur: StoryScene | undefined;
  /** a block: its template, what it takes, how long it is on its own */
  const block = (id: string, a: Asset | undefined, inputs: Values, stepNo = 0): PlanBlock => {
    const sc = sceneById(id)!, src = a?.kind === 'clip' ? srcOf(a.source) : undefined;
    const all = { ...autoInputs(sc.kind!, id, a, src, stepNo), ...inputs }, v = defaultValues(sc.config);
    for (const k of Object.keys(v)) if (k in all && accepts(sc.config![k], all[k])) v[k] = all[k];
    const beat = cur?.beat ? scenario?.beats.find(b => b.id === cur!.beat)?.templates : undefined;
    return { sceneId: id, kind: sc.kind!, asset: a?.id ?? null, inputs, natural: durationOf(sc, v), speed: 1, seconds: 0, ...(beat ? { beat } : {}) };
  };

  const need: string[] = [], blocks: PlanBlock[] = [], usedSteps = new Set<number>();
  let nextStep = 0, noPicture = 0, emptyClip = false, whole = false;
  /** no recording yet: one Clip block stays, on its placeholder (a cut clip dropped on it later plays there) */
  const placeholderClip = (id: string) => {
    if (emptyClip) return;
    emptyClip = true; blocks.push(block(id, undefined, {})); need.push('Chưa có video cho block Clip');
  };
  for (const sc of draft.story.scenes) {
    cur = sc;
    if (sc.kind === 'clip' && sc.whole) {   // the whole recording as one clip: from its first cut to its last (once)
      if (whole) continue;
      whole = true;
      const ids = [...new Set(clips.map(c => c.source))];
      if (!ids.length) { placeholderClip(sc.sceneId); continue; }
      for (const sid of ids) {
        const mine = clips.filter(c => c.source === sid), src = srcOf(sid);
        const span = { a: clipSpan(mine[0].units).a, b: clipSpan(mine[mine.length - 1].units).b };
        blocks.push(block(sc.sceneId, undefined, src ? { video: src.video.url, start: span.a.toFixed(3), end: span.b.toFixed(3) } : {}));
      }
      clips.forEach((_, i) => usedSteps.add(i));
      continue;
    }
    if (sc.kind === 'step' || sc.kind === 'clip') {
      const i = sc.step ? sc.step - 1 : nextStep; nextStep = i + 1;
      const a = clips[i] ?? (sc.kind === 'step' ? shots[i] : undefined);
      if (sc.kind === 'clip' && !a) { if (!clips.length) placeholderClip(sc.sceneId); continue; }   // nothing to play
      if (usedSteps.has(i) && sc.kind === 'step') continue;
      usedSteps.add(i);
      // a step with nothing to show yet: the phone stays, on the placeholder screen — a clip / screenshot put on the block
      // later takes its place
      blocks.push(block(sc.sceneId, a, sc.kind === 'step' ? { ...sc.inputs, ...(a ? {} : { screens: PLACEHOLDER_SCREEN }) } : {}, i + 1));
      continue;
    }
    blocks.push(block(sc.sceneId, undefined, sc.inputs));
    for (const [k, f] of aiFields(sc.sceneId)) if (f.type === 'image' && !MARK.test(k) && !sc.inputs[k]) noPicture++;
  }
  cur = undefined;
  if (!blocks.length) return { blocks, seconds: 0, need: ['Không có cảnh nào dựng được'], placeholders: 0 };
  if (!noEnd && !blocks.some(b => b.kind === 'end') && endTpl) blocks.push(block(endTpl, undefined, {}));   // a clip ends on the logo
  const stepBlocks = blocks.filter(b => b.kind === 'step' || b.kind === 'clip').length;
  if (noPicture) need.push(`${noPicture} hình chưa có (đang là placeholder)`);
  if (stepBlocks && !clips.length && !shots.length && !emptyClip) need.push('Bước chưa có video');
  if (clips.length && usedSteps.size < clips.length) need.push(`Chưa dùng ${clips.length - usedSteps.size} đoạn video`);
  const seconds = fit(blocks, target);
  if (Math.abs(seconds - target) > 1) need.push(`Dài ${seconds.toFixed(1)} giây (mục tiêu ${target})`);
  return { blocks, seconds, need, placeholders: noPicture };
}

/** new speeds for the blocks on the timeline so the clip lasts `target` (the same pacing as buildPlan) */
export function refitSpeeds(items: { kind: SceneKind; natural: number }[], target: number): number[] {
  const blocks: PlanBlock[] = items.map(x => ({ sceneId: '', kind: x.kind, asset: null, inputs: {}, natural: x.natural, speed: 1, seconds: 0 }));
  fit(blocks, target);
  return blocks.map(b => b.speed);
}
