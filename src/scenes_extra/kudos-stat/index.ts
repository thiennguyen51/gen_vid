import { defineScene } from '../../scenes/_kit/types';
import { clamp } from '../../scenes/_kit/anim';
import { kudosLook } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config, type Values } from './config';

export default defineScene<Values>({
  title: 'Kudos · số liệu + minh hoạ',
  ai: 'CHỈ cho nội dung chương trình Kudos (ghi nhận nội bộ MoMo): slide một con số / một ý, 2–4 dòng chữ lớn + minh hoạ. Rất ngắn — dùng liền nhau 2–4 slide.',
  description: 'Theo kudos.mp4 (Mo Kudos 2025, 0–12.96 s: 5 slide số liệu). Nền hồng sọc sóng, dải 3 Bands, logo + huy hiệu Kudos. Vào bằng cắt cứng: từng dòng headline nhô lên 85 px cách nhau 0.08 s (dòng *…* màu hồng), chip […] sọc mở từ giữa; minh hoạ bên phải nhô lên 133 px trong 0.46 s. Mặc định là slide "555 MoMoers" (3.08–5.12 s).',
  kind: 'content',
  group: 'flow-default',
  isNew: true,             // from src/scenes_extra
  leave: 'fade',         // exit: dip to black (leave.ts) — chip / bullet boxes would stay behind leaving text
  width: 1920,
  height: 1080,
  duration: v => clamp(parseFloat(v.dur) || 2.04, .5, 30),
  config,
  Dom: Scene,
  draw,
  fonts: ['400 87.5px "Momo Trust Display"'],
  derived: v => { const l = kudosLook(v.theme); return { plate: l.plate, bandTex: l.bandTex }; },   // recoloured to the colour set
});
