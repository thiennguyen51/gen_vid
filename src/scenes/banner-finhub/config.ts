import { bannerConfig, type BannerValues } from '../_banner/config';

export const config = bannerConfig({
  headline: 'Tiêu đề "chữ chip"\nTiêu đề dòng 2',
  sub: 'Dòng phụ của banner, một hàng',
  visual: '/momo/placeholder/visual_doc.svg', logo: '/momo/placeholder/badge_wide.svg', theme: '#F9C019', bg: '#FFF9D9',
});
export type Values = BannerValues;
