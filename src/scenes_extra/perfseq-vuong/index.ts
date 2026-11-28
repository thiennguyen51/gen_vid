import { defineScene } from '../_kit/types';
import { BANDS_URL } from '../_banner/Banner';
import { PERF_FONTS, parseSlides, totalDur } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config, type Values } from './config';

export default defineScene<Values>({
  title: 'Perf · chuỗi slide vuông 1200×1200',
  description: 'Techday ad 48 (0 – 17.2 s): thẻ mở đầu (card trồi lên, chữ trong card) → các slide bước (bố cục _perf: chữ trên, card + điện thoại dưới; đổi chữ + đổi ảnh KV mỗi slide) → thẻ QR kết. Mỗi dòng của ô "Các slide" là 1 slide.',
  width: 1200,
  height: 1200,
  duration: (v: Values) => totalDur(parseSlides(v.slides)),
  fps: 24,
  poster: () => 5,
  config,
  Dom: Scene,
  draw,
  fonts: [...PERF_FONTS, '400 70px "Momo Trust Display"', '500 46px "Momo Trust Sans"', '800 60px "Momo Trust Sans"'],
  assets: { bands: BANDS_URL },
});
