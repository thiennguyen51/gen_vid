/* Clip, dọc 1080×1920 — the same scene as ../clip in the portrait frame (a screen recording fills it almost exactly). */
import { defineScene } from '../_kit/types';
import { makeScene } from '../clip/Scene';
import { makeDraw } from '../clip/canvas';
import { config } from '../clip/config';
import { DOC, durationOf, placeholderOf } from '../clip/shared';

export default defineScene({
  title: 'Clip · video toàn khung (dọc)',
  ai: 'Phát đoạn quay màn hình toàn khung dọc, không chữ — chỉ dùng khi có video quay màn hình.',
  description: 'Template rỗng khung dọc 9:16: phát một đoạn video (start → end) toàn khung, không chữ. Video quay màn hình gần như lấp kín khung, phần dư là chính video phóng to, mờ và tối.',
  kind: 'clip',
  group: 'flow-raw',
  width: 1080,
  height: 1920,
  duration: durationOf,
  poster: v => Math.min(1, durationOf(v) / 2),
  config,
  Dom: makeScene(DOC),
  draw: makeDraw(DOC),
  assets: { placeholder: placeholderOf(DOC) },
});
