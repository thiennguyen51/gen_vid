import { defineConfig, type ValuesOf } from '../_kit/types';
import { badgeField, themeField } from '../_banner/config';

/* End "logo momo": the colour set (background, step card) and the service badge — both one for the whole clip. */
export const config = defineConfig({
  theme: themeField('hong'),   // background, card, bands, chips in the colour set (_momo/look.ts) — one set for the whole clip
  badge: badgeField(),         // beside the momo logo (logo row) — one for the whole clip
});

export type Values = ValuesOf<typeof config>;
