# Scenes

Mỗi scene là **1 thư mục**. Bản **React (DOM)** là mẫu chuẩn: bố cục, hiệu ứng, animation viết bằng React + CSS thông thường. Bản **canvas** port lại đúng như vậy để xuất video ngay trên trình duyệt.
Xem / so sánh: `yarn dev` → http://localhost:5173/#/scenes

Template gốc của Studio nằm ở `src/scenes/<id>/`; template lấy từ gói extra **đã duyệt** nằm ở `src/scenes_extra/<id>/` (cùng cấu trúc, import kit qua `../../scenes/_kit/…`, gắn `isNew`); gói gốc chưa duyệt để nguyên ở `src/scenes_extra_review/` (không nạp, không type-check). Registry quét cả hai thư mục `scenes` và `scenes_extra`; id = tên thư mục, không được trùng. Template mới chép sang, đã đổi ô nhập nhưng chưa được duyệt, gắn thêm `beta: true` → hiện tag **Beta** (thay cho New) ở tab Template, xem trước, `#/scenes`; `list_templates` của MCP có `beta`. Duyệt xong thì bỏ `beta`.

**Bộ màu chung cả clip** (`themeField` trong `_banner/config.ts`, 4 bộ `THEMES` Xanh / Lá / Vàng / Hồng của `_banner/layout.ts`): mỗi bộ là các màu cùng tông theo **vai trò** (`palette(theme)`: `bg` nền nhạt, `muted` nền nhạt hơi xám, `soft` hoạ tiết nhạt, `wave` nền đậm vừa / sóng, `strong` sóng đậm, `band` ô đặc + vân dải, `chip` chip / chữ nhấn, `accent` chữ / viền / chip nhấn của template extra, `deep` khung đậm, `flash` màu nháy đậm) — bộ Hồng khai báo đúng các mã hồng gốc của template, bộ khác chưa khai báo vai trò nào thì vai trò đó pha từ `bg` → `chip` (`ROLES[].mix`); template lấy màu theo vai trò để đổi bộ là cả clip đổi theo. Template cần một sắc mới chưa có vai trò → thêm vai trò vào `ROLES` (và mã chính xác vào bộ nào cần). Màu nhấn trước là ô màu tự do giờ lấy từ bộ: template khai báo `SET = { tên: 'vai trò' }` trong config và bọc giá trị bằng `fromSet(values, SET)` ở Scene / draw. Bộ template Studio gốc (`_momo`: cover-icon3d, cover-mv, step, end) lấy màu + ảnh qua `momoLook(theme)` (`_momo/look.ts`: React đọc `MomoLookContext`, canvas nhận `look`). Hình 1–2 tông (sóng, vân "mo mo") đổi màu bằng **tô lại ảnh** (`_kit/recolor.ts`, gradient map: vị trí của từng điểm giữa màu sáng / tối gốc → cùng vị trí giữa 2 màu đích, giữ alpha): template khai báo `derived: v => ({ tên: recolorUrl({ src, from, to }) })` — bộ tải tài nguyên tô xong (một lần, lưu cache) rồi mới vẽ, `draw` nhận ảnh dưới tên đó; bản React hiện bằng `useImageUrl(url)`.

