/* The link between the clip screen (App) and what drives it from outside: the AI tools (window.studio.*, automation.ts)
   and the Ask AI popup. App registers itself here (`onStudioApp`): the assets of its Asset tab, its timeline, and how to
   add files / Library pictures / recordings or put a clip on the timeline; it also publishes the assets (`publishAssets`)
   so the popup lists the same ones (`useStudioAssets`: attaching in the popup = adding to the Asset tab, removing an asset
   there removes it from the popup). Assets are named "asset:<id>" for the AI. */
import { useSyncExternalStore } from 'react';
import type { FrameId } from './components/ClipBuilder';
import type { SceneKind, Values } from './scenes/_kit/types';
import type { Unit, VideoInfo } from './types';

/** an asset of the Asset tab, as the AI and the popup see it (url: a blob / app URL of this page) */
export type AssetLite =
  | { kind: 'image'; id: string; name: string; url: string; w: number; h: number; library: boolean }
  | { kind: 'audio'; id: string; name: string; url: string; dur: number }
  | { kind: 'clip'; id: string; name: string; source: string; n: number; start: number; end: number; url: string; units: Unit[] }
  | { kind: 'recording'; id: string; name: string; url: string; dur: number; clips: string[] };
export type AssetsSnapshot = { assets: AssetLite[] };

/** the timeline as it is: blocks (template + the asset they take + the inputs edited on them), audio track, clip-wide inputs */
export type TimelineState = {
  frame: FrameId;
  blocks: { kind: SceneKind; template: string; asset: string | null; inputs: Values; speed: number; transition: boolean }[];
  audio: { asset: string; start: number; volume: number; speed: number }[];
  shared: Values;
};
/** a clip to put on the timeline (window.studio.loadTimeline): blocks take an asset (id), a recording cut by
    analyze_recording, or a picture by URL; audio items an asset (id) or a file URL */
export type TimelineLoad = {
  frame: FrameId;
  mode: 'replace' | 'append';
  blocks: { kind: SceneKind; template: string; asset?: string; clip?: { analysis: string; segment: number }; image?: { url: string; name: string }; inputs: Values; speed?: number; transition?: boolean }[];
  analyses: Record<string, { info: VideoInfo; units: Unit[]; steps: Unit[][] }>;
  audio: { asset?: string; url: string; name: string; dur: number; start: number; volume: number; speed: number }[];
};

export type StudioApp = {
  assets(): AssetLite[];
  timeline(): TimelineState;
  load(t: TimelineLoad): void;
  /** files → assets: a picture / audio at once, a recording once split (no review: the default cut); null = not taken */
  addFiles(files: File[]): Promise<(string | null)[]>;
  /** a Library picture → its asset id */
  addLibrary(url: string): string;
};

let app: StudioApp | null = null;
export function onStudioApp(a: StudioApp) { app = a; return () => { if (app === a) app = null; }; }
/** the clip screen, or an error saying it is not open */
export function studioApp() {
  if (!app) throw new Error('Tab này không mở màn dựng clip — mở MoMo Studio (#/) rồi thử lại.');
  return app;
}

/* ---------- assets, published for the popup ---------- */
let snap: AssetsSnapshot = { assets: [] };
const subs = new Set<() => void>();
export function publishAssets(s: AssetsSnapshot) { snap = s; subs.forEach(f => f()); }
export const useStudioAssets = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => snap);

export const REF = 'asset:';
export const refOf = (id: string) => REF + id;
export const idOf = (ref: string) => ref.startsWith(REF) ? ref.slice(REF.length) : null;
