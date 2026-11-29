import { boxes, defineConfig, image, text, type ValuesOf } from '../../scenes/_kit/types';
import { badgeField, themeField } from '../../scenes/_banner/config';

export const config = defineConfig({
  theme: themeField('hong'),   // the accent colours follow the colour set (SET) — one set for the whole clip
  badge: badgeField(),         // the service badge beside the logo — one for the whole clip, with the colour set
  text: text('Tiêu đề (mỗi dòng 1 hàng; chữ hồng gõ ra trong *…*)', 'Tiêu đề dòng 1\nCó *chữ hồng gõ ra*\nTiêu đề dòng 3', true, { maxChars: 30, maxLines: 4 }),
  screen: image('Ảnh màn hình trong điện thoại (rộng bằng màn hình, neo trên)', '/momo/placeholder/screen.svg'),
  hls: boxes('Vùng làm nổi (lần lượt: vùng 1 từ 2.04 s, mỗi vùng sau 1.56 s; thời lượng dài thêm theo số vùng)', 'screen', [
    { x: .0254, y: .4525, w: .9424, h: .0662 }, { x: .0254, y: .6258, w: .9424, h: .34 }]),
});
/** colours taken from the clip's colour set (palette roles), not inputs */
export const SET = { accent: 'accent' } as const;
export type Values = ValuesOf<typeof config> & Record<keyof typeof SET, string>;
