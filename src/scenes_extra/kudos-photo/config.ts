import { color, defineConfig, image, text, type ValuesOf } from '../_kit/types';

/* Defaults: the closing slide of kudos.mp4 (39.44 – 44 s). */
export const config = defineConfig({
  headline: text('Tiêu đề (mỗi dòng 1 hàng · *…* = hàng hồng · […] = chip)', 'Top các\nnhân viên xuất sắc\nsẽ được vinh danh tại\n*Bảng Vàng Kudos lầu 6*', true),
  sub: text('Dòng phụ', 'Nhớ check in với bảng tên\ncủa mình nhé.', true),
  photo: image('Ảnh trong card (902×958, cắt theo card)', 'momo/kudos/photo.webp'),
  cardColor: color('Màu card (dưới ảnh / khi không có ảnh)', '#EA3C95'),
  dur: text('Thời lượng (giây)', '4.56'),
});

export type Values = ValuesOf<typeof config>;
