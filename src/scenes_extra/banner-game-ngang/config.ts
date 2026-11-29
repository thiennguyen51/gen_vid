import { defineConfig, image, text, type ValuesOf } from '../../scenes/_kit/types';
import { themeField } from '../../scenes/_banner/config';

export const config = defineConfig({
  theme: themeField('hong'),   // the accent colours follow the colour set (SET) — one set for the whole clip
  headline: text('Headline (mỗi dòng 1 hàng)', 'Tiêu đề dòng 1\nTiêu đề dòng 2', true, { maxChars: 20, maxLines: 3 }),
  kv: image('Key visual (cắt theo khung card)', '/momo/placeholder/visual_ngang.svg'),
  gameLogo: image('Logo game (góc trên trái)', '/momo/placeholder/badge.svg'),
});
/** colours taken from the clip's colour set (palette roles), not inputs */
export const SET = { blink: 'accent' } as const;
export type Values = ValuesOf<typeof config> & Record<keyof typeof SET, string>;
