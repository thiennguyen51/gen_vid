import { defineScene } from '../_kit/types';
import { DURATION } from '../_banner/motion';
import { BANDS_URL } from '../_banner/Banner';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Banner · dọc minh hoạ (A30)',
  description: 'Theo new_templates/*A30_MMHOADON_Dọc: không logo, không card — ảnh minh hoạ nền trong suốt hiện mờ dần và trượt vào từ phải; chữ hiện từng từ (0.18 s/từ, hồng → đen); chip hồng mở từ giữa rồi nảy 3D. 6 s.',
  kind: 'cover',            // a banner can open a clip of its frame
  group: 'cover-default',
  ai: 'Mở đầu dọc gọn: tiêu đề + ảnh minh hoạ nền trong suốt. 6 giây.',
  width: 1080,
  height: 1920,
  duration: DURATION.a30,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 90px "Momo Trust Display"', '400 54px "Momo Trust Sans"'],
  assets: { bands: BANDS_URL },
});
