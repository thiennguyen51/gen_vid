import { choice, defineConfig, text, video, type ValuesOf } from '../_kit/types';

/* Clip: một đoạn video phát toàn khung — không chữ, không khung. Video lệch tỉ lệ (quay màn hình dọc) đặt vừa khung,
   phần trống là chính video đó phóng to, làm mờ và tối đi. Trang Studio truyền vào file + giây bắt đầu / kết thúc
   của đoạn clip (asset); sửa 2 số này để cắt ngắn lại. Chưa có video → placeholder "Đoạn clip" phủ kín khung. */
export const config = defineConfig({
  video: video('Video', ''),
  start: text('Bắt đầu (giây trong video)', '0'),
  end: text('Kết thúc (giây trong video)', '3'),
  bg: choice('Màu nền (khi không làm mờ được)', '#111111', [{ value: '#111111', label: 'Xám đen', swatch: ['#111111'] }, { value: '#000000', label: 'Đen', swatch: ['#000000'] }]),
});
export type Values = ValuesOf<typeof config>;
