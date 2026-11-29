/* Scenarios ("đường dây" / presets): a scenario is a way to tell a story — a chain of beats, in order. Each beat says
   what it has to do in the clip (`goal`, read by the model) and which scenes of src/scenes can play it (`templates`: any
   frame's; the ones of the clip's frame are offered, the first is the default). A scenario is usable in a frame when
   every beat that is not optional has a template of exactly that size; it is offered only when usable in EVERY frame
   the user chose (the gallery locks it otherwise, saying which frame is missing). The clip is built in the main frame;
   Render plays each block in the other frames as its family's version there (src/scenes/_kit/families.ts), else the
   beat's first template there. Each scenario belongs to one purpose
   group (the "Mục đích" of the form) and is shown as a card of the preset gallery (name + `blurb` + its chain).
   Two ways to build (form "Cách dựng"):
     AI      the model gets the scenarios of the purpose (scenariosFor; a 6 s clip gets the bumper), picks the one that
             fits the description, and for each beat picks one of its scenes and writes that scene's inputs
     preset  the user picks one scenario in the gallery; the model gets only that one and writes its scenes

   To add a scenario: add an entry here. To let another scene play a beat: add its id to the beat's `templates` (the
   scene needs an `ai` line in its index.ts). Nothing else changes — the prompt and the gallery are built from this list. */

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
  /** one Clip block playing the whole recording, from its first cut to its last (not one per cut) */
  whole?: boolean;
};
/** what the clip is for — chosen in the form; each scenario belongs to one group */
export type Purpose = 'guide' | 'ads' | 'product' | 'internal';
export const PURPOSES: { id: Purpose; label: string }[] = [
  { id: 'guide', label: 'Hướng dẫn sử dụng' }, { id: 'ads', label: 'Ads Promotion' },
  { id: 'product', label: 'Product Information' }, { id: 'internal', label: 'Internal Comms' },
];
export const purposeLabel = (p: Purpose | '') => PURPOSES.find(x => x.id === p)?.label ?? '';
/** a clip this short is a bumper whatever its purpose */
export const BUMPER_MAX = 6;
export type Scenario = {
  id: string; name: string;
  /** one line on its gallery card (Vietnamese) */
  blurb: string;
  /** when this scenario fits (Vietnamese — sent to the model) */
  when: string;
  /** its purpose group */
  purposes: Purpose[];
  beats: Beat[];
  /** no End logo added */
  noEnd?: boolean;
  /** only with a screen recording: AI mode does not offer it without one (a preset keeps its empty Clip block) */
  needsVideo?: boolean;
};

const END: Beat = { id: 'end', name: 'Kết', goal: 'Kết clip bằng logo MoMo.', templates: ['end', 'end-doc', 'logo-end-doc'] };
/** an internal clip's opening: a cover with a big picture, or a banner */
const INTERNAL_COVER = ['cover-mv', 'banner-ngang', 'banner-doc', 'banner-vuong'];
/** a call to action over a picture: the callout card (Ngang / Dọc), the end card, a story line */
const CTA = ['callout-ngang', 'callout-doc', 'ai-endcard-ngang', 'story-chip-doc'];

