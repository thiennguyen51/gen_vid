import { defineScene } from '../../scenes/_kit/types';
import { listDuration, kudosLook } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config, type Values } from './config';

export default defineScene<Values>({
  title: 'Kudos · danh sách vinh danh',
  ai: 'CHỈ cho nội dung chương trình Kudos: danh sách người được vinh danh (mỗi dòng "TÊN|username") trượt vào trên card, kèm dòng lớn (ví dụ "Top 10"), tiêu đề và dòng phụ (giải thưởng).',
  description: 'Theo kudos.mp4 (Mo Kudos 2025, 12.96–39.24 s: 3 danh sách). Cột chữ trái (dòng lớn hồng, tiêu đề, tiền thưởng) nhô lên từng dòng; card góc khuyết bên phải mọc lên từ đáy (hoặc trở về từ mép phải), từng tên trượt vào từ phải cách nhau 0.2 s kèm một đợt confetti, hết trang thì cả trang trượt trái rồi sang trang sau; cuối cùng card thu về mép phải. Mặc định: Top 10 Quý 4 (12.96–20.72 s).',
  kind: 'content',
  group: 'flow-default',
  isNew: true,             // from src/scenes_extra
  width: 1920,
  height: 1080,
  duration: listDuration,
  poster: () => 2.5,       // page 1 full (the last frame: the card has left)
  config,
  Dom: Scene,
  draw,
  fonts: ['400 104.5px "Momo Trust Display"', '400 62.6px "Momo Trust Sans"', '700 40px "Momo Trust Sans"', '400 40px "Momo Trust Sans"'],
  derived: v => { const l = kudosLook(v.theme); return { plate: l.plate, bandTex: l.bandTex }; },   // recoloured to the colour set
});
