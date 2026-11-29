import { defineScene } from '../_kit/types';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';
import { DURATION } from './shared';

export default defineScene({
  title: 'Khung MV · vuông 1080×1080',
  description: 'Theo 18_1x1_O1M.mp4 (khung 1:1 quanh MV 16:9, cả 255 s): nền đen, logo momo trắng, tiêu đề + chip sọc xanh, dòng credit viết tay màu đỏ, MV trong khung góc khuyết bên dưới. Khung đứng yên từ khung hình đầu (không có hiệu ứng vào), chỉ MV chạy. Thời lượng cố định 15 s.',
  kind: 'content',
  group: 'flow-default',
  isNew: true,             // from src/scenes_extra
  leave: 'fade',         // exit: dip to black (leave.ts) — chip / bullet boxes would stay behind leaving text
  width: 1080,
  height: 1080,
  duration: DURATION,
  config,
  Dom: Scene,
  draw,
  fonts: ['700 76px "Momo Trust Sans"', '800 67.3px "Momo Trust Sans"', '400 47px "Momo Signature"'],
  assets: { logo: '/momo/misc/logo_white.png' },
});
