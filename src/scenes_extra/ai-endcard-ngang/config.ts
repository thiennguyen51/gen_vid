import { color, defineConfig, image, text, video, type ValuesOf } from '../../scenes/_kit/types';
import { themeField } from '../../scenes/_banner/config';
import { END_COLORS } from './shared';
import { dimField } from '../../scenes/_kit/dim';

/* Text: one row per line, the parts between * are pink (e.g. Xây *"bức tường xanh"*). */
const footageFields = (still: string) => ({
  footage: image('Footage (ảnh tĩnh)', still),
  video: video('Footage (video, ưu tiên hơn ảnh)', ''),
});
const RICH = '(mỗi dòng 1 hàng, phần trong *…* màu hồng)';
const colorFields = (d: { pink: string; ink: string }) => ({
  ink: color('Màu chữ', d.ink),
});

/* End card of 0331 Demo AI.mp4 (15.5–18 s): headline + row + label pill on the left, over footage. */
export const config = defineConfig({
  theme: themeField('hong'),   // the accent colours follow the colour set (SET) — one set for the whole clip
  headline: text(`Tiêu đề đậm ${RICH}`, '*Tiêu đề dòng 1*\n*Tiêu đề dòng 2*\n*Tiêu đề dòng 3*', true, { maxChars: 20, maxLines: 4 }),
  sub: text(`Dòng chữ thường ${RICH}`, 'Dòng chữ thường.', true, { maxChars: 28, maxLines: 2 }),
  label: text('Chữ trên nút (cạnh logo MoMo, vd. An toàn bảo mật)', 'Nhãn nút', false, { maxChars: 20 }),
  ...footageFields('/momo/placeholder/clip_ngang.svg'),
  dim: dimField(),   // the background darkened (%) so the text over it stands out
  ...colorFields(END_COLORS),
});
/** colours taken from the clip's colour set (palette roles), not inputs */
export const SET = { pink: 'chip' } as const;
export type Values = ValuesOf<typeof config> & Record<keyof typeof SET, string>;
