import { defineScene } from '../_kit/types';
import { DURATION } from '../_banner/motion';
import { BANDS_URL } from '../_banner/Banner';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Banner · ngang 1920×1080',
  ai: 'Mở đầu kiểu banner quảng cáo, khuyến mãi, thông báo chiến dịch: tiêu đề nhiều dòng có chip + ảnh chính. Dài 9 giây.',
  description: 'Theo new_templates/*Banner08_Motion_Ngang: chữ cột trái, main visual trong card góc khuyết bên phải. Ảnh thu nhỏ từ ×1.22 rồi card trượt từ giữa sang phải; từng dòng hiện (hồng → đen) trong 0.83–1.83 s, subline cùng lúc; chip mở từ giữa (2.82 s), nảy 3D 2 lần, vệt sáng lướt qua. 9 s.',
  kind: 'cover',            // a banner can open a clip of its frame
  group: 'cover-default',
  width: 1920,
  height: 1080,
  duration: DURATION.ngang,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 90px "Momo Trust Display"', '400 54px "Momo Trust Sans"'],
  assets: { bands: BANDS_URL },
});
