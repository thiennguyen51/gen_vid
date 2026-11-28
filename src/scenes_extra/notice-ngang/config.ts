import { color, defineConfig, image, text, video, type ValuesOf } from '../../scenes/_kit/types';
import { bgField } from '../../scenes/_banner/config';

/* Notice inputs. Title: one row per line (accent colour). Bullets: one paragraph per line, **…** = bold; paragraphs
   wrap to the text column by themselves. Illustration: cover-fitted in the panel; a video, when given, plays there
   instead (from 0 s, same entrance). Defaults reproduce pccc.mp4. */
export const config = defineConfig({
  kicker: text('Tiêu đề nhỏ (đen)', 'Tiêu đề nhỏ', false, { maxChars: 24 }),
  title: text('Tiêu đề (mỗi dòng 1 hàng, màu nhấn)', 'Tiêu đề dòng 1\nTiêu đề dòng 2', true, { maxChars: 22, maxLines: 3 }),
  bullets: text('Các ý (mỗi dòng 1 ý, chữ đậm trong **…**)',
    '**Chữ đậm** ở đầu ý thứ nhất, sau đó là chữ thường của ý này.\n' +
    'Ý thứ hai có **chữ đậm** ở giữa câu và chữ thường ở cuối.', true, { maxChars: 120, maxLines: 3 }),
  art: image('Minh hoạ (khung bên phải)', '/momo/placeholder/illustration.svg'),
  artVideo: video('Video minh hoạ (phát trong khung thay ảnh)'),
  accent: color('Màu nhấn (tiêu đề, chấm đầu dòng)', '#EA3C95'),
  bg: bgField('Màu nền', '#FEF9D9'),
});

export type Values = ValuesOf<typeof config>;
