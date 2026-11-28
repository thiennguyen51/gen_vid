import { defineConfig, image, text, video, type ValuesOf } from '../_kit/types';

export const config = defineConfig({
  caption1: text('Caption 1 (chữ đầu bật từng chữ cái)', 'Caption dòng 1?', true),
  caption2: text('Caption 2 (từ 2.16 s, mỗi dòng 1 hàng)', 'Caption 2 dòng 1\nCaption 2 dòng 2?', true),
  notif: text('Thông báo (mỗi dòng 1 hàng; *…* in đậm)', 'Tiêu đề thông báo\nnội dung thông báo\ncó *chữ đậm.*', true),
  icon: image('Icon ứng dụng', '/momo/placeholder/icon_3d.svg'),
  bg: image('Cảnh 1 (ảnh)', '/momo/placeholder/clip_ngang.svg'),
  bg2: image('Cảnh 2 từ 2.16 s (ảnh, trống = giữ cảnh 1)', '/momo/placeholder/visual_ngang.svg'),
  video: video('Cảnh (video, thay cả 2 ảnh)', ''),
  badge: image('Huy hiệu cạnh logo (vd. momo/notif/badge_antoan.png)', ''),
});
export type Values = ValuesOf<typeof config>;
