import { defineScene } from '../_kit/types';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config, type Values } from './config';
import { ASSET, durationOf } from './shared';

export default defineScene<Values>({
  title: 'Hóng Hà Nội News · dọc 1080×1920',
  description: 'Theo honghanoi.mp4 (0–16 s): khung đỏ "HÓNG HÀ NỘI NEWS" — video / ảnh ở khung trên, tag + logo đè lên, hộp phụ đề trắng chuyển màu đỏ ở dưới. Phụ đề đổi kiểu cắt thẳng (không fade), câu viết hoa là tiêu đề canh trái có chữ tô đỏ, câu thường canh giữa. Thời lượng = hết câu phụ đề cuối.',
  width: 1080,
  height: 1920,
  duration: v => durationOf(v.captions),
  poster: () => 1,
  config,
  Dom: Scene,
  draw,
  fonts: ['500 42px "Momo Trust Sans"', '800 61px "Momo Trust Sans"'],
  assets: ASSET,
});
