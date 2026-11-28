import { color, defineConfig, image, text, video, type ValuesOf } from '../_kit/types';
import { END_COLORS } from './shared';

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

/* End card of 0331 Demo AI.mp4 (15.5–18 s): headline + row + "Ví Trả Sau" pill on the left, over footage. */
export const config = defineConfig({
  headline: text(`Tiêu đề đậm ${RICH}`, '*Bánh mì*\n*thịt nướng*\n*quận 7*', true),
  sub: text(`Dòng chữ thường ${RICH}`, 'đã có trả sau.', true),
  label: text('Chữ trên nút', 'Ví Trả Sau'),
  ...footageFields('momo/callout/endcard_footage.webp'),
  ...colorFields(END_COLORS),
});
export type Values = ValuesOf<typeof config>;
