import { defineConfig, image, text, type ValuesOf } from '../_kit/types';

/* End card inputs; defaults: gamer.mp4 13.0–17.7 s (no logo in that clip) */
const ROWS_HELP = 'Danh sách (mỗi dòng 1 hàng: Tên | dòng phụ | dấu ✓ / !) — icon theo tên: Google Play, Netflix, Apple, Spotify, YouTube; "# chữ" = dòng tiêu đề';
export const config = defineConfig({
  kicker: text('Dòng nhỏ trên cùng', ''),
  chip: text('Chip hồng ("" = không có)', 'Không tốn phí'),
  headline: text('Headline (mỗi dòng 1 hàng, *chữ hồng*)', 'giao dịch ngoại tệ', true),
  sub: text('Subline (mỗi dòng 1 hàng)', 'Khi thanh toán ứng dụng quốc tế\nbằng MoMo', true),
  cta: text('Nút CTA ("" = không có)', ''),
  badge: text('Huy hiệu (2 dòng)', 'Không phí\nthanh toán ngoại tệ', true),
  badgeIcon: text('Biểu tượng huy hiệu: phí | gạt | khiên', 'phí'),
  rows: text(ROWS_HELP, 'Google Play | Điều chỉnh hạn mức\nNetflix | Điều chỉnh hạn mức\nApple | Điều chỉnh hạn mức\nSpotify | Điều chỉnh hạn mức', true),
  theme: text('Giao diện: sáng | tối', 'sáng'),
  logo: image('Logo (góc dưới trái, "" = không có)', ''),
  footer: image('Huy hiệu cạnh logo (vd. An toàn Bảo mật)', ''),
  duration: text('Thời lượng (giây)', '4.72'),
});
export type Values = ValuesOf<typeof config>;
