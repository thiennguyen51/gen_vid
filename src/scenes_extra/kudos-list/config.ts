import { choice, color, defineConfig, image, number, text, type ValuesOf } from '../../scenes/_kit/types';
import { themeField } from '../../scenes/_banner/config';

/* Layout of "Top 10 Nhân viên xuất sắc của Quý 4" in kudos.mp4 (12.96 – 20.72 s); sample names. Other lists of the clip:
   "Nhân viên tiếp theo / của Quý 4 ( hạng 11-20)" (card "phải", pages 5 + 6), "của năm 2025" (card #EA3C95, names #FFFFFF). */
const NAMES = Array.from({ length: 10 }, (_, i) => `HỌ VÀ TÊN ${i + 1}|username${i + 1}`).join('\n');

export const config = defineConfig({
  theme: themeField('hong'),   // backdrop (background, waves, bands) in the colour set — one set for the whole clip
  title: text('Dòng lớn (hồng)', 'Top 10', false, { maxChars: 10 }),
  headline: text('Tiêu đề (mỗi dòng 1 hàng · *…* = hồng)', 'Tiêu đề dòng 1\nTiêu đề dòng 2', true, { maxChars: 20, maxLines: 3 }),
  sub: text('Dòng phụ (tiền thưởng…)', 'Dòng phụ', true, { maxChars: 24, maxLines: 2 }),
  names: text('Danh sách — mỗi dòng "TÊN|username", dòng "---" = sang trang', NAMES, true, { maxChars: 40 }),
  perPage: number('Số người mỗi trang (khi không có "---")', 5, { min: 1, max: 8 }),
  pageDur: number('Thời gian mỗi trang', 3.6, { min: 1, max: 30, step: .1, unit: 's' }),
  entry: choice('Card vào', 'lên', [{ value: 'lên', label: 'Mọc lên từ dưới' }, { value: 'phải', label: 'Từ mép phải' }]),
  footer: image('Logo góc dưới trái (momo + huy hiệu chương trình; vừa khung 430×114, canh trái)', '/momo/placeholder/badge_wide.svg'),
  nameColor: color('Màu chữ trên card', '#000000'),
});

/** colours taken from the clip's colour set (palette roles), not inputs */
export const SET = { cardColor: 'soft' } as const;
export type Values = ValuesOf<typeof config> & Record<keyof typeof SET, string>;
