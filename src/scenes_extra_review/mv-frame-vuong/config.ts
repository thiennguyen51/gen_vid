import { color, defineConfig, image, text, video, type ValuesOf } from '../_kit/types';

export const config = defineConfig({
  title: text('Tiêu đề', 'Ca khúc chiến dịch'),
  chip: text('Chip (chữ trên nền sọc)', 'Không Một Mình'),
  chipColor: color('Màu chip', '#303BD9'),
  credit: text('Dòng credit (chữ viết tay, đỏ)', 'Clicking bởi Tuấn Cry & WISers'),
  video: video('MV 16:9 (chạy từ 0 s; để trống = dùng ảnh)'),
  still: image('Ảnh MV (khi không có video)', 'momo/misc/mv_still.webp'),
});
export type Values = ValuesOf<typeof config>;
