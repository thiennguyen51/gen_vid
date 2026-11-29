import { defineScene } from '../../scenes/_kit/types';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Banner game · ngang 1920×1080',
  ai: 'Mở đầu CHỈ cho nội dung game / minigame: tiêu đề + key visual.',
  description: 'Theo "GAME - Chọn đúng trúng xu - Gu Sống 1" (0–6 s): nền hồng sọc sóng, logo game góc trên trái, headline 2 dòng bên trái, key visual trong card góc khuyết bên phải, barcode "momo" ở mép phải. Card mở từ giữa sang phải trong lúc KV thu nhỏ từ ×2.05 (0–0.58 s); từng dòng chữ nhô lên (0.37 / 0.40 s); chữ nháy hồng 2 lần ở 1.14 s, lặp mỗi 2.72 s. Chuyển động riêng trong KV (nút bấm, xu rơi, mèo) không làm lại — KV là ảnh tĩnh. 6 s.',
  kind: 'cover',
  group: 'cover-default',
  isNew: true,             // from src/scenes_extra
  leave: 'text',         // exit: text rows leave + dip to black (leave.ts)
  width: 1920,
  height: 1080,
  duration: 6,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 100px "Momo Trust Display"'],
  assets: { logo: '/momo/logo.png', bandCell: '/momo/misc/band_cell.png' },
});
