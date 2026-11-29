import { defineScene } from '../../scenes/_kit/types';
import { BANDS_URL, DURATION, PERF_FONTS, TET_URL } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Perf · dọc 1080×1920',
  ai: 'Quảng cáo hiệu suất dọc gọn một màn: headline có chip nêu ưu đãi, subline điều kiện, nút CTA, key visual trong card, huy hiệu dịch vụ. Dài 6 giây.',
  description: 'Theo quảng cáo performance techday 1358033572728066 (1080×1920, 0 – 6 s): bố cục perf-vuong trong khung dọc, nội dung nằm giữa (vùng an toàn story). Card có góc khuyết trên-trái, trên-phải (chỗ cho dải barcode) và dưới-trái; card nâng mép trên rồi hạ xuống để lộ chữ, chữ hiện từng dòng (hồng → đen), chip mở, chip nhấc 3D.',
  kind: 'cover',
  group: 'cover-other',
  isNew: true,             // from src/scenes_extra
  leave: 'fade',         // exit: dip to black (leave.ts)
  width: 1080,
  height: 1920,
  duration: DURATION,
  config,
  Dom: Scene,
  draw,
  fonts: PERF_FONTS,
  assets: { bands: BANDS_URL, tet: TET_URL },
});
