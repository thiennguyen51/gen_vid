import { defineConfig, image, text, video, type ValuesOf } from '../../scenes/_kit/types';
import { badgeField } from '../../scenes/_banner/config';
import { dimField } from '../../scenes/_kit/dim';

export const config = defineConfig({
  badge: badgeField(),         // the service badge beside the logo — one for the whole clip, with the colour set
  caption1: text('Caption 1 (chữ đầu bật từng chữ cái)', 'Caption dòng 1?', true, { maxChars: 40, maxLines: 2 }),
  caption2: text('Caption 2 (từ 2.16 s, mỗi dòng 1 hàng)', 'Caption 2 dòng 1\nCaption 2 dòng 2?', true, { maxChars: 40, maxLines: 3 }),
  notif: text('Thông báo (mỗi dòng 1 hàng; *…* in đậm)', 'Tiêu đề thông báo\nnội dung thông báo\ncó *chữ đậm.*', true, { maxChars: 36, maxLines: 3 }),
  icon: image('Icon ứng dụng', '/momo/placeholder/icon_3d.svg'),
  bg: image('Cảnh 1 (ảnh)', '/momo/placeholder/clip_ngang.svg'),
  bg2: image('Cảnh 2 từ 2.16 s (ảnh, trống = giữ cảnh 1)', '/momo/placeholder/visual_ngang.svg'),
  video: video('Cảnh (video, thay cả 2 ảnh)', ''),
  dim: dimField(),   // the background darkened (%) so the text over it stands out
});
export type Values = ValuesOf<typeof config>;
