import { color, defineConfig, image, text, type ValuesOf } from '../_kit/types';

/* Inputs of the performance ad (perf-vuong / -doc / -ngang / -ngang-628 take the same ones, each with its own
   sample defaults). Headline / subline: one line per row, one "…" per row becomes a chip. Sizes are maxima: a row
   longer than the text column shrinks every row of its block. Empty CTA / badge / partner = none.
   Defaults: ad 35 (760346636836316, 1200×1200). */
export const config = defineConfig({
  headline: text('Headline (mỗi dòng 1 hàng, chip trong "…", chữ đậm trong **…**)', 'Tải MoMo & nhập mã MoMo + [Tên rạp]\nĐược mua bắp nước "0đ"', true),
  sub: text('Subline (mỗi dòng 1 hàng, chip trong "…", chữ đậm trong **…**)', 'Tìm phim hợp gu với cộng đồng review uy tín trên MoMo', true),
  cta: text('Nút CTA (trống = không có)', 'NHẬP MÃ NGAY'),
  visual: image('Key visual (cắt theo khung card)', 'momo/perf/visual_vuong.webp'),
  pop: image('Phần nhô lên khỏi card (PNG trong suốt, cùng khung với key visual)', 'momo/perf/pop_vuong.png'),
  logo: image('Logo MoMo', 'momo/logo.png'),
  partner: image('Logo đối tác (cạnh logo MoMo)', ''),
  badge: text('Huy hiệu dịch vụ: 2 dòng chữ (trống = chỉ ảnh / không có)', 'Mọi phim rạp\nMọi suất chiếu', true),
  badgeIcon: image('Icon huy hiệu (hoặc cả huy hiệu khi không có chữ)', 'momo/perf/icon_cinema.png'),
  theme: color('Màu chip / viền huy hiệu', '#D51B40'),
  bg: color('Màu nền', '#FDEFEF'),
  wave: color('Màu sóng nền', '#F5B7C3'),
  ctaColor: color('Màu nút CTA', '#F1409C'),
  style: text('Kiểu nền: waves / dark / red / tet', 'waves'),
  textX: text('Lề trái chữ (px)', '87'),
  headSize: text('Cỡ headline tối đa (px)', '45.8'),
  subSize: text('Cỡ subline tối đa (px)', '30.5'),
  subWeight: text('Độ đậm subline (400 thường – 700 đậm)', '400'),
  accentRows: text('Số dòng headline đầu tô màu chủ đề (trống = 1 với nền dark, 0 với nền sáng)', ''),
  logoY: text('Vị trí hàng logo (y, px; trống = mặc định)', ''),
  cardBox: text('Khung card x0,y0,x1,y1 (trống = mặc định của khung hình; y0 theo chữ khi card nằm dưới chữ)', ''),
});
export type Values = ValuesOf<typeof config>;
