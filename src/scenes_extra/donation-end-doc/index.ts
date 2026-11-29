import { defineScene } from '../../scenes/_kit/types';
import { DURATION } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Story · kết Heo Đất dọc 1080×1920',
  ai: 'Kết dọc CHỈ cho nội dung quyên góp / thiện nguyện: trái tim + 2 dòng chữ.',
  description: 'Theo 0603_Donation_1080x1920, 26.56–33 s (cảnh kết): khung card hồng có khấc (logo MoMo, huy hiệu HEO ĐẤT MOMO), '
    + 'trái tim thu nhỏ ×3.1 → 1 rồi đập theo nhịp, đường điện tim chạy lặp mỗi 1.1 s, 2 nhân vật trượt vào từ 2 bên, '
    + '2 dòng chữ trắng trồi lên. Card và tim có vân thêu. 6.44 s.',
  kind: 'end',
  group: 'end-cta',
  isNew: true,             // from src/scenes_extra
  width: 1080,
  height: 1920,
  duration: DURATION,
  fps: 25,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 82px "Momo Trust Display"'],
  assets: { logo: '/momo/logo.png' },
});
