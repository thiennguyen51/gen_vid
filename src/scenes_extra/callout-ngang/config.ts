import { color, defineConfig, image, text, video, type ValuesOf } from '../../scenes/_kit/types';
import { NGANG_COLORS } from './shared';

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

/* Card on the right + "Ví Trả Sau" pill, over footage (0401.mp4 18.37–22 s). */
export const config = defineConfig({
  headline: text(`Dòng chữ đậm ${RICH}`, 'Dòng chữ đậm 1\nDòng chữ đậm 2\nDòng chữ đậm 3', true, { maxChars: 30, maxLines: 3 }),
  sub: text(`Dòng chữ thường ${RICH}`, 'dòng chữ thường', true, { maxChars: 36, maxLines: 2 }),
  label: text('Chữ trên nút', 'Nhãn nút', false, { maxChars: 20 }),
  ...footageFields('/momo/placeholder/clip_ngang.svg'),
  ...colorFields(NGANG_COLORS),
  bar: color('Màu ô đặc của thanh', NGANG_COLORS.bar),
});
export type Values = ValuesOf<typeof config>;
