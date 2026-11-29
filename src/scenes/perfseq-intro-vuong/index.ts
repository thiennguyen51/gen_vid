import { defineScene } from '../_kit/types';
import { IN } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Perf · thẻ câu hỏi mở đầu vuông 1200×1200',
  description: 'Techday ad 42 / 43, 0 – 3.08 s: card hồng mở ra từ dải giữa, chip "Bạn có biết" gõ từng chữ, các dòng câu hỏi hiện hồng → đen, chữ viết tay "linh hoạt" viết dần; cuối card thu nhỏ ×.97 trước khi cắt.',
  kind: 'cover',
  group: 'cover-text',
  isNew: true,             // from src/scenes_extra
  leave: 'fade',         // exit: dip to black (leave.ts)
  width: IN.W,
  height: IN.H,
  duration: IN.DUR,
  fps: 25,
  poster: () => 2,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 74px "Momo Trust Display"', '400 84px "Momo Signature"'],
});
