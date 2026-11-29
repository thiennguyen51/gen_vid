import { defineConfig, image, text, type ValuesOf } from '../../scenes/_kit/types';
import { themeField } from '../../scenes/_banner/config';

export const config = defineConfig({
  theme: themeField('hong'),   // the accent colours follow the colour set (SET) — one set for the whole clip
  title: text('Tiêu đề (mỗi dòng 1 hàng; chữ viết tay màu hồng trong *…*)', 'Tiêu đề dòng 1\n*Chữ viết tay* tiêu đề dòng 2', true, { maxChars: 32, maxLines: 3 }),
  sub: text('Dòng phụ (chữ đậm trong **…**)', 'Dòng phụ có **chữ đậm** ở giữa', false, { maxChars: 70 }),
  badge: image('Huy hiệu tiện ích (cạnh logo, cao bằng logo; trống = không có)', '/momo/placeholder/badge.svg'),
});
/** colours taken from the clip's colour set (palette roles), not inputs */
export const SET = { accent: 'accent' } as const;
export type Values = ValuesOf<typeof config> & Record<keyof typeof SET, string>;
