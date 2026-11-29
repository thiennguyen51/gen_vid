import { defineScene } from '../../scenes/_kit/types';
import { RC, cutOf, durationOf } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config, type Values } from './config';

export default defineScene<Values>({
  title: 'Thông báo + hoá đơn gõ chữ · ngang',
  ai: 'Các cảnh đời thường nối nhau, mỗi cảnh một thông báo giao dịch bật lên, cảnh cuối là hoá đơn gõ từng dòng nhãn + giá trị (dòng bắt đầu bằng ! được nhấn) — cho nội dung chi tiêu, phí, số dư.',
  description: 'Theo "16x9_1.10 Contectual video 15s_Không phí ẩn" 0 – 9 s, tổng quát: các cảnh thông báo chạy lần lượt (mỗi cảnh 1.45 s: hình hoặc clip, thông báo iOS bật lên ở vị trí ngang / dọc 0 – 1 chỉnh được, mặc định góc trên trái); cảnh cuối (phóng từ ×2 về) thẻ hoá đơn trắng gõ từng dòng nhãn + giá trị, dòng "!" nháy hồng 3 lần và phóng to, rồi thẻ vỡ thành mảnh. Logo MoMo trắng góc dưới trái. 3 cảnh thông báo = 9 s.',
  kind: 'content',
  group: 'flow-raw',
  isNew: true,             // from src/scenes_extra
  width: RC.W,
  height: RC.H,
  fps: 25,
  duration: durationOf,
  poster: v => cutOf(v) + 7.5 - RC.cut,   // the receipt with the "!" line grown
  config,
  Dom: Scene,
  draw,
  fonts: ['400 40.6px "Momo Trust Sans"', '700 40.6px "Momo Trust Sans"', '400 34px "Momo Trust Sans"', '700 34px "Momo Trust Sans"'],
  assets: { logo: '/momo/notif/logo_white.png' },
});
