import { color, defineConfig, image, text, video, type ValuesOf } from '../_kit/types';

const SMS = 'TK ****1234 GDQT:\n*-99.000đ* tại GAMESTORE. Phí giao dịch\nngoại tệ {10.000đ}. Thời gian:....';

export const config = defineConfig({
  messages: text('Thông báo (cách nhau 1 dòng trống; *…* tô màu, {…} tô màu + nháy)', [SMS, SMS, SMS].join('\n\n'), true),
  icon: image('Icon ứng dụng', 'momo/notif/messages.svg'),
  bg: image('Nền (ảnh)', 'momo/notif/gamer_bg.webp'),
  bgVideo: video('Nền (video, thay ảnh)', ''),
  money: color('Màu số tiền', '#0865D1'),
  flash: color('Màu nháy', '#7E0155'),
});
export type Values = ValuesOf<typeof config>;
