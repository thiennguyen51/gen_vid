import { color, defineConfig, image, number, text, type ValuesOf } from '../../scenes/_kit/types';

/* Defaults: the closing slide of kudos.mp4 (39.44 – 44 s). */
export const config = defineConfig({
  headline: text('Tiêu đề (mỗi dòng 1 hàng · *…* = hàng hồng · […] = chip)', 'Tiêu đề dòng 1\nTiêu đề dòng 2\nTiêu đề dòng 3\n*Hàng chữ hồng*', true, { maxChars: 28, maxLines: 4 }),
  sub: text('Dòng phụ', 'Dòng phụ 1\nDòng phụ 2', true, { maxChars: 30, maxLines: 2 }),
  photo: image('Ảnh trong card (902×958, cắt theo card)', '/momo/placeholder/visual_vuong.svg'),
  cardColor: color('Màu card (dưới ảnh / khi không có ảnh)', '#EA3C95'),
  dur: number('Thời lượng', 4.56, { min: 1, max: 30, step: .01, unit: 's' }),
});

export type Values = ValuesOf<typeof config>;
