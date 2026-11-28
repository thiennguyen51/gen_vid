import { color, defineConfig, image, text, type ValuesOf } from '../../scenes/_kit/types';

export const config = defineConfig({
  headline: text('Headline (mỗi dòng 1 hàng)', 'Tiêu đề dòng 1\nTiêu đề dòng 2', true, { maxChars: 20, maxLines: 3 }),
  kv: image('Key visual (cắt theo khung card)', '/momo/placeholder/visual_ngang.svg'),
  gameLogo: image('Logo game (góc trên trái)', '/momo/placeholder/badge.svg'),
  blink: color('Màu chữ khi nháy', '#EA3C95'),
});
export type Values = ValuesOf<typeof config>;
