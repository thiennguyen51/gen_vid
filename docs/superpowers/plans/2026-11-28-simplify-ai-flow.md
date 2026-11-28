# Simplify AI flow — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thay nút ✨ Ask AI bằng flow 3 bước Nhu cầu → Chi tiết → Render, AI nạp thẳng 1 line preset vào timeline.

**Architecture:** Logic AI (`scenarios.ts`, `aiPlan.ts`, `api/ai-plan.ts`) chỉ còn 1 plan, kịch bản chọn theo Mục đích (6 s → Bumper), model trả thêm `theme`. `App.tsx` giữ nhu cầu + bước hiện tại + giá trị AI đã điền (nhãn AI tính ra từ đó). `ClipBuilder.tsx` bỏ Inspector phải, panel trái đổi theo bước: `NeedForm` / `DetailPanel` (4 tab) / `RenderStep`. Phần phát preview tách ra `clipStage.tsx` để Render dùng lại.

**Tech Stack:** Vite 5, React 18, TypeScript 5.6. Không có test runner — kiểm bằng `yarn build` (tsc + vite build) và thử tay bằng `yarn dev` (Chrome).

**Spec:** `docs/superpowers/specs/2026-11-28-simplify-ai-flow-design.md`

**Ghi chú TDD:** repo không có test runner; thêm framework chỉ cho việc này là ngoài phạm vi. Mỗi task kết thúc bằng `yarn build` phải pass; task cuối thử tay 4 ca của spec.

**Git:** làm trên `feature/simplify-ai-flow`. Chỉ commit khi người dùng bảo (các bước "Commit" dưới đây là điểm dừng gợi ý).

---

## File map

| File | Việc |
|---|---|
| `src/lib/scenarios.ts` | + `Purpose`, `PURPOSES`, `purposes` trên kịch bản, kịch bản `bumper`, `scenariosFor()` |
| `src/lib/aiPlan.ts` | bỏ preset / chấm điểm / phương án 2 / rewrite; `AskInput` thêm `product`, `purpose`; `Draft` 1 `story` + `theme`; `buildPlan` trả 1 plan; + `refitSpeeds()` |
| `api/ai-plan.ts` | prompt 1 plan + `theme` + `product` / `purpose`; bỏ mode `rewrite`; chú thích Gemini |
| `src/components/clipStage.tsx` (mới) | `useSegments`, `SegStage`, `useAudioPlayback`, `Seg`, `playable()` — tách từ ClipBuilder |
| `src/components/NeedForm.tsx` (mới) | form bước 1 |
| `src/components/DetailPanel.tsx` (mới) | 4 tab bước 2 |
| `src/components/RenderStep.tsx` (mới) | bước 3: preview các khung + xuất |
| `src/components/Mascot.tsx` (mới) | mascot bay + bong bóng |
| `src/components/TemplateInputs.tsx` | `AiInputs` = `{ values }`; + prop `only` lọc field |
| `src/components/ClipBuilder.tsx` | panel trái theo bước, bỏ Inspector + nút khung + `askAI`, nhãn AI trên block |
| `src/App.tsx` | state nhu cầu / bước / AI; chạy AI; bỏ locks / rewrite / preset |
| `src/components/AskAI.tsx` | xoá |
| `src/styles.css` | lưới 2 cột, style form / tab / mascot / render; bỏ `.ai-*` không dùng |
| `README.md` | mục Ask AI viết lại |

---

### Task 1: Kịch bản theo Mục đích + Bumper

**Files:** Modify `src/lib/scenarios.ts`

- [ ] **Step 1: Thêm kiểu Purpose và trường `purposes`**

Sau `export type Beat = {...}`:
```ts
/** what the clip is for — chosen in the form; it picks the scenarios the model may use */
export type Purpose = 'promo' | 'guide' | 'feature';
export const PURPOSES: { id: Purpose; label: string }[] = [
  { id: 'promo', label: 'Promotion' }, { id: 'guide', label: 'HDSD' }, { id: 'feature', label: 'Product feature' },
];
/** a clip this short is a bumper whatever its purpose */
export const BUMPER_MAX = 6;
export type Scenario = { id: string; name: string; when: string; purposes: Purpose[]; beats: Beat[]; /** no End logo added */ noEnd?: boolean };
```
(thay dòng `export type Scenario = ...` cũ.)

- [ ] **Step 2: Gắn `purposes` cho 4 kịch bản**

`problem-solving` → `purposes: ['feature']` · `tutorial` → `['guide']` · `feature-intro` → `['feature']` · `announcement` → `['promo']`.

- [ ] **Step 3: Thêm kịch bản Bumper (cuối mảng)**

