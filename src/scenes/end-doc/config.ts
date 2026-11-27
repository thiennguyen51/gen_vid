import { defineConfig, type ValuesOf } from '../_kit/types';
import { logoField, themeField } from '../_banner/config';

/* End dọc: chỉ logo / huy hiệu dịch vụ và bộ màu — cả hai dùng chung cả clip, nên end theo đúng cover / banner của clip. */
export const config = defineConfig({
  logo: logoField(),
  theme: themeField('hong'),
});
export type Values = ValuesOf<typeof config>;
