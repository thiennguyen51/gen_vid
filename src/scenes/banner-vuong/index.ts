import { defineScene } from '../_kit/types';
import { DURATION } from '../_banner/motion';
import { BANDS_URL } from '../_banner/Banner';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Banner · vuông 1200×1200',
  ai: 'Mở đầu vuông kiểu banner: tiêu đề nhiều dòng có chip, dòng phụ, ảnh chính trong card bên dưới. Dài 9 giây.',
  description: 'Theo new_templates/*Banner08_Motion_Vuông: chữ phía trên, card phía dưới, logo trong góc khuyết. Card bắt đầu phủ gần hết khung, mép trên hạ dần xuống 415 (ảnh theo sau); chữ, chip như bản ngang. 9 s.',
  kind: 'cover',            // a banner can open a clip; square: fits both frames, letterboxed
  group: 'cover-default',
  width: 1200,
  height: 1200,
  duration: DURATION.vuong,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 90px "Momo Trust Display"', '400 54px "Momo Trust Sans"'],
  assets: { bands: BANDS_URL },
});
