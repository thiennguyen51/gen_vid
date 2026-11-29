import { defineConfig, image, text, type ValuesOf } from '../../scenes/_kit/types';
import { themeField } from '../../scenes/_banner/config';

/* Closing: paper-plane transition in the full-width panel, a wide picture, then two headline slides
   (*…* = handwritten green words). */
export const config = defineConfig({
  theme: themeField('la'),   // the source is green = the Lá set; panel, chip, bands, background in the set (howtoLook)
  envelope: image('Phong bì (bật ra giữa khung, đáp lên máy bay giấy)', '/momo/placeholder/icon_3d.svg'),
  plane: image('Máy bay giấy', '/momo/placeholder/icon_3d.svg'),
  team: image('Minh hoạ toàn khung', '/momo/placeholder/visual_ngang.svg'),
  headline1: text('Headline 1 (mỗi dòng 1 hàng, chữ viết tay trong *…*)', 'Tiêu đề *chữ viết tay*\nTiêu đề dòng 2', true, { maxChars: 20, maxLines: 3 }),
  sub1: text('Dòng phụ 1', 'Dòng phụ 1', false, { maxChars: 28 }),
  visual1: image('Minh hoạ 1', '/momo/placeholder/illustration.svg'),
  headline2: text('Headline 2 (mỗi dòng 1 hàng, chữ viết tay trong *…*)', '*Chữ viết tay*\nTiêu đề dòng 2\nTiêu đề dòng 3', true, { maxChars: 18, maxLines: 4 }),
  sub2: text('Dòng phụ 2', 'Dòng phụ 2', false, { maxChars: 28 }),
  visual2: image('Minh hoạ 2', '/momo/placeholder/illustration.svg'),
});
export type Values = ValuesOf<typeof config>;
export const IMAGE_FIELDS: (keyof Values)[] = ['envelope', 'plane', 'team', 'visual1', 'visual2'];
