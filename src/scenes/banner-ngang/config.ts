import { bannerConfig, type BannerValues } from '../_banner/config';

export const config = bannerConfig({
  headline: 'Tiêu đề dòng 1\nTiêu đề "chữ chip"\nTiêu đề dòng 3,\nTiêu đề dòng 4',
  sub: 'Dòng phụ thứ nhất\n"MÃ CHIP" dòng phụ 2',
  visual: '/momo/placeholder/visual_ngang.svg', theme: '#1860B8', bg: '#EAF4FB',
});
export type Values = BannerValues;
