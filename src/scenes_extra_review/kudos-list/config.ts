import { color, defineConfig, text, type ValuesOf } from '../_kit/types';

/* Defaults: "Top 10 Nhân viên xuất sắc của Quý 4" of kudos.mp4 (12.96 – 20.72 s).
   Other lists of the clip: "Nhân viên tiếp theo / của Quý 4 ( hạng 11-20)" 3.000.000 (20.72 – 30.0, card "phải", pages 5 + 6),
   "của năm 2025" 10.000.000 (30.0 – 39.24, card #EA3C95, names #FFFFFF). */
const NAMES = [
  'NGUYỄN THỊ HÀ MY|my.nguyen2', 'NGUYỄN PHAN ĐỨC TÀI|tai.nguyen5', 'VÕ THANH TÀI|tai.vo', 'ĐỖ THỊ THANH LOAN|loan.do', 'ĐỖ THỊ QUỲNH NHƯ|nhu.do1',
  'VÕ THỊ ANH THƯ|thu.vo', 'LƯU THỊ HỒNG NGỌC|ngoc.luu', 'TRẦN PHẠM KIM THỦY|thuy.tran4', 'CHẾ GIA HUY|huy.che', 'LÊ THỊ DIỄM HƯƠNG|huong.le1',
].join('\n');

export const config = defineConfig({
  title: text('Dòng lớn (hồng)', 'Top 10'),
  headline: text('Tiêu đề (mỗi dòng 1 hàng · *…* = hồng)', 'Nhân viên xuất sắc\ncủa Quý 4', true),
  sub: text('Dòng phụ (tiền thưởng…)', '5.000.000 VNĐ/người', true),
  names: text('Danh sách — mỗi dòng "TÊN|username", dòng "---" = sang trang', NAMES, true),
  perPage: text('Số người mỗi trang (khi không có "---")', '5'),
  pageDur: text('Thời gian mỗi trang (giây)', '3.6'),
  entry: text('Card vào: "lên" (mọc từ dưới) / "phải" (từ mép phải)', 'lên'),
  cardColor: color('Màu card', '#FAD2E5'),
  nameColor: color('Màu chữ trên card', '#000000'),
});

export type Values = ValuesOf<typeof config>;
