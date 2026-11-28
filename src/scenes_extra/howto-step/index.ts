import { defineScene } from '../_kit/types';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';
import { ASSET, STEP } from './shared';

export default defineScene({
  title: 'Góp ý · Bước + tay cầm điện thoại',
  description: 'Theo SUPPORT/howto.mp4 14.52–17.64 s ("Bước 3"): chip sọc xanh mở từ giữa và trồi lên, mô tả từng dòng (hồng → đen); tay cầm điện thoại minh hoạ trên nền tia xanh, ảnh chụp màn hình đặt theo phối cảnh màn hình, máy quay đẩy vào ×1.1; popup (các mục + nút chọn) bật ra khỏi màn hình, tay bấm vào mục (xám), nút chọn bật; cuối bước điện thoại rơi xuống, popup thu lại giữa khung. Không có popup thì tay bấm điểm chọn trên ảnh (gợn tròn).',
  width: 1920,
  height: 1080,
  duration: STEP.dur,
  poster: () => 2.4,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 95.5px "Momo Trust Display"', '700 73px "Momo Trust Sans"', '400 21px "Momo Trust Sans"'],
  assets: { bg: ASSET.bg, sunburst: ASSET.sunburst, phone: ASSET.phone, finger: ASSET.finger },
});
