/* Presets (tab Preset of the Resources panel): ready-made timelines for a kind of content — the blocks in order
   (template + sample text / settings), put on the timeline by window.studio.loadTimeline, the same path as Ask AI's
   open_in_studio (inputs checked against the templates' limits). Text is sample text to replace; pictures stay the
   templates' placeholders; step / clip blocks come without a recording: drop the clips onto them afterwards.
   A preset is a resource of the page, read-only (frozen): using one copies its blocks onto the timeline — what is
   edited afterwards is the timeline, never the preset. Changing a preset = editing this file. */
import type { SceneKind, Values } from './scenes/_kit/types';
import type { FrameId } from './components/ClipBuilder';

export type PresetBlock = { template: string; kind?: SceneKind; title?: string; title2?: string; label?: string; inputs?: Values; speed?: number; transition?: boolean };
export type Preset = { id: string; group: string; title: string; description: string; frame: FrameId; blocks: PresetBlock[] };

const LIST: Preset[] = [
  {
    id: 'gioi-thieu-studio', group: 'Giới thiệu', frame: 'ngang',
    title: 'Giới thiệu MoMo Studio',
    description: 'Video giới thiệu (~2:55): câu hỏi mở đầu, "trước đây", bìa MoMo Studio, 5 chương (thẻ chương + đoạn quay demo — thả file quay vào các block clip, chỉnh start / end), 3 con số, end card logo. Huy hiệu cả clip = icon MoMo Studio.',
    blocks: [
      { template: 'howto-cover', inputs: { theme: 'hong', headline: 'Làm clip MoMo\n*mất bao lâu?*', chip: 'MoMo Studio', desc: 'Từ ý tưởng đến MP4\ntrong vài phút',
        visual0: '/library/Illustration/Illustration_13_co-gai-hu-tiet-kiem.png', visual: '/library/Illustration/Illustration_14_co-gai-hop-qua-dien-thoai.png', visual2: '/momo/studio/icon.svg' } },
      { template: 'notice-ngang', inputs: { kicker: 'Trước đây', title: 'Một clip hướng dẫn\nmất cả buổi',
        bullets: '**Quay màn hình** rồi cắt từng đoạn\n**Canh chữ, màu** cho đúng brand\n**Xuất video** bằng phần mềm dựng', art: '/library/Illustration/Illustration_14_co-gai-hop-qua-dien-thoai.png' } },
      { template: 'cover-mv', title: 'MoMo Studio\nDựng clip\nsiêu nhanh', inputs: { chip: 'Giới thiệu', sub: '36 template · 3 khung hình\nAI hỗ trợ từng bước', mv: '/momo/studio/icon.svg', badge: '/momo/studio/icon.svg' } },
      { template: 'callout-ngang', inputs: { dim: '45', label: 'Bước 1', headline: 'Nói cho AI\n*cần clip gì*', sub: 'AI chọn template, chủ đề\nvà hình cho bạn' } },
      { template: 'clip' },
      { template: 'callout-ngang', inputs: { dim: '45', label: 'Bước 2', headline: 'Gợi ý\n*từng bước*', sub: 'Biết ngay nên bấm gì,\nsửa ô nào tiếp theo' } },
      { template: 'clip' },
      { template: 'callout-ngang', inputs: { dim: '45', label: 'Bước 3', headline: 'Thả video\n*quay màn hình*', sub: 'Tự tách thành từng bước\ncó điện thoại + highlight' } },
      { template: 'clip' },
      { template: 'bachkhoa-callout', inputs: { text: 'Khoảng 1 phút sau…', iconText: '⏱', illus: '/momo/studio/endcard.svg' } },
      { template: 'clip' },
      { template: 'callout-ngang', inputs: { dim: '45', label: 'Bước 4', headline: 'Hỏi AI\n*bất cứ lúc nào*', sub: 'Nên làm gì tiếp, tìm hình,\nđổi khung hình' } },
      { template: 'clip' },
      { template: 'callout-ngang', inputs: { dim: '45', label: 'Bước 5', headline: 'Xem lại\n*rồi xuất MP4*', sub: 'Một nút bấm,\nchạy ngay trên trình duyệt' } },
      { template: 'clip' },
      { template: 'kudos-stat', inputs: { headline: '*36*\ntemplate dựng sẵn', footer: '/momo/studio/logo.svg', illu: '/momo/studio/icon.svg' } },
      { template: 'kudos-stat', inputs: { headline: '*3*\nkhung hình\nngang · dọc · vuông', footer: '/momo/studio/logo.svg', illu: '/library/Illustration/Illustration_14_co-gai-hop-qua-dien-thoai.png' } },
      { template: 'kudos-stat', inputs: { headline: '*~2 phút*\ncho một clip', footer: '/momo/studio/logo.svg', illu: '/library/Illustration/Illustration_13_co-gai-hu-tiet-kiem.png' } },
      { template: 'ai-endcard-ngang', inputs: { headline: '*Thử ngay*\nMoMo Studio', sub: 'Dựng clip siêu nhanh', label: 'Mở MoMo Studio', footage: '/momo/studio/endcard.svg' } },
      { template: 'end' },
    ],
  },
  {
    id: 'huong-dan-ngang', group: 'Hướng dẫn sử dụng', frame: 'ngang',
    title: 'Hướng dẫn từng bước',
    description: 'Mở đầu có ảnh, 3 bước điện thoại + highlight (thả đoạn video quay màn hình vào từng bước), logo kết. Dùng cho clip hướng dẫn một tính năng.',
    blocks: [
      { template: 'cover-mv', title: 'Tên tính năng\ntrên MoMo', inputs: { chip: 'Hướng dẫn', sub: 'Chỉ với 3 bước đơn giản' } },
      { template: 'step', title: 'Mở app, chọn tính năng' },
      { template: 'step', title: 'Điền thông tin cần thiết' },
      { template: 'step', title: 'Xác nhận và hoàn tất' },
      { template: 'end' },
    ],
  },
  {
    id: 'huong-dan-nhanh', group: 'Hướng dẫn sử dụng', frame: 'ngang',
    title: 'Hướng dẫn nhanh · clip toàn khung',
    description: 'Mở đầu icon 3D, 3 đoạn video phát toàn khung (không điện thoại), một khung lưu ý trước khi kết. Hợp với thao tác ngắn, quay sẵn đẹp.',
    blocks: [
      { template: 'cover-icon3d', title: 'Làm nhanh\ntrong 30 giây', inputs: { chip: 'Mẹo hay', sub: 'Thao tác ngay trên app MoMo' } },
      { template: 'clip' }, { template: 'clip' }, { template: 'clip' },
      { template: 'callout-ngang', inputs: { headline: '*Lưu ý* khi\nthực hiện', sub: 'Kiểm tra kỹ thông tin\ntrước khi xác nhận', label: 'Tìm hiểu thêm' } },
      { template: 'end' },
    ],
  },
  {
    id: 'huong-dan-howto', group: 'Hướng dẫn sử dụng', frame: 'ngang',
    title: 'Hướng dẫn kiểu Góp ý',
    description: 'Mở đầu và kết theo bộ "Góp ý" (nền tia xanh, minh hoạ), giữa là các bước điện thoại + highlight.',
    blocks: [
      { template: 'howto-cover' },
      { template: 'step', title: 'Bước đầu tiên' },
      { template: 'step', title: 'Bước tiếp theo' },
      { template: 'howto-end' },
    ],
  },
  {
    id: 'kudos', group: 'Kudos', frame: 'ngang',
    title: 'Kudos vinh danh',
    description: 'Ảnh tập thể + lời chào, một con số nổi bật, danh sách người được vinh danh (lật trang), logo kết. Theo bộ Mo Kudos.',
    blocks: [
      { template: 'kudos-photo' },
      { template: 'kudos-stat' },
      { template: 'kudos-list' },
      { template: 'end' },
    ],
  },
  {
    id: 'bach-khoa', group: 'Bách khoa', frame: 'ngang',
    title: 'Bách khoa · mẹo dùng app',
    description: 'Bìa Bách khoa, 2 bước thao tác, khung thông báo kết quả (dấu tích), màn kết có highlight trên ảnh app.',
    blocks: [
      { template: 'bachkhoa-cover', title: 'Tên mẹo\n*cực tiện* trên MoMo' },
      { template: 'step', title: 'Mở tính năng trên app' },
      { template: 'step', title: 'Làm theo hướng dẫn' },
      { template: 'bachkhoa-callout', inputs: { text: 'Hoàn tất\n**thành công**' } },
      { template: 'bachkhoa-end' },
    ],
  },
  {
    id: 'thong-bao', group: 'Thông báo', frame: 'ngang',
    title: 'Thông báo · an toàn bảo mật',
    description: 'Khung thông báo có các gạch đầu dòng, cảnh minh hoạ kèm thông báo điện thoại, khung lời khuyên, logo kết.',
    blocks: [
      { template: 'notice-ngang' },
      { template: 'notif-caption-ngang' },
      { template: 'callout-ngang', inputs: { headline: 'Không chia sẻ\n*mã OTP*', sub: 'MoMo không bao giờ\nhỏi mã OTP của bạn', label: 'An toàn bảo mật' } },
      { template: 'end' },
    ],
  },
  {
    id: 'story-doc', group: 'Mạng xã hội', frame: 'doc',
    title: 'Story dọc',
    description: 'Logo mở đầu với icon dịch vụ, chip giới thiệu, 2 đoạn video toàn khung dọc, chú thích nối tiếp, logo kết. Cho Reels / TikTok / Story.',
    blocks: [
      { template: 'logo-intro-doc' },
      { template: 'story-chip-doc' },
      { template: 'clip-doc' }, { template: 'clip-doc' },
      { template: 'callout-doc' },
      { template: 'logo-end-doc' },
    ],
  },
  {
    id: 'perf-ngang', group: 'Quảng cáo', frame: 'ngang',
    title: 'Quảng cáo performance',
    description: 'Một khung quảng cáo performance (headline có chip, CTA, key visual) rồi end card có nút. Thay key visual và chữ là chạy được.',
    blocks: [
      { template: 'perf-ngang' },
      { template: 'ai-endcard-ngang' },
    ],
  },
];

const freeze = <T>(v: T): T => { if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
export const PRESETS: readonly Readonly<Preset>[] = freeze(LIST);
/** a preset's blocks as a fresh copy (the timeline gets this, never the preset's own objects) */
export const cloneBlocks = (p: Preset): PresetBlock[] => structuredClone(p.blocks);
