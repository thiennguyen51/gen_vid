import { color, defineConfig, image, text, video, type ValuesOf } from '../../scenes/_kit/types';

const SMS = 'Tiêu đề tin nhắn:\n*-100.000đ* tại CỬA HÀNG. Dòng nội dung\ncó {chữ nháy}. Thời gian:....';

export const config = defineConfig({
  messages: text('Thông báo (cách nhau 1 dòng trống; *…* tô màu, {…} tô màu + nháy)', [SMS, SMS, SMS].join('\n\n'), true, { maxChars: 40 }),
  icon: image('Icon ứng dụng', '/momo/placeholder/icon_3d.svg'),
  bg: image('Nền (ảnh)', '/momo/placeholder/clip_doc.svg'),
  bgVideo: video('Nền (video, thay ảnh)', ''),
  money: color('Màu số tiền', '#0865D1'),
  flash: color('Màu nháy', '#7E0155'),
});
export type Values = ValuesOf<typeof config>;
