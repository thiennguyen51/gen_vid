import { defineConfig, image, text, type ValuesOf } from '../../scenes/_kit/types';
import { badgeField, themeField } from '../../scenes/_banner/config';

/* Kết thúc chiến dịch Heo Đất: 2 dòng chữ trắng, tim + nhịp tim, 2 nhân vật trượt vào từ 2 bên. */
export const config = defineConfig({
  theme: themeField('hong'),   // the accent colours follow the colour set (SET) — one set for the whole clip
  badge: badgeField(),         // the service badge beside the logo — one for the whole clip, with the colour set
  line1: text('Dòng 1', 'Dòng chữ 1', false, { maxChars: 20 }),
  line2: text('Dòng 2', 'Dòng chữ 2', false, { maxChars: 20 }),
  left: image('Nhân vật trái (trượt vào từ trái, nền trong suốt)', '/momo/placeholder/illustration.svg'),
  right: image('Nhân vật phải (trượt vào từ phải, nền trong suốt)', '/momo/placeholder/illustration.svg'),
});
/** colours taken from the clip's colour set (palette roles), not inputs */
export const SET = { card: 'band', heart: 'wave', outline: 'accent' } as const;
export type Values = ValuesOf<typeof config> & Record<keyof typeof SET, string>;
