import { color, defineConfig, text, type ValuesOf } from '../_kit/types';

export const config = defineConfig({
  title: text('Tiêu đề (mỗi dòng 1 hàng; chữ viết tay màu hồng trong *…*)', 'Hủy đăng ký\n*không lo* mất quyền lợi dùng thử', true),
  sub: text('Dòng phụ (chữ đậm trong **…**)', 'Bách khoa Toàn Thư **Xài App Thời Nay** (Tập 1)'),
  accent: color('Màu hồng (chữ viết tay, chữ mới hiện)', '#EA3C95'),
});
export type Values = ValuesOf<typeof config>;
