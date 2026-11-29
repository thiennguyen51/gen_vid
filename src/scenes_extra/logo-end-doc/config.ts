import { defineConfig, image, type ValuesOf } from '../../scenes/_kit/types';
import { themeField } from '../../scenes/_banner/config';

/* Defaults rebuild Post 2 28 – 30 s. Post 1's badge is in public/momo/logo/badge_heodat.webp. */
export const config = defineConfig({
  bg: image('Cảnh trước logo (mờ dần sang nền hồng)', '/momo/placeholder/clip_doc.svg'),
  badge: image('Huy hiệu đối tác (hiện cao 180 px, cạnh logo)', '/momo/placeholder/badge.svg'),
  theme: themeField('hong'),   // background: the colour set's `wave` (one set for the whole clip)
});

export type Values = ValuesOf<typeof config>;
