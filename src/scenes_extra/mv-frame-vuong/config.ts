import { color, defineConfig, image, text, video, type ValuesOf } from '../../scenes/_kit/types';

export const config = defineConfig({
  title: text('Tiêu đề', 'Tiêu đề', false, { maxChars: 30 }),
  chip: text('Chip (chữ trên nền sọc)', 'Chữ chip', false, { maxChars: 30 }),
  chipColor: color('Màu chip', '#303BD9'),
  credit: text('Dòng credit (chữ viết tay, đỏ)', 'Dòng credit chữ viết tay', false, { maxChars: 40 }),
  video: video('MV 16:9 (chạy từ 0 s; để trống = dùng ảnh)'),
  still: image('Ảnh MV (khi không có video)', '/momo/placeholder/visual_ngang.svg'),
});
export type Values = ValuesOf<typeof config>;
