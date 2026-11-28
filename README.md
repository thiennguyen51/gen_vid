# MoMo Studio – Tạo Clip Hướng dẫn (Vite + React)

Bản viết lại của tool trong `legacy/` (gói bàn giao gốc). Làm từng phần; phần đã có: **tách bước + chụp ảnh màn hình từ video quay màn hình**.

## Chạy
```bash
yarn install
yarn dev           # http://localhost:5173 — dùng Chrome / Edge (Safari, Chrome Mac nếu video HEVC)
yarn build         # typecheck + build ra dist/
```
Thử với `legacy/samples/input/ScreenRecording_11-13-2026 16-32-51.mp4` → phải ra **Gọn 4 bước / Chi tiết 6 bước** (như spec).

## Giao diện
`#/` là **một màn hình dựng clip** ([ClipBuilder.tsx](src/components/ClipBuilder.tsx)): thanh trên (khung Ngang / Dọc, ✨ Ask AI — mô tả clip → chọn preset, viết chữ, chọn hình → nạp vào timeline, xem [Ask AI](#ask-ai--ai-dựng-clip-từ-mô-tả), 🎬 Xuất video) · **Resources** bên trái — tab **Template** (tên template của khung; bấm → xem trước ở đáy tab, kéo / bấm đúp → thêm) và tab **Asset** (kéo thả file, tách video, danh sách asset — [App.tsx](src/App.tsx)), tab **Library** (hình có sẵn trong `public/library`, mỗi thư mục một nhóm — thêm / bỏ file là tab tự cập nhật; lọc theo chủ đề — dịch vụ MoMo, gắn trong `public/library/tags.json` (`topics` = thứ tự bộ lọc, `tags` = `"<thư mục>/<file>": [chủ đề…]`; file mới chưa có trong đó chỉ hiện ở "Tất cả"); kéo vào ô hình ở Inspector hoặc track Video, bấm đúp để thêm block bước; MCP dùng được qua đường dẫn app `/library/<thư mục>/<file>` — [LibraryPanel.tsx](src/components/LibraryPanel.tsx), danh sách do plugin `virtual:library` trong [vite.config.ts](vite.config.ts) tạo) · **Preview** ở giữa · **Inspector** bên phải (template, asset, input của block đang chọn) · **Timeline** ở dưới. Duyệt cách tách video quay màn hình mở thành hộp thoại. `#/scenes` là trang debug riêng (so bản React / canvas từng scene).

## Luồng
1. Thả video → `probeVideo` (đọc kích thước, thời lượng; video không đọc được → hướng dẫn HEVC).
2. `detectScenes` — phát video ×1, so khung xám 101×219 tìm chuyển màn; tua từng khung 1/30s quanh mỗi lần chuyển để dò nút bấm. Giữ tab mở, mất ≈ độ dài video. Tính thêm mốc `settle` của mỗi màn (xem [Mốc bắt đầu mỗi bước](#mốc-bắt-đầu-mỗi-bước)).
3. `refineTaps` — dò lại khung nút ở 360px.
4. `snapThumbs` — ảnh nhỏ (≤ 900px) của khung đứng mỗi màn hình (ngay trước khi nút đổi trạng thái).
5. Màn duyệt: chọn **Gọn / Chi tiết** (`groupUnits`), màn loading ở đầu bước bị bỏ (`dropLeadingAuto`); ✎ chỉnh khung highlight, ✕ bỏ màn hình, hoặc "Giữ 1 bước".
6. "Tách thành N bước" → `clipStep`: màn đầu mỗi bước bắt đầu từ `settle`.
7. **Asset** (tab Asset của Resources): thả nhiều file cùng lúc — mỗi video quay màn hình được tách (lần lượt, theo hàng đợi) thành các **đoạn clip** (`ClipAsset`: các màn của một lần bấm, clip a → end, ảnh màn hình; "Chọn lại cách tách" từng video), **hình** (`ImageAsset`) và **audio** (`AudioAsset`). Tách video chỉ tạo asset, không tự thành bước của clip. Tải ảnh PNG đúng độ phân giải (`captureFrames`) + **JSON asset** (a / b / end / settle / tp, khung `hl`, popup…).
8. **Dựng clip** (`ClipBuilder`, timeline bắt đầu trống — cover, end, bước đều tuỳ chọn): timeline 2 track — **Video**: các block template nối tiếp (kéo để đổi thứ tự; thả đoạn clip / hình từ Asset để thêm block bước tại chỗ thả; + Cover / + Bước / + End); **Audio**: các file audio đặt theo thời điểm bắt đầu (thả audio từ Asset, kéo để dời, ✕ bỏ; bấm một audio → **Âm lượng** 0–200% (`VOLUME`) và **Tốc độ** ×0,5 – ×2 (`AUDIO_SPEED`, giữ nguyên cao độ — xem trước bằng `preservesPitch`, xuất bằng SoundTouch / `soundtouchjs`; khối audio dài / ngắn theo) ở Inspector — xem trước và xuất đều theo). Tab Template: tên các template, bấm để xem trước, kéo vào timeline / bấm đúp để thêm; Inspector: input của block đang chọn (bấm lại block hoặc ✕ để bỏ chọn). Thả **đoạn clip** vào track Video → block template **`clip`** (video toàn khung, nền mờ, nhận file + giây bắt đầu / kết thúc); thả **hình** → block bước (hình trong điện thoại); Preview: xem trước cả clip kèm audio. **Khung** Ngang 16:9 (1920×1080) / Dọc 9:16 (1080×1920): thư viện, nút + và ô đổi template chỉ liệt kê template của khung; đổi khung → mỗi block lấy template cùng loại của khung mới (template Clip có `clip` / `clip-doc`, banner gắn loại Cover), block không có template phù hợp bị đánh dấu "không hợp khung" và bỏ qua. Template **vuông** (vd. `banner-vuong` 1200×1200) hợp cả hai khung: đặt giữa khung, thu vừa chiều ngắn, viền đen hai bên (dọc: trên / dưới) — khi xem trước và khi xuất; tự chọn template thì ưu tiên template đúng kích thước khung trước. **Chuyển cảnh cuối**: template extra có `leave` (chữ rời đi + tối dần, hoặc tối dần) — bật / tắt từng block ở Inspector, mặc định tắt; block bật có dấu ↘ trên timeline. **Co giãn block**: kéo mép phải của block (hoặc thanh Tốc độ ở Inspector) đổi tốc độ animation của cả block trong khoảng ×0,5 – ×2 (`SPEED`; dài hơn = chậm hơn), bấm đúp mép để về ×1; xem trước và xuất đều theo tốc độ này, track audio giữ nguyên; MCP `build_clip` nhận `speed` từng block. **🎬 Xuất video** (`exportClip`): MP4 H.264 + AAC, audio trộn theo track (mỗi file một âm lượng, tốc độ), cắt theo độ dài clip, fade-out 0,8s.

## Ask AI — AI dựng clip từ mô tả
Nút ✨ Ask AI ([AskAI.tsx](src/components/AskAI.tsx)), theo spec "Luồng AI MoMo Studio": nhập **mô tả**, **kích thước** (Ngang / Dọc), **thời lượng** (15 / 30 / 45 / 60 / khác), **asset** (các asset của tab Asset; file thêm ở đây cũng vào đó — video quay màn hình được app tách thành đoạn clip trước) → 5 giai đoạn chạy, preset điểm cao nhất được nạp vào timeline. Thanh trên hiện **Preset · điểm · ⇄ Đổi preset**; màn Đổi preset liệt kê tối đa 4 preset đã giữ, điểm từng phần, và khi đổi thì **Giữ / Đổi / Tạm cất** gì. Đổi preset **không gọi lại AI**; input người dùng đã sửa đi theo sang preset mới (theo vai trò block: bìa, bước N…). Chỉ đổi thời lượng cũng không gọi lại AI.

**Cách chạy** — kịch bản → chuỗi nhịp → mỗi nhịp một scene:
1. **Kịch bản** ([scenarios.ts](src/lib/scenarios.ts)): mỗi kịch bản là một cách kể chuyện — `when` (dùng khi nào) + chuỗi `beats` theo thứ tự; mỗi nhịp có `goal` (nhịp này phải làm gì) và `templates` (các scene được phép đóng nhịp đó, của mọi khung — scene hợp khung của clip mới được dùng). Hiện có: **Vấn đề → Giải pháp** (vấn đề chưa giải quyết + hình người bối rối → sản phẩm xuất hiện trong điện thoại, ảnh màn hình người dùng tải lên → đã giải quyết: hình + chữ + CTA → logo), **Hướng dẫn từng bước**, **Giới thiệu tính năng**, **Khuyến mãi / Thông báo**. **Thêm kịch bản / đổi scene của một nhịp: sửa file này**, không sửa prompt.
2. **Scene tự mô tả.** `ai: '…'` trong `src/scenes/<id>/index.ts` nói scene dùng cho việc gì; loại, thời lượng và các ô input lấy từ chính định nghĩa của scene. Scene không có `ai` thì AI không được dùng.
3. **Gửi model** ([aiPlan.ts](src/lib/aiPlan.ts) `askDraft` → `/api/ai-plan`): mô tả + khung + thời lượng + các kịch bản của khung + các scene chúng dùng + tên hình của người dùng + ảnh màn hình các bước. System prompt ([api/ai-plan.ts](api/ai-plan.ts) `PLAN_RULES`) chỉ nói cách chọn kịch bản và cách điền scene.
4. **Model trả về** `brief` + 2 `plans` (kịch bản hợp nhất, rồi hợp nhì); mỗi cảnh là `{ "beat": nhịp, "template": scene, "inputs": { ô: giá trị } }`. Với ô hình, model chỉ viết vài từ nói hình cần có.
5. **Code dựng timeline:** cảnh phải thuộc đúng nhịp (scene lạ → scene đầu của nhịp), xếp theo thứ tự nhịp, nhịp bắt buộc bị bỏ sót được thêm lại từ brief; chỉnh chữ cho vừa giới hạn (còn vượt thì gửi lại model rút gọn một lần); `findPicture` tìm hình: hình người dùng đưa vào → hình theo `picture` của nhịp → hình theo chủ đề (Library, `tags.json`); đoạn clip / ảnh màn hình gắn vào cảnh step / clip; canh độ dài từng block. Phương án đầu được nạp vào timeline; phương án thứ hai và các preset cố định của spec nằm ở **Đổi preset**.

Field chữ AI không điền thì để trống (không hiện chữ mẫu). Khi chạy `yarn dev`, mỗi lần gọi AI ghi một dòng vào `ai-plan.log` (yêu cầu + câu trả lời gốc của model).

Phần dưới là các preset cố định của spec (phương án dự phòng trong Đổi preset):

| GĐ | Ai làm | Ở đâu |
|---|---|---|
| 1 Đọc mô tả | AI | `askDraft` ([aiPlan.ts](src/lib/aiPlan.ts)) → `/api/ai-plan` ([api/ai-plan.ts](api/ai-plan.ts), nơi đặt prompt): loại mục đích, dịch vụ, thông điệp, chữ chip, các bước |
| 2 Đọc asset | code (đã có) | tách video như cũ; AI nhận ảnh màn hình từng bước (≤ 12 ảnh, cao 384px) |
| 3 Chọn preset | code | `PRESETS` — thư viện cố định (bìa icon 3D → Bước → End · bìa main visual → Bước → End · Clip từng đoạn → End · Banner → 1 Clip → End). Bỏ preset có template khác khung; chấm `Điểm = 0.3 × Thời lượng + 0.3 × Mục đích + 0.2 × Asset + 0.2 × Số bước` (`WEIGHTS`, `ASSET_SCORE` — giá trị đề xuất, chỉnh ở đầu file); giữ 4 preset cao nhất |
| 4 Viết nội dung | AI, cùng lần gọi với GĐ 1 | nội dung dùng chung (tiêu đề dài / ngắn, dòng phụ, chip) + input của **từng template** các preset dùng + chữ từng bước — viết một lần theo template nên đổi preset giữ nguyên chữ |
| 5 Lắp và kiểm tra | code + AI | `buildPlan`: gắn chữ, hình, đoạn clip vào block; bìa / End giữ nhịp, các block giữa chia phần còn lại của thời lượng (tốc độ ×0,5 – ×2, Clip không bị làm chậm); ghi thiếu gì (bước chưa có video, cần hình…). Chữ vượt `maxChars` / `maxLines` gửi lại AI rút gọn **một lần** (`mode: "fix"`) |

AI chỉ điền field kiểu `text`, `choice`, `image` (không điền logo / bộ màu dùng chung); hình chỉ lấy từ asset hình của người dùng hoặc Library. Ở Inspector, mỗi field AI điền có nhãn **AI**, **✦ Viết lại** (AI viết phương án khác cho ô chữ đó, `mode: "rewrite"`) và **Khoá** — field đã khoá, đã viết lại hoặc đã sửa tay được giữ khi đổi preset hay khi AI dựng lại. Chưa làm so với spec: khung vuông 1:1, tab Preset ở panel trái, điểm do AI chấm (ở đây code chấm theo đúng công thức).

**Cấu hình** — key nằm ở server, không vào trang. `/api/ai-plan` là Vercel function; khi `yarn dev` / `yarn preview` thì Vite chạy chính file đó (plugin `aiApi` trong [vite.config.ts](vite.config.ts)). Dịch vụ AI là **OpenRouter** (đổi `AI_BASE_URL` thì gọi được mọi dịch vụ có API kiểu OpenAI chat-completions):

| Biến | |
|---|---|
| `AI_API_KEY` | bắt buộc — key OpenRouter (`sk-or-…`) |
| `AI_MODEL` | id model của OpenRouter, dạng `<hãng>/<model>` — mặc định `openai/gpt-4o-mini`; nên chọn model đọc được ảnh |
| `AI_BASE_URL` | mặc định `https://openrouter.ai/api/v1` (function gọi `<AI_BASE_URL>/chat/completions`) |
| `AI_VISION` | `0` = không gửi ảnh màn hình (model không đọc ảnh) |

Chạy máy: chép `.env.example` thành `.env.local` rồi điền. Vercel: Settings → Environment Variables. Dịch vụ không nhận JSON mode hoặc ảnh (trả 400) thì function tự gọi lại không kèm. Endpoint chưa có xác thực / giới hạn lượt gọi — ai mở được trang là gọi được.

## MCP — cho AI dùng tool
`mcp/server.mjs` (stdio): AI gọi template, xem khung hình, xuất MP4, tách bước video quay màn hình và dựng clip hướng dẫn.
Server tự build app ra thư mục tạm, mở bằng **Google Chrome** headless (playwright-core) và gọi `window.studio.*`
(`src/automation.ts`) — cùng code với giao diện. Phần xử lý (tách bước, render, mã hoá) không dùng AI; token chỉ tốn ở kết
quả trả về (JSON, ảnh khi AI xin xem).

```bash
yarn mcp                                         # chạy tay (stdio)
claude mcp add momo-studio -- node "$PWD/mcp/server.mjs"   # hoặc dùng .mcp.json có sẵn ở gốc repo (Claude Code tự nhận)
```
Biến môi trường: `CHROME_PATH` (mặc định Chrome đã cài), `MOMO_OUT_DIR` (mặc định `./out`).

| Tool | Làm gì |
|---|---|
| `list_library` | hình có sẵn trong `public/library` + chủ đề (dịch vụ MoMo, `tags.json`) — lọc theo `topic`, `query` (không dấu được), `group`; `path` dùng thẳng làm input hình / `image` của block bước |
| `list_templates` | id, loại (cover / clip / step / content / end; banner có loại cover), khung (ngang / doc), thời lượng, mô tả — lọc theo `kind`, `frame` |
| `describe_template` | các field input: tên, kiểu, nhãn, mặc định (placeholder) |
| `render_frame` | ảnh JPEG ở 1–8 mốc thời gian (`"poster"` = khung đại diện), `max_size` px; `save_dir` lưu thêm PNG đầy đủ |
| `render_video` | 1 hoặc nhiều template nối nhau (cùng khung) + track `audio` → MP4 H.264 (+ AAC) |
| `analyze_recording` | video quay màn hình → các **đoạn** (mốc thời gian, vùng bấm, popup) — chỉ JSON; gọi lại với `analysis_id` + `level` để đổi Gọn / Chi tiết |
| `get_segment_images` | ảnh màn hình từng đoạn (mặc định cao 600px) hoặc lưu ra thư mục (`save_dir`, không tốn token) |
| `build_clip` | như mục Dựng clip: `frame` ngang / doc, `blocks` (mỗi block: `template` hoặc `kind`, + `clip: { analysis_id, segment }` / `image`, `title`, `inputs`; đoạn clip không ghi kind → template Clip toàn khung, `kind: "step"` → điện thoại + highlight), `audio: [{ file, start, volume, speed }]` (`volume` 0–2, `speed` 0.5–2 giữ cao độ, mặc định 1) |
| `make_tutorial` | lối tắt: [cover] → mọi đoạn (`as`: `step` có tiêu đề, hoặc `clip` toàn khung) → [end], + audio |

Input đều là chuỗi; ảnh / video là **đường dẫn tuyệt đối trên máy** (server chỉ cho trang đọc đúng các file được truyền vào)
hoặc đường dẫn của app (`/momo/...`). Tool dài (xuất video, tách bước) gửi tiến độ nếu client hỗ trợ.
Thử trên `public/momo/sample_recording.mp4` (15s): tách 4 đoạn; `make_tutorial` cover + 4 bước + end + audio → 1920×1080 36,7s; `build_clip` khung dọc banner + 2 đoạn clip + audio → 1080×1920 15,5s.

## Giấy phép thư viện

Thư viện chạy trong app: `react`, `react-dom`, `scheduler`, `mp4-muxer` (MIT) và `soundtouchjs` (**LGPL-2.1** — kéo giãn audio giữ cao độ). Plugin `notices()` trong [vite.config.ts](vite.config.ts) tự quét `dependencies` của `package.json` (và các gói chúng kéo theo, trừ `@types/*`) để tạo **`THIRD_PARTY_NOTICES.txt`** — tên, phiên bản, giấy phép, link mã nguồn, toàn văn giấy phép — phục vụ khi dev và ghi vào `dist/` khi build; link "Giấy phép" trên thanh trên mở file này. Để đúng LGPL-2.1 khi app được phân phối: gói (L)GPL được nạp bằng `import()` thành **file JS riêng** (`assets/soundtouchjs-<hash>.js`, chỉ tải khi xuất video có audio khác ×1) — thay được bằng bản khác — và giữ banner `/*! … LGPL-2.1 … */` (minifier bỏ header gốc). Thêm thư viện mới: notices tự cập nhật; nếu là (L)GPL thì nhớ chỉ dùng qua `import()` động.

## Mốc bắt đầu mỗi bước
Mỗi bước là 1 clip riêng. Trong video, màn của một bước bắt đầu (`a`) ngay lúc bấm ở màn trước — để thấy nút bị nhấn và cảnh chuyển. Giữa các màn **trong cùng một bước** vẫn giữ như vậy; còn **màn đầu của bước** nếu bắt đầu ở đó sẽ lộ màn của bước trước + hiệu ứng mở trang / loading. Nên:

- **`settle`** (`detectScenes` → `settleAt`): thời điểm màn mới đã hiện xong — lần đầu tiên sau chỗ chuyển màn mà:
  - hình **đứng yên ≥ 0,35s** (`d < 1`; `d` = độ lệch xám trung bình so với khung 0,12s trước, bỏ 5% trên — thanh trạng thái). Nhịp dừng ngắn giữa lúc loading không tính;
  - và **đủ nét**: độ nét (trung bình |Laplacian| trên ảnh xám 101×219) ≥ **85%** độ nét của khung ngay trước lần bấm (`b`). Trang mờ đang tải, skeleton, màn trắng bị loại.

  Không có thay đổi lớn (`d > 6`) trong 0,5s sau chỗ chuyển và khung đầu đã đủ nét → `settle = a`. Không tìm được → `b − 0.3`. Luôn trong khoảng `[a, b − 0.3]`.
- **`dropLeadingAuto`** (`stepClips.ts`): màn không dò thấy lần bấm (`hl = null`) nằm trước lần bấm đầu tiên của bước (loading, splash — `groupUnits` gom chúng vào đầu bước sau) bị bỏ khỏi bước.
- **`clipStep`** (`stepClips.ts`): màn đầu của bước lấy `a = settle`.

Số đo trên video mẫu (`public/momo/sample_recording.mp4`): trang mờ đang tải ≈ 2–3, trang đã tải ≈ 28–33 → bước 2 bắt đầu 1.95s (thay vì 0.87s — trang chủ của bước 1), bước 3 7.41s, bước 4 12.21s.
Giới hạn: skeleton nhiều khối viền rõ có thể đạt ngưỡng nét; màn có chuyển động liên tục (banner tự chạy) không đủ 0,35s đứng yên → bắt đầu ở `b − 0.3`; màn không có lần bấm nhưng có nội dung cần xem ở đầu bước cũng bị bỏ.

## Cấu trúc
| File | Nội dung | Gốc trong legacy/app/index.html |
|---|---|---|
| `src/lib/video.ts` | tạo / tải / tua video, chuyển xám | `makeVideoEl`, `loadVideo`, `seekTo` |
| `src/lib/detectScenes.ts` | tìm chuyển màn + nút bấm, popup, cùng màn hình (+ mới: `settle`, đo độ nét) | `detectScenes` |
| `src/lib/refineTaps.ts` | tinh chỉnh khung nút ở full-res | `refineTaps` |
| `src/lib/groupUnits.ts` | gom màn hình thành bước | `groupUnits`, `SPLIT_LEVELS` |
| `src/lib/stepClips.ts` | bỏ màn loading đầu bước, mốc bắt đầu clip mỗi bước | (mới) |
| `src/lib/screenshots.ts` | ảnh nhỏ + ảnh full-res | `snapThumbs` (+ mới: `captureFrames`) |
| `src/components/HighlightEditor.tsx` | khung chọn highlight (phóng 100–400%) | `openZoomEditor` |
| `src/lib/exportVideo.ts` | xuất MP4: vẽ từng khung bằng bản canvas của template, mã hoá H.264 (WebCodecs) + `mp4-muxer` | (mới — legacy quay realtime bằng `MediaRecorder`) |
| `src/components/TemplatePreview.tsx` | input tự động của bước / cover / end cho template (`stepInputs`…), chọn template | (mới) |
| `src/components/ClipBuilder.tsx` | khối Dựng clip: input block (trái), xem trước cả clip (phải), timeline, xuất video | (mới) |
| `src/components/StepClip.tsx` | phát một đoạn clip của video quay | (mới) |
| `src/webcodecs-audio.d.ts` | kiểu WebCodecs audio (AudioEncoder, AudioData) còn thiếu trong TS 5.6 | (mới) |
| `src/App.tsx` | màn thả video / duyệt tách / kết quả | `offerSplit0`, phần video của `addFiles` |

Thuật toán port 1:1, **giữ nguyên mọi ngưỡng / con số** (đã được duyệt — xem `legacy/docs/01_spec_goc.md` → "Video quay màn hình nhiều bước"). Phần mới, không có trong legacy: `settle` + đo độ nét (`detectScenes`) và `stepClips.ts` — chỉ thêm, không đổi kết quả cũ (số bước, màn, highlight, ảnh chụp).

## Đã có một phần (trong Scenes)
| Phần | Đã có | Còn thiếu |
|---|---|---|
| Render canvas / xuất video | Mọi scene có bản canvas khớp bản React; nút **Xuất video** ghép cover + bước + end ra MP4 1920×1080 30fps, dựng từng khung (không rớt khung) — cần Chrome / Edge (WebCodecs) | Âm thanh; chuyển cảnh giữa các đoạn (hiện bước rời đi về khung đầu rồi bước sau vào) |
| Cover / end | Scene `cover-icon3d`, `cover-mv`, `end`; trang Tách bước thêm / đổi / bỏ cover, end | Sửa chữ cover ngay trên trang Tách bước (đang là "Tiêu đề tạm") |
| Bước | Template `step`: đoạn clip → mảng hình → ẩn điện thoại; highlight (làm tối + viền) + chấm tap; camera đưa nút / popup vào khung; headline 2 cho lần bấm thứ 2 | Sửa headline ngay trên trang Tách bước (đang là "Tiêu đề tạm") |
| Bước dùng ảnh chụp | Template `step` nhận mảng hình (sửa được ở `#/scenes/step`) | Trang Tách bước chỉ nhận video — chưa thả ảnh chụp để tạo bước |

## Chưa làm
Vẫn ở `legacy/app/index.html` (spec: `legacy/docs/01` → `02` → `03`, file sau ghi đè file trước):

**Highlight trong bước** (hiện chỉ: tối 42% + viền hồng mờ dần vào + chấm tap)
- **Ô pop kiểu kính** (02 → "Highlight trong màn hình — ô pop kiểu kính"): vùng nút nhấc nổi thành thẻ phóng to (`popZ`, ×1.21–1.99), đục 85%, nền sau ô mờ blur 22·k + trắng 10%, viền trắng 10·k đục 50%, bóng hồng đổ xa.
- **Vệt sáng** lướt qua ô 0.55–1.05s; **nút lún 6%** lúc tap; **camera đẩy nhẹ ×1.06** trước highlight (01 → "Motion").
- **Crop thông minh `smartHL`** — nới / tô lại khung highlight theo màu nền (02).

**Bước**
- **Bản có tay** (cầm máy + tay nhấn: `hand_left2.webp`, 26 khung tay + bóng — `legacy/assets/hands`, 02 → "Bản có tay — bấm thật").
- **Chuyển màn kiểu iOS push** giữa các ảnh của 1 bước (~0.45s) — hiện đổi thẳng (01).
- **Kéo / phóng điện thoại** trong khung xem thử, safe zone (01), và **kéo / phóng main visual** ở bìa (03).

**Nhập liệu & chữ**
- **Thả ảnh chụp màn hình** (nhiều file) để tạo bước — trang Tách bước chỉ nhận video. Mẫu: `legacy/samples/input/IMG_2273→2278.png`.
- **Ô sửa chữ** cover (Dịch vụ / Headline / Subline) và headline từng bước, cảnh báo quy tắc highlight "…" (02).
- **AI gợi ý chữ** — bản cũ dùng `window.claude.use('sample')`, phải bỏ hoặc chuyển sang backend: `legacy/ai/README.md`.

**Khung, âm thanh, xuất**
- **Khung 9:16** — mọi scene hiện chỉ 16:9.
- **Audio** — nhạc nền + tiếng tap tạo bằng Web Audio, âm logo `legacy/assets/sfx/logo_sfx.wav`.

Nghiệm thu: cùng input trong `legacy/samples/input/`, clip xuất phải giống clip chuẩn trong Drive (`legacy/LINKS.md`) — ~39s cho bản Gọn 4 bước.

## Scenes (React → canvas)
`#/scenes` trong app: mỗi scene là 1 thư mục `src/scenes/<id>/` gồm bản React (mẫu chuẩn) và bản canvas (port), trang xem có 3 chế độ Design / Render / Both theo cùng thanh thời gian. Tạo mới: `yarn scene:new <id> "Tên"`. Quy tắc viết scene: [src/scenes/README.md](src/scenes/README.md).