```ts
  {
    id: 'bumper', name: 'Bumper 6 giây', purposes: [], noEnd: true,
    when: 'Clip rất ngắn (6 giây): một thông điệp duy nhất, chữ + hình.',
    beats: [
      { id: 'open', name: 'Mở màn', goal: 'Một thông điệp chính thật ngắn: tên sản phẩm / ưu đãi + một câu. Có hình.',
        templates: ['cover-mv', 'banner-ngang', 'cover-icon3d', 'banner-doc', 'banner-a30', 'banner-finhub'] },
      { id: 'close', name: 'Kết', optional: true,
        goal: 'Chỉ khi mô tả có một câu chốt / lời kêu gọi: chữ + hình chốt thông điệp. Không lặp lại cảnh mở màn.',
        templates: ['callout-ngang', 'ai-endcard-ngang', 'story-chip-doc'] },
    ],
  },
```

- [ ] **Step 4: Hàm chọn kịch bản**

Cuối file:
```ts
/** the scenarios the model may choose from: the bumper for a 6 s clip, else the ones of the purpose */
export const scenariosFor = (purpose: Purpose, duration: number) =>
  duration <= BUMPER_MAX ? SCENARIOS.filter(s => s.id === 'bumper') : SCENARIOS.filter(s => s.purposes.includes(purpose));
```
Sửa chú thích đầu file: model nhận các kịch bản của Mục đích (Product feature: 2), không còn tự chọn trong cả 4.

- [ ] **Step 5:** `yarn typecheck` → PASS (aiPlan.ts vẫn dùng `SCENARIOS`, chưa vỡ).

---

### Task 2: aiPlan.ts — 1 plan, theme, bỏ preset

**Files:** Modify `src/lib/aiPlan.ts`

- [ ] **Step 1: Xoá khối preset + chấm điểm**

Xoá: `Purpose`, `PURPOSES`, `PURPOSE_LABEL`, `TEMPLATES`, `Scene`, `PresetDef`, `PRESETS`, `WEIGHTS`, `ASSET_SCORE`, `tplOf`, `scenesOf`, `presetsFor`, `MAX_PRESETS`, `Parts`, `PlanPreset`, `Plan`, `contextOf`, `Applied`, `rewriteField`, `diffPresets`, `pictureField`, `PICTURE_NAME`, vòng `for (const p of usable)` trong `buildPlan`. Sửa header comment (bước 2: "1 storyboard"; bước 4: "loaded into the timeline").

- [ ] **Step 2: Hằng số + kiểu mới**

```ts
import { THEMES, type ThemeId } from '../scenes/_banner/layout';
import { SCENARIOS, scenariosFor, type Purpose, type Scenario } from './scenarios';

export const AI_DURATION = { choices: [6, 15, 30, 60], default: 15 };
const MAX_STEPS = 6, MAX_SHOTS = 12, SHOT_H = 384, DEFAULT_MAX = 160;

export type Brief = { service: string; message: string; chip: string; title: string; sub: string; steps: string[] };
export type Draft = { brief: Brief; story: Story; theme: ThemeId | null; audio: PlanAudio[]; notes: string[]; model: string; sawImages: boolean };
export type AskInput = { product: string; purpose: Purpose; description: string; frame: FrameId; duration: number; assets: Asset[]; sources: VideoSource[] };
export type PlanBlock = { sceneId: string; kind: SceneKind; asset: string | null; inputs: Values; natural: number; speed: number; seconds: number };
export type Plan = { blocks: PlanBlock[]; seconds: number; need: string[] };
```
`fromBrief` / `contextOf` dùng `Brief` mới (bỏ `type`, `purpose`).

- [ ] **Step 3: askDraft**

- Kịch bản: `const scenarios = scenariosFor(inp.purpose, inp.duration).filter(sc => sc.beats.every(b => b.optional || inFrame(b.templates).length));`
  Lỗi khi rỗng: `Chưa có kịch bản nào cho mục đích này ở khung ${F.label}.`
