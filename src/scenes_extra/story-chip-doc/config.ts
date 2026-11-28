import { color, defineConfig, image, number, text, video, type ValuesOf } from '../../scenes/_kit/types';

/* Mỗi dòng: [..] = chip màu (số liệu), *..* = chữ viết tay (Momo Signature). Để trống dòng 2 → 1 dòng giữa khung. */
export const config = defineConfig({
  line1: text('Dòng 1 ([..] = chip, *..* = chữ viết tay)', 'Dòng 1 có [chữ chip]', false, { maxChars: 20 }),
  line2: text('Dòng 2 ([..] = chip, *..* = chữ viết tay, trống = 1 dòng)', 'dòng 2', false, { maxChars: 20 }),
  accent: color('Màu chip / chữ viết tay / chữ mới hiện', '#E8388F'),
  image: image('Ảnh nền minh hoạ (phủ kín khung)', '/momo/placeholder/clip_doc.svg'),
  video: video('Video nền (tuỳ chọn, thay ảnh nền)'),
  size: number('Cỡ chữ (73 · 87 cho câu kết)', 73.2, { min: 40, max: 120, step: .1, unit: 'px' }),
  step: number('Giãn cách giữa các phần chữ (0.24 · 0.16 · 0.04)', .24, { min: 0, max: 1, step: .01, unit: 's' }),
});
export type Values = ValuesOf<typeof config>;
