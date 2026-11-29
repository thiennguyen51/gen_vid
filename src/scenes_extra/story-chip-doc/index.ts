import { defineScene } from '../../scenes/_kit/types';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Story · tiêu đề chip dọc 1080×1920',
  ai: 'Một câu ngắn 1–2 dòng (có chip hoặc chữ viết tay) trên ảnh nền phủ kín khung. Dùng liền nhau 2–5 cảnh để kể chuyện / nêu từng ý.',
  description: 'Theo POST 1 "Thành quả của 1 chạm nhỏ bé tới đời thực" (900×1600, 8–29 s; mặc định 10–14 s "Tái sinh 153 hecta"): '
    + '1–2 dòng chữ giữa khung trên ảnh minh hoạ. Mỗi phần chữ hiện hồng rồi về đen, nhích lên 48 px; chip mở từ giữa, chữ trắng '
    + 'trồi lên trong chip; chữ viết tay hiện trái → phải (lớp mờ 45 % rồi đậm). Rời đi: cắt. 4 s.',
  kind: 'content',
  group: 'flow-default',
  isNew: true,             // from src/scenes_extra
  leave: 'fade',         // exit: dip to black (leave.ts) — chip / bullet boxes would stay behind leaving text
  width: 1080,
  height: 1920,
  duration: 4,
  fps: 25,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 73px "Momo Trust Display"', '400 73px "Momo Signature"'],
});
