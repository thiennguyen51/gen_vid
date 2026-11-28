import { defineConfig, image, text, type ValuesOf } from '../_kit/types';

/* Defaults: the "555 MoMoers" slide of kudos.mp4 (3.08 – 5.12 s). Other stills of the clip: momo/kudos/illu-1 … illu-5.webp
   (1 "Mo Kudos 2025" balloons, 2 "555 MoMoers", 3 "1.884 Kudos", 4 "327 MoMoers", 5 "Kudos xin vinh danh"). */
export const config = defineConfig({
  headline: text('Headline (mỗi dòng 1 hàng · *…* = hàng hồng · […] = chip)', '*555 MoMoers*\nđã được\nnhận Kudos', true),
  illu: image('Minh hoạ (khung 1180×1020 bên phải, PNG/WebP nền trong suốt)', 'momo/kudos/illu-2.webp'),
  dur: text('Thời lượng (giây)', '2.04'),
});

export type Values = ValuesOf<typeof config>;