```
src/scenes/
  _kit/                 dùng chung (không phải scene)
    types.ts            SceneDef, DrawFn, config (text / image / color / box)
    ConfigPanel.tsx     ô nhập tự sinh theo config
    anim.ts             clamp / lerp / ph, easing (EASE + var(--e-*)), mix màu
    canvas.ts           tương đương CSS trên canvas: baselineIn, outerShadow, backdropBlur, layer (opacity), scaleAbout
    stage.tsx           DomStage (tua @keyframes theo t), CanvasStage, Fit, useClock
    SceneViewer.tsx     trang so sánh 1 scene · SceneGallery.tsx danh sách
  _momo/                phần dùng chung của template MoMo (không phải scene): layout.ts (số đo PSD), motion.ts (motion legacy),
                        Cover.tsx (bản React) + cover.canvas.ts (bản canvas) cho nền, card, khung main visual, chip, barcode, logo, icon 3D
                        step.layout.ts + Step.tsx + step.canvas.ts: card bước, khung điện thoại vector, số đo màn hình / highlight / tap / camera
                        outro.ts: motion của scene end (logo bay ra giữa + nảy)
                        multi.layout.ts + Multi.tsx + multi.canvas.ts: điện thoại chạy mảng hình (đổi màn thẳng, camera từng màn)
                        video.layout.ts + VideoPhone.tsx + video.canvas.ts: điện thoại phát đoạn clip (legacy subTimes / videoTimeAt)
  _banner/              banner motion MoMo, mỗi clip trong new_templates/ một template: banner-ngang, -vuong (Banner08), -doc (Banner11),
                        -finhub (gõ chữ), -a30 (minh hoạ, không card). layout.ts: số đo từng khung, màu chủ đề, card góc khuyết, chữ có
                        chip "…", barcode · motion.ts: motion riêng từng clip (ảnh vào, kiểu hiện chữ lines / type / words, chip mở →
                        nảy 3D ×2 → vệt sáng) · Banner.tsx + banner.canvas.ts dùng chung (nền sóng `Waves` / `drawBackdrop`, vạch `Bands` /
                        `drawBands` — end-doc dùng lại) · config.ts (`logoField`, `themeField`: ô dùng chung cả clip)
  <id>/                 1 scene
    index.ts            khai báo: kích thước, thời lượng, font, asset, config, Dom, draw
    config.ts           ô nhập cho người dùng: text / image / color (cả hai bản đọc chung)
    Scene.tsx           bản React (bạn viết)
    scene.module.css    CSS của bản React (class + @keyframes tự đổi tên, không đụng scene khác)
    canvas.ts           bản canvas (port) — `draw = null` khi chưa port
    shared.ts           (tuỳ chọn) giá trị tính theo t dùng chung cho cả hai bản
```

Tạo scene mới: `yarn scene:new 02-step-phone "Bước · điện thoại"` — tự xuất hiện trong danh sách.

## Template cho trang Tách bước (`kind`)
Khai báo `kind` trong `index.ts` để scene xuất hiện trong ô chọn template ở trang Tách bước:

| kind | Dùng cho | Trang Tách bước truyền vào (theo tên trường config) |
|---|---|---|
| `'cover'` | Bìa mở đầu | `chip` = '', `title` = "Tiêu đề tạm", `sub` = '' |
| `'step'` | Cả bước (1 clip / bước) | `label` = "Bước N", `headline` = "Tiêu đề tạm", `headline2` = '', `video` (url), `subs` (data: các màn của bước — `a, b, end, tp, post, pend, hl, pop`), `screens` (images: ảnh từng màn + `hl`, `pop`) |
| `'end'` | Kết clip | (không có) — `end-doc` có `logo` + `theme` dùng chung cả clip, tự theo banner của clip |

Template step chọn nội dung điện thoại theo thứ tự: **đoạn clip** (`video` + `subs` có màn) → **mảng hình** (`screens`) → không có gì thì **ẩn điện thoại** (chỉ còn chữ).
Cuối mỗi bước có 0.75s rời đi (`STEP_OUT`, `phoneOut`, `patternBack` trong `_momo/step.layout.ts`): chữ rời đi, điện thoại hạ xuống sau card, camera + hoạ tiết nền về vị trí nghỉ → khung cuối trùng khung đầu, ghép các bước nối tiếp không bị giật.
`duration` có thể là hàm của values khi thời lượng phụ thuộc nội dung (vd. số màn hình).

**Chuyển cảnh ra cho template không có sẵn** (`leave` trong `index.ts`, [_kit/leave.ts](_kit/leave.ts)) — nằm trong thời lượng của template, cả bản React lẫn canvas tự áp dụng: `'text'` = 0,75 s cuối các dòng chữ rời đi như bước (`rowOut`: mờ + trồi 0,4 × cỡ chữ, dòng trên đi trước) rồi tối dần về đen 0,35 s cuối; `'fade'` = tối dần về đen 0,5 s cuối. Dùng `'text'` chỉ khi chữ không có chip / hình đi kèm (ô nền chip là hình vẽ, sẽ ở lại khi chữ đã đi) — còn lại `'fade'`. Template đã có chuyển cảnh riêng (step, logo-intro-doc, notif-receipt-ngang…) và end thì không khai báo. Chuyển cảnh **mặc định tắt**: bật cho từng block (ô "Chuyển cảnh" ở Inspector, `transition` của MCP `build_clip`, ô "Chuyển cảnh cuối" ở trang xem scene) — truyền vào template qua khoá `__leave` = '1' của values (`withLeave`).

Template chỉ nhận những trường mà `config` của nó khai báo; trường còn lại dùng mặc định của template. Scene không có `kind` chỉ hiện trong danh sách scene.

