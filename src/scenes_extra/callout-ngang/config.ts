import { color, defineConfig, image, text, video, type ValuesOf } from '../../scenes/_kit/types';
import { themeField } from '../../scenes/_banner/config';
import { NGANG_COLORS } from './shared';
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

/* Card on the right + label pill, over footage (0401.mp4 18.37–22 s). */
export const config = defineConfig({
  theme: themeField('hong'),   // the accent colours follow the colour set (SET) — one set for the whole clip
  headline: text(`Dòng chữ đậm ${RICH}`, 'Dòng chữ đậm 1\nDòng chữ đậm 2\nDòng chữ đậm 3', true, { maxChars: 30, maxLines: 3 }),
  sub: text(`Dòng chữ thường ${RICH}`, 'dòng chữ thường', true, { maxChars: 36, maxLines: 2 }),
  label: text('Chữ trên nút (cạnh logo MoMo, vd. An toàn bảo mật)', 'Nhãn nút', false, { maxChars: 20 }),
  ...footageFields('/momo/placeholder/clip_ngang.svg'),
  dim: dimField(),   // footage as bright as the white card (a screen recording, a light photo): darkened
  ...colorFields(NGANG_COLORS),
});
/** colours taken from the clip's colour set (palette roles), not inputs */
export const SET = { pink: 'accent', bar: 'strong' } as const;
export type Values = ValuesOf<typeof config> & Record<keyof typeof SET, string>;
