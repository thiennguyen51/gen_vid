import { bannerConfig, type BannerValues } from '../_banner/config';

export const config = bannerConfig({
  headline: 'Tiêu đề dòng 1 của banner\nTiêu đề có "chữ chip" ở giữa\nTiêu đề dòng 3 của banner',
  sub: 'Dòng phụ có "MÃ CHIP": nội dung',
  visual: '/momo/placeholder/visual_vuong.svg', theme: 'xanh',
});
export type Values = BannerValues;
