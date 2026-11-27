import { defineConfig, image, text, type ValuesOf } from '../_kit/types';

/* Bìa "Chữ + main visual lớn" (legacy/design/Bìa template 1 _ có main visual.png).
   Chip nằm riêng 1 hàng; headline / subline: mỗi dòng 1 hàng. */
export const config = defineConfig({
  chip: text('Chữ highlight (chip)', 'Chữ chip'),
  title: text('Headline (mỗi dòng 1 hàng)', 'Tiêu đề dòng 1\nTiêu đề dòng 2', true),
  sub: text('Subline', 'Dòng phụ 1\nDòng phụ 2', true),
  mv: image('Main visual (1566×1580)', '/momo/placeholder/main_visual.svg'),
});

export type Values = ValuesOf<typeof config>;
