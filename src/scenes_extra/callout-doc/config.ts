import { color, defineConfig, image, text, video, type ValuesOf } from '../_kit/types';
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

/* Captions over footage (Post 2.mp4 9.6–21.6 s). Captions are separated by a blank line; times = when each one
   appears (s, scene time); end = when the rows have slid out (the card closes in the next 0.5 s). */
export const config = defineConfig({
  captions: text(`Chú thích ${RICH}, cách nhau 1 dòng trống`,
    '*10.000 cây tre*\nbén rễ tại Nghệ An\n\nXây *"bức tường xanh"*\nche chở xóm làng\n\nHoàn thành gieo trồng\n*43.000 cây xanh* ở Sơn La\n\nGiúp tái sinh *72ha*\nrừng già ở Tây Bắc', true),
  times: text('Thời điểm hiện từng chú thích (s)', '0.067, 2.275, 5.108, 8.067'),
  end: text('Thời điểm card rời đi (s)', '11.4'),
  ...footageFields('momo/callout/doc_footage.webp'),
  ...colorFields(DOC_COLORS),
  bar: color('Màu ô đặc của thanh', DOC_COLORS.bar),
});
export type Values = ValuesOf<typeof config>;