export const SCENARIOS: Scenario[] = [
  /* ---------- Hướng dẫn sử dụng ---------- */
  {
    id: 'tutorial', name: 'Từng bước', purposes: ['guide'],
    blurb: 'Bìa → mỗi thao tác một cảnh điện thoại có chỗ bấm → lưu ý',
    when: 'Mô tả là hướng dẫn cách làm một việc trong app MoMo, có các thao tác theo thứ tự (chọn, nhập, bấm…), hoặc có video quay màn hình các thao tác.',
    beats: [
      { id: 'cover', name: 'Bìa', goal: 'Tên việc cần làm + dịch vụ: chip là tên dịch vụ, tiêu đề nói làm được gì.',
        templates: ['cover-icon3d', 'cover-mv', 'banner-a30', 'banner-doc'] },
      { id: 'steps', name: 'Các bước', repeat: 'steps',
        goal: 'Mỗi thao tác một cảnh, đúng thứ tự: headline bắt đầu bằng động từ, tên nút / mục cần bấm đặt trong dấu ngoặc kép thẳng (ví dụ: Chọn "Hoá đơn").',
        templates: ['step', 'clip', 'clip-doc'] },
      { id: 'note', name: 'Lưu ý', optional: true,
        goal: 'Chỉ khi mô tả nhấn mạnh một lợi ích, lưu ý hoặc tính năng đi kèm: nêu nó trong một cảnh.',
        templates: ['notice-ngang', 'callout-ngang', 'callout-doc', 'story-chip-doc'] },
      END,
    ],
  },
  {
    id: 'clip-steps', name: 'Quay màn hình từng đoạn', purposes: ['guide'], needsVideo: true,
    blurb: 'Mỗi đoạn video quay màn hình chiếu toàn khung, không chữ',
    when: 'CHỈ khi có video quay màn hình ("steps_count" có số): mỗi đoạn quay màn hình là một cảnh toàn khung, không cần chữ giải thích — hợp với thao tác ngắn, tự hiểu khi xem.',
    beats: [
      { id: 'steps', name: 'Các đoạn', repeat: 'steps',
        goal: 'Mỗi đoạn quay màn hình một cảnh, đúng thứ tự, phát toàn khung. Template không có chữ: không cần viết inputs.',
        templates: ['clip', 'clip-doc'] },
      END,
    ],
  },
  {
    id: 'banner-demo', name: 'Banner + video demo', purposes: ['guide'], needsVideo: true,
    blurb: 'Banner mở đầu rồi phát cả video quay màn hình một mạch',
    when: 'CHỈ khi có video quay màn hình: một banner giới thiệu việc cần làm, rồi phát liền cả video thao tác (không chia bước) — hợp với thao tác liền mạch, ít bước.',
    beats: [
      { id: 'banner', name: 'Banner', goal: 'Tên việc cần làm + dịch vụ trên banner: chip là tên dịch vụ, tiêu đề nói làm được gì, ảnh chính về dịch vụ.',
        templates: ['banner-ngang', 'banner-doc', 'banner-vuong'] },
      { id: 'demo', name: 'Video demo', whole: true,
        goal: 'Cả video quay màn hình phát liền một mạch, toàn khung, từ đoạn đầu tới đoạn cuối. Một cảnh duy nhất, không có chữ: không cần viết inputs.',
        templates: ['clip', 'clip-doc'] },
      END,
    ],
  },

  /* ---------- Ads Promotion ---------- */
  {
    id: 'announcement', name: 'Khuyến mãi', purposes: ['ads'],
    blurb: 'Ưu đãi trên banner → điều kiện, thời hạn → kêu gọi',
    when: 'Mô tả là một ưu đãi, chương trình khuyến mãi, hoặc một thông báo / thay đổi cần người dùng biết: có nội dung chính, điều kiện hoặc thời hạn.',
    beats: [
      { id: 'headline', name: 'Tin chính', goal: 'Tin chính trong tiêu đề: ưu đãi gì / thông báo gì; phần quan trọng nhất làm chip.',
        templates: ['banner-ngang', 'cover-mv', 'banner-doc', 'banner-a30', 'banner-vuong'] },
      { id: 'details', name: 'Chi tiết', goal: 'Điều kiện, thời hạn, cách nhận — chỉ những gì mô tả có nói, dạng gạch đầu dòng.',
        templates: ['notice-ngang', 'story-chip-doc'], repeat: 2 },
      { id: 'cta', name: 'Kêu gọi', goal: 'Lời kêu gọi hành động trên nút.',
        templates: CTA, optional: true },
      END,
    ],
  },
  {
    id: 'bumper', name: 'Bumper 6s', purposes: ['ads'], noEnd: true,
    blurb: 'Một thông điệp + hình, có thể thêm cảnh chốt — không logo cuối',
    when: 'Clip rất ngắn (6 giây): một thông điệp duy nhất, chữ + hình.',
    beats: [
      { id: 'open', name: 'Mở màn', goal: 'Một thông điệp chính thật ngắn: tên sản phẩm / ưu đãi + một câu. Có hình.',
        templates: ['cover-mv', 'banner-ngang', 'cover-icon3d', 'banner-doc', 'banner-a30', 'banner-finhub', 'banner-vuong', 'perf-vuong'] },
      { id: 'close', name: 'Chốt', optional: true,
        goal: 'Chỉ khi mô tả có một câu chốt / lời kêu gọi: chữ + hình chốt thông điệp. Không lặp lại cảnh mở màn.',
        // no End-kind card here (ai-endcard-ngang): a bumper has no End logo
        templates: ['callout-ngang', 'callout-doc', 'story-chip-doc'] },
    ],
  },
  {
    id: 'perf', name: 'Perf quảng cáo', purposes: ['ads'],
    blurb: 'Banner hiệu suất: tiêu đề + ưu đãi + nút CTA → logo',
    when: 'Quảng cáo hiệu suất (performance) gọn trong một màn: một ưu đãi / lợi ích chính, vài điều kiện ngắn và một lời kêu gọi bấm (nút CTA) — hợp khi cần xuất nhiều kích thước (ngang, dọc, vuông).',
    beats: [
      { id: 'perf', name: 'Perf',
        goal: 'Headline 2–3 dòng nói ưu đãi / lợi ích chính, phần quan trọng nhất đặt trong "…" thành chip; subline 1–2 dòng nói điều kiện / thời hạn có trong mô tả; nút CTA là lời kêu gọi ngắn (ví dụ "NHẬN NGAY"); huy hiệu là tên dịch vụ. Key visual về sản phẩm / ưu đãi.',
        templates: ['perf-ngang', 'perf-doc', 'perf-vuong'] },
      { id: 'end', name: 'Kết',
        goal: 'Kết clip bằng logo MoMo. Ở khung vuông là thẻ QR: tiêu đề 1–2 dòng mời quét mã / mở app (phần chính trong "…" thành chip) + nút CTA ngắn.',
        templates: ['end', 'end-doc', 'perfseq-qr-vuong'] },
    ],
  },
  {
    id: 'perf-vietlott', name: 'Perf Vietlott / QR', purposes: ['ads'], noEnd: true,
    blurb: 'Câu hỏi mở đầu → bảng jackpot Vietlott → thẻ QR kêu gọi (chỉ khung vuông)',
    when: 'CHỈ cho quảng cáo Vietlott / xổ số mua trên MoMo, khung vuông: mở bằng một câu hỏi gợi tò mò, rồi bảng jackpot với số tiền chạy, kết bằng thẻ QR + nút mua.',
    beats: [
      { id: 'question', name: 'Câu hỏi mở đầu',
        goal: 'Một câu hỏi gợi tò mò 2–4 dòng ngắn: dòng đầu là chip trong "…" (ví dụ "Bạn có biết"), một từ nhấn viết tay trong _…_.',
        templates: ['perfseq-intro-vuong'] },
      { id: 'jackpot', name: 'Jackpot',
        goal: 'Tiêu đề 1–2 dòng IN HOA, từ nhấn trong "…"; dòng phụ một câu; nhãn bảng ngắn; số jackpot chạy từ → đến (chỉ số có trong mô tả) + đơn vị (ví dụ "TỶ"); nút CTA ngắn (ví dụ "MUA NGAY").',
        templates: ['perf-vietlott-vuong'] },
      { id: 'qr', name: 'Thẻ QR',
        goal: 'Lời mời quét mã / mua ngay trên MoMo: tiêu đề 1–2 dòng, phần chính trong "…" thành chip, nút CTA ngắn.',
        templates: ['perfseq-qr-vuong'] },
    ],
  },

  /* ---------- Product Information ---------- */
  {
    id: 'feature-intro', name: 'Giới thiệu tính năng', purposes: ['product'],
    blurb: 'Tên tính năng → các lợi ích → xem trong app → kêu gọi',
    when: 'Mô tả giới thiệu một dịch vụ / tính năng: nó là gì, có lợi ích gì — không phải từng bước thao tác, không xoay quanh một vấn đề của người dùng.',
    beats: [
      { id: 'open', name: 'Mở đầu', goal: 'Tên tính năng + một câu nó là gì.',
        templates: ['cover-mv', 'banner-ngang', 'bachkhoa-cover', 'banner-doc', 'banner-finhub', 'banner-vuong'] },
      { id: 'benefits', name: 'Lợi ích', repeat: 3,
        goal: 'Các lợi ích / điểm chính có trong mô tả: gom vào một cảnh dạng gạch đầu dòng, hoặc mỗi ý một cảnh. Không thêm lợi ích mà mô tả không nói.',
        templates: ['notice-ngang', 'notif-caption-ngang', 'story-chip-doc', 'notif-stack-doc'] },
      { id: 'demo', name: 'Xem trong app', optional: true,
        goal: 'Chỉ khi có video quay màn hình hoặc ảnh màn hình: cho thấy tính năng trong app.',
        templates: ['step', 'clip', 'clip-doc'], repeat: 2 },
      { id: 'cta', name: 'Kêu gọi', goal: 'Một câu chốt + lời kêu gọi hành động trên nút.',
        templates: CTA },
      END,
    ],
  },
  {
    id: 'problem-solving', name: 'Vấn đề → Giải pháp', purposes: ['product'],
    blurb: 'Nỗi lo của người dùng → sản phẩm giải quyết → lợi ích + CTA',
    when: 'Người dùng đang gặp một vấn đề, nỗi lo hoặc sự bất tiện, và một sản phẩm / tính năng MoMo giải quyết nó. Dùng khi mô tả nói về "khó", "lo", "mất thời gian", "không biết làm sao", hoặc muốn thuyết phục bằng tình huống đời thường.',
    beats: [
      { id: 'problem', name: 'Vấn đề', picture: 'người bối rối lo lắng',
        goal: 'Mở đầu LUÔN là một vấn đề chưa được giải quyết: viết thành câu hỏi hoặc tình huống của chính người dùng (ví dụ "Cuối tháng lại quên đóng tiền điện?"). Chưa nhắc tới sản phẩm. Hình: người đang bối rối, gãi đầu, lo lắng.',
        templates: ['howto-cover', 'bachkhoa-cover', 'banner-finhub', 'banner-a30', 'banner-doc'] },
      { id: 'product', name: 'Sản phẩm',
        goal: 'Sản phẩm / tính năng MoMo xuất hiện như lời giải, trên màn hình điện thoại: tên sản phẩm + một câu nó làm được gì. Nếu dùng template "step" thì ô "label" ghi tên sản phẩm (không ghi "Bước 1"). Hình trong điện thoại là ảnh màn hình người dùng tải lên.',
        // 16:9: the phone scene only (with no screenshot yet it shows the phone on a placeholder screen, to be replaced)
        templates: ['step', 'story-chip-doc', 'clip-doc'], repeat: 2 },
      { id: 'resolve', name: 'Giải quyết + CTA',
        goal: 'Vấn đề đã được giải quyết: tóm lại lợi ích trong 1–2 dòng, kèm hình và lời kêu gọi hành động rõ ràng trên nút (ví dụ "Mở MoMo").',
        templates: CTA },
      END,
    ],
  },

  /* ---------- Internal Comms ---------- */
  {
    id: 'kudos', name: 'Kudos / vinh danh', purposes: ['internal'],
    blurb: 'Bìa vinh danh → con số nổi bật → danh sách → ảnh người / nhóm được ghi nhận',
    when: 'Ghi nhận, vinh danh, cảm ơn một người / một nhóm trong MoMo (Kudos): thành tích, con số, đóng góp nổi bật.',
    beats: [
      { id: 'cover', name: 'Bìa', goal: 'Tên chương trình / dịp vinh danh + người hoặc nhóm được ghi nhận. Ảnh chính: ăn mừng, cúp, tràng pháo tay.',
        templates: INTERNAL_COVER, picture: 'ăn mừng thành công' },
      { id: 'stat', name: 'Kudos số liệu', goal: 'Thành tích nổi bật nhất trong mô tả: một con số hoặc một ý ngắn, chữ lớn. Chỉ dùng số liệu có trong mô tả.',
        templates: ['kudos-stat'] },
      { id: 'list', name: 'Kudos danh sách', optional: true,
        goal: 'Chỉ khi mô tả có tên những người / nhóm được vinh danh: dòng lớn là hạng mục (ví dụ "Top 10"), tiêu đề + dòng phụ (giải thưởng), danh sách mỗi dòng "TÊN|username" — chỉ tên có trong mô tả.',
        templates: ['kudos-list'] },
      { id: 'photo', name: 'Kudos ảnh', goal: 'Lời cảm ơn / ghi nhận tóm tắt, kèm ảnh người hoặc nhóm được vinh danh (nếu người dùng có hình).',
        templates: ['kudos-photo'] },
      END,
    ],
  },
  {
    id: 'internal-notice', name: 'Thông báo nội bộ', purposes: ['internal'],
    blurb: 'Bìa thông báo → các ý chính, mỗi ý một cảnh',
    when: 'Thông báo cho nhân viên MoMo: chính sách, sự kiện, thay đổi, lịch, quy trình — có nội dung chính và vài ý chi tiết.',
    beats: [
      { id: 'cover', name: 'Bìa', goal: 'Tiêu đề thông báo: chuyện gì, cho ai; chip là chủ đề (ví dụ "Thông báo", "Sự kiện").',
        templates: INTERNAL_COVER },
      { id: 'points', name: 'Thông báo', repeat: 2,
        goal: 'Các ý chính của thông báo: thời gian, đối tượng, việc cần làm — chỉ những gì mô tả có nói, dạng gạch đầu dòng hoặc mỗi ý một cảnh.',
        templates: ['notice-ngang', 'story-chip-doc'] },
      END,
    ],
  },
  {
    id: 'survey', name: 'Góp ý / khảo sát', purposes: ['internal'],
    blurb: 'Câu hỏi mở đầu → điều cần góp ý → lời mời gửi góp ý',
    when: 'Xin ý kiến, góp ý, mời tham gia khảo sát / bình chọn: mở bằng một câu hỏi, nói cần góp ý về điều gì, kết bằng lời mời gửi góp ý.',
    beats: [
      { id: 'question', name: 'Câu hỏi', goal: 'Mở bằng một câu hỏi gợi tò mò về chủ đề cần góp ý (ví dụ "Bạn muốn MoMo cải thiện điều gì?"), chip là tên chương trình.',
        templates: ['howto-cover'] },
      { id: 'content', name: 'Nội dung', goal: 'Cần góp ý về điều gì, góp ý ở đâu, hạn chót, quà (nếu mô tả có nói).',
        templates: ['notice-ngang', 'callout-ngang', 'callout-doc', 'story-chip-doc'] },
      { id: 'thanks', name: 'Kết góp ý', goal: 'Lời mời gửi góp ý / cảm ơn trong 2 headline ngắn.',
        templates: ['howto-end'] },
    ],
  },
  {
    id: 'bachkhoa', name: 'Bách khoa', purposes: ['internal'],
    blurb: 'Bìa "mẹo / giải thích" có chữ viết tay → giải thích → điện thoại kết',
    when: 'Giải thích một khái niệm, một mẹo dùng app, hoặc kiến thức nội bộ ("Bách khoa MoMo"): mở bằng tiêu đề gợi tò mò, rồi giải thích ngắn gọn.',
    beats: [
      { id: 'cover', name: 'Bìa', goal: 'Tiêu đề 2–3 dòng nêu điều sẽ giải thích, một cụm chữ nhấn viết tay; dòng phụ nói ngắn lợi ích.',
        templates: ['bachkhoa-cover'] },
      { id: 'explain', name: 'Giải thích', goal: 'Giải thích ngắn: các ý chính / con số có trong mô tả.',
        templates: ['bachkhoa-callout', 'notice-ngang', 'kudos-stat', 'story-chip-doc'] },
      { id: 'close', name: 'Kết', goal: 'Tiêu đề chốt lại tính năng / điều vừa giải thích, kèm màn hình điện thoại.',
        templates: ['bachkhoa-end'] },
    ],
  },
];

export const scenarioById = (id: string) => SCENARIOS.find(s => s.id === id);
/** the scenarios the AI may choose from: the bumper for a 6 s clip, else the ones of the purpose */
export const scenariosFor = (purpose: Purpose, duration: number) =>
  duration <= BUMPER_MAX ? SCENARIOS.filter(s => s.id === 'bumper') : SCENARIOS.filter(s => s.id !== 'bumper' && s.purposes.includes(purpose));
/** a preset that may stay chosen for this purpose (the bumper: any purpose but a how-to — a 6 s clip is a bumper, a how-to
    is never 6 s) */
export const presetOfPurpose = (id: string, purpose: Purpose | '') =>
  id === 'bumper' ? purpose !== 'guide' : !!purpose && !!scenarioById(id)?.purposes.includes(purpose);
