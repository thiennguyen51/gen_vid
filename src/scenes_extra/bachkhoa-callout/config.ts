import { color, defineConfig, image, text, type ValuesOf } from '../_kit/types';

export const config = defineConfig({
  text: text('Chữ trong khung (mỗi dòng 1 hàng; chữ đậm trong **…**)', 'Đăng ký dùng thử\n**thành công**', true),
  icon: text('Ô biểu tượng: check = ô được tích · clock = đồng hồ · chữ khác hiện trong ô (vd. $$$)', 'check'),
  illus: image('Tranh minh hoạ (phủ kín card, phóng to chậm ×1.05)', 'momo/bachkhoa/callout_bed.webp'),
  accent: color('Màu hồng (viền, chữ)', '#EA3C95'),
});
export type Values = ValuesOf<typeof config>;
