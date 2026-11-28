import { defineScene } from '../_kit/types';
import { ASSETS, FONTS, durationOf } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config, type Values } from './config';

export default defineScene<Values>({
  title: 'Kết · điện thoại + danh sách (ngang)',
  description: 'Theo khongphian.mp4 14.0–17.9 s (cùng mẫu: toanquyen 17.4–22.7 s, changiaodich 26.3–29.8 s, bachkhoa3 17.7–24.6 s nền đen): điện thoại hồng 3D lùi xa (0–0.41 s), khay kính trồi lên, 4 dòng dịch vụ hiện lần lượt; chip mở từ giữa, headline + subline hiện dần; camera lùi lần 2 (1.5–1.85 s) và huy hiệu trồi lên, icon nảy vào. Huy hiệu: phí / gạt / khiên; giao diện sáng / tối.',
  width: 1920,
  height: 1080,
  fps: 25,
  duration: v => durationOf(v, 3.88),
  config,
  Dom: Scene,
  draw,
  fonts: FONTS,
  assets: ASSETS,
});
