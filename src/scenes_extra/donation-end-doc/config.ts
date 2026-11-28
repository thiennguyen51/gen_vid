import { color, defineConfig, image, text, type ValuesOf } from '../../scenes/_kit/types';

/* Kết thúc chiến dịch Heo Đất: 2 dòng chữ trắng, tim + nhịp tim, 2 nhân vật trượt vào từ 2 bên. */
export const config = defineConfig({
  line1: text('Dòng 1', 'Dòng chữ 1', false, { maxChars: 20 }),
  line2: text('Dòng 2', 'Dòng chữ 2', false, { maxChars: 20 }),
  card: color('Màu card', '#F795C1'),
  heart: color('Màu trái tim', '#F9C8DE'),
  outline: color('Màu viền tim', '#EA3285'),
  left: image('Nhân vật trái (trượt vào từ trái, nền trong suốt)', '/momo/placeholder/illustration.svg'),
  right: image('Nhân vật phải (trượt vào từ phải, nền trong suốt)', '/momo/placeholder/illustration.svg'),
  badge: image('Huy hiệu dịch vụ (góc dưới trái)', '/momo/placeholder/badge.svg'),
});
export type Values = ValuesOf<typeof config>;
