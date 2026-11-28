import { color, defineConfig, image, text, type ValuesOf } from '../_kit/types';

/* Inputs of the performance ad (perf-vuong / -doc / -ngang / -ngang-628 take the same ones, each with its own
   sample defaults). Headline / subline: one line per row, one "…" per row becomes a chip. Sizes are maxima: a row
   longer than the text column shrinks every row of its block. Empty CTA / badge / partner = none.
   Defaults: ad 07 (1358033572728066, 1080×1920). */
export const config = defineConfig({
  headline: text('Headline (mỗi dòng 1 hàng, chip trong "…", chữ đậm trong **…**)', 'Liên kết "ePass"\nvới MoMo trước 31/12\nTránh gián đoạn khi qua trạm', true),
  sub: text('Subline (mỗi dòng 1 hàng, chip trong "…", chữ đậm trong **…**)', 'Tải MoMo nhập mã "XANG200"\ncó quà 200K đổ xăng', true),
  cta: text('Nút CTA (trống = không có)', ''),
  visual: image('Key visual (cắt theo khung card)', 'momo/perf/visual_doc.webp'),
  pop: image('Phần nhô lên khỏi card (PNG trong suốt, cùng khung với key visual)', ''),
  logo: image('Logo MoMo', 'momo/logo.png'),
  partner: image('Logo đối tác (cạnh logo MoMo)', ''),
  badge: text('Huy hiệu dịch vụ: 2 dòng chữ (trống = chỉ ảnh / không có)', '', true),
  badgeIcon: image('Icon huy hiệu (hoặc cả huy hiệu khi không có chữ)', ''),
  theme: color('Màu chip / viền huy hiệu', '#D41F43'),
  bg: color('Màu nền', '#FDEFEF'),
  wave: color('Màu sóng nền', '#FAC4DB'),
  ctaColor: color('Màu nút CTA', '#F1409C'),
  style: text('Kiểu nền: waves / dark / red / tet', 'waves'),
  textX: text('Lề trái chữ (px)', '71'),
  headSize: text('Cỡ headline tối đa (px)', '49.3'),
  subSize: text('Cỡ subline tối đa (px)', '35.2'),
  subWeight: text('Độ đậm subline (400 thường – 700 đậm)', '400'),
  accentRows: text('Số dòng headline đầu tô màu chủ đề (trống = 1 với nền dark, 0 với nền sáng)', ''),
  logoY: text('Vị trí hàng logo (y, px; trống = mặc định)', ''),
  cardBox: text('Khung card x0,y0,x1,y1 (trống = mặc định của khung hình; y0 theo chữ khi card nằm dưới chữ)', ''),
});
export type Values = ValuesOf<typeof config>;
