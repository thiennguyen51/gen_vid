import { defineConfig, image, text, type ValuesOf } from '../../scenes/_kit/types';
import { themeField } from '../../scenes/_banner/config';

/* Question slide (headline, *…* = handwritten green words) then the chip slide; empty chip + description = question only. */
export const config = defineConfig({
  theme: themeField('la'),   // the source is green = the Lá set; panel, chip, bands, background in the set (howtoLook)
  headline: text('Câu hỏi (mỗi dòng 1 hàng, chữ viết tay trong *…*)', 'Câu hỏi dòng 1\n*chữ viết tay*\ndòng 3\ndòng 4?', true, { maxChars: 18, maxLines: 4 }),
  visual0: image('Minh hoạ lúc đầu (đổi sang minh hoạ câu hỏi ở 2 s; trống = không đổi)', '/momo/placeholder/illustration.svg'),
  visual: image('Minh hoạ câu hỏi', '/momo/placeholder/illustration.svg'),
  chip: text('Chip tiêu đề (trống cả chip và mô tả = chỉ có câu hỏi)', 'Chữ chip', false, { maxChars: 24 }),
  desc: text('Mô tả dưới chip (mỗi dòng 1 hàng)', 'Mô tả dòng 1\nMô tả dòng 2', true, { maxChars: 24, maxLines: 3 }),
  visual2: image('Minh hoạ cạnh chip', '/momo/placeholder/illustration.svg'),
});
export type Values = ValuesOf<typeof config>;
export const IMAGE_FIELDS: (keyof Values)[] = ['visual0', 'visual', 'visual2'];
