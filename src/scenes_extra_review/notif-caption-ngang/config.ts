import { defineConfig, image, text, video, type ValuesOf } from '../_kit/types';

export const config = defineConfig({
  caption1: text('Caption 1 (chữ đầu bật từng chữ cái)', 'Ủaaa trừ tiền gì vậy ta?', true),
  caption2: text('Caption 2 (từ 2.16 s, mỗi dòng 1 hàng)', 'Bạn không nhớ\nmình đã đăng ký những gì?', true),
  notif: text('Thông báo (mỗi dòng 1 hàng; *…* in đậm)', 'Thanh toán thành công\ncho Apple Service với\nsố tiền *249.000đ.*', true),
  icon: image('Icon ứng dụng', 'momo/notif/appstore.svg'),
  bg: image('Cảnh 1 (ảnh)', 'momo/notif/toanquyen_1.webp'),
  bg2: image('Cảnh 2 từ 2.16 s (ảnh, trống = giữ cảnh 1)', 'momo/notif/toanquyen_2.webp'),
  video: video('Cảnh (video, thay cả 2 ảnh)', ''),
  badge: image('Huy hiệu cạnh logo (vd. momo/notif/badge_antoan.png)', ''),
});
export type Values = ValuesOf<typeof config>;
