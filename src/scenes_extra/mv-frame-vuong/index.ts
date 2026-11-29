import { defineScene } from '../../scenes/_kit/types';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';
import { DURATION, OUT } from './shared';

export default defineScene({
  title: 'Khung MV · vuông 1200×1200',
  ai: 'Khung vuông nền đen quanh một MV / video 16:9: tiêu đề + chip + dòng credit viết tay, video (hoặc ảnh) MV chạy trong khung bên dưới. Dài 15 giây.',
  description: 'Theo 18_1x1_O1M.mp4 (khung 1:1 quanh MV 16:9, cả 255 s): nền đen, logo momo trắng, tiêu đề + chip sọc xanh, dòng credit viết tay màu đỏ, MV trong khung góc khuyết bên dưới. Vào cảnh (0 – 1,2 s): khung MV phóng nhẹ ×0,94 → 1 và hiện dần, logo hiện dần, tiêu đề rồi hàng chip trồi lên lần lượt (chip mở từ giữa), dòng credit hiện cuối; sau đó giữ nguyên, chỉ MV chạy (MV chạy từ 0 s ngay từ đầu). Thời lượng cố định 15 s.',
  kind: 'content',
  group: 'flow-default',
  isNew: true,             // from src/scenes_extra
  leave: 'fade',         // exit: dip to black (leave.ts) — chip / bullet boxes would stay behind leaving text
  width: OUT,
  height: OUT,
  duration: DURATION,
  poster: () => 2,   // the finished layout
  config,
  Dom: Scene,
  draw,
  fonts: ['700 76px "Momo Trust Sans"', '800 67.3px "Momo Trust Sans"', '400 47px "Momo Signature"'],
  assets: { logo: '/momo/misc/logo_white.png' },
});
