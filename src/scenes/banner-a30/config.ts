import { bannerConfig, type BannerValues } from '../_banner/config';

export const config = bannerConfig({
  headline: 'Tiêu đề dòng 1 với\n"CHỮ CHIP"',
  sub: 'Dòng phụ của banner',
  visual: '/momo/placeholder/illustration.svg', logo: '/momo/logo.png', theme: 'hong',
  limits: { headline: { maxChars: 20, maxLines: 3 }, sub: { maxChars: 28, maxLines: 2 } },
});
export type Values = BannerValues;
