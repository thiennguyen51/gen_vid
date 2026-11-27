import { bannerConfig, type BannerValues } from '../_banner/config';

export const config = bannerConfig({
  headline: 'Tiêu đề dòng 1 của banner dọc\nTiêu đề có "chữ chip" ở giữa\nTiêu đề dòng 3 dài hơn một chút',
  sub: 'Dòng phụ có "MÃ CHIP" ở giữa câu',
  visual: '/momo/placeholder/visual_doc.svg', theme: '#58A020', bg: '#F3F9D9',
});
export type Values = BannerValues;
