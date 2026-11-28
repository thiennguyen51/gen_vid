/* Scenarios of "Ask AI": a scenario is a way to tell a story — a chain of beats, in order. Each beat says what it has
   to do in the clip (`goal`, read by the model) and which scenes of src/scenes can play it (`templates`: any frame's;
   the ones of the clip's frame are offered, the first is the default). The model gets only the scenarios of the clip's
   purpose (scenariosFor: Product feature has 2, the others 1; a 6 s clip gets the bumper), picks the one that fits the
   user's description, and for each beat picks one of its scenes and writes that scene's inputs.

   To add a scenario: add an entry here. To let another scene play a beat: add its id to the beat's `templates` (the
   scene needs an `ai` line in its index.ts). Nothing else changes — the prompt is built from this list. */

export type Beat = {
  id: string;
  name: string;
  /** what the beat does in the story, and how to fill its scene (Vietnamese — sent to the model) */
  goal: string;
  /** scenes that can play the beat, best first (ids of src/scenes — the ones of the clip's frame are used) */
  templates: string[];
  /** what its picture should show when the model names none (looked up in the Library) */
  picture?: string;
  /** 'steps': one scene per step of a how-to (the cut clips / screenshots go there) · a number: up to that many scenes */
  repeat?: 'steps' | number;
  /** the story still works without it */
  optional?: boolean;
};
/** what the clip is for — chosen in the form; it picks the scenarios the model may use */
export type Purpose = 'promo' | 'guide' | 'feature';
export const PURPOSES: { id: Purpose; label: string }[] = [
  { id: 'promo', label: 'Promotion' }, { id: 'guide', label: 'HDSD' }, { id: 'feature', label: 'Product feature' },
];
/** a clip this short is a bumper whatever its purpose */
export const BUMPER_MAX = 6;
export type Scenario = {
  id: string; name: string;
  /** when this scenario fits (Vietnamese — sent to the model) */
  when: string;
  /** the purposes it is offered for (none: picked by length only) */
  purposes: Purpose[];
  beats: Beat[];
  /** no End logo added */
  noEnd?: boolean;
};

const END: Beat = { id: 'end', name: 'Kết', goal: 'Kết clip bằng logo MoMo.', templates: ['end', 'end-doc', 'logo-end-doc'] };

