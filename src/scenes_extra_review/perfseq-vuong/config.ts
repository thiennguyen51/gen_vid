import { color, defineConfig, image, images, text, type ValuesOf } from '../_kit/types';

/* Multi-slide perf ad (default: techday ad 48 "phim hợp gu", 17.2 s). One slide per line:
   loại | tiêu đề (hàng cách nhau " / ", chip trong "…") | dòng phụ (qr: chữ nút CTA) | ảnh KV # (step) | giây | cỡ chữ | lề trái | KV sớm
   (cỡ chữ / lề trái trống = giá trị chung bên dưới; KV sớm = số giây ảnh KV của slide này thay ảnh slide trước trước khi đổi chữ) */
export const config = defineConfig({
  slides: text('Các slide: loại (card / step / qr) | tiêu đề | dòng phụ | ảnh KV # | giây | cỡ chữ | lề trái | KV sớm (giây)', [
    'card | Xem "gợi ý phim rạp" ngay / tại màn hình chính MoMo | Đặt vé xem phim "nhanh hơn" cách cũ | | 3.875',
    'step | Mở MoMo & lướt đến / "Đáng xem tuần này" | | 0 | 4.5 | 78 | 110',
    'step | MoMo đề xuất / các "phim đang hot" / kèm điểm đánh giá | | 1 | 2.8333 | 68.5 | 96',
    'step | Chọn "phim hợp gu" / & tiến hành đặt vé, / thanh toán | | 2 | 3.125 | 67.7 | 97 | 0.0833',
    'qr | "Đặt vé nhanh" / từ màn hình chính | THỬ NGAY | | 2.875',
  ].join('\n'), true),
  kvs: images('Ảnh KV của các slide step (cắt theo khung 46,300 → 1151,1150)', {}, [
    { src: 'momo/perfseq/kv48_1.webp' }, { src: 'momo/perfseq/kv48_2.webp' }, { src: 'momo/perfseq/kv48_3.webp' }]),
  qr: image('Mã QR (slide qr)', 'momo/perfseq/qr_48.png'),
  fill: image('Màu card (slide card / qr)', 'momo/perfseq/card_red.png'),
  logo: image('Logo MoMo (góc dưới trái)', 'momo/logo.png'),
  theme: color('Màu chip (slide step)', '#D51B40'),
  bg: color('Màu nền', '#FDEFEF'),
  wave: color('Màu sóng nền', '#F5B7C3'),
  headSize: text('Cỡ chữ chung của slide step (px)', '70'),
  subSize: text('Cỡ dòng phụ của slide step (px)', '34'),
  textX: text('Lề trái chung của slide step (px)', '100'),
});
export type Values = ValuesOf<typeof config>;
