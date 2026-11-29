import { defineScene } from '../_kit/types';
import { DURATION } from '../_banner/motion';
import { BANDS_URL } from '../_banner/Banner';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Banner · dọc 1080×1920',
  description: 'Theo new_templates/*Banner11_Motion_Dọc: logo trên cùng, chữ, card giữa khung. Mép trên card hạ 432 → 720 trong khi ảnh thu từ ×1.58 về góc dưới phải; chữ, chip như bản ngang. 9 s.',
  kind: 'cover',            // a banner can open a clip of its frame
  group: 'cover-default',
  ai: 'Mở đầu dọc kiểu banner: logo, tiêu đề có chip, ảnh chính. Dài 9 giây.',
  width: 1080,
  height: 1920,
  duration: DURATION.doc,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 90px "Momo Trust Display"', '400 54px "Momo Trust Sans"'],
  assets: { bands: BANDS_URL },
});
