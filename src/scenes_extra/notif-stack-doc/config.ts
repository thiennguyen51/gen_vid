import { color, defineConfig, image, text, video, type ValuesOf } from '../../scenes/_kit/types';
import { themeField } from '../../scenes/_banner/config';
import { dimField } from '../../scenes/_kit/dim';

const SMS = 'Tiêu đề tin nhắn:\n*-100.000đ* tại CỬA HÀNG. Dòng nội dung\ncó {chữ nháy}. Thời gian:....';

export const config = defineConfig({
  theme: themeField('hong'),   // the accent colours follow the colour set (SET) — one set for the whole clip
  messages: text('Thông báo (cách nhau 1 dòng trống; *…* tô màu, {…} tô màu + nháy)', [SMS, SMS, SMS].join('\n\n'), true, { maxChars: 40 }),
  icon: image('Icon ứng dụng', '/momo/placeholder/icon_3d.svg'),
  bg: image('Nền (ảnh)', '/momo/placeholder/clip_doc.svg'),
  bgVideo: video('Nền (video, thay ảnh)', ''),
  dim: dimField(),   // the background darkened (%) so the text over it stands out
  money: color('Màu số tiền', '#0865D1'),
});
/** colours taken from the clip's colour set (palette roles), not inputs */
export const SET = { flash: 'flash' } as const;
export type Values = ValuesOf<typeof config> & Record<keyof typeof SET, string>;
