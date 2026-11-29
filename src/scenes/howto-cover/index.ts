import { defineScene } from '../_kit/types';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';
import { ASSET, DUR, durationOf } from './shared';

export default defineScene({
  title: 'Góp ý · Bìa câu hỏi',
  description: 'Theo SUPPORT/howto.mp4 0–7.12 s: câu hỏi chữ đậm + chữ viết tay xanh (từng dòng trồi lên 40 px, hồng → đen; chữ viết tay hiện dần từ trái), minh hoạ trong khung khuyết góc bên phải (đổi ảnh lúc 2 s); cắt sang chip sọc xanh mở từ giữa + mô tả và minh hoạ thứ hai (3.6 s). Barcode hồng đổi ô mỗi 0.19 s.',
  kind: 'cover',
  group: 'cover-default',
  ai: 'Mở đầu bằng một câu hỏi / vấn đề người dùng gặp, rồi chip + mô tả ngắn trả lời. Cần 2–3 minh hoạ.',
  isNew: true,             // from src/scenes_extra
  leave: 'fade',         // exit: dip to black (leave.ts) — chip / bullet boxes would stay behind leaving text
  width: 1920,
  height: 1080,
  duration: durationOf,
  poster: v => Math.min(durationOf(v), DUR) - .05,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 99px "Momo Trust Display"', '400 99px "Momo Signature"', '400 95.5px "Momo Trust Display"', '700 70px "Momo Trust Sans"'],
  assets: { bg: ASSET.bg },
});
