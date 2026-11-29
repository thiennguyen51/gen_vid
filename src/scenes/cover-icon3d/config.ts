import { defineConfig, image, text, type ValuesOf } from '../_kit/types';
import { badgeField, themeField } from '../_banner/config';

/* Bìa "Chữ + icon 3D" (legacy/design/Bìa template 1 _ k main visual.png).
   Headline: mỗi dòng 1 hàng; dòng đầu nằm cùng hàng với chip. */
export const config = defineConfig({
  theme: themeField('hong'),   // background, card, bands, chips in the colour set (_momo/look.ts) — one set for the whole clip
  badge: badgeField(),         // beside the momo logo (logo row) — one for the whole clip
  chip: text('Chữ highlight (chip)', 'Chữ chip', false, { maxChars: 16 }),
  title: text('Headline (mỗi dòng 1 hàng)', 'Tiêu đề dòng 1\nTiêu đề dòng 2 dài hơn\nTiêu đề dòng 3', true, { maxChars: 18, maxLines: 3 }),
  sub: text('Subline', 'Dòng phụ', true, { maxChars: 30, maxLines: 2 }),
  icon: image('Icon 3D', '/momo/placeholder/icon_3d.svg'),
});

export type Values = ValuesOf<typeof config>;
