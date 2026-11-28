import { defineScene } from '../_kit/types';
import { BANDS_URL, DURATION, PERF_FONTS, TET_URL } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Perf · ngang 1200×628',
  description: 'Theo quảng cáo performance techday 2062288974621035 (1200×628, 0 – 6 s). Không phải bản ngang thu nhỏ: không có hàng logo, chữ bắt đầu sát mép trên, logo MoMo ở góc dưới trái (ảnh huy hiệu), card KV bên phải. Mép trái card lùi sang trái (0 – 0,5 s) rồi trở lại (0,8 – 1,4 s) để lộ chữ hiện từng dòng (hồng → đen), chip mở, CTA bật lên; chip nhấc 3D, CTA nhấn 2 lần.',
  width: 1200,
  height: 628,
  duration: DURATION,
  config,
  Dom: Scene,
  draw,
  fonts: PERF_FONTS,
  assets: { bands: BANDS_URL, tet: TET_URL },
});
