import { defineConfig, image, text, type ValuesOf } from '../_kit/types';
import { badgeField, themeField } from '../_banner/config';

/* Bìa "Chữ + main visual lớn" (legacy/design/Bìa template 1 _ có main visual.png).
   Chip nằm riêng 1 hàng; headline / subline: mỗi dòng 1 hàng. */
export const config = defineConfig({
  theme: themeField('hong'),   // background, card, bands, chips in the colour set (_momo/look.ts) — one set for the whole clip
  badge: badgeField(),         // beside the momo logo (logo row) — one for the whole clip
  chip: text('Chữ highlight (chip)', 'Chữ chip', false, { maxChars: 16 }),
  title: text('Headline (mỗi dòng 1 hàng)', 'Tiêu đề dòng 1\nTiêu đề dòng 2', true, { maxChars: 18, maxLines: 3 }),
  sub: text('Subline', 'Dòng phụ 1\nDòng phụ 2', true, { maxChars: 28, maxLines: 3 }),
  mv: image('Main visual (1566×1580)', '/momo/placeholder/main_visual.svg'),
});

export type Values = ValuesOf<typeof config>;