- Hình ưu tiên theo Product: `const preferred = library.filter(it => it.tags.includes(inp.product)).map(it => it.url);` → `pics = { assets, preferred, used, words: '' }`; `pics.words = \`${inp.product} ${brief.service} ${brief.chip}\``.
- Body gửi thêm: `product: inp.product, purpose: PURPOSES.find(p => p.id === inp.purpose)!.label, themes: Object.entries(THEMES).map(([id, t]) => ({ id, label: t.label }))`; bỏ `pictures` Library (giữ `pictures` = tên hình của người dùng).
- Đọc `d.plan` (một object; nếu model vẫn trả `plans` thì lấy `plans[0]`): `const pl = obj(d.plan ?? (Array.isArray(d.plans) ? d.plans[0] : null));`. Dựng `story` như vòng lặp cũ nhưng chỉ một lần; không có kịch bản hợp → throw như cũ.
- Theme: `const theme = (s(d.theme) in THEMES ? s(d.theme) : null) as ThemeId | null;`
- Bỏ `content` (chữ bìa preset) và khối `steps` riêng của preset — chữ bước lấy thẳng từ `story`. Nếu không có cảnh step nào mà `brief.steps` có, giữ nhánh cũ: thêm cảnh `step` theo `brief.steps` vào nhịp `steps` của kịch bản tutorial (dùng `fromBrief`-like `{ headline: h }`).
- Trả `{ brief, story, theme, audio, notes, model, sawImages }`.

- [ ] **Step 4: buildPlan trả 1 plan**

```ts
export function buildPlan(draft: Draft, frame: FrameId, target: number, assets: Asset[], sources: VideoSource[], noEnd = false): Plan
```
Giữ thân vòng `for (const [si, st] of draft.stories.entries())` cũ cho đúng `draft.story` (bỏ `pics`/`assetParts`/`parts`/`score`/`why`). Block không còn `role` / `name`. Không thêm End khi `noEnd` (Bumper). Trả `{ blocks, seconds, need }`.
`block()` cần template theo kind cho End mặc định: `const endTpl = firstFor(scenesOfKind('end'), frame)`.

- [ ] **Step 5: refitSpeeds — đổi thời lượng không gọi AI**

```ts
/** new speeds for the blocks on the timeline so the clip lasts `target` (the same pacing as buildPlan) */
export function refitSpeeds(items: { kind: SceneKind; natural: number }[], target: number): number[] {
  const blocks = items.map(x => ({ sceneId: '', kind: x.kind, asset: null, inputs: {}, natural: x.natural, speed: 1, seconds: 0 }));
  fit(blocks, target);
  return blocks.map(b => b.speed);
}
```

- [ ] **Step 6:** `yarn typecheck` → lỗi chỉ còn ở `AskAI.tsx` / `App.tsx` (sẽ thay ở Task 6–9). Ghi lại danh sách lỗi, không sửa vá.

---

### Task 3: api/ai-plan.ts

**Files:** Modify `api/ai-plan.ts`

- [ ] **Step 1: PLAN_RULES**
  - Dữ liệu gửi kèm thêm: `"product"` (chủ đề / sản phẩm người dùng chọn), `"purpose"` (mục đích), `"themes"` (các bộ màu).
  - Bước 2 → "Chọn MỘT kịch bản trong "scenarios" có "when" khớp nhất (thường chỉ có 1–2 kịch bản)."
  - Bước 3 → "đi qua các nhịp…" (bỏ "Với mỗi phương án").
  - Thêm bước 5: "Chọn "theme": id một bộ màu trong "themes" hợp với sản phẩm / mục đích."
  - JSON trả về: `{ "brief": { "service", "chip", "title", "sub", "message", "steps" }, "theme": "<id>", "plan": { "scenario", "why", "scenes": [...] } }` (bỏ `type`).
- [ ] **Step 2:** `messagesOf` plan: `data` thêm `product: str(body.product, 120), purpose: str(body.purpose, 60), themes: Array.isArray(body.themes) ? body.themes : []`.
- [ ] **Step 3:** Xoá `REWRITE_RULES` và nhánh `mode === 'rewrite'`; thông báo lỗi → `mode phải là "plan" hoặc "fix".`
- [ ] **Step 4:** Header comment: nhà cung cấp mặc định OpenRouter; Gemini trực tiếp: `AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai`, `AI_MODEL=gemini-2.5-flash` (tên model không có tiền tố hãng).
- [ ] **Step 5:** `yarn typecheck` (api/ không nằm trong tsconfig thì kiểm bằng `npx tsc --noEmit api/ai-plan.ts --target es2022 --module esnext --moduleResolution bundler --lib es2022,dom`) → PASS.

---

### Task 4: Tách clipStage.tsx khỏi ClipBuilder

**Files:** Create `src/components/clipStage.tsx`; Modify `src/components/ClipBuilder.tsx`

