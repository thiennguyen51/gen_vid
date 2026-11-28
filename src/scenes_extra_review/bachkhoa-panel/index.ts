import { defineScene } from '../_kit/types';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';
import { ASSET, DURATION } from './shared';

export default defineScene({
  title: 'Bách khoa · Chữ + khung app',
  description: 'Chữ bên trái + khung app hồng bên phải (bachkhoa2.mp4 13.40 – 19.12 s "Đôi tay con trẻ…" / "Cài đặt tài khoản"; cùng kiểu bachkhoa1 3 – 6 s "Dùng thử dịch vụ"). Khung trồi lên từ dưới (expo-out), các mục trồi lên lần lượt trong khung, khiên / nút bung ra; chữ hiện từng dòng (hồng → đen). Nút cuối phóng to ×2.13 thành nhãn lớn ở 2.89 s, vệt sáng lướt qua, rồi thu về.',
  width: 1920,
  height: 1080,
  fps: 25,
  duration: DURATION,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 53px "Momo Trust Display"', '400 53px "Momo Signature"', '700 47px "Momo Trust Sans"'],
  assets: { logo: ASSET.logo, badge: ASSET.badge, bandTex: ASSET.bandTex },
});
