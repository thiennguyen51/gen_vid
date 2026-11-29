import { choice, color, defineConfig, image, number, text, type ValuesOf } from '../../scenes/_kit/types';
import { themeField } from '../../scenes/_banner/config';

/* Inputs of the performance ad (perf-vuong / -doc / -ngang / -ngang-628 take the same ones, each with its own
   sample defaults). Headline / subline: one line per row, one "…" per row becomes a chip. Sizes are maxima: a row
   longer than the text column shrinks every row of its block. Empty CTA / badge / partner = none.
   Sample text / placeholder pictures; layout from ad 07 (1358033572728066, 1080×1920). */
export const config = defineConfig({
  headline: text('Headline (mỗi dòng 1 hàng, chip trong "…", chữ đậm trong **…**)', 'Tiêu đề có "chip"\nTiêu đề dòng 2\nTiêu đề dòng 3', true, { maxChars: 40, maxLines: 3 }),
  sub: text('Subline (mỗi dòng 1 hàng, chip trong "…", chữ đậm trong **…**)', 'Dòng phụ có "chip"\nDòng phụ 2', true, { maxChars: 48, maxLines: 3 }),
  cta: text('Nút CTA (trống = không có)', 'NÚT CTA', false, { maxChars: 18 }),
  visual: image('Key visual (cắt theo khung card)', '/momo/placeholder/visual_doc.svg'),
  pop: image('Phần nhô lên khỏi card (PNG trong suốt, cùng khung với key visual)', '/momo/placeholder/pop_doc.svg'),
  logo: image('Logo MoMo', '/momo/logo.png'),
  partner: image('Logo đối tác (cạnh logo MoMo)', '/momo/placeholder/partner.svg'),
  badge: text('Huy hiệu dịch vụ: 2 dòng chữ (trống = chỉ ảnh / không có)', 'Dòng huy hiệu 1\nDòng huy hiệu 2', true, { maxChars: 18, maxLines: 2 }),
  badgeIcon: image('Icon huy hiệu (hoặc cả huy hiệu khi không có chữ)', '/momo/placeholder/icon_3d.svg'),
  chip: color('Màu chip / viền huy hiệu', '#D41F43'),
  theme: themeField('hong'),   // background + waves: the colour set's `bg` + `wave`; one set for the whole clip
  ctaColor: color('Màu nút CTA', '#F1409C'),
  style: choice('Kiểu nền', 'waves', [
    { value: 'waves', label: 'Sóng' }, { value: 'dark', label: 'Nền tối' }, { value: 'red', label: 'Card đỏ' }, { value: 'tet', label: 'Tết' }]),
  textX: number('Lề trái chữ', 71, { min: 0, max: 300, unit: 'px' }),
  headSize: number('Cỡ headline tối đa', 49.3, { min: 20, max: 120, step: .1, unit: 'px' }),
  subSize: number('Cỡ subline tối đa', 35.2, { min: 14, max: 90, step: .1, unit: 'px' }),
  subWeight: choice('Độ đậm subline', '400', [{ value: '400', label: 'Thường' }, { value: '700', label: 'Đậm' }]),
  accentRows: choice('Số dòng headline đầu tô màu chủ đề', 'auto', [
    { value: 'auto', label: 'Tự động (1 với nền tối, 0 với nền sáng)' }, { value: '0', label: '0' }, { value: '1', label: '1' }, { value: '2', label: '2' }, { value: '3', label: '3' }]),
});
/** + the source's layout overrides (logo row y, card "x0,y0,x1,y1"): no longer inputs — each frame keeps its own layout */
export type Values = ValuesOf<typeof config> & { logoY?: string; cardBox?: string };
