import { defineScene } from '../../scenes/_kit/types';
import { BANDS_URL } from '../../scenes/_banner/Banner';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';
import { QR_FILL, qrLook } from './shared';

export default defineScene({
  title: 'Perf · thẻ QR kết vuông 1200×1200',
  ai: 'Kết vuông kêu gọi quét mã: card có tiêu đề kèm chip, mã QR và nút CTA, logo MoMo góc dưới.',
  description: 'Techday ad 48, 14.333 – 17.2 s: card đỏ hồng trồi lên từ đáy, tiêu đề có chip (chữ chip mở từ giữa, dòng thường hồng → đen), mã QR phóng ×.72 → 1, nút CTA nổi 3D; dải "momo" bên phải, logo góc dưới.',
  kind: 'end',
  group: 'end-cta',
  isNew: true,             // from src/scenes_extra
  width: 1200,
  height: 1200,
  duration: 2.875,
  fps: 24,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 72px "Momo Trust Display"', '800 60px "Momo Trust Sans"'],
  assets: { bands: BANDS_URL },
  // the bands artwork and (still the default) the card gradient in the colour set
  derived: v => { const l = qrLook(v.theme); return { bands: l.bandTex, ...(v.fill === QR_FILL ? { fillSet: l.fill } : {}) }; },
});