## Nhóm trong tab Template của studio (`group`)
Tab Template chia template thành 3 phần, mỗi phần có các nhóm nhỏ. Mỗi template **tự khai báo nhóm của nó** bằng `group` trong `index.ts`
(ngay dưới `kind`) — muốn chuẩn hoá lại thì chỉ sửa đúng dòng đó. Tên nhóm, thứ tự và nhóm mặc định nằm ở [_kit/groups.ts](_kit/groups.ts)
(`SECTIONS`, `GROUPS`, `groupOf(scene)`, `sectionOf(scene)`).

| Phần | `group` | Tên hiện | Dùng cho | `kind` |
|---|---|---|---|---|
| Cover | `'cover-text'` | Only Text | chỉ có chữ | `cover` |
| Cover | `'cover-default'` | Default | chữ + ảnh | `cover` |
| Cover | `'cover-other'` | Other | loại đặc biệt | `cover` |
| In Flow | `'flow-raw'` | Raw Source | source chiếu nguyên khung, không đặt trong mockup (clip toàn khung, chú thích / thông báo đè lên) | `clip`, `content` |
| In Flow | `'flow-default'` | Default | cảnh nội dung | `content` |
| In Flow | `'flow-mockup'` | Mock Up | source đặt trong khung điện thoại / UI | `step`, `content` |
| Ending | `'end-animation'` | Animation | logo / hiệu ứng kết | `end` |
| Ending | `'end-cta'` | CTA | kêu gọi hành động | `end` |
| Ending | `'end-mockup'` | Mock up UI | kết bằng giao diện app | `end` |

`group` phải thuộc đúng phần của `kind` (cover → Cover, content / step / clip → In Flow, end → Ending) — `group` sai phần bị bỏ qua
(template vào nhóm mặc định của `kind`, console báo khi dev); scene không có `kind` không hiện trong tab dù có `group`. Thiếu `group` thì template vào nhóm
mặc định của `kind`: cover → Default, content → Default, step → Mock Up, clip → Raw Source, end → Animation.

Trong studio: bấm 1 template **cùng phần** với scene đang chọn là đổi template của scene đó, kể cả khác `kind` (vd. Bước → notice, Clip →
kudos) — block đổi theo `kind` mới (nhãn "Bước n" / "Clip n" / "Cảnh n", ô tự điền, asset). Asset (đoạn clip / ảnh màn hình) mà `kind` mới
không dùng vẫn được giữ trên block: đổi lại template cũ là có lại. Chỉ block `clip` (đoạn clip) và `step` (clip / ảnh màn hình) nhận
asset của block; template `content` — kể cả trong Raw Source — dùng hình / video riêng của nó (tab Stock).

Mỗi khung (Ngang 1920×1080, Vuông 1200×1200, Dọc 1080×1920) chỉ **liệt kê** template đúng kích thước của nó — template vuông chỉ hiện
ở khung Vuông, template ngang / dọc chỉ ở khung của nó (tab Template, nút "+" của timeline, template mặc định cho block mới). Block vuông
không có bản khác ở khung ngang / dọc vẫn phát và xuất ở đó (đặt giữa, viền đen).

## Họ template (`FAMILIES`)
Cùng một thiết kế vẽ cho nhiều khung là một **họ** — khai báo ở [_kit/families.ts](_kit/families.ts), mỗi họ một danh sách id, cái
đầu tiên đúng kích thước khung được dùng:

| Họ | Template (theo thứ tự) |
|---|---|
| `banner` | banner-ngang · banner-doc · banner-vuong · banner-a30 · banner-finhub |
| `perf` | perf-ngang · perf-doc · perf-vuong |
| `callout` | callout-ngang · callout-doc |
| `clip` | clip · clip-doc |
| `end` | end · end-doc · logo-end-doc |
| `notice` | notice-ngang · story-chip-doc |

Khi block sang khung khác (đổi khung chính, bước Render phát clip ở mọi khung đã chọn), `App.sceneIn` chọn template ở khung đó theo thứ
tự: giữ nguyên nếu đúng kích thước → bản cùng họ (`variantIn(id, khung)`) → template đầu tiên của nhịp preset mà block đóng (block do
preset / AI dựng nhớ nhịp của nó) → template vuông giữ nguyên (viền đen) → template đầu tiên cùng `group` (cùng `kind`) → cùng `kind`.
Template mới có bản cho khung khác: thêm vào họ ở đây — không còn đoán theo tên `x-ngang` ↔ `x-doc`.

