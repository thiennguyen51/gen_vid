import { defineScene } from '../_kit/types';
import { DURATION } from '../_banner/motion';
import { BANDS_URL } from '../_banner/Banner';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Banner · dọc gõ chữ (FinHub)',
  description: 'Theo new_templates/*FinHub_Dọc: huy hiệu dịch vụ trên cùng, headline cỡ lớn được gõ từng ký tự sau con trỏ hồng (0.83–1.87 s), subline hiện sau; card vào như bản dọc; chip vàng. 9 s.',
  kind: 'cover',            // a banner can open a clip of its frame
  group: 'cover-default',
  ai: 'Mở đầu dọc, tiêu đề lớn gõ từng chữ — hợp nội dung tài chính.',
  width: 1080,
  height: 1920,
  duration: DURATION.finhub,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 90px "Momo Trust Display"', '400 54px "Momo Trust Sans"'],
  assets: { bands: BANDS_URL },
});
