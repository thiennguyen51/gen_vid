import { defineConfig, type ValuesOf } from '../_kit/types';
import { themeField } from '../_banner/config';

/* End "logo momo": only the colour set (background, step card) — one for the whole clip. */
export const config = defineConfig({
  theme: themeField('hong'),   // background, card, bands, chips in the colour set (_momo/look.ts) — one set for the whole clip
});

export type Values = ValuesOf<typeof config>;
