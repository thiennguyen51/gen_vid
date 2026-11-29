import { defineScene } from '../../scenes/_kit/types';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';
import { ASSET, durationOf, endLook } from './shared';

export default defineScene({
  title: 'Bách khoa · Kết (điện thoại)',
  ai: 'Kết nền đen: tiêu đề chốt lại tính năng + điện thoại (ảnh màn hình).',
  description: 'Kết nền đen (bachkhoa1.mp4 15.24 – 22.84 s; cùng kiểu bachkhoa2 19.1 s): khung khuyết góc có quầng hồng, điện thoại trồi lên với ảnh màn hình; tiêu đề trái hiện từng dòng (mờ → trắng, trồi lên), chữ hồng được gõ ra với con trỏ pixel. Màn hình tối đi ở 2.04 s, vùng làm nổi 1 sáng lên có viền hồng; vùng 2 ở 3.6 s.',
  kind: 'end',
  group: 'end-mockup',
  isNew: true,             // from src/scenes_extra
  width: 1920,
  height: 1080,
  fps: 25,
  duration: durationOf,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 76px "Momo Trust Display"'],
  assets: { logo: ASSET.logo, bandTex: ASSET.bandTex },
  derived: v => ({ bandTex: endLook(v.theme).bandTex }),   // the caret texture in the colour set
});
