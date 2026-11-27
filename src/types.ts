/** Normalised rectangle (0..1 of the video frame). */
export type Box = { x: number; y: number; w: number; h: number };

export type VideoInfo = { url: string; name: string; vw: number; vh: number; dur: number };

/**
 * One screen of a screen recording, as read by detectScenes (legacy: the "unit" / "sub" objects).
 * The clip plays a…b, freezes on b (the frame before the press) with the highlight `hl`, then the
 * next unit starts at the press so the pressed state + screen change are visible.
 */
export type Unit = {
  a: number;              // clip start (s)
  b: number;              // freeze frame: the control is still un-pressed here
  end: number;            // where the screen really changes
  settle?: number;        // the screen has finished coming in (transition / app-open animation over) — a step's clip starts here
  hl: Box | null;         // tapped control (null = no tap: loading / result screen)
  tp: number | null;      // press start
  tk: number | null;      // frame where the press was seen
  post: number;           // live window after the press (switch turning green), s
  pend?: number;          // end of that live window
  postD: number | null;   // how much the page around the control moved after the press
  same: boolean;          // same screen as the previous unit (nav-bar strip matches)
  pop: Box | null;        // popup / bottom sheet on that screen
  hlUser?: boolean;       // highlight drawn by the user
  hlAuto?: boolean;       // highlight found by the detector
  thumbURL?: string;      // freeze-frame thumbnail (JPEG data URL)
};

/* ---------- assets (block "Asset"): what the clip can be built from ---------- */
/** a screen recording that was split: its screens (kept for "Chọn lại cách tách") */
export type VideoSource = { id: string; video: VideoInfo; units: Unit[] };
/** one cut of a recording: the screens of one tap (or two on the same screen) — its clip is a → end of the last screen */
export type ClipAsset = { kind: 'clip'; id: string; source: string; n: number; units: Unit[] };
export type ImageAsset = { kind: 'image'; id: string; url: string; name: string; w: number; h: number };
export type AudioAsset = { kind: 'audio'; id: string; url: string; name: string; dur: number };
export type Asset = ClipAsset | ImageAsset | AudioAsset;
