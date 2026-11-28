# Simplify AI flow — Nhu cầu → Chi tiết → Render

Ngày: 2026-11-28 · Branch: `feature/simplify-ai-flow` (tách từ `feature/ask-ai-scenarios`)

## Mục tiêu
Bỏ nút ✨ Ask AI và popup 5 giai đoạn. Người dùng đi theo 3 bước, có mascot dẫn đường:
**Nhu cầu** (form) → AI dựng thẳng line preset vào timeline → **Chi tiết** (sửa từng scene) → **Render** (xem các khung, xuất).
Nguyên tắc: chỉ hiện những gì người dùng đang chạm tới.

## Bước 1 · Nhu cầu (panel trái = form)
Hiện đủ các ô cùng lúc:

| Ô | Giá trị |
|---|---|
| Product | dropdown — `topics` của `public/library/tags.json` (17 chủ đề) |
| Mục đích | Promotion · HDSD · Product feature |
| Mô tả | chữ tự do (input chính của AI) |
| Duration | 6 · 15 · 30 · 60 s (chọn 1). HDSD: 6 s bị mờ, chú thích "HDSD cần ít nhất 15s" |
| Kích thước | chọn nhiều: Ngang · Dọc · Vuông. Vuông bị mờ, chú thích "sắp có" |
| Video / ảnh màn hình | chỉ hiện khi Mục đích = HDSD; không bắt buộc. Video được tách bước như hiện tại (vẫn dùng hộp thoại duyệt cách tách) |

- Nút **Tạo video** bấm được khi đủ Product, Mục đích, Mô tả, Duration, ≥ 1 kích thước. Mascot nói ô còn thiếu.
- Preview và timeline trống. Không còn nút ✨ Ask AI, không còn nút chọn khung ở thanh trên.
- Khi AI chạy: mascot hiện "đang dựng…" + tên giai đoạn (thay popup 5 giai đoạn).
- AI lỗi / timeout / không chọn được kịch bản: ở lại bước 1, form giữ nguyên, mascot báo lỗi + nút Thử lại.

## Bước 2 · Chi tiết (panel trái trượt ngang sang panel chi tiết)
- **Khung chính** = khung đã chọn theo ưu tiên Ngang → Vuông → Dọc. Mọi chỉnh sửa làm trên khung chính.
- Mascot bay tới cạnh timeline: "AI đã suggest flow video phù hợp nhất với bạn. Muốn sửa scene nào, click vào scene đó nhé".
- **Inspector bên phải bị bỏ**; mọi thứ ở panel trái, 4 tab:
  - **Template** — hàng chấm màu ở đầu (bộ màu cả clip: Xanh / Lá / Vàng / Hồng); 3 nhóm **Cover / In Flow / Ending**
    (In Flow = kind `content`, `step`, `clip`). Có scene đang chọn: bấm template cùng nhóm → đổi template của scene đó.
    Kéo template xuống timeline → thêm scene mới. Cuối tab: Tốc độ và Chuyển cảnh cuối của scene đang chọn.
  - **Text** — các ô chữ của scene đang chọn.
  - **Stock** — hình / clip của scene đang chọn; nguồn: asset của người dùng (upload tại đây, tách video như cũ) + Library.
  - **Music** — thêm nhạc vào track Audio, âm lượng, tốc độ. Áp cho cả clip.
  - Chưa chọn scene: Text / Stock hiện "Chọn một scene trên timeline".
- Đầu panel: **← Sửa nhu cầu** → trượt về form, giá trị cũ còn nguyên.
  - Chỉ đổi Duration (không qua lại giữa 6 s và mức khác): code co giãn lại timeline, không gọi AI.
  - Đổi Product / Mục đích / Mô tả / 6 s ↔ mức khác: AI dựng lại, thay toàn bộ timeline. Có sửa tay thì mascot cảnh báo trước.
  - Đổi kích thước: chỉ đổi khung chính (nếu khung ưu tiên đổi) — không gọi AI.
- Cuối panel: nút **Áp dụng** → sang bước 3. Sửa trong panel cập nhật preview ngay (không có trạng thái nháp).
- **Nhãn AI**: trên ô chữ / hình / template / màu do AI điền, và trên block timeline do AI đặt.
  Sửa một ô → ô đó mất nhãn, block chứa nó cũng mất nhãn. Đổi template hay thay hình = sửa.
  Kéo đổi thứ tự, co giãn độ dài: không tính là sửa. Scene người dùng tự thêm: không có nhãn.
- Không còn ✦ Viết lại, Khoá, ⇄ Đổi preset.
- HDSD chưa có video: scene bước hiện điện thoại trên màn hình giữ chỗ; mascot nhắc thả video ở tab Stock.
- Chữ vẫn vượt giới hạn sau một lần AI rút gọn: vẫn dựng, mascot nhắc "scene X chữ hơi dài — sửa ở tab Text".

