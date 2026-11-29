import { defineScene } from '../_kit/types';
import { makeScene } from './Scene';
import { makeDraw } from './canvas';
import { config } from './config';
import { NGANG, durationOf, placeholderOf } from './shared';

export default defineScene({
  title: 'Clip · video toàn khung (ngang)',
  description: 'Template rỗng: phát một đoạn video (start → end) toàn khung, không chữ. Video dọc đặt vừa chiều cao, hai bên là chính video phóng to, mờ và tối. Kéo một đoạn clip từ Asset vào track Video là tự tạo block dùng template này.',
  kind: 'clip',
  group: 'flow-raw',
  ai: 'Phát đoạn quay màn hình toàn khung, không chữ — chỉ dùng khi có video quay màn hình.',
  width: 1920,
  height: 1080,
  duration: durationOf,
  poster: v => Math.min(1, durationOf(v) / 2),
  config,
  Dom: makeScene(NGANG),
  draw: makeDraw(NGANG),
  assets: { placeholder: placeholderOf(NGANG) },
});