- [ ] **Step 1:** Chuyển nguyên văn sang `clipStage.tsx` và `export`: `Seg`, `useSegments`, `SegStage`, `useAudioPlayback`. Thêm:
```ts
/** the blocks that play in a frame (others are skipped), each with its start */
export const playable = (all: Seg[], frame: FrameId) => { let s0 = 0; return all.filter(g => fitsFrame(g.scene, frame)).map(g => { const x = { ...g, start: s0 }; s0 += g.dur; return x; }); };
```
- [ ] **Step 2:** ClipBuilder import từ `./clipStage` và dùng `playable(all, p.frame)` thay khối `segs` cũ.
- [ ] **Step 3:** `yarn typecheck` → không thêm lỗi mới ngoài lỗi Task 2.

---

### Task 5: TemplateInputs — nhãn AI đơn giản + lọc field

**Files:** Modify `src/components/TemplateInputs.tsx`

- [ ] **Step 1:**
```ts
/** what the AI wrote in the block: a field still holding it is tagged AI */
export type AiInputs = { values: Values };

export function TemplateInputs({ sceneId, auto, edits, onChange, ai, only, title = 'Input của template' }:
  { sceneId: string; auto: Values; edits: Values; onChange: (e: Values) => void; ai?: AiInputs; only?: (f: Field) => boolean; title?: string }) {
  const all = sceneById(sceneId)?.config ?? {};
  const cfg = only ? Object.fromEntries(Object.entries(all).filter(([, f]) => only(f))) : all;
  if (!Object.keys(cfg).length) return <div className="tplin"><div className="hint" style={{ margin: 0 }}>Scene này không có ô nào ở đây.</div></div>;
  ...
      extra={!ai ? undefined : (k, f) => k in ai.values && ai.values[k] === values[k] && ['text', 'choice', 'image'].includes(f.type) ? <span className="sc-ai"><b>AI</b></span> : null}
```
`values`/`base` vẫn tính trên `all` (giữ edits của field bị lọc). `onReset` chỉ xoá edits của field trong `cfg`.
- [ ] **Step 2:** `yarn typecheck`.

---

### Task 6: NeedForm

**Files:** Create `src/components/NeedForm.tsx`

- [ ] **Step 1:** Kiểu + component:
```ts
export type Need = { product: string; purpose: Purpose | ''; description: string; duration: number; frames: FrameId[] };
export const EMPTY_NEED: Need = { product: '', purpose: '', description: '', duration: 0, frames: [] };
/** the frame edited in the studio: Ngang before Dọc (Vuông: later) */
export const primaryFrame = (frames: FrameId[]): FrameId => frames.includes('ngang') ? 'ngang' : 'doc';
export const missing = (n: Need) => [!n.product && 'Product', !n.purpose && 'Mục đích', !n.description.trim() && 'Mô tả', !n.duration && 'Duration', !n.frames.length && 'Kích thước'].filter(Boolean) as string[];

type Props = { need: Need; onNeed: (n: Need) => void; busy: boolean; stage: string; err: string;
  /** files for HDSD (video / screenshots): into the assets; the recordings are cut first */
  onFiles: (f: File[]) => void; uploads: Asset[]; splitting: boolean;
  /** the AI will rebuild over edits */ warn: string; onSubmit: () => void; onCancel: () => void; submitLabel: string };
```
Nội dung (theo wireframe, hiện đủ):
- Product: `<select>` từ `topics` của `virtual:library`.
- Mục đích: 3 nút segmented từ `PURPOSES`.
- Mô tả: `<textarea rows=5>` + 2 link "Ví dụ".
- Duration: nút `AI_DURATION.choices` (`6s 15s 30s 60s`); purpose `guide` → nút 6 `disabled` + title "HDSD cần ít nhất 15s"; chọn guide khi đang 6 → duration về 0.
- Kích thước: 3 checkbox Ngang / Dọc / Vuông (Vuông `disabled`, nhãn "sắp có").
- Nếu `purpose === 'guide'`: vùng thả "Video / ảnh màn hình (không bắt buộc)" + danh sách `uploads` (chip giống `.ai-chip` cũ) + hint khi `splitting`.
- Cuối: `err` (đỏ), `warn` (vàng), nút `submitLabel` (`disabled` khi `missing(need).length || busy || splitting`), khi `busy` nút Huỷ.
- [ ] **Step 2:** `yarn typecheck` (component chưa được dùng — chỉ kiểm kiểu).

---

### Task 7: Mascot

**Files:** Create `src/components/Mascot.tsx`; Modify `src/styles.css`

