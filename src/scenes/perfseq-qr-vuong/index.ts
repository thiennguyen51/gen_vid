import { defineScene } from '../_kit/types';
import { BANDS_URL } from '../_banner/Banner';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Perf · thẻ QR kết vuông 1200×1200',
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
});
