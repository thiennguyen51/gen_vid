import { bannerConfig, type BannerValues } from '../_banner/config';

export const config = bannerConfig({
  headline: 'Tiêu đề dòng 1 của banner dọc\nTiêu đề có "chữ chip" ở giữa\nTiêu đề dòng 3 dài hơn một chút',
  sub: 'Dòng phụ có "MÃ CHIP" ở giữa câu',
  visual: '/momo/placeholder/visual_doc.svg', theme: 'la',
  limits: { headline: { maxChars: 36, maxLines: 4 }, sub: { maxChars: 50, maxLines: 2 } },
});
export type Values = BannerValues;
