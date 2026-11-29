import { defineScene } from '../../scenes/_kit/types';
import { DURATION, LOGO_ASSET } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Logo MoMo · mở đầu dọc',
  ai: 'Mở đầu dọc bằng logo MoMo: chữ "momo" co thành nút logo, icon dịch vụ bay quanh rồi mở ra cảnh tiếp theo. Không có chữ.',
  description: 'Theo Post 2.mp4 0–7 s: khung hồng với chữ "momo" thu nhỏ, co lại thành vòng tròn mờ biên → nút logo 3D, '
    + 'vòng sóng khi hiện / khi bấm (2 lần), icon dịch vụ hiện theo 3 đợt và trôi (quỹ đạo đo từng khung), cuối cùng '
    + 'vòng tròn mở ra cảnh tiếp theo. Tuỳ chọn bàn tay chạm như Post 1. 1080×1920, 7 s.',
  kind: 'cover',
  group: 'cover-text',
  isNew: true,             // from src/scenes_extra
  width: 1080,
  height: 1920,
  duration: DURATION,
  fps: 24,
  poster: () => 5.9,
  config,
  Dom: Scene,
  draw,
  fonts: [],
  assets: { wordmark: LOGO_ASSET.wordmark },
});
