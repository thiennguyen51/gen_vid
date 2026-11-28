import { color, defineConfig, image, number, text, video, type ValuesOf } from '../../scenes/_kit/types';
import { DOC_COLORS } from './shared';

/* Text: one row per line, the parts between * are pink (e.g. Xây *"bức tường xanh"*). */
const footageFields = (still: string) => ({
  footage: image('Footage (ảnh tĩnh)', still),
  video: video('Footage (video, ưu tiên hơn ảnh)', ''),
});
const RICH = '(mỗi dòng 1 hàng, phần trong *…* màu hồng)';
const colorFields = (d: { pink: string; ink: string }) => ({
  pink: color('Màu chữ hồng (*…*)', d.pink),
  ink: color('Màu chữ', d.ink),
});

/* Captions over footage (Post 2.mp4 9.6–21.6 s). Captions are separated by a blank line, each one shown `each` s
   (the source's own times: 0.067, 2.275, 5.108, 8.067, out at 11.4 — about 2.8 s each; see timingOf). */
export const config = defineConfig({
  captions: text(`Chú thích ${RICH}, cách nhau 1 dòng trống`,
    '*Chú thích 1* dòng 1\nchú thích 1 dòng 2\n\nChú thích 2 *chữ hồng*\nchú thích 2 dòng 2\n\n*Chú thích 3*\nchú thích 3 dòng 2', true, { maxChars: 26 }),
  each: number('Thời gian mỗi chú thích', 2.8, { min: 1, max: 10, step: .1, unit: 's' }),
  ...footageFields('/momo/placeholder/visual_doc.svg'),
  ...colorFields(DOC_COLORS),
  bar: color('Màu ô đặc của thanh', DOC_COLORS.bar),
});
export type Values = ValuesOf<typeof config>;
