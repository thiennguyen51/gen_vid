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
`#/` là **một màn hình dựng clip** ([ClipBuilder.tsx](src/components/ClipBuilder.tsx)) đi theo 3 bước — **Nhu cầu → Chi tiết → Render** (xem [AI dựng clip](#ai-dựng-clip--nhu-cầu--chi-tiết--render)); mascot ([Mascot.tsx](src/components/Mascot.tsx)) bay cạnh chỗ đang làm, nói bước tiếp theo, ô còn thiếu hoặc lỗi. Thanh trên chỉ còn logo và link Giấy phép. **Panel trái** đổi theo bước: form nhu cầu ([NeedForm.tsx](src/components/NeedForm.tsx)) → trượt ngang sang panel chi tiết ([DetailPanel.tsx](src/components/DetailPanel.tsx)) gồm 4 tab của scene đang chọn — **Template** (chấm màu của cả clip; template của khung chia 3 nhóm Cover / In Flow / Ending; bấm template cùng loại → đổi template của scene đang chọn, kéo xuống timeline / bấm đúp → thêm scene; cuối tab Tốc độ và Chuyển cảnh cuối), **Text** (ô chữ), **Stock** (hình / đoạn clip của scene: asset của người dùng — kéo thả file, tách video ([App.tsx](src/App.tsx)) — và **Library**: hình có sẵn trong `public/library`, mỗi thư mục một nhóm — thêm / bỏ file là tab tự cập nhật; lọc theo chủ đề — dịch vụ MoMo, gắn trong `public/library/tags.json` (`topics` = thứ tự bộ lọc và danh sách Product của form, `tags` = `"<thư mục>/<file>": [chủ đề…]`; file mới chưa có trong đó chỉ hiện ở "Tất cả"); kéo vào ô hình hoặc track Video, bấm đúp để thêm block bước; MCP dùng được qua đường dẫn app `/library/<thư mục>/<file>` — [LibraryPanel.tsx](src/components/LibraryPanel.tsx), danh sách do plugin `virtual:library` trong [vite.config.ts](vite.config.ts) tạo), **Music** (track Audio: thêm nhạc, âm lượng, tốc độ). Ở bước Render panel trái ẩn, chỗ Preview là các khung đã chọn đặt cạnh nhau ([RenderStep.tsx](src/components/RenderStep.tsx)). **Preview** ở giữa · **Timeline** ở dưới. Duyệt cách tách video quay màn hình mở thành hộp thoại. `#/scenes` là trang debug riêng (so bản React / canvas từng scene).

## Luồng
1. Thả video → `probeVideo` (đọc kích thước, thời lượng; video không đọc được → hướng dẫn HEVC).
2. `detectScenes` — phát video ×1, so khung xám 101×219 tìm chuyển màn; tua từng khung 1/30s quanh mỗi lần chuyển để dò nút bấm. Giữ tab mở, mất ≈ độ dài video. Tính thêm mốc `settle` của mỗi màn (xem [Mốc bắt đầu mỗi bước](#mốc-bắt-đầu-mỗi-bước)).
3. `refineTaps` — dò lại khung nút ở 360px.
4. `snapThumbs` — ảnh nhỏ (≤ 900px) của khung đứng mỗi màn hình (ngay trước khi nút đổi trạng thái).
5. Màn duyệt: chọn **Gọn / Chi tiết** (`groupUnits`), màn loading ở đầu bước bị bỏ (`dropLeadingAuto`); ✎ chỉnh khung highlight, ✕ bỏ màn hình, hoặc "Giữ 1 bước".
6. "Tách thành N bước" → `clipStep`: màn đầu mỗi bước bắt đầu từ `settle`.
7. **Asset** (tab Stock của panel Chi tiết; video / ảnh màn hình còn thả được ở form Nhu cầu khi Mục đích = HDSD): thả nhiều file cùng lúc — mỗi video quay màn hình được tách (lần lượt, theo hàng đợi) thành các **đoạn clip** (`ClipAsset`: các màn của một lần bấm, clip a → end, ảnh màn hình; "Chọn lại cách tách" từng video), **hình** (`ImageAsset`) và **audio** (`AudioAsset`). Tách video chỉ tạo asset, không tự thành bước của clip. Tải ảnh PNG đúng độ phân giải (`captureFrames`) + **JSON asset** (a / b / end / settle / tp, khung `hl`, popup…).
8. **Dựng clip** (`ClipBuilder`, timeline bắt đầu trống — cover, end, bước đều tuỳ chọn): timeline 2 track — **Video**: các block template nối tiếp (kéo để đổi thứ tự; thả đoạn clip / hình từ tab Stock để thêm block bước tại chỗ thả; + Cover / + Bước / + End); **Audio**: các file audio đặt theo thời điểm bắt đầu (thả audio từ tab Music, kéo để dời, ✕ bỏ; bấm một audio → **Âm lượng** 0–200% (`VOLUME`) và **Tốc độ** ×0,5 – ×2 (`AUDIO_SPEED`, giữ nguyên cao độ — xem trước bằng `preservesPitch`, xuất bằng SoundTouch / `soundtouchjs`; khối audio dài / ngắn theo) ở tab Music — xem trước và xuất đều theo). Tab Template: các template của khung theo nhóm Cover / In Flow / Ending, kéo vào timeline / bấm đúp để thêm; tab Text / Stock: input của block đang chọn (bấm lại block hoặc ✕ để bỏ chọn). Thả **đoạn clip** vào track Video → block template **`clip`** (video toàn khung, nền mờ, nhận file + giây bắt đầu / kết thúc); thả **hình** → block bước (hình trong điện thoại); Preview: xem trước cả clip kèm audio. **Khung** Ngang 16:9 (1920×1080) / Vuông 1:1 (1200×1200) / Dọc 9:16 (1080×1920), chọn ở form Nhu cầu (khung chính = khung đầu tiên đã chọn theo thứ tự Ngang → Vuông → Dọc): thư viện, nút + và ô đổi template chỉ liệt kê template đúng kích thước khung (template vuông chỉ ở khung Vuông); đổi khung → mỗi block lấy bản cùng họ ở khung mới (`FAMILIES`, [src/scenes/_kit/families.ts](src/scenes/_kit/families.ts)), không có thì template của nhịp preset, cùng nhóm, cùng loại; block không có template phù hợp bị đánh dấu "không hợp khung" và bỏ qua. Block **vuông** không có bản khác vẫn phát ở khung ngang / dọc: đặt giữa khung, thu vừa chiều ngắn, viền đen — khi xem trước và khi xuất. **Chuyển cảnh cuối**: template extra có `leave` (chữ rời đi + tối dần, hoặc tối dần) — bật / tắt từng block ở cuối tab Template, mặc định tắt; block bật có dấu ↘ trên timeline. **Co giãn block**: kéo mép phải của block (hoặc thanh Tốc độ ở cuối tab Template) đổi tốc độ animation của cả block trong khoảng ×0,5 – ×2 (`SPEED`; dài hơn = chậm hơn), bấm đúp mép để về ×1; xem trước và xuất đều theo tốc độ này, track audio giữ nguyên; MCP `build_clip` nhận `speed` từng block. **🎬 Xuất** ở bước Render (`exportClip`, mỗi khung đã chọn một file): MP4 H.264 + AAC, audio trộn theo track (mỗi file một âm lượng, tốc độ), cắt theo độ dài clip, fade-out 0,8s.

## AI dựng clip — Nhu cầu → Chi tiết → Render
Không còn nút ✨ Ask AI hay popup 5 giai đoạn: người dùng điền nhu cầu, AI dựng thẳng một flow vào timeline, người dùng sửa từng scene rồi render. Chỉ hiện những gì người dùng đang chạm tới.

**Bước 1 · Nhu cầu** — panel trái là form ([NeedForm.tsx](src/components/NeedForm.tsx)), giữa là **gallery đường dây preset** ([PresetGallery.tsx](src/components/PresetGallery.tsx)), timeline mờ:

| Ô | Giá trị |
|---|---|
| Product | `topics` của `public/library/tags.json` (các chủ đề của Library) |
| Mục đích | lưới 2×2: Hướng dẫn sử dụng · Ads Promotion · Product Information · Internal Comms |
| Cách dựng | **✨ AI Suggest Flow** (AI chọn 1 đường dây trong nhóm) · **📋 Chọn Preset có sẵn** (bấm một thẻ ở gallery). Chọn xong mới hiện ô Mô tả và gallery |
| Mô tả | chữ tự do — input chính của AI. Bắt buộc ở AI Suggest Flow; ở Preset thì **không bắt buộc** (để trống = dùng chữ, hình mẫu của template, không gọi AI) |
| Phong cách hình (tuỳ chọn) | 3D · Illustration · Photography, mặc định không chọn (bấm lại để bỏ chọn) — hình Library của cả clip chỉ lấy trong các nhóm hợp phong cách (bảng dưới). Không chọn: AI tự chọn một phong cách hợp nội dung |
| Duration | 6 · 15 · 30 · 60 s. Hướng dẫn sử dụng: 6 s bị mờ ("HDSD cần ít nhất 15s") |
| Kích thước | chọn nhiều: Ngang 16:9 (1920×1080) · Dọc 9:16 (1080×1920) · Vuông 1:1 (1200×1200). **Khung chính** (nơi chỉnh sửa) = khung đầu tiên đã chọn theo thứ tự Ngang → Vuông → Dọc |
| Video / ảnh màn hình | chỉ khi Mục đích = Hướng dẫn sử dụng, không bắt buộc — video quay màn hình được tách bước như cũ (hộp thoại duyệt cách tách) |

**Gallery** (chỉ hiện khi đã chọn Cách dựng): mỗi đường dây một thẻ — tên, một dòng mô tả, chuỗi cảnh (poster tĩnh của template đầu tiên hợp khung chính — Ngang nếu có chọn, không thì Dọc; nhịp tuỳ chọn mờ / nét đứt; nhịp lặp ghi "×n" / "mỗi bước"), tag độ dài gốc. **Khoá theo khung**: một đường dây dùng được ở một khung khi mọi nhịp bắt buộc có ít nhất một template đúng kích thước khung đó; thẻ chỉ bấm được khi dùng được ở **mọi** khung đã chọn (chưa chọn khung: xét Ngang), không thì mờ kèm lý do "Chỉ có khung Ngang" / "Thiếu khung Dọc, Vuông". Lý do khác: Bumper chỉ cho 6 s, các đường dây khác chỉ cho ≥ 15 s. Thẻ hiện poster ở khung chính (đường dây không có khung đó: khung đầu tiên của nó). Bấm thẻ → chế độ Preset với đường dây đó (đổi Mục đích / Duration / khung làm nó không hợp thì bỏ chọn). **▶ Preview mẫu** mở popup phát thử chuỗi cảnh với chữ, hình mẫu (không gọi AI), có nút **Dùng preset này**.

**AI Suggest Flow** chỉ gửi model các đường dây dùng được ở mọi khung đã chọn; không còn đường dây nào thì form báo lỗi, nói bỏ khung nào (vd. "Chưa có đường dây Internal Comms nào dựng được cả khung Ngang, Vuông, Dọc — bỏ khung Vuông để AI dựng."), nút Tạo video mờ, không gọi AI. Đổi khung làm preset đang chọn không còn dùng được → bỏ chọn preset.

**Tạo video** bấm được khi đủ các ô (mascot nói ô còn thiếu; ⌘/Ctrl + Enter trong ô Mô tả cũng gửi). Khi AI chạy, mascot hiện "AI đang dựng: …" + giai đoạn (đọc asset → viết nội dung → rút gọn chữ). AI lỗi / timeout / không chọn được kịch bản: ở lại form, giá trị giữ nguyên, mascot báo lỗi, nút đổi thành **Thử lại**. Preset không có mô tả: dựng ngay tại trình duyệt (`presetDraft` → `buildPlan`), không có nhãn AI.

**Bước 2 · Chi tiết** — panel trái trượt sang [DetailPanel.tsx](src/components/DetailPanel.tsx) (4 tab Template / Text / Stock / Music, xem [Giao diện](#giao-diện)). Mọi chỉnh sửa làm trên **khung chính** (Ngang → Vuông → Dọc); tab Template chỉ liệt kê template đúng kích thước khung chính (khung Vuông: chỉ template 1200×1200), dưới bộ màu có chip **Phong cách hình: …** (nhãn AI khi AI chọn; "chưa chọn" khi dựng preset không AI); sửa ở panel cập nhật preview ngay (không có bản nháp).
- **Nhãn AI** trên ô chữ / hình / màu và trên block timeline do AI đặt. Sửa một ô → ô đó và block chứa nó mất nhãn; đổi template hay thay hình cũng là sửa. Kéo đổi thứ tự, co giãn độ dài không tính là sửa; scene tự thêm không có nhãn.
- **← Sửa nhu cầu** trượt về form, giá trị cũ còn nguyên. Chỉ đổi Duration (không qua lại giữa 6 s và mức khác) hoặc kích thước → code co giãn lại timeline / đổi khung chính, **không gọi AI**. Đổi Product / Mục đích / Mô tả / Cách dựng / preset / 6 s ↔ mức khác → dựng lại (AI, hoặc tại chỗ khi preset không có mô tả), thay cả timeline (có sửa tay thì form cảnh báo trước).
- HDSD chưa có video: scene bước hiện điện thoại với màn hình giữ chỗ, mascot nhắc thả video ở tab Stock. Chữ vẫn vượt giới hạn sau một lần AI rút gọn: vẫn dựng, mascot nhắc "scene X chữ hơi dài — sửa ở tab Text".
- Tab Stock › **File đã tải · Library** và nút **Library** của từng ô hình chỉ hiện các nhóm hình hợp phong cách của video; ô **Hiện tất cả** hiện thêm các nhóm khác (ghi "khác phong cách hình của video" — dùng vẫn được). Sau khi AI dựng, nếu Library có ít hơn 3 hình của chủ đề (Product) trong phong cách đó, hoặc còn hình đang là placeholder, mascot nhắc "Library chỉ có N hình … cho chủ đề … — có thể tải thêm hình ở tab Stock."
- Tab Template: bấm hình = xem hiệu ứng + **chọn** template cho scene đang chọn (cùng phần); chỉ khi bấm **Áp dụng cho <scene>** ở cuối panel mới đổi (Huỷ để bỏ). Nút **🎬 Xuất video** ở góc phải thanh trên → bước 3.

**Bước 3 · Render** ([RenderStep.tsx](src/components/RenderStep.tsx)) — preview mỗi khung đã chọn (Ngang, Vuông, Dọc), đặt cạnh nhau. Ở khung phụ mỗi scene tự đổi sang template của khung đó: bản **cùng họ** (`FAMILIES` ở [src/scenes/_kit/families.ts](src/scenes/_kit/families.ts): banner-ngang ↔ banner-doc ↔ banner-vuong, perf-ngang ↔ perf-doc ↔ perf-vuong, callout-ngang ↔ callout-doc, clip ↔ clip-doc, end ↔ end-doc, notice-ngang ↔ story-chip-doc), không có thì template đầu tiên của **nhịp preset** mà scene đóng ở khung đó (vd. Kết của Perf quảng cáo: end / end-doc / perfseq-qr-vuong), rồi cùng nhóm, cùng loại. Nhờ khoá theo khung, mọi nhịp đều có template ở mọi khung đã chọn; scene còn không có template hợp khung ghi rõ "Bỏ ở khung …". **🎬 Xuất** → mỗi khung một MP4 (`<tên>-ngang.mp4`, `<tên>-vuong.mp4`, `<tên>-doc.mp4`). **← Quay lại chỉnh** → về bước 2.

**Cách AI dựng** — Mục đích → kịch bản (đường dây) → chuỗi nhịp → mỗi nhịp một scene:
1. **Kịch bản / đường dây preset** ([scenarios.ts](src/lib/scenarios.ts)): mỗi kịch bản là một cách kể chuyện — `name`, `blurb` (dòng trên thẻ gallery), `when` (dùng khi nào, gửi model), `purposes` (nhóm Mục đích) + chuỗi `beats` theo thứ tự; mỗi nhịp có `goal` (nhịp này phải làm gì) và `templates` (các scene được phép đóng nhịp đó, của mọi khung — scene hợp khung của clip mới được dùng; đường dây dùng được ở một khung khi mọi nhịp bắt buộc có template khung đó). `repeat` (`'steps'` = một cảnh mỗi bước, số = tối đa n cảnh), `optional`, `whole` (một block Clip phát cả video quay màn hình từ đoạn đầu tới đoạn cuối), `noEnd` (không thêm End logo), `needsVideo` (AI Suggest Flow chỉ dùng khi có video).

   | Mục đích | Đường dây (chuỗi cảnh) |
   |---|---|
   | Hướng dẫn sử dụng | **Từng bước** (Bìa → các Bước → Lưu ý tuỳ chọn → End) · **Quay màn hình từng đoạn** (mỗi đoạn một Clip toàn khung → End) · **Banner + video demo** (Banner → cả video một Clip → End) |
   | Ads Promotion | **Khuyến mãi** (Tin chính → Chi tiết ×2 → Kêu gọi tuỳ chọn → End) · **Bumper 6s** (Mở màn → Chốt tuỳ chọn, không End logo; mở màn có cả banner-vuong, perf-vuong) · **Perf quảng cáo** (Perf: perf-ngang / perf-doc / perf-vuong → Kết: end / end-doc / thẻ QR perfseq-qr-vuong) · **Perf Vietlott / QR** (chỉ khung vuông: perfseq-intro-vuong câu hỏi mở đầu → perf-vietlott-vuong → perfseq-qr-vuong, không End logo) |
   | Product Information | **Giới thiệu tính năng** (Mở đầu → Lợi ích ×3 → Xem trong app tuỳ chọn → Kêu gọi → End) · **Vấn đề → Giải pháp** (Vấn đề → Sản phẩm ×2 → Giải quyết + CTA → End) — nhịp Kêu gọi có callout-doc cho khung Dọc |
   | Internal Comms | **Kudos / vinh danh** (Bìa → kudos-stat → kudos-list tuỳ chọn → kudos-photo → End) · **Thông báo nội bộ** (Bìa → Thông báo ×2 → End) · **Góp ý / khảo sát** (howto-cover → Nội dung → howto-end) · **Bách khoa** (bachkhoa-cover → Giải thích: bachkhoa-callout / notice-ngang / kudos-stat / story-chip-doc → bachkhoa-end) |

   Khung dùng được (mọi nhịp bắt buộc có template đúng kích thước):

   | Đường dây | Ngang | Vuông | Dọc |
   |---|---|---|---|
   | Từng bước · Quay màn hình từng đoạn · Banner + video demo | ✓ | – | ✓ |
   | Khuyến mãi | ✓ | – | ✓ |
   | Bumper 6s · Perf quảng cáo | ✓ | ✓ | ✓ |
   | Perf Vietlott / QR | – | ✓ | – |
   | Giới thiệu tính năng · Vấn đề → Giải pháp · Thông báo nội bộ | ✓ | – | ✓ |
   | Kudos · Góp ý / khảo sát · Bách khoa | ✓ | – | – |

   `scenariosFor` chọn kịch bản gửi model ở **AI Suggest Flow**: các đường dây của nhóm (Duration = 6 s: luôn là **Bumper 6s**, mọi nhóm). Ở **Chọn Preset có sẵn**: chỉ gửi đúng đường dây đã chọn (`AskInput.scenarioId`, prompt có `scenario_chosen`), model phải theo nó.

   **Thêm kịch bản / đổi scene của một nhịp: sửa file này**, không sửa prompt.
2. **Scene tự mô tả.** `ai: '…'` trong `src/scenes/<id>/index.ts` nói scene dùng cho việc gì; loại, thời lượng và các ô input lấy từ chính định nghĩa của scene. Scene không có `ai` thì AI không được dùng. Ô hình có mặc định là hình thật (logo MoMo, gradient card, bàn tay) không gửi model; ô dấu nhỏ (huy hiệu, logo đối tác, QR, phần nhô khỏi card…) để trống.
3. **Gửi model** ([aiPlan.ts](src/lib/aiPlan.ts) `askDraft` → `/api/ai-plan`): Product + Mục đích + mô tả + khung + thời lượng + các kịch bản hợp mục đích (hoặc preset đã chọn) + các scene chúng dùng + các bộ màu (`THEMES`) + tên hình của người dùng + ảnh màn hình các bước. System prompt ([api/ai-plan.ts](api/ai-plan.ts) `PLAN_RULES`) chỉ nói cách chọn kịch bản, cách điền scene và chọn màu.
4. **Model trả về** `brief` + **1 plan** `{ "scenario", "why", "scenes" }` + `theme` (một id trong `THEMES`); mỗi cảnh là `{ "beat": nhịp, "template": scene, "inputs": { ô: giá trị } }`. Với ô hình, model chỉ viết vài từ nói hình cần có.
5. **Code dựng timeline** (`buildPlan`): cảnh phải thuộc đúng nhịp (scene lạ → scene đầu của nhịp), xếp theo thứ tự nhịp, nhịp bắt buộc bị bỏ sót được thêm lại từ brief; chỉnh chữ cho vừa giới hạn (còn vượt thì gửi lại model rút gọn **một lần**, `mode: "fix"`); `findPicture` tìm hình: hình người dùng đưa vào → hình theo `picture` của nhịp → hình theo chủ đề (Library, `tags.json`, hình thuộc chủ đề = Product trước); đoạn clip / ảnh màn hình gắn vào cảnh step / clip; bìa / End giữ nhịp, các block giữa chia phần còn lại của thời lượng (tốc độ ×0,5 – ×2, Clip không bị làm chậm). `theme` vào ô màu dùng chung của clip (có nhãn AI). Plan được nạp thẳng vào timeline. Chỉ đổi thời lượng thì `refitSpeeds` co giãn lại, không gọi AI.

**Phong cách hình** ([src/lib/visualStyle.ts](src/lib/visualStyle.ts), `STYLES` — chỗ duy nhất cần sửa) — nhóm Library (thư mục của `public/library`) mà hình của clip được lấy:

| Phong cách | Nhóm Library được dùng |
|---|---|
| 3D | 3D, Photography |
| Illustration | Illustration |
| Photography | Photography (không lấy 3D — bảng cố ý không đối xứng) |

**BU Icon** (icon dịch vụ) hợp mọi phong cách, nhưng chỉ cho ô icon / minh hoạ nhỏ — không làm nền, key visual, footage. Hình người dùng tải lên luôn được dùng. Không chọn phong cách: model chọn một (`visual_style` trong câu trả lời, từ `visual_styles`); model không chọn được thì hình Library đầu tiên (ngoài BU Icon) quyết định phong cách cho phần còn lại. Không tìm được hình hợp nhóm thì để placeholder, không lấy nhóm khác.

**Chọn hình**: model nhận danh sách hình được phép (`library`, ≤ 24 hình: hình của Product trước, rồi hình có chủ đề / tên khớp mô tả; mỗi hình `name`, `group`, `topics`) và trả lời ĐÚNG `name` một hình (hoặc tên hình của người dùng); không hình nào hợp mới viết vài từ. Code nhận tên đó nếu nhóm hợp phong cách, không thì `findPicture` tìm theo từ: từ ghép tính là một từ ("điện" không khớp "điện thoại"; danh sách `COMPOUNDS` + các chủ đề 2 từ của Library), so có dấu khi cả hai bên có dấu, một từ lẻ không tính là khớp; dùng lại hình đã dùng chỉ khi không hình khác khớp bằng.

AI chỉ điền field kiểu `text`, `choice`, `image` (không điền logo); hình chỉ lấy từ asset hình của người dùng hoặc Library. Field chữ AI không điền thì để trống (không hiện chữ mẫu). Khi chạy `yarn dev`, mỗi lần gọi AI ghi một dòng vào `ai-plan.log` (yêu cầu + câu trả lời gốc của model).

**Cấu hình** — key nằm ở server, không vào trang. `/api/ai-plan` là Vercel function; khi `yarn dev` / `yarn preview` thì Vite chạy chính file đó (plugin `aiApi` trong [vite.config.ts](vite.config.ts)). Mặc định dùng **OpenRouter**; đổi `AI_BASE_URL` thì gọi được mọi dịch vụ có API kiểu OpenAI chat-completions, kể cả Gemini:

| Biến | |
|---|---|
| `AI_API_KEY` | bắt buộc — key của dịch vụ (OpenRouter: `sk-or-…`; Gemini: key Google AI Studio) |
| `AI_MODEL` | id model — OpenRouter: `<hãng>/<model>`, mặc định `openai/gpt-4o-mini`; Gemini: tên model, không có tiền tố hãng, vd. `gemini-3.5-flash-lite`. Nên chọn model đọc được ảnh |
| `AI_BASE_URL` | mặc định `https://openrouter.ai/api/v1` (function gọi `<AI_BASE_URL>/chat/completions`); Gemini: `https://generativelanguage.googleapis.com/v1beta/openai` |
| `AI_VISION` | `0` = không gửi ảnh màn hình (model không đọc ảnh) |

Dùng **Gemini trực tiếp**: `AI_API_KEY=<key Google AI Studio>`, `AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai`, `AI_MODEL=gemini-3.5-flash-lite` (trả lời ≈ 3 giây; `gemini-3.8-flash` viết hay hơn nhưng ≈ 50 giây, sát giới hạn 55 giây của function — `gemini-2.5-flash` không còn mở cho tài khoản mới).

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
| Render canvas / xuất video | Mọi scene có bản canvas khớp bản React; bước **Render** (nút **🎬 Xuất n video**) ghép các scene ra MP4 30fps, mỗi khung đã chọn (Ngang 1920×1080 / Dọc 1080×1920) một file, dựng từng khung (không rớt khung) — cần Chrome / Edge (WebCodecs) | Âm thanh; chuyển cảnh giữa các đoạn (hiện bước rời đi về khung đầu rồi bước sau vào) |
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
