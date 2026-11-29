import { defineConfig, image, number, text, type ValuesOf } from '../../scenes/_kit/types';
import { themeField } from '../../scenes/_banner/config';

/* Defaults: the closing slide of kudos.mp4 (39.44 – 44 s). */
export const config = defineConfig({
  theme: themeField('hong'),
  footer: image('Logo góc dưới trái (momo + huy hiệu chương trình; vừa khung 430×114, canh trái)', '/momo/placeholder/badge_wide.svg'),   // backdrop (background, waves, bands) in the colour set — one set for the whole clip
  headline: text('Tiêu đề (mỗi dòng 1 hàng · *…* = hàng hồng · […] = chip)', 'Tiêu đề dòng 1\nTiêu đề dòng 2\nTiêu đề dòng 3\n*Hàng chữ hồng*', true, { maxChars: 28, maxLines: 4 }),
  sub: text('Dòng phụ', 'Dòng phụ 1\nDòng phụ 2', true, { maxChars: 30, maxLines: 2 }),
  photo: image('Ảnh trong card (902×958, cắt theo card)', '/momo/placeholder/visual_vuong.svg'),
  dur: number('Thời lượng', 4.56, { min: 1, max: 30, step: .01, unit: 's' }),
});

/** colours taken from the clip's colour set (palette roles), not inputs */
export const SET = { cardColor: 'accent' } as const;
export type Values = ValuesOf<typeof config> & Record<keyof typeof SET, string>;
