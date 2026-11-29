import { choice, clipWide, defineConfig, image, text, type TextLimit, type ValuesOf } from '../_kit/types';
import { THEMES, palette, type Role, type ThemeId } from './layout';

/* Banner inputs (the 3 frames share them, each with its own sample defaults).
   Headline / subline: one line per row, one "…" per row becomes a chip in the theme colour.
   Colours: one set of THEMES (chip + background go together). Logo + colour set are the same on every block of a clip.
   Sizes shrink so the longest row fits the text column; each banner sets how long its rows / how many may be (limits). */
/** logo / service badge and colour set: one value for the whole clip (the end of a portrait clip takes them too) */
export const logoField = (url = '/momo/logo.png') => clipWide(image('Logo / huy hiệu dịch vụ', url));
/** the MoMo kit's service badge beside the momo logo (cover, step, end): one for the whole clip, empty = none */
export const badgeField = (url = '/momo/placeholder/badge.svg') => clipWide(image('Huy hiệu dịch vụ (cạnh logo momo, dùng chung cả clip; trống = không có)', url));
export const themeField = (id: ThemeId) =>
  clipWide(choice('Bộ màu (chip + nền)', id, (Object.keys(THEMES) as ThemeId[]).map(value => { const p = palette(value); return { value, label: THEMES[value].label, swatch: [p.chip, p.band, p.bg] }; })));

/* templates with colours of their own take them from the colour set by role (palette in layout.ts: bg, soft, wave,
   strong, band, chip, deep), so a whole clip changes colour at once */

export const bannerConfig = (d: { headline: string; sub: string; visual: string; logo?: string; theme: ThemeId; limits: { headline: TextLimit; sub: TextLimit } }) => defineConfig({
  headline: text('Headline (mỗi dòng 1 hàng, chip trong "…")', d.headline, true, d.limits.headline),
  sub: text('Subline (mỗi dòng 1 hàng, chip trong "…")', d.sub, true, d.limits.sub),
  visual: image('Main visual (cắt theo khung card)', d.visual),
  logo: logoField(d.logo),
  theme: themeField(d.theme),
});
export type BannerValues = ValuesOf<ReturnType<typeof bannerConfig>>;

/** a template's colours that follow the colour set: `roles` = value name → palette role; the values get them filled in
    from their `theme` (the colour fields are not inputs any more — the set is) */
export const fromSet = <V extends { theme: string }, K extends string>(v: V, roles: Record<K, Role>) => {
  const p = palette(v.theme);
  return { ...v, ...Object.fromEntries(Object.entries(roles).map(([k, r]) => [k, p[r as Role]])) } as V & Record<K, string>;
};
