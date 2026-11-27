import { defineScene } from '../_kit/types';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Ví dụ · Cover kính',
  description: 'Mẫu cho cách viết scene: layout tuyệt đối, kính mờ nền (backdrop-filter), bóng đổ, blur, @keyframes + giá trị tính theo t.',
  width: 1920,
  height: 1080,
  duration: 3,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 105px "Momo Trust Display"', '400 74px "Momo Trust Sans"'],
  assets: { logo: '/logo.png' },   // logo momo: ảnh và vị trí cố định, không cho sửa
});
