import type { FC } from 'react';

/** name → url. Fixed images (not editable); the canvas gets the decoded image under the same name. */
export type SceneAssets = Record<string, string>;
export type SceneImages = Record<string, HTMLImageElement>;
/** video fields, loaded (one element per stage — the canvas seeks its own copy) */
export type SceneVideos = Record<string, HTMLVideoElement>;

/* ---------- config: what the user can change in the viewer ---------- */
/** limits a template sets on its text (it knows its own layout): characters per line (markup not counted), lines */
export type TextLimit = { maxChars?: number; maxLines?: number };
export type TextField = { type: 'text'; label: string; default: string; multiline?: boolean } & TextLimit;
/** a number in [min, max] (value: its decimal string), e.g. a position in px */
export type NumberField = { type: 'number'; label: string; default: string; min: number; max: number; step: number; unit: string };
export type ImageField = { type: 'image'; label: string; default?: string };     // url ('' / missing = no image)
export type ColorField = { type: 'color'; label: string; default: string };      // #rrggbb
/** one of a fixed set (e.g. a colour set of the brand): value = the option's `value`; `swatch` = colours shown on its button */
export type ChoiceOption = { value: string; label: string; swatch?: string[] };
export type ChoiceField = { type: 'choice'; label: string; default: string; options: ChoiceOption[] };
/** a region of the picture in another (image) field: "x,y,w,h" as fractions of that picture, '' = none */
export type BoxField = { type: 'box'; label: string; image: string; default: string };
/** several regions on the picture of another (image) field, in order (e.g. highlights shown one after another):
    JSON array of "x,y,w,h" */
export type BoxesField = { type: 'boxes'; label: string; image: string; default: string };
export type VideoField = { type: 'video'; label: string; default?: string };     // url ('' = none)
/** structured data passed in by code (e.g. the screens of a split step, as JSON) — shown, not edited */
export type DataField = { type: 'data'; label: string; default: string };
/** a list of pictures, each with optional regions on it (e.g. screenshots + highlight / popup): JSON `ImageItem[]` */
export type ImagesField = { type: 'images'; label: string; boxes: Record<string, string>; default: string };
export type ImageItem = { src: string } & Record<string, string>;     // region values are "x,y,w,h" ('' = none)
/** a list of shots, in order: each one picture or video clip + its text (e.g. one notification per shot): JSON `ShotItem[]` */
export type ShotsField = { type: 'shots'; label: string; textLabel: string; multiline: boolean; default: string } & TextLimit;   // limit: the text of each shot
export type ShotItem = { src: string; kind: 'image' | 'video'; text: string };
/** shared: one value for the whole clip (Dựng clip) — brand inputs like the logo or the colour set: changed on one block,
    every block follows; a new block takes the clip's value */
export type Field = (TextField | NumberField | ImageField | ColorField | ChoiceField | BoxField | BoxesField | ShotsField | VideoField | DataField | ImagesField) & { shared?: boolean };
export type SceneConfig = Record<string, Field>;

/** Every field's current value is a string: the text, the image url, the #rrggbb colour. */
export type Values = Record<string, string>;
export type ValuesOf<C extends SceneConfig> = { [K in keyof C]: string };

