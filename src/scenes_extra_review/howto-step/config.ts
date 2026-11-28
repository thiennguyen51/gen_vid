import { box, defineConfig, image, text, type ValuesOf } from '../_kit/types';

/* One step: chip + description on the left, a hand holding the phone (screenshot in perspective), an optional popup
   card that comes out of the screen (rows, * = the row the finger taps) or else a tap point on the screenshot. */
export const config = defineConfig({
  chip: text('Nhãn chip', 'Bước 3'),
  desc: text('Mô tả (mỗi dòng 1 hàng)', 'Chọn mục\n“Đề xuất ý tưởng”\nMô tả chi tiết\nvà nhấn gửi', true),
  screen: image('Ảnh chụp màn hình (trong điện thoại)', 'momo/howto/screen.webp'),
  rows: text('Popup (mỗi mục: tiêu đề + các dòng mô tả, cách nhau 1 dòng trống; * trước tiêu đề = mục được bấm; trống = không có popup)',
    '*Đề xuất ý tưởng\nHãy chia sẻ ý tưởng hoặc đề xuất thay đổi để MoMo\nnâng cao sản phẩm và trải nghiệm cho bạn.\n\nBáo lỗi ứng dụng\nHãy chọn tình huống phù hợp và mô tả lỗi chi tiết,\nMoMo sẽ hỗ trợ bạn nhanh nhất.', true),
  tap: box('Điểm bấm trên màn hình (khi không có popup; trống = không bấm)', 'screen'),
});
export type Values = ValuesOf<typeof config>;
export const IMAGE_FIELDS: (keyof Values)[] = ['screen'];
