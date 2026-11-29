import { choice, color, defineConfig, image, images, type ValuesOf } from '../../scenes/_kit/types';
import { themeField } from '../../scenes/_banner/config';
import { DEF, ICONS } from './shared';

/* Defaults rebuild Post 2 (pink, light pink stage, its icons, its next shot). Post 1 look: stage #FFFFFF, no next shot
   (the circle is the wipe colour #9ED258), hand on. */
export const config = defineConfig({
  theme: themeField('hong'),   // the opening frame (a deep chip colour) and the stage behind (a light shade): one set for the whole clip
  icons: images('Icon dịch vụ (ảnh tròn; 18 vị trí dùng lần lượt 12 ảnh, lặp lại nếu ít hơn)', {}, ICONS.map(src => ({ src }))),
  next: image('Cảnh tiếp theo (lộ ra trong vòng tròn cuối)', '/momo/placeholder/clip_doc.svg'),
  wipe: color('Màu vòng tròn cuối (khi không có ảnh cảnh tiếp theo)', DEF.wipe),
  hand: choice('Bàn tay chạm nút', '0', [{ value: '1', label: 'Hiện' }, { value: '0', label: 'Ẩn' }]),
  handImg: image('Ảnh bàn tay (vẽ rộng 667 px; đầu ngón ở mép trên, cách mép trái 253 px)', '/momo/logo/hand.webp'),
});

export type Values = ValuesOf<typeof config>;
