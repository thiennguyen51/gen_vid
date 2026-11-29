import { defineConfig, image, number, text, video, type ValuesOf } from '../../scenes/_kit/types';
import { themeField } from '../../scenes/_banner/config';
import { dimField } from '../../scenes/_kit/dim';

/* Mỗi dòng: [..] = chip màu (số liệu), *..* = chữ viết tay (Momo Signature). Để trống dòng 2 → 1 dòng giữa khung. */
export const config = defineConfig({
  theme: themeField('hong'),   // the accent colours follow the colour set (SET) — one set for the whole clip
  line1: text('Dòng 1 ([..] = chip, *..* = chữ viết tay)', 'Dòng 1 có [chữ chip]', false, { maxChars: 20 }),
  line2: text('Dòng 2 ([..] = chip, *..* = chữ viết tay, trống = 1 dòng)', 'dòng 2', false, { maxChars: 20 }),
  image: image('Ảnh nền minh hoạ (phủ kín khung)', '/momo/placeholder/clip_doc.svg'),
  video: video('Video nền (tuỳ chọn, thay ảnh nền)'),
  dim: dimField(),   // the background darkened (%) so the text over it stands out
  size: number('Cỡ chữ (73 · 87 cho câu kết)', 73.2, { min: 40, max: 120, step: .1, unit: 'px' }),
  step: number('Giãn cách giữa các phần chữ (0.24 · 0.16 · 0.04)', .24, { min: 0, max: 1, step: .01, unit: 's' }),
});
/** colours taken from the clip's colour set (palette roles), not inputs */
export const SET = { accent: 'accent' } as const;
export type Values = ValuesOf<typeof config> & Record<keyof typeof SET, string>;
