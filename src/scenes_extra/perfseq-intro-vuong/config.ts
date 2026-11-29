import { color, defineConfig, image, text, type ValuesOf } from '../../scenes/_kit/types';
import { themeField } from '../../scenes/_banner/config';

/* Question-intro card (techday ad 42, 0 – 3.08 s). One row per line (max 4): "…" = chip (first row is typed),
   _…_ = handwritten word (Momo Signature, pink). */
export const config = defineConfig({
  theme: themeField('hong'),   // the accent colours follow the colour set (SET) — one set for the whole clip
  headline: text('Câu hỏi (mỗi dòng 1 hàng; "…" = chip, _…_ = chữ viết tay)', '"Chữ chip"\nCâu hỏi có _chữ viết tay_\ndòng thứ ba\ndòng thứ tư?', true, { maxChars: 22, maxLines: 4 }),
  camp: image('Logo chiến dịch (góc trên trái)', '/momo/placeholder/badge.svg'),
  fill: image('Màu card (ảnh gradient, kéo giãn theo card)', '/momo/perfseq/card_pink.png'),
  logo: image('Logo góc dưới', '/momo/logo.png'),
  ink: color('Màu chữ', '#000000'),
});
/** colours taken from the clip's colour set (palette roles), not inputs */
export const SET = { chip: 'accent' } as const;
export type Values = ValuesOf<typeof config> & Record<keyof typeof SET, string>;
