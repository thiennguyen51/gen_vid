import { color, defineConfig, image, images, text, type ValuesOf } from '../_kit/types';
import { DEF, ICONS } from './shared';

/* Defaults rebuild Post 2 (pink, light pink stage, its icons, its next shot). Post 1 look: stage #FFFFFF, no next shot
   (the circle is the wipe colour #9ED258), hand on. */
export const config = defineConfig({
  pink: color('Màu nền mở đầu (khung hồng → nút logo)', DEF.pink),
  stage: color('Màu nền sau', DEF.stage),
  icons: images('Icon dịch vụ (ảnh tròn; 18 vị trí dùng lần lượt 12 ảnh, lặp lại nếu ít hơn)', {}, ICONS.map(src => ({ src }))),
  next: image('Cảnh tiếp theo (lộ ra trong vòng tròn cuối)', 'momo/logo/next.webp'),
  wipe: color('Màu vòng tròn cuối (khi không có ảnh cảnh tiếp theo)', DEF.wipe),
  hand: text('Bàn tay chạm nút (1 = hiện, 0 = ẩn)', '0'),
  handImg: image('Ảnh bàn tay (vẽ rộng 667 px; đầu ngón ở mép trên, cách mép trái 253 px)', 'momo/logo/hand.webp'),
});

export type Values = ValuesOf<typeof config>;