- [ ] **Step 1:**
```tsx
/* The guide: floats next to what the user should look at, says one thing at a time. Picture: /momo/mascot.png when it
   exists (to be provided by design), else a placeholder. */
import { useState } from 'react';
export type MascotSpot = 'form' | 'timeline' | 'render';
export function Mascot({ spot, text, busy }: { spot: MascotSpot; text: string; busy?: boolean }) {
  const [img, setImg] = useState(true);
  if (!text) return null;
  return (
    <div className={`mascot at-${spot}` + (busy ? ' busy' : '')} role="status" aria-live="polite">
      {img ? <img src="/momo/mascot.png" alt="" onError={() => setImg(false)} /> : <i aria-hidden>✨</i>}
      <p>{text}</p>
    </div>
  );
}
```
- [ ] **Step 2:** CSS: `.mascot{position:fixed;z-index:30;display:flex;gap:10px;align-items:flex-start;pointer-events:none;transition:left .5s,top .5s,right .5s,bottom .5s}` · `.mascot img,.mascot i{width:84px;height:84px;animation:mascot-float 3s ease-in-out infinite}` · `.mascot p{max-width:220px;margin:0;padding:10px 12px;background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:0 6px 20px rgba(0,0,0,.08);font-size:13px}` · vị trí: `.at-form{left:360px;top:120px}` `.at-timeline{right:24px;bottom:150px}` `.at-render{right:24px;top:70px}` · `@keyframes mascot-float{50%{transform:translateY(-8px)}}` · `.mascot.busy p::after{content:'…'}` · `@media (prefers-reduced-motion:reduce){.mascot img,.mascot i{animation:none}}`.
- [ ] **Step 3:** `yarn typecheck`.

---

### Task 8: DetailPanel (4 tab) trong ClipBuilder

**Files:** Create `src/components/DetailPanel.tsx`; Modify `src/components/ClipBuilder.tsx`

- [ ] **Step 1: Nhóm template**
```ts
export const GROUPS: { id: 'cover' | 'flow' | 'end'; label: string; kinds: SceneKind[] }[] = [
  { id: 'cover', label: 'Cover', kinds: ['cover'] }, { id: 'flow', label: 'In Flow', kinds: ['content', 'step', 'clip'] }, { id: 'end', label: 'Ending scene', kinds: ['end'] },
];
const groupOf = (k: SceneKind) => GROUPS.find(g => g.kinds.includes(k))!;
```
- [ ] **Step 2: Props** — DetailPanel nhận từ ClipBuilder những gì Inspector cũ dùng: `frame`, `cur` (Seg | null), `edits`, `wide`, `setInputs`, `onTemplate`, `onAdd`, `onRemove`, `onSpeed`, `onTransition`, `assets`, `onAsset`, `assetPanel`, `onLibrary`, `audio`, `curAud`, `selectAudio`, audio callbacks, `aiOf`, `aiTheme`, `theme` + `onTheme`, `tab` + `onTab`, `onBack`, `onApply`.
- [ ] **Step 3: Đầu panel** — `← Sửa nhu cầu` (trái) · tên scene đang chọn + "Bỏ scene" (phải). Thanh tab `Template · Text · Stock · Music` (dùng `.st-tabs`).
- [ ] **Step 4: Tab Template**
  - Hàng chấm màu: mỗi `THEMES` một nút tròn (`chip` màu), `on` khi `theme === id`, nhãn `AI` nhỏ khi `aiTheme === theme`. Bấm → `onTheme(id)` (ClipBuilder: `p.onShared({ ...p.shared, theme: id })`).
  - 3 nhóm `GROUPS`, mỗi nhóm danh sách template của khung (`scenesOfKind(k).filter(fitsFrame)` cho mọi kind của nhóm). Nhóm của scene đang chọn mở sẵn.
  - Bấm template: nếu `cur` và cùng `kind` → `onTemplate(cur.b.key, id)`; khác `kind` → xem trước bằng `TemplateBox` (giữ component cũ, chuyển vào DetailPanel). Kéo → `TEMPLATE_MIME` như cũ. Template đang dùng có `on` + nhãn `AI` khi `aiOf(key)?.sceneId === id`.
  - Cuối tab khi có `cur`: thanh Tốc độ + Chuyển cảnh (chép từ Inspector cũ).
