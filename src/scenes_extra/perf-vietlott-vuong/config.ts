import { color, defineConfig, image, number, text, type ValuesOf } from '../../scenes/_kit/types';
import { themeField } from '../../scenes/_banner/config';

/* Ad 24 "Mua Vietlott trên MoMo". Headline: one row per line (max 2), the word(s) in "…" take the accent colour.
   The jackpot number rolls from → to (whole numbers). */
export const config = defineConfig({
  headline: text('Tiêu đề (mỗi dòng 1 hàng, từ nhấn trong "…")', 'TIÊU ĐỀ "TỪ NHẤN"\nDÒNG HAI', true, { maxChars: 18, maxLines: 2 }),
  sub: text('Dòng phụ', 'Dòng phụ của quảng cáo', false, { maxChars: 44 }),
  pill: text('Nhãn trên bảng', 'Nhãn bảng', false, { maxChars: 16 }),
  prefix: text('Chữ trước số', 'Hơn', false, { maxChars: 6 }),
  from: number('Số chạy từ', 65, { min: 0, max: 99999 }),
  to: number('Số chạy đến', 80, { min: 0, max: 99999 }),
  unit: text('Đơn vị sau số', 'TỶ', false, { maxChars: 4 }),
  cta: text('Nút CTA', 'NÚT CTA', false, { maxChars: 14 }),
  logos: image('Dải logo sản phẩm (706×88)', '/momo/placeholder/badge_wide.svg'),
  coinL: image('Đồng xu trái', '/momo/placeholder/icon_3d.svg'),
  coinR: image('Đồng xu phải', '/momo/placeholder/icon_3d.svg'),
  bg: image('Nền sân khấu (1200×1200)', '/momo/placeholder/visual_vuong.svg'),
  endLogo: image('Logo kết (momo + đối tác)', '/momo/placeholder/badge_wide.svg'),
  ink: color('Màu chữ', '#8F005B'),
  accent: color('Màu nhấn (từ trong "…", số)', '#CB0013'),
  btn: color('Màu nhãn / nút', '#95005F'),
  sign: color('Màu khung bảng', '#E8268F'),
  theme: themeField('hong'),   // the end's background: the colour set's `wave`; one set for the whole clip
});
export type Values = ValuesOf<typeof config>;
