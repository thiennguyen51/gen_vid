import { defineScene } from '../_kit/types';
import { RC } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config, type Values } from './config';

export default defineScene<Values>({
  title: 'Thông báo + hoá đơn gõ chữ · ngang',
  description: 'Theo "16x9_1.10 Contectual video 15s_Không phí ẩn" 0 – 9 s: cảnh 1 thông báo iOS bật lên góc trái 3 lần (cắt theo cảnh); cảnh 2 (phóng từ ×2 về) thẻ hoá đơn trắng gõ từng dòng nhãn + giá trị, dòng "!" nháy hồng 3 lần và phóng to, rồi thẻ vỡ thành mảnh (8.4 s). Logo MoMo trắng góc dưới trái.',
  width: RC.W,
  height: RC.H,
  fps: 25,
  duration: RC.duration,
  poster: () => 7.5,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 40.6px "Momo Trust Sans"', '700 40.6px "Momo Trust Sans"', '400 34px "Momo Trust Sans"', '700 34px "Momo Trust Sans"'],
  assets: { logo: 'momo/notif/logo_white.png' },
});
