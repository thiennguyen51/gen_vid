import { bannerConfig, type BannerValues } from '../_banner/config';

export const config = bannerConfig({
  headline: 'Tiêu đề dòng 1 với\n"CHỮ CHIP"',
  sub: 'Dòng phụ của banner',
  visual: '/momo/placeholder/illustration.svg', logo: '', theme: '#FB5396', bg: '#FFEEF4',
});
export type Values = BannerValues;
