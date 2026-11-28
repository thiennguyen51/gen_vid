import { color, defineConfig, image, text, type ValuesOf } from '../_kit/types';

/* Kết thúc chiến dịch Heo Đất: 2 dòng chữ trắng, tim + nhịp tim, 2 nhân vật trượt vào từ 2 bên. */
export const config = defineConfig({
  line1: text('Dòng 1', 'Góp triệu Xu'),
  line2: text('Dòng 2', 'Trao triệu nhịp thở'),
  card: color('Màu card', '#F795C1'),
  heart: color('Màu trái tim', '#F9C8DE'),
  outline: color('Màu viền tim', '#EA3285'),
  left: image('Nhân vật trái (trượt vào từ trái, nền trong suốt)', 'momo/story/heo.webp'),
  right: image('Nhân vật phải (trượt vào từ phải, nền trong suốt)', 'momo/story/be.webp'),
  badge: image('Huy hiệu dịch vụ (góc dưới trái)', 'momo/story/heodat_badge.png'),
});
export type Values = ValuesOf<typeof config>;
