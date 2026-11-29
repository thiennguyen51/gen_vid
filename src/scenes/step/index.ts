import { defineScene } from '../_kit/types';
import { ASSET } from '../_momo/layout';
import { momoImages } from '../_momo/look';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';
import { bodyOf, durationOf } from './shared';

export default defineScene({
  title: 'Bước · điện thoại + highlight',
  ai: 'MỘT thao tác trong app: nhãn "Bước N" + headline + điện thoại phát đoạn quay màn hình của bước đó. Mỗi bước hướng dẫn một cảnh.',
  description: 'Theo legacy/design/Step.png: "Bước N" + headline (chip giữa câu, headline 2 cho lần bấm thứ 2), điện thoại trong card, màn hình tối trừ chỗ cần bấm (viền hồng), chấm tap. Điện thoại phát đoạn clip nếu có (mỗi màn chạy tới trước lần bấm, đứng hình cho highlight + tap, switch chạy live, màn sau phát từ lúc nhấn); không có clip thì lần lượt từng ảnh trong mảng hình (camera đi tới từng nút); không có ảnh thì ẩn điện thoại. Cuối bước (0.75s): chữ rời đi, điện thoại hạ xuống sau card, camera và hoạ tiết nền về vị trí nghỉ — khung cuối trùng khung đầu, các bước nối liền.',
  kind: 'step',
  group: 'flow-mockup',
  width: 1920,
  height: 1080,
  duration: durationOf,
  poster: v => Math.max(0, bodyOf(v) - .05),   // the last frame is the empty card (the step has left)
  config,
  Dom: Scene,
  draw,
  fonts: ['400 86px "Momo Trust Display"', '400 58px "Momo Trust Sans"'],
  assets: { pattern: ASSET.pattern, card: ASSET.card, logo: ASSET.logo },
  derived: v => momoImages(v.theme, ['pattern', 'card']),   // recoloured to the colour set (the Hồng set: the source pictures)
});
