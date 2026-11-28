import { defineConfig, image, text, type ValuesOf } from '../_kit/types';

/* Question slide (headline, *…* = handwritten green words) then the chip slide; empty chip + description = question only. */
export const config = defineConfig({
  headline: text('Câu hỏi (mỗi dòng 1 hàng, chữ viết tay trong *…*)', 'Bạn có\n*đề xuất hay*\ngiúp MoMo\nhoàn thiện hơn?', true),
  visual0: image('Minh hoạ lúc đầu (đổi sang minh hoạ câu hỏi ở 2 s; trống = không đổi)', 'momo/howto/ask0.webp'),
  visual: image('Minh hoạ câu hỏi', 'momo/howto/ask.webp'),
  chip: text('Chip tiêu đề (trống cả chip và mô tả = chỉ có câu hỏi)', 'Gửi góp ý ngay'),
  desc: text('Mô tả dưới chip (mỗi dòng 1 hàng)', 'Cho mọi dịch vụ và\ntrải nghiệm trên MoMo', true),
  visual2: image('Minh hoạ cạnh chip', 'momo/howto/send.webp'),
});
export type Values = ValuesOf<typeof config>;
export const IMAGE_FIELDS: (keyof Values)[] = ['visual0', 'visual', 'visual2'];