## Config — người dùng sửa chữ, ảnh, màu
Khai báo trong `config.ts`:
```ts
export const config = defineConfig({
  chip: text('Chữ highlight', 'Bật ưu tiên'),          // text(nhãn, mặc định, nhiều dòng?)
  visual: image('Main visual'),                        // image(nhãn, url mặc định?) — '' = không có ảnh
  chipColor: color('Màu chip', '#F95396'),             // color(nhãn, '#rrggbb')
  theme: choice('Bộ màu', 'xanh', [{ value: 'xanh', label: 'Xanh', swatch: ['#1860B8', '#EAF4FB'] }]), // chỉ chọn trong danh sách
  hl: box('Vùng highlight', 'visual'),                 // box(nhãn, trường ảnh đi kèm, Box mặc định?) — vùng trên ảnh đó
});
export type Values = ValuesOf<typeof config>;
```
- Bản React nhận `values` (`SceneProps<Values>`): chữ → `{v.chip}`, ảnh → `<img src={v.visual}>` (nhớ `object-fit`), màu → biến CSS (`style={{'--chip': v.chipColor}}` rồi `background: var(--chip)`).
- Bản canvas nhận `(ctx, t, images, values)`: chữ / màu từ `values`, ảnh đã tải sẵn trong `images.<tên trường>` (vẽ bằng `drawFit` cho đúng `object-fit`).
- `video(nhãn, url?)`: tải video; canvas nhận `<video>` riêng của nó qua tham số thứ 5 của `draw` (`videos.<tên>`), tự vẽ lại khi video tua xong.
- `data(nhãn, giá trị)`: dữ liệu do code truyền vào (JSON), chỉ hiển thị, không sửa.
- `images(nhãn, { vùng: nhãn }, mặc định)`: mảng ảnh, mỗi ảnh có các vùng riêng (vd. `{ hl: 'Highlight', pop: 'Popup' }`). Giá trị là JSON `[{ src, hl: "x,y,w,h", pop: '' }]`, đọc bằng `parseImages(v.screens)`; canvas lấy ảnh thứ i ở `images[imageKey('screens', i)]`. Ô nhập: thêm nhiều ảnh, đổi, sắp xếp, bỏ, khoanh vùng từng ảnh.
- `boxes(nhãn, 'trường ảnh', [vùng…])`: **danh sách vùng** trên ảnh của trường đó (1 hoặc nhiều, theo thứ tự — vd. các vùng highlight hiện lần lượt). Giá trị là JSON `["x,y,w,h", …]`, đọc bằng `parseBoxes(v.hls)`. Ô nhập: thêm vùng (vẽ trên ảnh), vẽ lại, đổi thứ tự, bỏ.
- `shots(nhãn, nhãn chữ, [{ src, kind, text }…])`: **danh sách cảnh** theo thứ tự, mỗi cảnh 1 ảnh hoặc 1 clip (`kind: 'image' | 'video'`, bỏ trống = đoán theo đuôi file) + chữ của nó. Đọc bằng `parseShots(v.notifs)`; canvas lấy cảnh i ở `images[imageKey(tên, i)]` (ảnh) hoặc `videos[imageKey(tên, i)]` (clip). Ô nhập: thêm nhiều file cùng lúc, đổi file, sửa chữ, đổi thứ tự, bỏ.
- **Giới hạn chữ** — mỗi template tự đặt theo bố cục của nó: `text(nhãn, mặc định, nhiều dòng?, { maxChars, maxLines })` (ký tự mỗi dòng, không tính dấu `*…*` `"…"` `[…]` `_…_` `{…}`; số dòng); `shots(…, nhiều dòng?, { maxChars, maxLines })` cho chữ từng cảnh. Ô nhập hiện bộ đếm, vượt thì tô đỏ (cảnh báo, chữ vẫn được dùng); MCP báo lỗi. Đặt giới hạn sao cho chữ không ra khỏi khung, không bị cắt / co quá nhỏ và không đè lên hình (`window.studio.textBoxes` cho biết chữ được vẽ ở đâu, cỡ bao nhiêu).
- `number(nhãn, mặc định, { min, max, step?, unit? })`: **số** trong khoảng [min, max] (vd. vị trí px) — ô nhập là thanh kéo + ô số; giá trị ngoài khoảng không nhận (MCP báo lỗi). Đọc bằng `Number(v.x)`. Dùng kiểu này cho số, đừng dùng `text`.
- `clipWide(field)`: ô **dùng chung cả clip** (logo, bộ màu…) — ở Dựng clip đổi ở một block thì mọi block có ô đó đổi theo; block thêm mới nhận giá trị đang dùng (chưa ai chọn → giá trị của block đầu tiên có ô đó). MCP `render_video` / `build_clip` cũng vậy: đoạn đầu tiên truyền giá trị thì áp cho cả clip.
- `box`: giá trị là chuỗi `"x,y,w,h"` (tỉ lệ 0–1 của ảnh đi kèm, `''` = không có); đọc bằng `parseBox(v.hl)`. Ô nhập mở khung chọn vùng (kéo để khoanh, phóng to được).
- Trang xem tự sinh ô nhập bên phải. Chữ và màu được nhớ trong trình duyệt; ảnh tải lên thì không (là file trên máy).
- Ảnh cố định (logo momo, hoạ tiết template…) **không** đưa vào config: khai báo `assets` trong `index.ts`, bản React dùng `assets.logo`, canvas dùng `images.logo`.