export const SCENARIOS: Scenario[] = [
  {
    id: 'problem-solving', name: 'Vấn đề → Giải pháp', purposes: ['feature'],
    when: 'Người dùng đang gặp một vấn đề, nỗi lo hoặc sự bất tiện, và một sản phẩm / tính năng MoMo giải quyết nó. Dùng khi mô tả nói về "khó", "lo", "mất thời gian", "không biết làm sao", hoặc muốn thuyết phục bằng tình huống đời thường.',
    beats: [
      { id: 'problem', name: 'Vấn đề', picture: 'người bối rối lo lắng',
        goal: 'Mở đầu LUÔN là một vấn đề chưa được giải quyết: viết thành câu hỏi hoặc tình huống của chính người dùng (ví dụ "Cuối tháng lại quên đóng tiền điện?"). Chưa nhắc tới sản phẩm. Hình: người đang bối rối, gãi đầu, lo lắng.',
        templates: ['howto-cover', 'bachkhoa-cover', 'banner-finhub', 'banner-a30', 'banner-doc'] },
      { id: 'product', name: 'Sản phẩm xuất hiện',
        goal: 'Sản phẩm / tính năng MoMo xuất hiện như lời giải, trên màn hình điện thoại: tên sản phẩm + một câu nó làm được gì. Nếu dùng template "step" thì ô "label" ghi tên sản phẩm (không ghi "Bước 1"). Hình trong điện thoại là ảnh màn hình người dùng tải lên.',
        // 16:9: the phone scene only (with no screenshot yet it shows the phone on a placeholder screen, to be replaced)
        templates: ['step', 'story-chip-doc', 'clip-doc'], repeat: 2 },
      { id: 'resolve', name: 'Đã giải quyết + CTA',
        goal: 'Vấn đề đã được giải quyết: tóm lại lợi ích trong 1–2 dòng, kèm hình và lời kêu gọi hành động rõ ràng trên nút (ví dụ "Mở MoMo").',
        templates: ['callout-ngang', 'ai-endcard-ngang', 'story-chip-doc'] },
      END,
    ],
  },
  {
    id: 'tutorial', name: 'Hướng dẫn từng bước', purposes: ['guide'],
    when: 'Mô tả là hướng dẫn cách làm một việc trong app MoMo, có các thao tác theo thứ tự (chọn, nhập, bấm…), hoặc có video quay màn hình các thao tác.',
    beats: [
      { id: 'cover', name: 'Mở đầu', goal: 'Tên việc cần làm + dịch vụ: chip là tên dịch vụ, tiêu đề nói làm được gì.',
        templates: ['cover-icon3d', 'cover-mv', 'banner-a30', 'banner-doc'] },
      { id: 'steps', name: 'Các bước', repeat: 'steps',
        goal: 'Mỗi thao tác một cảnh, đúng thứ tự: headline bắt đầu bằng động từ, tên nút / mục cần bấm đặt trong dấu ngoặc kép thẳng (ví dụ: Chọn "Hoá đơn").',
        templates: ['step', 'clip', 'clip-doc'] },
      { id: 'note', name: 'Lưu ý / lợi ích', optional: true,
        goal: 'Chỉ khi mô tả nhấn mạnh một lợi ích, lưu ý hoặc tính năng đi kèm: nêu nó trong một cảnh.',
        templates: ['notice-ngang', 'callout-ngang', 'story-chip-doc'] },
      END,
    ],
  },
  {
    id: 'feature-intro', name: 'Giới thiệu tính năng', purposes: ['feature'],
    when: 'Mô tả giới thiệu một dịch vụ / tính năng: nó là gì, có lợi ích gì — không phải từng bước thao tác, không xoay quanh một vấn đề của người dùng.',
    beats: [
      { id: 'open', name: 'Mở đầu', goal: 'Tên tính năng + một câu nó là gì.',
        templates: ['cover-mv', 'banner-ngang', 'bachkhoa-cover', 'banner-doc', 'banner-finhub'] },
      { id: 'benefits', name: 'Lợi ích', repeat: 3,
        goal: 'Các lợi ích / điểm chính có trong mô tả: gom vào một cảnh dạng gạch đầu dòng, hoặc mỗi ý một cảnh. Không thêm lợi ích mà mô tả không nói.',
        templates: ['notice-ngang', 'notif-caption-ngang', 'story-chip-doc', 'notif-stack-doc'] },
      { id: 'demo', name: 'Xem trong app', optional: true,
        goal: 'Chỉ khi có video quay màn hình hoặc ảnh màn hình: cho thấy tính năng trong app.',
        templates: ['step', 'clip', 'clip-doc'], repeat: 2 },
      { id: 'cta', name: 'Kêu gọi', goal: 'Một câu chốt + lời kêu gọi hành động trên nút.',
        templates: ['callout-ngang', 'ai-endcard-ngang', 'story-chip-doc'] },
      END,
    ],
  },
  {
    id: 'announcement', name: 'Khuyến mãi / Thông báo', purposes: ['promo'],
    when: 'Mô tả là một ưu đãi, chương trình khuyến mãi, hoặc một thông báo / thay đổi cần người dùng biết: có nội dung chính, điều kiện hoặc thời hạn.',
    beats: [
      { id: 'headline', name: 'Tin chính', goal: 'Tin chính trong tiêu đề: ưu đãi gì / thông báo gì; phần quan trọng nhất làm chip.',
        templates: ['banner-ngang', 'cover-mv', 'banner-doc', 'banner-a30'] },
      { id: 'details', name: 'Chi tiết', goal: 'Điều kiện, thời hạn, cách nhận — chỉ những gì mô tả có nói, dạng gạch đầu dòng.',
        templates: ['notice-ngang', 'story-chip-doc'], repeat: 2 },
      { id: 'cta', name: 'Kêu gọi', goal: 'Lời kêu gọi hành động trên nút.',
        templates: ['callout-ngang', 'ai-endcard-ngang', 'story-chip-doc'], optional: true },
      END,
    ],
  },
  {
    id: 'bumper', name: 'Bumper 6 giây', purposes: [], noEnd: true,
    when: 'Clip rất ngắn (6 giây): một thông điệp duy nhất, chữ + hình.',
    beats: [
      { id: 'open', name: 'Mở màn', goal: 'Một thông điệp chính thật ngắn: tên sản phẩm / ưu đãi + một câu. Có hình.',
        templates: ['cover-mv', 'banner-ngang', 'cover-icon3d', 'banner-doc', 'banner-a30', 'banner-finhub'] },
      { id: 'close', name: 'Kết', optional: true,
        goal: 'Chỉ khi mô tả có một câu chốt / lời kêu gọi: chữ + hình chốt thông điệp. Không lặp lại cảnh mở màn.',
        // no End-kind card here (ai-endcard-ngang): a bumper has no End logo
        templates: ['callout-ngang', 'story-chip-doc'] },
    ],
  },
];

/** the scenarios the model may choose from: the bumper for a 6 s clip, else the ones of the purpose */
export const scenariosFor = (purpose: Purpose, duration: number) =>
  duration <= BUMPER_MAX ? SCENARIOS.filter(s => s.id === 'bumper') : SCENARIOS.filter(s => s.purposes.includes(purpose));