- [ ] **Step 5: Tab Text** — `cur` ? `<TemplateInputs … only={f => f.type !== 'image' && !f.shared} ai={aiOf(key)} title="Chữ" />` : hint "Chọn một scene trên timeline để sửa chữ".
- [ ] **Step 6: Tab Stock** — khi `cur`: chọn asset (select cũ, nếu step / clip) + `<TemplateInputs only={f => f.type === 'image'} title="Hình" />`. Luôn có bên dưới: tiêu đề "Tải lên" + `assetPanel`, tiêu đề "Library" + `<LibraryPanel onAdd={onLibrary} />`.
- [ ] **Step 7: Tab Music** — danh sách audio trên track (bấm → `selectAudio`), khối Âm lượng / Tốc độ của `curAud` (chép từ Inspector cũ), nút "⬆ Tải nhạc" (`onAudioFiles`).
- [ ] **Step 8: Cuối panel** — nút `Áp dụng →` (`btn pri`) gọi `onApply`.
- [ ] **Step 9: ClipBuilder** — Props mới: `step: 'need' | 'edit' | 'render'`, `needPanel: ReactNode`, `renderPanel: ReactNode`, `mascot: ReactNode`, `onBack()`, `onApply()`, `aiTheme: string | null`, `aiOf: (key) => (AiInputs & { sceneId: string }) | undefined`, `isAiBlock: (key) => boolean`; bỏ `onFrame`, `askAI`.
  - Xoá `<div className="seg cb-frame">`, `{p.askAI}` và nút "🎬 Xuất video" khỏi thanh trên (xuất chuyển sang Render).
  - `<aside className="st-panel st-res">`: `step === 'need'` → `p.needPanel`; `'edit'` → `<DetailPanel …/>`; wrapper `.st-slide` + class `to-edit` cho hiệu ứng trượt (`@keyframes slide-in{from{transform:translateX(-24px);opacity:0}}`).
  - Xoá `<aside className="st-panel st-insp">`.
  - `step === 'render'` → thay `<main className="st-pv">` bằng `p.renderPanel` và ẩn panel trái (`.studio.render` grid 1 cột).
  - Block timeline: `{p.isAiBlock(g.b.key) && <i className="cb-ai">AI</i>}` trong `<em>`.
  - Bấm block → `setTab` giữ nguyên; bấm audio → `setTab('music')`.
- [ ] **Step 10: CSS** — `.studio{grid-template-columns:340px minmax(0,1fr);grid-template-areas:"bar bar" "res pv" "tl tl"}` · bỏ `.st-insp*` · `.studio.render{grid-template-columns:1fr;grid-template-areas:"bar" "pv" "tl"}` · `.cb-ai,.sc-ai b{font-size:10px;font-weight:700;color:#fff;background:linear-gradient(90deg,#A50064,#E040A0);border-radius:6px;padding:0 5px}` · `.dp-themes{display:flex;gap:8px}` · `.dp-themes button{width:26px;height:26px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px var(--line)}` · `.dp-themes button.on{box-shadow:0 0 0 2px var(--mm)}` · `.dp-foot{flex:none;padding:10px 12px;border-top:1px solid var(--line)}`.
- [ ] **Step 11:** `yarn typecheck` (App.tsx còn lỗi tới Task 9).

---

### Task 9: App.tsx — nhu cầu, chạy AI, nhãn AI

**Files:** Modify `src/App.tsx`

