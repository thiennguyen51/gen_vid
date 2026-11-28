import { color, defineConfig, image, text, type ValuesOf } from '../_kit/types';

export const config = defineConfig({
  headline: text('Headline (mỗi dòng 1 hàng)', 'Phe nào\nchiếm số đông?', true),
  kv: image('Key visual (cắt theo khung card)', 'momo/misc/kv_game.webp'),
  gameLogo: image('Logo game (góc trên trái)', 'momo/misc/game_logo.png'),
  blink: color('Màu chữ khi nháy', '#EA3C95'),
});
export type Values = ValuesOf<typeof config>;
