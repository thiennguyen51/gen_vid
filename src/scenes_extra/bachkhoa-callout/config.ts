import { choice, defineConfig, image, text, type ValuesOf } from '../../scenes/_kit/types';
import { badgeField, themeField } from '../../scenes/_banner/config';

export const config = defineConfig({
  theme: themeField('hong'),   // the accent colours follow the colour set (SET) — one set for the whole clip
  badge: badgeField(),         // the service badge beside the logo — one for the whole clip, with the colour set
  text: text('Chữ trong khung (mỗi dòng 1 hàng; chữ đậm trong **…**)', 'Dòng chữ 1\n**Dòng chữ đậm**', true, { maxChars: 22, maxLines: 2 }),
  icon: choice('Ô biểu tượng', 'check', [{ value: 'check', label: 'Dấu tích' }, { value: 'clock', label: 'Đồng hồ' }, { value: 'text', label: 'Chữ' }]),
  iconText: text('Chữ trong ô biểu tượng (khi chọn "Chữ")', '$$$', false, { maxChars: 4 }),
  illus: image('Tranh minh hoạ (phủ kín card, phóng to chậm ×1.05)', '/momo/placeholder/visual_ngang.svg'),
});
/** colours taken from the clip's colour set (palette roles), not inputs */
export const SET = { accent: 'accent' } as const;
export type Values = ValuesOf<typeof config> & Record<keyof typeof SET, string>;
