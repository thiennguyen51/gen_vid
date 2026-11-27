import type { FC } from 'react';

/** name → url. Fixed images (not editable); the canvas gets the decoded image under the same name. */
export type SceneAssets = Record<string, string>;
export type SceneImages = Record<string, HTMLImageElement>;
/** video fields, loaded (one element per stage — the canvas seeks its own copy) */
export type SceneVideos = Record<string, HTMLVideoElement>;

/* ---------- config: what the user can change in the viewer ---------- */
export type TextField = { type: 'text'; label: string; default: string; multiline?: boolean };
export type ImageField = { type: 'image'; label: string; default?: string };     // url ('' / missing = no image)
export type ColorField = { type: 'color'; label: string; default: string };      // #rrggbb
/** one of a fixed set (e.g. a colour set of the brand): value = the option's `value`; `swatch` = colours shown on its button */
export type ChoiceOption = { value: string; label: string; swatch?: string[] };
export type ChoiceField = { type: 'choice'; label: string; default: string; options: ChoiceOption[] };
/** a region of the picture in another (image) field: "x,y,w,h" as fractions of that picture, '' = none */
export type BoxField = { type: 'box'; label: string; image: string; default: string };
export type VideoField = { type: 'video'; label: string; default?: string };     // url ('' = none)
/** structured data passed in by code (e.g. the screens of a split step, as JSON) — shown, not edited */
export type DataField = { type: 'data'; label: string; default: string };
/** a list of pictures, each with optional regions on it (e.g. screenshots + highlight / popup): JSON `ImageItem[]` */
export type ImagesField = { type: 'images'; label: string; boxes: Record<string, string>; default: string };
export type ImageItem = { src: string } & Record<string, string>;     // region values are "x,y,w,h" ('' = none)
/** shared: one value for the whole clip (Dựng clip) — brand inputs like the logo or the colour set: changed on one block,
    every block follows; a new block takes the clip's value */
export type Field = (TextField | ImageField | ColorField | ChoiceField | BoxField | VideoField | DataField | ImagesField) & { shared?: boolean };
export type SceneConfig = Record<string, Field>;

/** Every field's current value is a string: the text, the image url, the #rrggbb colour. */
export type Values = Record<string, string>;
export type ValuesOf<C extends SceneConfig> = { [K in keyof C]: string };

export const text = (label: string, value: string, multiline = false): TextField => ({ type: 'text', label, default: value, multiline });
export const image = (label: string, url?: string): ImageField => ({ type: 'image', label, default: url });
export const color = (label: string, value: string): ColorField => ({ type: 'color', label, default: value });
export const choice = (label: string, value: string, options: ChoiceOption[]): ChoiceField => ({ type: 'choice', label, default: value, options });
export const clipWide = <F extends Field>(f: F): F => ({ ...f, shared: true });
/** a value the field accepts (a choice only takes one of its options) */
export const accepts = (f: Field, v: string) => f.type !== 'choice' || f.options.some(o => o.value === v);
export const box = (label: string, image: string, value: Box | null = null): BoxField => ({ type: 'box', label, image, default: formatBox(value) });
export const video = (label: string, url?: string): VideoField => ({ type: 'video', label, default: url });
export const data = (label: string, value: unknown): DataField => ({ type: 'data', label, default: JSON.stringify(value) });
/** images(nhãn, { tên vùng: nhãn }, mặc định) — each item: { src, <vùng>: Box | null } */
export const images = (label: string, boxes: Record<string, string> = {}, items: ({ src: string } & Record<string, unknown>)[] = []): ImagesField =>
  ({ type: 'images', label, boxes, default: JSON.stringify(items.map(it => Object.fromEntries(Object.entries(it).map(([k, v]) => [k, k === 'src' ? v : formatBox(v as Box | null)])))) });
export function parseImages(s: string | undefined): ImageItem[] {
  try { const d = JSON.parse(s || '[]'); return Array.isArray(d) ? d.filter(x => x && typeof x.src === 'string' && x.src) : []; }
  catch { return []; }
}
/** where the canvas finds item i of an `images` field in `images` */
export const imageKey = (field: string, i: number) => `${field}.${i}`;

export type Box = { x: number; y: number; w: number; h: number };
export const formatBox = (b: Box | null) => b ? [b.x, b.y, b.w, b.h].map(v => +v.toFixed(5)).join(',') : '';
export function parseBox(s: string | undefined): Box | null {
  const n = (s ?? '').split(',').map(Number);
  return n.length === 4 && n.every(isFinite) && n[2] > 0 && n[3] > 0 ? { x: n[0], y: n[1], w: n[2], h: n[3] } : null;
}
export const defineConfig = <C extends SceneConfig>(c: C) => c;
export const defaultValues = (c: SceneConfig = {}): Values => Object.fromEntries(Object.entries(c).map(([k, f]) => [k, f.default ?? '']));

/* ---------- scene ---------- */
/** Props of the Design (React) version: everything must be a function of `t` and `values`. */
export type SceneProps<V = Values> = { t: number; assets: SceneAssets; values: V };

/** Render (canvas) version: draw the frame at time t (s). Image fields are in `images` under their field name,
    next to the fixed assets. The context is reset (identity, alpha 1, no filter, cleared) before each call. */
export type DrawFn<V = Values> = (ctx: CanvasRenderingContext2D, t: number, images: SceneImages, values: V, videos: SceneVideos) => void;

/** Where a scene can be used when building a clip: opening cover, one step, closing end. */
export type SceneKind = 'cover' | 'clip' | 'step' | 'end';

export type SceneDef<V = Values> = {
  title: string;
  kind?: SceneKind;         // listed as a template of that kind (no kind = only in the scene gallery)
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
};

export type RegisteredScene = SceneDef & { id: string };

export const defineScene = <V,>(s: SceneDef<V>) => s;
export const durationOf = (s: SceneDef, v: Values) => typeof s.duration === 'function' ? s.duration(v) : s.duration;
/** the frame that stands for the scene (thumbnails, previews before playing) */
export const posterOf = (s: SceneDef, v: Values) => s.poster ? s.poster(v) : durationOf(s, v);
