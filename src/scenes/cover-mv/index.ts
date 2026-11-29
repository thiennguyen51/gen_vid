import { defineScene } from '../_kit/types';
import { ASSET } from '../_momo/layout';
import { momoImages } from '../_momo/look';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Bìa · Chữ + main visual',
  ai: 'Mở đầu có ảnh chính lớn (minh hoạ / ảnh chụp): chip + tiêu đề + dòng phụ.',
  description: 'Theo legacy/design/Bìa template 1 _ có main visual.png: không card, chip riêng 1 hàng, khung góc khuyết chứa main visual, barcode 3 Bands.',
  kind: 'cover',
  group: 'cover-default',
  width: 1920,
  height: 1080,
  duration: 3,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 98px "Momo Trust Display"', '400 67px "Momo Trust Sans"'],
  assets: { pattern: ASSET.pattern, bands: ASSET.bands, logo: ASSET.logo },
  derived: v => momoImages(v.theme, ['pattern', 'bands']),   // recoloured to the colour set (the Hồng set: the source pictures)
});
