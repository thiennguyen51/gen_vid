import { color, defineConfig, image, text, type ValuesOf } from '../_kit/types';

/* Banner inputs (the 3 frames share them, each with its own sample defaults).
   Headline / subline: one line per row, one "…" per row becomes a chip in the theme colour.
   Sizes shrink so the longest row fits the text column. */
export const bannerConfig = (d: { headline: string; sub: string; visual: string; logo?: string; theme: string; bg: string }) => defineConfig({
  headline: text('Headline (mỗi dòng 1 hàng, chip trong "…")', d.headline, true),
  sub: text('Subline (mỗi dòng 1 hàng, chip trong "…")', d.sub, true),
  visual: image('Main visual (cắt theo khung card)', d.visual),
  logo: image('Logo / huy hiệu dịch vụ', d.logo ?? '/momo/logo.png'),
  theme: color('Màu chủ đề (chip)', d.theme),
  bg: color('Màu nền', d.bg),
});
export type BannerValues = ValuesOf<ReturnType<typeof bannerConfig>>;
