import { defineScene } from '../../scenes/_kit/types';
import { IN, IN_FILL, introLook } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Perf · thẻ câu hỏi mở đầu vuông 1200×1200',
  ai: 'Mở đầu vuông bằng một câu hỏi gợi tò mò trên card hồng: dòng đầu là chip (ví dụ "Bạn có biết"), 2–3 dòng câu hỏi, một từ viết tay trong _…_. Rất ngắn (3 giây).',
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
  derived: v => (v.fill === IN_FILL ? { fillSet: introLook(v.theme).fill } : {}) as Record<string, string>,   // the default card gradient in the colour set
  Dom: Scene,
  draw,
  fonts: ['400 74px "Momo Trust Display"', '400 84px "Momo Signature"'],
});
