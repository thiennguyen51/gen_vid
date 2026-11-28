import { defineScene } from '../../scenes/_kit/types';
import { BANDS_URL, DURATION, PERF_FONTS, TET_URL } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Perf · ngang 1920×1080',
  description: 'Theo quảng cáo performance techday 951380630898101 (1920×1080, 0 – 6 s): cột chữ bên trái (logo, headline có chip, subline, nút CTA, huy hiệu dịch vụ ở dưới), card KV bên phải. Card bắt đầu rộng, mép trái chạy về chỗ (0,71 – 1,29 s) rồi chữ hiện từng dòng (hồng → đen), chip mở, CTA bật lên; chip nhấc 3D, CTA nhấn 2 lần.',
  kind: 'cover',
  isNew: true,             // from src/scenes_extra
  leave: 'fade',         // exit: dip to black (leave.ts)
  width: 1920,
  height: 1080,
  duration: DURATION,
  config,
  Dom: Scene,
  draw,
  fonts: PERF_FONTS,
  assets: { bands: BANDS_URL, tet: TET_URL },
});
