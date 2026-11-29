import { color, defineConfig, image, text, type ValuesOf } from '../../scenes/_kit/types';
import { themeField } from '../../scenes/_banner/config';

/* QR end card (techday ad 48, 14.333 – 17.2 s). Headline: one row per line (max 3), text in "…" becomes a chip. */
export const config = defineConfig({
  theme: themeField('hong'),   // ground, chip, pink flash, CTA, bands and the default card gradient follow the colour set (qrLook)
  headline: text('Tiêu đề (mỗi dòng 1 hàng, chip trong "…")', '"Chữ chip"\nTiêu đề dòng 2', true, { maxChars: 22, maxLines: 3 }),
  qr: image('Mã QR (vuông)', '/momo/placeholder/icon_3d.svg'),
  cta: text('Nút CTA (trống = không có)', 'NÚT CTA', false, { maxChars: 16 }),
  fill: image('Màu card (ảnh gradient, kéo giãn theo card)', '/momo/perfseq/card_red.png'),
  logo: image('Logo góc dưới', '/momo/logo.png'),
  ink: color('Màu chữ', '#000000'),
});
export type Values = ValuesOf<typeof config>;
