import { defineScene } from '../../scenes/_kit/types';
import { ASSET, DURATION } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: 'Thông báo · ngang 1920×1080',
  ai: 'Thông báo / lưu ý: tiêu đề nhỏ + tiêu đề màu nhấn + 2–3 ý gạch đầu dòng + minh hoạ. Dùng cho điều kiện, lưu ý, danh sách lợi ích.',
  description: 'Theo SUPPORT/pccc.mp4 (0–10 s): nền vàng nhạt sọc ngang uốn sóng, logo, khung minh hoạ bên phải (thân + dải trái) thu từ rộng về và ảnh thu nhỏ ×1.3 → 1 (0–0.33 s), dải barcode lật 0–0.6 s; "Thông báo" hiện hồng → đen (0.37 s), từng dòng tiêu đề màu nhấn (0.49 / 0.58 s), các ý cùng trồi lên + chấm phóng to (0.68 s). Ý tự xuống dòng, chữ đậm trong **…**; ảnh minh hoạ hoặc video phát trong khung.',
  kind: 'content',
  group: 'flow-default',
  isNew: true,             // from src/scenes_extra
  leave: 'fade',         // exit: dip to black (leave.ts) — chip / bullet boxes would stay behind leaving text
  width: 1920,
  height: 1080,
  duration: DURATION,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 76px "Momo Trust Display"', '400 40px "Momo Trust Sans"', '700 40px "Momo Trust Sans"'],
  assets: { logo: ASSET.logo, bands: ASSET.bands },
});
