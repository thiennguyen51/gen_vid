import { color, defineConfig, image, text, type ValuesOf } from '../../scenes/_kit/types';

export const config = defineConfig({
  title: text('Tiêu đề (mỗi dòng 1 hàng; chữ viết tay màu hồng trong *…*)', 'Tiêu đề dòng 1\n*Chữ viết tay* tiêu đề dòng 2', true, { maxChars: 32, maxLines: 3 }),
  sub: text('Dòng phụ (chữ đậm trong **…**)', 'Dòng phụ có **chữ đậm** ở giữa', false, { maxChars: 70 }),
  badge: image('Huy hiệu tiện ích (cạnh logo, cao bằng logo; trống = không có)', '/momo/placeholder/badge.svg'),
  accent: color('Màu hồng (chữ viết tay, chữ mới hiện)', '#EA3C95'),
});
export type Values = ValuesOf<typeof config>;
