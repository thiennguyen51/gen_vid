import { defineScene } from '../../scenes/_kit/types';
import { clamp } from '../../scenes/_kit/anim';
import { kudosLook } from './shared';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config, type Values } from './config';

export default defineScene<Values>({
  title: 'Kudos · ảnh kết',
  ai: 'CHỈ cho nội dung chương trình Kudos: slide chữ + ảnh trong card, làm cảnh tóm tắt.',
  description: 'Theo kudos.mp4 (Mo Kudos 2025, 39.44–44 s: slide kết "Top các … Bảng Vàng Kudos lầu 6"). Cùng bố cục với danh sách: cột chữ trái nhô lên từng dòng (Display 71 + Sans 62.6), card góc khuyết bên phải (cảnh trước để lại ở mép phải) trở về cùng ảnh trong 0.7 s.',
  kind: 'content',
  group: 'flow-default',
  isNew: true,             // from src/scenes_extra
  leave: 'fade',         // exit: dip to black (leave.ts) — chip / bullet boxes would stay behind leaving text
  width: 1920,
  height: 1080,
  duration: v => clamp(parseFloat(v.dur) || 4.56, 1, 30),
  config,
  Dom: Scene,
  draw,
  fonts: ['400 71px "Momo Trust Display"', '400 62.6px "Momo Trust Sans"'],
  derived: v => { const l = kudosLook(v.theme); return { plate: l.plate, bandTex: l.bandTex }; },   // recoloured to the colour set
});
