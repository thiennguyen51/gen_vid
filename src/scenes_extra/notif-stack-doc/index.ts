import { defineScene } from '../../scenes/_kit/types';
import { blocksOf, stackDuration } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config, type Values } from './config';

export default defineScene<Values>({
  title: 'Thông báo SMS xếp chồng · dọc',
  ai: 'Các thông báo SMS / app rơi xuống xếp chồng trên ảnh nền: nội dung về giao dịch, biến động số dư.',
  description: 'Theo "9x16_Video 10-15s- Gamer Context với AI" 0 – 4.36 s: thông báo SMS kiểu iOS rơi xuống lần lượt và xếp chồng (thẻ cũ bị đẩy xuống, nằm sau), số tiền {…} nháy hồng 3 lần; cả lớp phủ và nền phóng chậm. Số thông báo = số khối chữ.',
  kind: 'content',
  group: 'flow-mockup',
  isNew: true,             // from src/scenes_extra
  leave: 'fade',         // exit: dip to black (leave.ts)
  width: 1080,
  height: 1920,
  fps: 25,
  duration: v => stackDuration(blocksOf(v.messages).length),
  poster: () => 3,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 28.5px "Momo Trust Sans"', '700 28.5px "Momo Trust Sans"'],
});
