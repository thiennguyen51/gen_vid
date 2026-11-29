import { defineScene } from '../../scenes/_kit/types';
import { LOGO_WHITE } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'End card AI · chữ hồng + nút nhãn',
  ai: 'Kết bằng lời kêu gọi: tiêu đề hồng 2–3 dòng + dòng thường + nút, trên ảnh nền.',
  description: 'Theo 0331 Demo AI.mp4 (2560×1440 → 1920×1080, 15.5–18 s): tiêu đề hồng đậm 3 dòng bên trái, 1 dòng chữ thường, nút nhãn (chữ tuỳ chỉnh) + logo MoMo góc dưới phải, trên footage (người cầm bánh mì). Bản gốc cắt thẳng vào khung; thêm hiệu ứng vào: footage đẩy vào ×1.06 → 1, từng dòng tiêu đề trồi lên lần lượt (dòng chữ thường chuyển hồng → đen), nút bật lên cuối (~0.9 s), rồi giữ. Footage: ảnh tĩnh (đã xoá chữ) hoặc video.',
  kind: 'end',
  group: 'end-cta',
  isNew: true,             // from src/scenes_extra
  width: 1920,
  height: 1080,
  duration: 2.4,
  poster: () => 2,
  config,
  Dom: Scene,
  draw,
  fonts: ['700 126px "Momo Trust Sans"', '400 100px "Momo Trust Sans"'],
  assets: { logo: LOGO_WHITE },
});
