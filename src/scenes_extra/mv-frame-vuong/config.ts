import { defineConfig, image, text, video, type ValuesOf } from '../../scenes/_kit/types';
import { themeField } from '../../scenes/_banner/config';

export const config = defineConfig({
  theme: themeField('hong'),   // the chip takes the set's accent (its stripes derived) — one set for the whole clip
  title: text('Tiêu đề', 'Tiêu đề', false, { maxChars: 30 }),
  chip: text('Chip (chữ trên nền sọc)', 'Chữ chip', false, { maxChars: 30 }),
  credit: text('Dòng credit (chữ viết tay, đỏ)', 'Dòng credit chữ viết tay', false, { maxChars: 40 }),
  video: video('MV 16:9 (chạy từ 0 s; để trống = dùng ảnh)'),
  still: image('Ảnh MV (khi không có video)', '/momo/placeholder/visual_ngang.svg'),
});
/** colours taken from the clip's colour set (palette roles), not inputs */
export const SET = { chipColor: 'accent' } as const;
export type Values = ValuesOf<typeof config> & Record<keyof typeof SET, string>;
