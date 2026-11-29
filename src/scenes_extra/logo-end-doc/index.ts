import { defineScene } from '../../scenes/_kit/types';
import { END_DURATION, LOGO_ASSET } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Logo MoMo · kết dọc',
  ai: 'Kết dọc: logo MoMo + huy hiệu đối tác trên nền hồng.',
  description: 'Theo Post 2.mp4 27–30 s: cảnh cuối mờ dần sang nền hồng phẳng, logo "momo" + huy hiệu đối tác (mặc định '
    + 'Ví Nhân Ái) hiện dần từ mờ nhoè, cả cụm thu nhỏ chậm về giữa khung. Post 1 30 s dùng cùng bố cục với huy hiệu '
    + 'Heo Đất MoMo (momo/logo/badge_heodat.webp). 1080×1920, 3 s.',
  kind: 'end',
  group: 'end-animation',
  isNew: true,             // from src/scenes_extra
  width: 1080,
  height: 1920,
  duration: END_DURATION,
  fps: 24,
  config,
  Dom: Scene,
  draw,
  fonts: [],
  assets: { wordmark: LOGO_ASSET.wordmarkDark },
});
