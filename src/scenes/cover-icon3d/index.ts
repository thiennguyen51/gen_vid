import { defineScene } from '../_kit/types';
import { ASSET } from '../_momo/layout';
import { momoImages } from '../_momo/look';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Bìa · Chữ + icon 3D',
  ai: 'Mở đầu clip hướng dẫn / giới thiệu một dịch vụ: chip tên dịch vụ + tiêu đề + dòng phụ + icon 3D.',
  description: 'Theo legacy/design/Bìa template 1 _ k main visual.png: card góc khuyết, chip sọc cùng hàng với headline, icon 3D góc phải, barcode 3 Bands.',
  kind: 'cover',
  group: 'cover-default',
  width: 1920,
  height: 1080,
  duration: 3,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 105px "Momo Trust Display"', '400 74px "Momo Trust Sans"'],
  assets: { pattern: ASSET.pattern, bands: ASSET.bands, logo: ASSET.logo },
  derived: v => momoImages(v.theme, ['pattern', 'bands']),   // recoloured to the colour set (the Hồng set: the source pictures)
});
