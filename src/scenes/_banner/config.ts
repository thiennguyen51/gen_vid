import { choice, clipWide, defineConfig, image, text, type TextLimit, type ValuesOf } from '../_kit/types';
import { THEMES, type ThemeId } from './layout';

/* Banner inputs (the 3 frames share them, each with its own sample defaults).
   Headline / subline: one line per row, one "…" per row becomes a chip in the theme colour.
   Colours: one set of THEMES (chip + background go together). Logo + colour set are the same on every block of a clip.
   Sizes shrink so the longest row fits the text column; each banner sets how long its rows / how many may be (limits). */
/** logo / service badge and colour set: one value for the whole clip (the end of a portrait clip takes them too) */
export const logoField = (url = '/momo/logo.png') => clipWide(image('Logo / huy hiệu dịch vụ', url));
export const themeField = (id: ThemeId) =>
  clipWide(choice('Bộ màu (chip + nền)', id, Object.entries(THEMES).map(([value, t]) => ({ value, label: t.label, swatch: [t.chip, t.bg] }))));

/** background colour of a template: its own colour or one of the THEMES backgrounds — no free colour */
export const bgField = (label: string, own: string) => choice(label, own, [
  { value: own, label: 'Mặc định', swatch: [own] },
  ...Object.values(THEMES).filter(t => t.bg.toUpperCase() !== own.toUpperCase()).map(t => ({ value: t.bg, label: t.label, swatch: [t.bg] })),
]);

export const bannerConfig = (d: { headline: string; sub: string; visual: string; logo?: string; theme: ThemeId; limits: { headline: TextLimit; sub: TextLimit } }) => defineConfig({
  headline: text('Headline (mỗi dòng 1 hàng, chip trong "…")', d.headline, true, d.limits.headline),
  sub: text('Subline (mỗi dòng 1 hàng, chip trong "…")', d.sub, true, d.limits.sub),
  visual: image('Main visual (cắt theo khung card)', d.visual),
  logo: logoField(d.logo),
  theme: themeField(d.theme),
});
export type BannerValues = ValuesOf<ReturnType<typeof bannerConfig>>;
