import { defineScene } from '../../scenes/_kit/types';
import { BANDS_URL, DOC, durationOf, planOf, timingOf } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Chú thích · card trắng dọc',
  ai: 'Chú thích dọc trên ảnh / video nền phủ kín khung: card trắng góc trên, 1–3 chú thích nối tiếp, mỗi chú thích 2 dòng ngắn (phần nhấn trong *…*). Không có nút.',
  description: 'Theo Post 2.mp4 (1080×1920, 9.6–21.6 s): card trắng góc trên trái, thanh "3 Bands" hồng đổi ô mỗi 0.19 s, 2 dòng chữ đậm (phần *…* hồng). Card hiện mờ dần; từng dòng nhô lên 40 px, chữ đen chuyển từ hồng sang đen; đổi chú thích: dòng cũ bay lên khuất sau mép card, card co giãn theo chữ mới; cuối cùng chữ trượt sang trái và card khép từ phải. Footage: ảnh tĩnh hoặc video.',
  kind: 'content',
  group: 'flow-raw',
  isNew: true,             // from src/scenes_extra
  width: DOC.W,
  height: DOC.H,
  duration: v => durationOf(planOf(DOC, v.captions, ...timingOf(v.captions, v.each))),
  poster: () => 1,
  config,
  Dom: Scene,
  draw,
  fonts: ['700 44px "Momo Trust Sans"'],
  assets: { bands: BANDS_URL },
});
