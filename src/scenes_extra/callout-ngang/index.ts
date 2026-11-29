import { defineScene } from '../../scenes/_kit/types';
import { BANDS_URL, DURATION, LOGO_WHITE, NGANG } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Chú thích · card trắng ngang + nút nhãn',
  ai: 'Card chú thích trên ảnh nền + nút kêu gọi hành động: một thông điệp kèm lời mời bấm.',
  description: 'Theo 0401.mp4 (1920×1080, 18.37–22 s): card trắng bên phải (thanh "3 Bands", 3 dòng đậm + 1 dòng thường, vân sóng hồng nhạt), nút nhãn (chữ tuỳ chỉnh, vd. "An toàn bảo mật") + logo MoMo góc dưới phải. Vào cảnh bằng zoom: cả khung (footage + card + nút) từ ×2 → ×0.76 rồi về ×1 trong 0.33 s, có vệt mờ zoom và mép phản chiếu. Footage: ảnh tĩnh hoặc video.',
  kind: 'content',
  group: 'flow-raw',
  isNew: true,             // from src/scenes_extra
  leave: 'fade',         // exit: dip to black (leave.ts)
  width: NGANG.W,
  height: NGANG.H,
  duration: DURATION,
  poster: () => 2,
  config,
  Dom: Scene,
  draw,
  fonts: ['700 60px "Momo Trust Sans"', '400 58px "Momo Trust Sans"'],
  assets: { bands: BANDS_URL, logo: LOGO_WHITE },
});
