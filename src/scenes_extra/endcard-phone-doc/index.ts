import { defineScene } from '../_kit/types';
import { ASSETS, FONTS, durationOf } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config, type Values } from './config';

export default defineScene<Values>({
  title: 'Kết · điện thoại + danh sách (dọc)',
  description: 'Theo gamer.mp4 13.0–17.7 s (9:16): chữ phía trên, card góc khuyết với điện thoại hồng 3D bên dưới. Cùng chuyển động với bản ngang: camera lùi (0–0.41 s), khay kính + 4 dòng dịch vụ, chip / headline / subline, camera lùi lần 2 và huy hiệu (1.5–2.4 s). Huy hiệu: phí / gạt / khiên; giao diện sáng / tối.',
  width: 1080,
  height: 1920,
  fps: 25,
  duration: v => durationOf(v, 4.72),
  config,
  Dom: Scene,
  draw,
  fonts: FONTS,
  assets: ASSETS,
});
