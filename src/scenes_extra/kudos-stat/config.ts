import { defineConfig, image, number, text, type ValuesOf } from '../../scenes/_kit/types';
import { themeField } from '../../scenes/_banner/config';

/* Defaults: the "555 MoMoers" slide of kudos.mp4 (3.08 – 5.12 s). Other stills of the clip: momo/kudos/illu-1 … illu-5.webp
   (1 "Mo Kudos 2025" balloons, 2 "555 MoMoers", 3 "1.884 Kudos", 4 "327 MoMoers", 5 "Kudos xin vinh danh"). */
export const config = defineConfig({
  theme: themeField('hong'),
  footer: image('Logo góc dưới trái (momo + huy hiệu chương trình; vừa khung 430×114, canh trái)', '/momo/placeholder/badge_wide.svg'),   // backdrop (background, waves, bands) in the colour set — one set for the whole clip
  headline: text('Headline (mỗi dòng 1 hàng · *…* = hàng hồng · […] = chip)', '*Hàng chữ hồng*\nTiêu đề dòng 2\nTiêu đề dòng 3', true, { maxChars: 24, maxLines: 4 }),
  illu: image('Minh hoạ (khung 1180×1020 bên phải, PNG/WebP nền trong suốt)', '/momo/placeholder/illustration.svg'),
  dur: number('Thời lượng', 2.04, { min: .5, max: 30, step: .01, unit: 's' }),
});

export type Values = ValuesOf<typeof config>;
