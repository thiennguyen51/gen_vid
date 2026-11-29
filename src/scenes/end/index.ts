import { defineScene } from '../_kit/types';
import { ASSET } from '../_momo/layout';
import { Scene } from './Scene';
import { draw } from './canvas';

export default defineScene({
  title: 'End · logo momo',
  description: 'Theo legacy/design/Outro.png + motion legacy: card của bước cuối mờ đi, huy hiệu tắt, logo bay ra giữa rồi 2 hàng "mo" nảy.',
  kind: 'end',
  group: 'end-animation',
  ai: 'Kết clip bằng logo MoMo. Không có chữ.',
  width: 1920,
  height: 1080,
  duration: 3,
  Dom: Scene,
  draw,
  assets: { pattern: ASSET.pattern, card: ASSET.card, logo: ASSET.logo, badge: ASSET.badge },
});
