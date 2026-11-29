import { data, defineConfig, images, text, video, type ValuesOf } from '../_kit/types';
import { badgeField, themeField } from '../_banner/config';

/* Bước (legacy/design/Step.png). Điện thoại lấy nội dung theo thứ tự ưu tiên:
   1) đoạn clip: `video` + `subs` (các màn của bước — mốc thời gian, highlight, popup — do trang Tách bước truyền vào)
   2) mảng hình: `screens` (mỗi ảnh 1 màn, có highlight / popup riêng; ảnh không có highlight = màn kết quả)
   3) không có gì → ẩn điện thoại, chỉ còn chữ.
   Headline: mỗi dòng 1 hàng, chữ highlight trong "…". Headline 2 (không bắt buộc) thay headline khi tới lần bấm thứ 2.
   Mặc định: không có clip, 2 màn placeholder, chữ placeholder (vị trí highlight theo bước 3 của clip mẫu). */
export const config = defineConfig({
  theme: themeField('hong'),   // background, card, bands, chips in the colour set (_momo/look.ts) — one set for the whole clip
  badge: badgeField(),         // beside the momo logo (logo row) — one for the whole clip
  label: text('Nhãn bước', 'Bước 1', false, { maxChars: 20 }),
  headline: text('Headline (mỗi dòng 1 hàng, highlight trong "…")', 'Tiêu đề có "chữ chip"\ndòng thứ hai', true, { maxChars: 26, maxLines: 3 }),
  headline2: text('Headline 2 — cho lần bấm thứ 2 (để trống = giữ)', 'Tiêu đề lần bấm "thứ 2"', true, { maxChars: 26, maxLines: 3 }),
  video: video('Đoạn clip (ưu tiên)', ''),   // mặc định không có clip → điện thoại hiện các màn placeholder
  subs: data('Các màn của đoạn clip', [
    { a: 7.41, b: 8.417, end: 9.283, tp: 9.233, post: .75, pend: 9.983, hl: [.8344, .1649, .1144, .0381], pop: null },
    { a: 9.983, b: 10.483, end: 11.85, tp: 11.683, post: 0, hl: [.0206, .9222, .9589, .0649], pop: null },
  ]),
  screens: images('Ảnh màn hình (khi không có clip)', { hl: 'Highlight', pop: 'Popup' }, [
    { src: '/momo/placeholder/screen.svg', hl: { x: .548, y: .479, w: .14, h: .064 }, pop: null },
    { src: '/momo/placeholder/screen.svg', hl: { x: .287, y: .388, w: .16, h: .099 }, pop: null },
  ]),
});

export type Values = ValuesOf<typeof config>;
