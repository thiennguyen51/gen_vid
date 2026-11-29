import { defineScene } from '../../scenes/_kit/types';
import { VL } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Perf · Vietlott vuông 1200×1200',
  ai: 'CHỈ cho quảng cáo Vietlott / xổ số: tiêu đề 2 dòng có từ nhấn, bảng jackpot với số tiền chạy (từ → đến + đơn vị), nút CTA, kết bằng logo momo + đối tác. Dài 6 giây.',
  description: 'Techday ad 24 (0 – 6 s): tiêu đề hiện từng chữ + zoom rồi bay lên, bảng jackpot đèn chạy bật ra + số chạy 65 → 80, pháo giấy, xu trượt vào, nút "MUA NGAY" trồi lên, cắt sang logo momo + Vietlott SMS.',
  kind: 'cover',
  group: 'cover-other',
  isNew: true,             // from src/scenes_extra
  leave: 'fade',         // exit: dip to black (leave.ts)
  width: VL.W,
  height: VL.H,
  duration: VL.DUR,
  fps: 25,
  poster: () => 3.5,
  config,
  Dom: Scene,
  draw,
  fonts: ['800 70px "Momo Trust Sans"', '700 50px "Momo Trust Sans"', '600 32px "Momo Trust Sans"'],
});
