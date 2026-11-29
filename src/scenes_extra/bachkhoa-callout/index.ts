import { defineScene } from '../../scenes/_kit/types';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';
import { ASSET, DURATION } from './shared';

export default defineScene({
  title: 'Bách khoa · Khung thông báo',
  ai: 'Khung thông báo bo tròn trên tranh minh hoạ, kèm ô biểu tượng (dấu tích / đồng hồ / chữ ngắn): 2 dòng chữ báo một kết quả hoặc một ý chính, dòng nhấn trong **…**.',
  description: 'Khung thông báo bo tròn viền hồng trên tranh minh hoạ (bachkhoa1.mp4 6.36 – 8.36 s "Đăng ký dùng thử thành công"; cùng kiểu bachkhoa1 10.9 s đồng hồ, bachkhoa2 8.5 s "$$$"). Khung + ô biểu tượng trồi lên (expo-out), 2 dòng chữ trồi theo sau trong khung, dấu tích tự vẽ ở 0.7 s; tranh phóng to chậm ×1.05.',
  kind: 'content',
  group: 'flow-default',
  isNew: true,             // from src/scenes_extra
  width: 1920,
  height: 1080,
  fps: 25,
  duration: DURATION,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 65px "Momo Trust Sans"', '700 65px "Momo Trust Sans"', '400 65px "Momo Signature"'],
  assets: { logo: ASSET.logo, bandTex: ASSET.bandTex },
});
