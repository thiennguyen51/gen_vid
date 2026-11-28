import { color, defineConfig, image, type ValuesOf } from '../_kit/types';
import { END_DEF } from './shared';

/* Defaults rebuild Post 2 28 – 30 s. Post 1's badge is in public/momo/logo/badge_heodat.webp. */
export const config = defineConfig({
  bg: image('Cảnh trước logo (mờ dần sang nền hồng)', 'momo/logo/end_bg.webp'),
  badge: image('Huy hiệu đối tác (hiện cao 180 px, cạnh logo)', 'momo/logo/badge_vinhanai.webp'),
  color: color('Màu nền', END_DEF.color),
});

export type Values = ValuesOf<typeof config>;
