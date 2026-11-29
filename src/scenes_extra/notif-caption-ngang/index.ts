import { defineScene } from '../../scenes/_kit/types';
import { CP } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config, type Values } from './config';

export default defineScene<Values>({
  title: 'Caption + thông báo · ngang',
  ai: 'Tình huống đời thường (ảnh nền) + thông báo của app bật lên + caption 2 nhịp: "chuyện gì xảy ra → app báo gì".',
  description: 'Theo "16x9_1.9 Toàn quyền kiểm soát" 0 – 4.12 s (cùng khung với "1.11 Chặn giao dịch bất thường" 6 – 9 s): cảnh trong card khía MoMo, dải 3 Bands, logo (+ huy hiệu); thông báo bật từ góc dưới phải; caption 1: chữ đầu bật từng chữ cái, phần còn lại trồi lên hồng → trắng; caption 2 thay ở nhát cắt 2.16 s.',
  kind: 'content',
  group: 'flow-raw',
  isNew: true,             // from src/scenes_extra
  leave: 'fade',         // exit: dip to black (leave.ts)
  width: CP.W,
  height: CP.H,
  fps: 25,
  duration: CP.duration,
  poster: () => 1.8,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 45px "Momo Trust Display"', '400 26.2px "Momo Trust Sans"', '700 26.2px "Momo Trust Sans"'],
  assets: { frame: '/momo/notif/frame_bg.webp', bands: '/momo/bands.png', logo: '/momo/logo.png' },
});
