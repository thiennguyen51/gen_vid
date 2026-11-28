import { color, defineConfig, image, text, type ValuesOf } from '../_kit/types';

/* Question-intro card (techday ad 42, 0 – 3.08 s). One row per line (max 4): "…" = chip (first row is typed),
   _…_ = handwritten word (Momo Signature, pink). */
export const config = defineConfig({
  headline: text('Câu hỏi (mỗi dòng 1 hàng; "…" = chip, _…_ = chữ viết tay)', '"Bạn có biết"\nCó thể _linh hoạt_\nchọn nguồn tiền chi tiêu\ntrên MoMo?', true),
  camp: image('Logo chiến dịch (góc trên trái)', 'momo/perfseq/dtm_logo.webp'),
  fill: image('Màu card (ảnh gradient, kéo giãn theo card)', 'momo/perfseq/card_pink.png'),
  logo: image('Logo góc dưới', 'momo/logo.png'),
  ink: color('Màu chữ', '#000000'),
  chip: color('Màu chip', '#DE3F92'),
});
export type Values = ValuesOf<typeof config>;
