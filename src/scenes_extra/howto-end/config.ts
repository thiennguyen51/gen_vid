import { defineConfig, image, text, type ValuesOf } from '../_kit/types';

/* Closing: paper-plane transition in the full-width panel, a wide picture, then two headline slides
   (*…* = handwritten green words). */
export const config = defineConfig({
  envelope: image('Phong bì (bật ra giữa khung, đáp lên máy bay giấy)', 'momo/howto/envelope.webp'),
  plane: image('Máy bay giấy', 'momo/howto/plane.webp'),
  team: image('Minh hoạ toàn khung', 'momo/howto/team.webp'),
  headline1: text('Headline 1 (mỗi dòng 1 hàng, chữ viết tay trong *…*)', 'MoMo *lắng nghe*\nmọi góp ý từ bạn', true),
  sub1: text('Dòng phụ 1', 'Để cải tiến hơn mỗi ngày'),
  visual1: image('Minh hoạ 1', 'momo/howto/listen.webp'),
  headline2: text('Headline 2 (mỗi dòng 1 hàng, chữ viết tay trong *…*)', '*Ý tưởng hay*\nMoMo tặng\nquà ngay', true),
  sub2: text('Dòng phụ 2', ''),
  visual2: image('Minh hoạ 2', 'momo/howto/gift.webp'),
});
export type Values = ValuesOf<typeof config>;
export const IMAGE_FIELDS: (keyof Values)[] = ['envelope', 'plane', 'team', 'visual1', 'visual2'];
