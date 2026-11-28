import { color, defineConfig, text, type ValuesOf } from '../_kit/types';

export const config = defineConfig({
  text: text('Chữ bên trái (mỗi dòng 1 hàng; chữ viết tay màu hồng trong *…*)', 'Đôi tay con trẻ\ncó thể làm nhiều thứ\nhơn bạn nghĩ', true),
  title: text('Tiêu đề thanh trên của khung app', 'Cài đặt tài khoản'),
  rows: text('Các hàng trong khung (mỗi dòng 1 hàng): "# chữ" = mục mới (dải trắng), "> chữ" = thẻ hồng có khiên, "-" = thanh trống, "[chữ]" = nút (nút cuối phóng to thành nhãn lớn)',
    '# Trạng thái bảo mật\n> Hoàn thành 5/5\n# Bảo mật\n-\n-\n[Đã kích hoạt]', true),
  accent: color('Màu hồng (chữ mới hiện, viền)', '#EA3C95'),
});
export type Values = ValuesOf<typeof config>;
