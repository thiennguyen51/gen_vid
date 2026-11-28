import { box, color, defineConfig, image, text, type ValuesOf } from '../_kit/types';

export const config = defineConfig({
  text: text('Tiêu đề (mỗi dòng 1 hàng; chữ hồng gõ ra trong *…*)', 'Dùng nhiều app\nCó *Liên Kết Thanh Toán*\ngiúp kiểm soát dễ dàng', true),
  screen: image('Ảnh màn hình trong điện thoại (rộng bằng màn hình, neo trên)', 'momo/bachkhoa/end_screen.webp'),
  hl1: box('Vùng làm nổi 1 (2.04 s)', 'screen', { x: .0254, y: .4525, w: .9424, h: .0662 }),
  hl2: box('Vùng làm nổi 2 (3.6 s)', 'screen', { x: .0254, y: .6258, w: .9424, h: .34 }),
  accent: color('Màu hồng (chữ, viền làm nổi)', '#EA3C95'),
});
export type Values = ValuesOf<typeof config>;