## Bước 3 · Render
- Preview mỗi khung đã chọn, đặt cạnh nhau. Khung phụ: mỗi scene tự đổi sang template cùng loại của khung đó (logic đổi khung đang có).
  Scene không có template hợp khung phụ → ghi rõ "bị bỏ ở khung Dọc".
- Nút **🎬 Xuất** → mỗi khung một MP4. Nút **← Quay lại chỉnh** → về bước 2.

## Mascot
Component bay lơ lửng, có bong bóng chat. Nhận `step` + `message`, tự đặt vị trí theo bước (cạnh form / cạnh timeline / cạnh Render). Ảnh mascot: asset có sẵn trong repo nếu có, không thì cần designer cung cấp (tạm dùng placeholder).

## Logic AI
**Mục đích → kịch bản** (trường mới `purposes` trên mỗi kịch bản trong `src/lib/scenarios.ts`):

| Mục đích | Kịch bản gửi model |
|---|---|
| Promotion | Khuyến mãi / Thông báo |
| HDSD | Hướng dẫn từng bước |
| Product feature | Giới thiệu tính năng, Vấn đề → Giải pháp (model chọn 1) |
| bất kỳ, Duration = 6 s | **Bumper** (mới) |

**Kịch bản Bumper**: nhịp Mở màn (bắt buộc, template bìa chữ + hình) + nhịp Kết (optional, template chữ + hình chốt thông điệp). Không có End logo. Model tự chọn 1 hay 2 cảnh theo mô tả.

**Đầu vào** thêm `product`, `purpose`; chỉ gửi kịch bản hợp mục đích (và template của chúng).
**Đầu ra**: `brief` + **1 plan** (`{ scenario, why, scenes }`) + `theme` (một id trong THEMES). Bỏ `brief.type`.
Code đặt `theme` vào ô `theme` dùng chung của clip và gắn nhãn AI cho màu.

**Xoá**: `PRESETS`, `TEMPLATES`, `presetsFor`, `WEIGHTS`, `ASSET_SCORE`, phần chấm điểm, `diffPresets`, chữ bìa soạn cho preset
(`Draft.content`), phương án thứ 2, mode `rewrite` (client + server), màn Đổi preset, `locks` / `rewriting` trong App.

**Giữ**: kiểm tra chữ theo giới hạn + mode `fix` (rút gọn một lần), `findPicture` (thêm ưu tiên hình thuộc chủ đề = Product),
gắn clip / ảnh màn hình vào scene bước, co giãn độ dài theo Duration, `ai-plan.log` khi `yarn dev`.

**Nhà cung cấp**: giữ API kiểu OpenAI chat-completions. Ghi rõ trong code + README cách dùng Gemini trực tiếp
(`AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai`, `AI_MODEL=gemini-2.5-flash`).

## Cấu trúc code
Mới (`src/components/`):
- `NeedForm.tsx` — form bước 1 (thay `AskAI.tsx`, file này bị xoá).
- `DetailPanel.tsx` — 4 tab + ← Sửa nhu cầu + Áp dụng; `detail/TemplateTab.tsx`, `TextTab.tsx`, `StockTab.tsx`, `MusicTab.tsx`
  (tái dùng `TemplateInputs`, `LibraryPanel`, asset panel đang có).
- `RenderStep.tsx` — preview các khung + xuất nhiều MP4.
- `Mascot.tsx`.

Sửa:
- `ClipBuilder.tsx` — state `step: 'need' | 'edit' | 'render'`; panel trái đổi theo bước (hiệu ứng trượt); bỏ Inspector phải và nút khung
  ở thanh trên; nhãn AI trên block; `FRAMES` thêm `vuong` (disabled).
- `App.tsx` — giữ nhu cầu trong state; `aiTags` (`aiBlock`, `aiFields` theo block key); bỏ `locks`, `rewriting`, map giữ input khi đổi preset.
- `src/lib/aiPlan.ts`, `src/lib/scenarios.ts`, `api/ai-plan.ts` — như mục Logic AI.
- `README.md` — viết lại mục Ask AI theo flow mới.

## Kiểm thử
Repo không có test tự động. Sau mỗi phần: `yarn build` (typecheck + build). Cuối cùng `yarn dev`, thử tay:
1. Promotion · 15 s · Ngang.
2. HDSD · 30 s · Ngang + Dọc · có video mẫu → Render hiện 2 khung, xuất 2 MP4.
3. Product feature · 60 s · Dọc.
4. Bumper · 6 s.
Kiểm: nhãn AI mất khi sửa; ← Sửa nhu cầu đổi Duration không gọi AI; AI lỗi giữ form.

## Ngoài phạm vi
Khung Vuông ở mức clip và bộ template vuông · danh sách sản phẩm cụ thể (thay 17 chủ đề) · màu cho template chưa có ô `theme` ·
chọn kiểu animation · Icon / Logo riêng.