export const text = (label: string, value: string, multiline = false, limit: TextLimit = {}): TextField => ({ type: 'text', label, default: value, multiline, ...limit });
/** how long a text is, as the limits count it: the longest line without markup (*…*, "…", […], _…_, {…}) and the lines */
export function textSize(v: string) {
  const lines = v.split('\n').filter(l => l.trim());
  return { chars: Math.max(0, ...lines.map(l => l.replace(/[*"“”_\[\]{}]/g, '').trim().length)), lines: lines.length };
}
/** what is over the limits of a text ('' = fits) */
export function overLimit(f: TextLimit, v: string) {
  const s = textSize(v), out: string[] = [];
  if (f.maxChars && s.chars > f.maxChars) out.push(`dòng dài nhất ${s.chars} ký tự (tối đa ${f.maxChars})`);
  if (f.maxLines && s.lines > f.maxLines) out.push(`${s.lines} dòng (tối đa ${f.maxLines})`);
  return out.join(', ');
}
/** number(nhãn, mặc định, { min, max, step?, unit? }) — read with Number(v.x) */
export const number = (label: string, value: number, o: { min: number; max: number; step?: number; unit?: string }): NumberField =>
  ({ type: 'number', label, default: String(value), min: o.min, max: o.max, step: o.step ?? 1, unit: o.unit ?? '' });
export const image = (label: string, url?: string): ImageField => ({ type: 'image', label, default: url });
export const color = (label: string, value: string): ColorField => ({ type: 'color', label, default: value });
export const choice = (label: string, value: string, options: ChoiceOption[]): ChoiceField => ({ type: 'choice', label, default: value, options });
export const clipWide = <F extends Field>(f: F): F => ({ ...f, shared: true });
/** a value the field accepts (a choice only takes one of its options, a number one in its range) */
export const accepts = (f: Field, v: string) =>
  f.type === 'choice' ? f.options.some(o => o.value === v)
  : f.type === 'number' ? v.trim() !== '' && isFinite(Number(v)) && Number(v) >= f.min && Number(v) <= f.max
  : true;
export const box = (label: string, image: string, value: Box | null = null): BoxField => ({ type: 'box', label, image, default: formatBox(value) });
/** boxes(nhãn, trường ảnh đi kèm, các vùng mặc định) — read with parseBoxes */
export const boxes = (label: string, image: string, value: Box[] = []): BoxesField => ({ type: 'boxes', label, image, default: JSON.stringify(value.map(formatBox)) });
export const video = (label: string, url?: string): VideoField => ({ type: 'video', label, default: url });
export const data = (label: string, value: unknown): DataField => ({ type: 'data', label, default: JSON.stringify(value) });
/** images(nhãn, { tên vùng: nhãn }, mặc định) — each item: { src, <vùng>: Box | null } */
export const images = (label: string, boxes: Record<string, string> = {}, items: ({ src: string } & Record<string, unknown>)[] = []): ImagesField =>
  ({ type: 'images', label, boxes, default: JSON.stringify(items.map(it => Object.fromEntries(Object.entries(it).map(([k, v]) => [k, k === 'src' ? v : formatBox(v as Box | null)])))) });
export function parseImages(s: string | undefined): ImageItem[] {
  try { const d = JSON.parse(s || '[]'); return Array.isArray(d) ? d.filter(x => x && typeof x.src === 'string' && x.src) : []; }
  catch { return []; }
}
/** shots(nhãn, nhãn chữ, mặc định, nhiều dòng?) — each item: { src, kind ('image' | 'video'; guessed from the file name when
    missing), text }. The canvas finds shot i in `images` (picture) or `videos` (clip) under imageKey(field, i). */
export const shots = (label: string, textLabel: string, items: { src: string; kind?: ShotItem['kind']; text: string }[] = [], multiline = true, limit: TextLimit = {}): ShotsField =>
  ({ type: 'shots', label, textLabel, multiline, default: JSON.stringify(items.map(shotOf)), ...limit });
const isVideoURL = (u: string) => /\.(mp4|m4v|mov|webm)([?#]|$)/i.test(u);
const shotOf = (x: { src?: unknown; kind?: unknown; text?: unknown }): ShotItem => {
  const src = typeof x.src === 'string' ? x.src : '';
  return { src, kind: x.kind === 'video' || x.kind === 'image' ? x.kind : isVideoURL(src) ? 'video' : 'image', text: typeof x.text === 'string' ? x.text : '' };
};
export function parseShots(s: string | undefined): ShotItem[] {
  try { const d = JSON.parse(s || '[]'); return Array.isArray(d) ? d.filter(x => x && typeof x === 'object').map(shotOf) : []; }
  catch { return []; }
}
/** where the canvas finds item i of an `images` (or `shots`) field in `images` / `videos` */
export const imageKey = (field: string, i: number) => `${field}.${i}`;

export type Box = { x: number; y: number; w: number; h: number };
export const formatBox = (b: Box | null) => b ? [b.x, b.y, b.w, b.h].map(v => +v.toFixed(5)).join(',') : '';
export function parseBox(s: string | undefined): Box | null {
  const n = (s ?? '').split(',').map(Number);
  return n.length === 4 && n.every(isFinite) && n[2] > 0 && n[3] > 0 ? { x: n[0], y: n[1], w: n[2], h: n[3] } : null;
}
export function parseBoxes(s: string | undefined): Box[] {
  try { const d = JSON.parse(s || '[]'); return Array.isArray(d) ? d.map(x => parseBox(String(x))).filter((b): b is Box => !!b) : []; }
  catch { return []; }
}
export const defineConfig = <C extends SceneConfig>(c: C) => c;
export const defaultValues = (c: SceneConfig = {}): Values => Object.fromEntries(Object.entries(c).map(([k, f]) => [k, f.default ?? '']));

/* ---------- scene ---------- */
/** Props of the Design (React) version: everything must be a function of `t` and `values`. */
export type SceneProps<V = Values> = { t: number; assets: SceneAssets; values: V };

/** Render (canvas) version: draw the frame at time t (s). Image fields are in `images` under their field name,
    next to the fixed assets. The context is reset (identity, alpha 1, no filter, cleared) before each call. */
export type DrawFn<V = Values> = (ctx: CanvasRenderingContext2D, t: number, images: SceneImages, values: V, videos: SceneVideos) => void;

/** Where a scene can be used when building a clip: opening cover, full-frame clip, one step, a scene of its own
    (content: callout, notification…, takes no automatic inputs), closing end. */
export type SceneKind = 'cover' | 'clip' | 'step' | 'content' | 'end';
/** where the template is listed in the studio's Template tab (section · sub-group — labels and order in groups.ts):
    Cover: cover-text "Only Text" · cover-default "Default" · cover-other "Other" ·
    In Flow: flow-raw "Raw Source" · flow-default "Default" · flow-mockup "Mock Up" ·
    Ending: end-animation "Animation" · end-cta "CTA" · end-mockup "Mock up UI" */
export type SceneGroup = 'cover-text' | 'cover-default' | 'cover-other' | 'flow-raw' | 'flow-default' | 'flow-mockup' | 'end-animation' | 'end-cta' | 'end-mockup';

export type SceneDef<V = Values> = {
  title: string;
  kind?: SceneKind;         // listed as a template of that kind (no kind = only in the scene gallery)
  /** its sub-group in the Template tab (missing = the default of its kind, see groups.ts) — must sit in the section of its kind */
  group?: SceneGroup;
  /** for "Ask AI": what the scene is for and when to use it, in a sentence or two (Vietnamese — it is sent to the model
      with the scene's kind, length and input fields). No `ai` = the AI is not offered this template. A scene that only
      suits one campaign says so ("CHỈ cho …"). */
  ai?: string;
  /** an exit for a template without its own (see leave.ts): 'text' = text rows leave as a step's + dip to black, 'fade' = dip to black */
  leave?: 'text' | 'fade';
  isNew?: boolean;          // brought in from the extra pack (src/scenes_extra), not tried in real clips yet — tagged "New"
  beta?: boolean;           // waiting for the user's review (its inputs were reworked) — tagged "Beta" instead of "New"
  description?: string;
  width: number;            // px of the output frame (1920×1080, 1080×1920…)
  height: number;
  duration: number | ((values: V) => number);   // s — a function when it depends on the content (e.g. number of screens)
  fps?: number;             // default 30
  poster?: (values: V) => number;   // s — the still shown before playing (default: the last frame)
  config?: SceneConfig;
  Dom: FC<SceneProps<V>>;
  draw?: DrawFn<V> | null;  // null / missing = not ported yet
  fonts?: string[];         // CSS font shorthands to load before drawing, e.g. '400 105px "Momo Trust Display"'
  assets?: SceneAssets;
  /** pictures derived from the inputs, loaded like the fixed assets (draw gets them under these names) — e.g. a fixed
      picture recoloured to the clip's colour set (recolorUrl, recolor.ts) */
  derived?: (values: V) => SceneAssets;
};

export type RegisteredScene = SceneDef & { id: string; /** its folder under src/ */ dir: 'scenes' | 'scenes_extra' };

export const defineScene = <V,>(s: SceneDef<V>) => s;
export const durationOf = (s: SceneDef, v: Values) => typeof s.duration === 'function' ? s.duration(v) : s.duration;
/** the frame that stands for the scene (thumbnails, previews before playing) */
export const posterOf = (s: SceneDef, v: Values) => s.poster ? s.poster(v) : durationOf(s, v);
