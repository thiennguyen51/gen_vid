import { choice, color, defineConfig, image, text, type ValuesOf } from '../../scenes/_kit/types';

export const config = defineConfig({
  text: text('Chữ trong khung (mỗi dòng 1 hàng; chữ đậm trong **…**)', 'Dòng chữ 1\n**Dòng chữ đậm**', true, { maxChars: 22, maxLines: 2 }),
  icon: choice('Ô biểu tượng', 'check', [{ value: 'check', label: 'Dấu tích' }, { value: 'clock', label: 'Đồng hồ' }, { value: 'text', label: 'Chữ' }]),
  iconText: text('Chữ trong ô biểu tượng (khi chọn "Chữ")', '$$$', false, { maxChars: 4 }),
  illus: image('Tranh minh hoạ (phủ kín card, phóng to chậm ×1.05)', '/momo/placeholder/visual_ngang.svg'),
  badge: image('Huy hiệu tiện ích (cạnh logo, cao bằng logo; trống = không có)', '/momo/placeholder/badge.svg'),
  accent: color('Màu hồng (viền, chữ)', '#EA3C95'),
});
export type Values = ValuesOf<typeof config>;