- [ ] **Step 1: Bỏ** `locks`, `rewriting`, `aiContext`, `userEdits`, `aiOf` cũ, `applyPlan` cũ, import `AskAI` / `rewriteField` / `Applied` / `PlanPreset`.
- [ ] **Step 2: State mới**
```ts
type Step = 'need' | 'edit' | 'render';
const [step, setStep] = useState<Step>('need');
const [need, setNeed] = useState<Need>(EMPTY_NEED);
/** what the AI was last asked with, and its answer (re-used when only the duration / frames change) */
const asked = useRef<{ need: Need; draft: Draft } | null>(null);
const [busyAI, setBusyAI] = useState(false), [stage, setStage] = useState(''), [aiErr, setAiErr] = useState('');
const abort = useRef<AbortController | null>(null);
/** what the AI put in each block: its template, its asset, its inputs — the block / a field keeps the AI tag while it still holds them */
type AiFill = { sceneId: string; asset: string | null; values: Values };
const [aiFill, setAiFill] = useState<Record<string, AiFill>>({});
const [aiTheme, setAiTheme] = useState<string | null>(null);
```
- [ ] **Step 3: Nhãn AI**
```ts
const isAiBlock = (key: string) => {
  const f = aiFill[key], b = specs.find(x => x.key === key);
  if (!f || !b || b.sceneId !== f.sceneId || b.asset !== f.asset) return false;
  return Object.entries(edits[key] ?? {}).every(([k, v]) => !(k in f.values) || f.values[k] === v) &&
    Object.keys(f.values).every(k => (edits[key]?.[k] ?? f.values[k]) === f.values[k]);
};
const aiOf = (key: string) => aiFill[key] ? { values: aiFill[key].values, sceneId: aiFill[key].sceneId } : undefined;
```
- [ ] **Step 4: Nạp plan**
```ts
function loadPlan(plan: Plan, d: Draft, frame: FrameId) {
  const ed: Record<string, Values> = {}, fill: Record<string, AiFill> = {};
  const list = plan.blocks.flatMap(b => {
    const spec = newBlock(b.kind, frame, b.asset, b.sceneId); if (!spec) return [];
    ed[spec.key] = { ...b.inputs }; fill[spec.key] = { sceneId: b.sceneId, asset: b.asset, values: b.inputs };
    return [b.speed === 1 ? spec : { ...spec, speed: b.speed }];
  });
  setSpecs(list); setEdits(ed); setAiFill(fill);
  setShared(s => d.theme ? { ...s, theme: d.theme } : s); setAiTheme(d.theme);
  setTrack(d.audio.map(a => ({ key: `a${++seq}`, asset: a.asset, start: a.start, volume: a.volume })));
}
```
- [ ] **Step 5: Gửi form**
```ts
const needsAI = (n: Need) => { const a = asked.current?.need; return !a || a.product !== n.product || a.purpose !== n.purpose ||
  a.description.trim() !== n.description.trim() || (a.duration <= BUMPER_MAX) !== (n.duration <= BUMPER_MAX); };
const edited = specs.some(b => aiFill[b.key] && !isAiBlock(b.key));
async function submitNeed() {
  const f = primaryFrame(need.frames);
  if (f !== frame) changeFrame(f);
  if (!needsAI(need) && specs.length) {   // only the duration / frames changed: re-pace the blocks, no AI
    const speeds = refitSpeeds(blocks.map(b => ({ kind: b.kind, natural: naturalOf(b) })), need.duration);
    setSpecs(list => list.map((b, i) => ({ ...b, speed: speeds[i] })));
    asked.current = asked.current && { ...asked.current, need }; setStep('edit'); return;
  }
  const ac = new AbortController(); abort.current = ac; setBusyAI(true); setAiErr('');
  try {
    const mine = assets.filter(a => !a.id.startsWith(LIB_ID));
    const d = await askDraft({ product: need.product, purpose: need.purpose as Purpose, description: need.description.trim(), frame: f, duration: need.duration, assets: mine, sources },
      s => setStage(s === 'prepare' ? 'Đọc asset' : s === 'write' ? 'AI đang viết nội dung' : 'Rút gọn chữ cho vừa'), ac.signal);
    const sc = SCENARIOS.find(x => x.name === d.story.name);
    loadPlan(buildPlan(d, f, need.duration, mine, sources, !!sc?.noEnd), d, f);
    asked.current = { need, draft: d }; setStep('edit');
  } catch (e) { if (!ac.signal.aborted) setAiErr(e instanceof Error ? e.message : 'Có lỗi khi gọi AI.'); }
  finally { setBusyAI(false); setStage(''); abort.current = null; }
}
```
`naturalOf(b)`: `durationOf(scene, values)` với values = defaults < `b.auto` < `edits[b.key]` < `sharedOf` (chép logic `useSegments`, viết thành hàm thuần trong `clipStage.tsx`: `export function valuesOf(b: ClipBlock, edits: Values, wide: Values): Values`, `useSegments` dùng lại nó).
- [ ] **Step 6: Khung phụ cho Render**
```ts
/** the blocks of the clip in another frame: each template's counterpart there (as changeFrame does) */
const blocksIn = (f: FrameId) => blocksOf(specs.map(b => fitsFrame(sceneById(b.sceneId), f) ? b : { ...b, sceneId: counterpart(b.sceneId, b.kind, f) ?? tplFor(b.kind, f) ?? b.sceneId }), assets);
```
- [ ] **Step 7: Mascot text theo bước**
  - need: `busyAI` → `AI đang dựng: ${stage}…`; `aiErr` → `Ôi, có lỗi: ${aiErr}`; còn thiếu → `Bạn hãy điền hết nội dung nhé (còn: ${missing(need).join(', ')}). AI sẽ suggest bạn flow video phù hợp.`; đủ → `Xong rồi! Bấm "Tạo video" nhé.`
  - edit: chưa chọn gì → `AI đã suggest flow video phù hợp nhất với bạn. Muốn sửa scene nào, click vào scene đó nhé.`; HDSD + có block step không asset → `Thả video quay màn hình ở tab Stock để thay màn hình mẫu nhé.`; `d.notes` còn → note đầu tiên.
  - render: `Xem lại ${need.frames.length} khung rồi bấm Xuất nhé.`
