import { defineConfig, image, number, shots, text, video, type ValuesOf } from '../../scenes/_kit/types';
import { themeField } from '../../scenes/_banner/config';
import { NOTIF_AT } from './shared';
import { dimField } from '../../scenes/_kit/dim';

/* Notification shots, one after another (each: a picture or a clip + its notification), then the last shot: the typed
   receipt over its own picture / clip. Text markup as before: *…* bold. */
const PH = '/momo/placeholder/';
export const config = defineConfig({
  theme: themeField('hong'),   // the accent colours follow the colour set (SET) — one set for the whole clip
  notifs: shots('Các cảnh thông báo (chạy lần lượt, mỗi cảnh 1.45 s: hình hoặc clip + thông báo bật lên ở vị trí ngang / dọc bên dưới)', 'Thông báo (2 dòng; *…* in đậm)', [
    { src: PH + 'clip_ngang.svg', kind: 'image', text: '*-100.000đ.* Thông báo 1\nnội dung dòng 2 ...' },
    { src: PH + 'visual_ngang.svg', kind: 'image', text: '*-200.000đ.* Thông báo 2\nnội dung dòng 2 ...' },
    { src: PH + 'clip_ngang.svg', kind: 'image', text: '*-300.000đ.* Thông báo 3\nnội dung dòng 2 ...' },
  ], true, { maxChars: 36, maxLines: 2 }),
  notifX: number('Vị trí thông báo: ngang (0 = sát trái, 1 = sát phải; mọi cảnh)', NOTIF_AT.x, { min: 0, max: 1, step: .01 }),
  notifY: number('Vị trí thông báo: dọc (0 = sát trên, 1 = sát dưới; mọi cảnh)', NOTIF_AT.y, { min: 0, max: 1, step: .01 }),
  icon: image('Icon ứng dụng (trên mọi thông báo)', PH + 'icon_3d.svg'),
  receipt: text('Hoá đơn ở cảnh cuối (mỗi dòng 1 hàng; *…* giá trị in đậm; dòng bắt đầu bằng ! được nhấn)',
    'Dòng 1: *giá trị*\n!Dòng được nhấn: *giá trị*\nTổng: *giá trị*', true, { maxChars: 32, maxLines: 3 }),
  endBg: image('Cảnh cuối (ảnh)', PH + 'visual_ngang.svg'),
  endVideo: video('Cảnh cuối (clip, thay ảnh)', ''),
  dim: dimField(),   // the background darkened (%) so the text over it stands out
});
/** colours taken from the clip's colour set (palette roles), not inputs */
export const SET = { flash: 'flash' } as const;
export type Values = ValuesOf<typeof config> & Record<keyof typeof SET, string>;
