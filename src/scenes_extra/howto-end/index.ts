import { defineScene } from '../../scenes/_kit/types';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';
import { ASSET, howtoPictures, END } from './shared';

export default defineScene({
  title: 'Góp ý · Kết (máy bay giấy + 2 headline)',
  ai: 'Kết kiểu "MoMo lắng nghe — gửi góp ý nhận quà": 2 headline + minh hoạ. Chỉ cho nội dung xin góp ý / phản hồi.',
  description: 'Theo SUPPORT/howto.mp4 17.64–24 s: khung minh hoạ nở ra toàn khung (nền tia xanh), phong bì bật ra giữa khung, máy bay giấy bay vào đỡ phong bì rồi cả hai bay vọt sang phải; minh hoạ toàn khung (1.16 s); khung thu về bên phải với headline "MoMo lắng nghe" (chữ viết tay hiện dần, từng dòng hồng → đen) rồi cắt sang "Ý tưởng hay / MoMo tặng quà ngay" (4.16 s).',
  kind: 'end',
  group: 'end-animation',
  isNew: true,             // from src/scenes_extra
  width: 1920,
  height: 1080,
  duration: END.dur,
  poster: () => END.dur - .05,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 99px "Momo Trust Display"', '400 99px "Momo Signature"', '700 66px "Momo Trust Sans"'],
  assets: { bg: ASSET.bg, sunburst: ASSET.sunburst },
  derived: v => howtoPictures(v.theme),   // recoloured to the colour set (the Lá set: the source pictures)
});
