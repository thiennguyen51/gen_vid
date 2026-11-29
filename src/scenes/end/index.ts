import { defineScene } from '../_kit/types';
import { ASSET } from '../_momo/layout';
import { momoImages } from '../_momo/look';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'End · logo momo',
  ai: 'Kết clip bằng logo MoMo. Không có chữ.',
  description: 'Theo legacy/design/Outro.png + motion legacy: card của bước cuối mờ đi, huy hiệu tắt, logo bay ra giữa rồi 2 hàng "mo" nảy.',
  kind: 'end',
  group: 'end-animation',
  width: 1920,
  height: 1080,
  duration: 3,
  config,
  Dom: Scene,
  draw,
  assets: { pattern: ASSET.pattern, card: ASSET.card, logo: ASSET.logo },
  derived: v => momoImages(v.theme, ['pattern', 'card']),   // recoloured to the colour set (the Hồng set: the source pictures)
});
