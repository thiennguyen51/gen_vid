import { defineScene } from '../../scenes/_kit/types';
import { BANDS_URL, DURATION, PERF_FONTS, TET_URL } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Perf · vuông 1200×1200',
  ai: 'Quảng cáo hiệu suất vuông gọn một màn: headline có chip nêu ưu đãi, subline điều kiện, nút CTA, key visual trong card, huy hiệu dịch vụ. Dài 6 giây.',
  description: 'Theo quảng cáo performance techday 760346636836316 (1200×1200, 0 – 6 s): logo MoMo (+ đối tác) góc trên, headline / subline có chip, nút CTA, card KV có góc khuyết, huy hiệu dịch vụ ở góc dưới. Card đứng yên rồi mép trên nâng lên (0 – 0,5 s), hạ xuống (0,8 – 1,4 s) để lộ chữ hiện từng dòng (hồng → đen), chip mở, CTA bật lên; chip nhấc 3D, CTA nhấn 2 lần. Bản 900 / 1080 / 1440 / 1800 cùng thiết kế, chỉ phóng to.',
  kind: 'cover',
  group: 'cover-other',
  isNew: true,             // from src/scenes_extra
  leave: 'fade',         // exit: dip to black (leave.ts)
  width: 1200,
  height: 1200,
  duration: DURATION,
  config,
  Dom: Scene,
  draw,
  fonts: PERF_FONTS,
  assets: { bands: BANDS_URL, tet: TET_URL },
});
