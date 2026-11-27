import { defineConfig, text, type ValuesOf } from '../_kit/types';

/* What the user can change in the viewer. Scene.tsx and canvas.ts read the same values. */
export const config = defineConfig({
  chip: text('Chữ highlight (chip)', 'Chữ chip'),
  title: text('Headline', 'Tiêu đề của cover'),
  sub: text('Subline', 'Dòng phụ'),
});

export type Values = ValuesOf<typeof config>;
