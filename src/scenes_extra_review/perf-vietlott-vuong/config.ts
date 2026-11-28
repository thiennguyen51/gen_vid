import { color, defineConfig, image, text, type ValuesOf } from '../_kit/types';

/* Ad 24 "Mua Vietlott trên MoMo". Headline: one row per line (max 2), the word(s) in "…" take the accent colour.
   The jackpot number rolls from → to (whole numbers). */
export const config = defineConfig({
  headline: text('Tiêu đề (mỗi dòng 1 hàng, từ nhấn trong "…")', 'MUA "VIETLOTT"\nTRÊN MOMO', true),
  sub: text('Dòng phụ', 'Chính thống - Tiện lợi - Ngập tràn cơ hội'),
  pill: text('Nhãn trên bảng', 'Săn Jackpot'),
  prefix: text('Chữ trước số', 'Hơn'),
  from: text('Số chạy từ', '65'),
  to: text('Số chạy đến', '80'),
  unit: text('Đơn vị sau số', 'TỶ'),
  cta: text('Nút CTA', 'MUA NGAY'),
  logos: image('Dải logo sản phẩm (706×88)', 'momo/perfseq/vietlott_logos.webp'),
  coinL: image('Đồng xu trái', 'momo/perfseq/vietlott_coin_l.webp'),
  coinR: image('Đồng xu phải', 'momo/perfseq/vietlott_coin_r.webp'),
  bg: image('Nền sân khấu (1200×1200)', 'momo/perfseq/vietlott_bg.webp'),
  endLogo: image('Logo kết (momo + đối tác)', 'momo/perfseq/vietlott_end.webp'),
  ink: color('Màu chữ', '#8F005B'),
  accent: color('Màu nhấn (từ trong "…", số)', '#CB0013'),
  btn: color('Màu nhãn / nút', '#95005F'),
  sign: color('Màu khung bảng', '#E8268F'),
  endBg: color('Màu nền kết', '#FBCDDD'),
});
export type Values = ValuesOf<typeof config>;
