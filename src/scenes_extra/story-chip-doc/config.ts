import { color, defineConfig, image, text, video, type ValuesOf } from '../_kit/types';

/* Mỗi dòng: [..] = chip màu (số liệu), *..* = chữ viết tay (Momo Signature). Để trống dòng 2 → 1 dòng giữa khung. */
export const config = defineConfig({
  line1: text('Dòng 1 ([..] = chip, *..* = chữ viết tay)', 'Tái sinh [153 hecta]'),
  line2: text('Dòng 2 ([..] = chip, *..* = chữ viết tay, trống = 1 dòng)', 'rừng ở Tây Bắc'),
  accent: color('Màu chip / chữ viết tay / chữ mới hiện', '#E8388F'),
  image: image('Ảnh nền minh hoạ (phủ kín khung)', 'momo/story/forest.webp'),
  video: video('Video nền (tuỳ chọn, thay ảnh nền)'),
  size: text('Cỡ chữ (px: 73 · 87 cho câu kết như "Góp sức nhỏ")', '73.2'),
  step: text('Giãn cách giữa các phần chữ (giây: 0.24 · 0.16 · 0.04)', '0.24'),
});
export type Values = ValuesOf<typeof config>;
