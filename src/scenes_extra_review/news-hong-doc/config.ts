import { defineConfig, image, text, video, type ValuesOf } from '../_kit/types';
import { STILL } from './shared';

/* Default captions: the first 16 s of honghanoi.mp4, timings read frame by frame (30 fps). */
const CAPTIONS = [
  '0-3.5|NẾU THÁNG NÀY *CHƯA NHẬN / ĐỒNG HOÀN NÀO* / THÌ ĐÂY LÀ LỜI NHẮC CUỐI.',
  '3.5-4.5|Suốt cả tháng 6,',
  '4.5-5.767|rất nhiều người / đã nhận tiền hoàn',
  '5.767-7.167|từ những khoản chi tiêu / quen thuộc mỗi ngày.',
  '7.167-9.867|Ly cà phê sáng, tô bún trưa,',
  '9.867-12.767|trà sữa chiều hay vài / món đồ mua vội ở tiệm tạp hoá...',
  '12.767-13.7|cứ thanh toán bằng Ví Trả Sau',
  '13.7-15.967|tại các quán có loa / thanh toán MoMo',
].join('\n');

export const config = defineConfig({
  captions: text('Phụ đề — mỗi dòng 1 câu: bắt đầu-kết thúc|chữ (giây, vd. 3.5-4.5|Suốt cả tháng 6,) · " / " xuống dòng · *chữ* tô đỏ · câu viết HOA toàn bộ = kiểu tiêu đề (chữ đậm, canh trái) · video dài tới hết câu cuối', CAPTIONS, true),
  video: video('Video trong khung trên (chạy từ 0 s; để trống = dùng ảnh)'),
  media: image('Ảnh trong khung trên (khi không có video)', STILL),
});

export type Values = ValuesOf<typeof config>;