- [ ] **Step 8: Render ClipBuilder** với `step`, `needPanel={<NeedForm …/>}` (`warn` = `edited && needsAI(need) ? 'AI sẽ dựng lại và thay các chỗ bạn đã sửa.' : ''`, `submitLabel` = `step` lần đầu ? 'Tạo video' : needsAI ? 'Dựng lại' : 'Cập nhật'`), `renderPanel={<RenderStep …/>}`, `mascot`, `onBack={() => setStep('need')}`, `onApply={() => setStep('render')}`, `aiOf`, `isAiBlock`, `aiTheme`.
  - Hàm `onFiles` của NeedForm = `handleFiles`; `uploads` = asset clip / image không phải Library.
- [ ] **Step 9:** `yarn typecheck` → chỉ còn lỗi `RenderStep` chưa có (Task 10).

---

### Task 10: RenderStep

**Files:** Create `src/components/RenderStep.tsx`; Modify `src/styles.css`

- [ ] **Step 1:**
```ts
type Props = { frames: { frame: FrameId; blocks: ClipBlock[] }[]; edits: Record<string, Values>; shared: Values; audio: AudioClip[]; fileName: string; onBack: () => void };
```
Mỗi khung một `<FramePlayer>`: `useSegments` + `playable` + `useClock` + `SegStage` (như preview của ClipBuilder, không có chọn block); nút phát / dừng; dòng "Bỏ ở khung này: <các scene không hợp>" khi `all.length > segs.length`. Chỉ một player phát tiếng (`useAudioPlayback` của player đang phát).
- [ ] **Step 2: Xuất** — nút `🎬 Xuất ${frames.length} video`: lần lượt từng khung `exportClip(segs → ClipSegment[], progress, signal, audio, { w, h })` → `saveBlob(blob, \`${fileName}-${frame}.mp4\`)`; thanh tiến độ "Khung i/n · x%", nút Dừng (AbortController). Lỗi → dòng đỏ. `!canExportVideo()` → nút disabled + hint cũ. Để `segs` của mỗi khung tới được nút xuất, `FramePlayer` báo lên qua `onSegs(frame, segs)` (ref map).
- [ ] **Step 3:** `← Quay lại chỉnh` gọi `onBack` (về `edit`).
- [ ] **Step 4: CSS** — `.rd{display:flex;flex-direction:column;gap:10px;padding:10px 12px}` · `.rd-row{flex:1;min-height:0;display:flex;gap:16px;align-items:center;justify-content:center}` · `.rd-cell{height:100%;display:flex;flex-direction:column;gap:6px;container-type:size;flex:1}` (khung dọc `flex:.56`).
- [ ] **Step 5:** `yarn build` → PASS (lần đầu cả app build sạch).

---

### Task 11: Dọn dẹp + tài liệu

**Files:** Delete `src/components/AskAI.tsx`; Modify `src/styles.css`, `README.md`, `.env.example`

- [ ] **Step 1:** `git rm src/components/AskAI.tsx`; xoá các rule `.ai-*` không còn dùng (`grep -o 'ai-[a-z-]*' src/components/*.tsx` để biết rule nào còn dùng).
- [ ] **Step 2:** README: mục "Ask AI — AI dựng clip từ mô tả" viết lại theo spec (3 bước, kịch bản theo Mục đích, Bumper, 1 plan, theme, nhãn AI); xoá bảng 5 giai đoạn và đoạn preset; bảng Cấu hình thêm cách dùng Gemini. Mô tả `#/` ở mục Giao diện: bỏ "thanh trên (khung Ngang / Dọc, ✨ Ask AI …)", "Inspector bên phải".
- [ ] **Step 3:** `.env.example` thêm dòng chú thích Gemini.
- [ ] **Step 4:** `yarn build` → PASS.

---

### Task 12: Thử tay

- [ ] `yarn dev`, mở http://localhost:5173 bằng Chrome.
1. Promotion · Thanh toán hoá đơn · 15 s · Ngang → timeline có scene, nhãn AI trên block và ô; màu có nhãn AI.
2. Sửa một ô chữ → ô và block mất nhãn AI. Kéo đổi thứ tự → không mất.
3. ← Sửa nhu cầu → đổi 15 → 30 s → Cập nhật → không gọi AI (xem `ai-plan.log` không có dòng mới), tổng ≈ 30 s.
4. HDSD · 30 s · Ngang + Dọc · thả `sample_recording.mp4` (nếu có) → duyệt tách → Tạo video → Áp dụng → Render hiện 2 khung → Xuất 2 MP4.
5. Product feature · 60 s · Dọc → kịch bản Giới thiệu tính năng hoặc Vấn đề → Giải pháp.
6. 6 s · Promotion → 1–2 scene, không End logo. HDSD → nút 6 s mờ.
7. Tắt mạng / key sai → lỗi hiện ở mascot, form giữ nguyên.
