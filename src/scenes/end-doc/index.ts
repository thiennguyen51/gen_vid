import { defineScene } from '../_kit/types';
import { ASSET } from '../_momo/layout';
import { BANDS_URL } from '../_banner/Banner';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';
import { DURATION } from './shared';

export default defineScene({
  title: 'End · logo momo (dọc)',
  ai: 'Kết clip dọc bằng logo MoMo. Không có chữ.',
  description: 'Kết clip dọc 9:16 theo bố cục banner dọc: nền + sóng theo bộ màu của clip, vạch "momo" mép phải; logo dịch vụ mờ đi, logo momo bay ra giữa rồi 2 hàng "mo" nảy như bản ngang. 3 s.',
  kind: 'end',
  group: 'end-animation',
  width: 1080,
  height: 1920,
  duration: DURATION,
  config,
  Dom: Scene,
  draw,
  assets: { bands: BANDS_URL, momo: ASSET.logo },   // "momo", not "logo": the logo field (service badge) takes that name
});
