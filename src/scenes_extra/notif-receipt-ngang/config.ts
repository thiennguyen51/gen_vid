import { color, defineConfig, image, text, video, type ValuesOf } from '../_kit/types';

export const config = defineConfig({
  notif: text('Thông báo (2 dòng; *…* in đậm)', '*-307.970vnđ.* Chi tiêu\ngame online tại ...', true),
  icon: image('Icon ứng dụng', 'momo/notif/messages.svg'),
  receipt: text('Hoá đơn (mỗi dòng 1 hàng; *…* giá trị in đậm; dòng bắt đầu bằng ! được nhấn)',
    'Giá vật phẩm: *$11.41*\n!Phí giao dịch ngoại tệ: *10.000đ*\nTổng thanh toán: *307.970đ*', true),
  flash: color('Màu nhấn dòng !', '#8B005B'),
  bgA: image('Cảnh 1 (ảnh, 0 – 4.36 s)', 'momo/notif/khongphian_a.webp'),
  videoA: video('Cảnh 1 (video, thay ảnh)', ''),
  bgB: image('Cảnh 2 (ảnh, từ 4.36 s)', 'momo/notif/khongphian_b.webp'),
  videoB: video('Cảnh 2 (video, thay ảnh)', ''),
});
export type Values = ValuesOf<typeof config>;
