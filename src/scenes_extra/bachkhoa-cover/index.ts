import { defineScene } from '../../scenes/_kit/types';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';
import { ASSET, DURATION } from './shared';

export default defineScene({
  title: 'Bách khoa · Bìa',
  ai: 'Mở đầu kiểu "mẹo dùng app / giải thích tính năng": tiêu đề 2–3 dòng có một cụm chữ viết tay, dòng phụ có chữ đậm. Không có hình.',
  description: 'Bìa "Bách khoa Toàn Thư Xài App Thời Nay" (bachkhoa1.mp4 0 – 2.96 s; cùng bố cục bachkhoa2 / 3): khung đen + card hồng nhạt khuyết góc, dải barcode "momo" đổi ô mỗi 0.1875 s, logo + huy hiệu An toàn Bảo mật. 2 dòng tiêu đề căn giữa hiện lần lượt (hồng → đen, trồi lên), chữ viết tay hồng tự viết ra, dòng phụ hiện sau cùng.',
  kind: 'cover',
  group: 'cover-text',
  isNew: true,             // from src/scenes_extra
  leave: 'text',         // exit: text rows leave + dip to black (leave.ts)
  width: 1920,
  height: 1080,
  fps: 25,
  duration: DURATION,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 75px "Momo Trust Display"', '400 75px "Momo Signature"', '400 35px "Momo Trust Sans"', '700 35px "Momo Trust Sans"'],
  assets: { logo: ASSET.logo, bandTex: ASSET.bandTex },
});