## Trang xem scene
- **Design**: chỉ bản React.
- **Render**: chỉ bản canvas.
- **Both** (mặc định): Design bên trái, Render bên phải, cùng thời điểm.
- Phím cách: phát / dừng · ← →: từng khung (Shift: 10 khung).

## Quy tắc viết bản React (để port được chính xác)
1. **Mọi thứ là hàm của thời gian.** Hai cách, dùng lẫn được:
   - `@keyframes` trong CSS, **luôn có `both`** (fill-mode) để trước / sau animation vẫn đúng trạng thái. Trình xem tự dừng và tua mọi animation tới `t`.
   - Hoặc tính style từ prop `t` (`style={{ left: f(t) }}`). Công thức dùng chung đặt trong `shared.ts`.
   - **Không dùng** `transition`, `setTimeout`, state, `Math.random()` (cần ngẫu nhiên thì dùng hàm có seed) — không tua được.
2. **Kích thước pixel cố định** theo khung (1920×1080…). Vị trí bằng `position:absolute` + px là dễ port nhất; flex / grid dùng được nhưng nên chốt kích thước.
3. **Easing:** dùng `var(--e-out)`, `var(--e-in)`, `var(--e-in-out)`, `var(--e-back)`, `var(--e-ease)` — canvas dùng `EASE.out.fn`… cùng đường cong nên khớp từng khung. CSS mặc định là `ease` nếu không ghi.
4. **Font và ảnh khai báo trong `index.ts`** (`fonts`, `assets`) — canvas cần tải xong trước khi vẽ. Ảnh dùng qua prop `assets.<tên>`.
5. **Chữ:** viết sẵn từng dòng + `white-space: nowrap`. Tự xuống dòng thì canvas phải tự cắt dòng (sẽ port riêng — nói trước khi cần).
6. Dùng thoải mái: `opacity`, `transform` 2D, `filter: blur()`, `backdrop-filter: blur()`, `box-shadow`, `border-radius`, `clip-path: inset()/polygon()`, gradient, `mix-blend-mode`. **Hỏi trước** khi dùng: transform 3D / `perspective`, `mask-image`, `text-shadow` nhiều lớp, `filter` khác blur — canvas 2D làm được nhưng tốn công hoặc phải chuyển sang WebGL.

## Quy tắc port canvas
- Số liệu lấy 1:1 từ CSS, ghi chú tên rule CSS cạnh code (xem `example-cover/canvas.ts`).
- `opacity` của một khối gồm nhiều lớp → `layer(ctx, alpha, g => …)`.
- Chữ: `ctx.font = font('D', 105)` + `baselineIn(ctx, top, lineHeight)` để đặt baseline đúng như CSS.
- Xong thì soi ở chế độ **Both** qua vài mốc thời gian (← → từng khung).

## Hình mặc định của template
Hình nội dung trong template (icon 3D, main visual, visual banner, hình minh hoạ, huy hiệu dịch vụ, màn hình app của Bước)
mặc định là **placeholder** `public/momo/placeholder/*.svg`: cùng tỉ lệ với vị trí của nó, ghi tên + kích thước. Chỉ nền
(`pattern.webp`, `card.webp`), dải barcode `bands.png` và logo MoMo (`logo.png`) là hình thật. Template Bước mặc định không
có video (hiện các màn placeholder); template Clip không có video hiện placeholder phủ kín khung (`clip_ngang.svg` 1920×1080, `clip_doc.svg` 1080×1920).

