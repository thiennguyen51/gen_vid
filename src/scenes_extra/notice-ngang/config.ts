import { color, defineConfig, image, text, video, type ValuesOf } from '../_kit/types';

/* Notice inputs. Title: one row per line (accent colour). Bullets: one paragraph per line, **…** = bold; paragraphs
   wrap to the text column by themselves. Illustration: cover-fitted in the panel; a video, when given, plays there
   instead (from 0 s, same entrance). Defaults reproduce pccc.mp4. */
export const config = defineConfig({
  kicker: text('Tiêu đề nhỏ (đen)', 'Thông báo'),
  title: text('Tiêu đề (mỗi dòng 1 hàng, màu nhấn)', 'Lịch diễn tập\nPhòng cháy chữa cháy', true),
  bullets: text('Các ý (mỗi dòng 1 ý, chữ đậm trong **…**)',
    '**Thứ 6, ngày 06/11/2026**, MoMo sẽ diễn tập Phòng cháy chữa cháy tại **Tòa nhà Phú Mỹ Hưng.**\n' +
    'MoMoers **bắt buộc tham gia** và tuân thủ hướng dẫn Loa phát thanh của tòa nhà & Đội PCCC trong suốt buổi diễn tập.', true),
  art: image('Minh hoạ (khung bên phải)', 'momo/notice/pccc_art.webp'),
  artVideo: video('Video minh hoạ (phát trong khung thay ảnh)'),
  accent: color('Màu nhấn (tiêu đề, chấm đầu dòng)', '#EA3C95'),
  bg: color('Màu nền', '#FEF9D9'),
});

export type Values = ValuesOf<typeof config>;
