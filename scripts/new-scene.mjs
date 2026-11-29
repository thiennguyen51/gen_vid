// yarn scene:new <id> ["Tên scene"] → src/scenes/<id>/ with index.ts, config.ts, Scene.tsx, scene.module.css, canvas.ts
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [id, title = id] = process.argv.slice(2);
if (!id || !/^[a-z0-9][a-z0-9-]*$/.test(id)) {
  console.error('Dùng: yarn scene:new <id> ["Tên scene"]   (id: chữ thường, số, gạch nối — vd. 02-step-phone)');
  process.exit(1);
}
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'scenes', id);
if (fs.existsSync(dir)) { console.error(`Đã có ${path.relative(process.cwd(), dir)}`); process.exit(1); }
fs.mkdirSync(dir, { recursive: true });

const files = {
  'index.ts': `import { defineScene } from '../_kit/types';
import { Scene } from './Scene';
import { draw } from './canvas';
import { config } from './config';

export default defineScene({
  title: ${JSON.stringify(title)},
  // kind: 'content',          // bỏ comment để thành template của studio: 'cover' | 'clip' | 'step' | 'content' | 'end'
  // group: 'flow-default',    // nhóm của nó trong tab Template (phải cùng phần với kind) — xem src/scenes/_kit/groups.ts
  width: 1920,
  height: 1080,
  duration: 3,
  config,
  Dom: Scene,
  draw,
  fonts: ['400 86px "Momo Trust Display"', '400 58px "Momo Trust Sans"'],
  assets: { logo: '/logo.png' },   // logo momo: cố định, không cho sửa
});
`,
  'config.ts': `import { color, defineConfig, text, type ValuesOf } from '../_kit/types';

/* Ô nhập trên trang xem: text(nhãn, mặc định) · image(nhãn, url mặc định?) · color(nhãn, '#rrggbb') */
export const config = defineConfig({
  title: text('Tiêu đề', ${JSON.stringify(title)}),
  accent: color('Màu nhấn', '#F95396'),
});

export type Values = ValuesOf<typeof config>;
`,
  'Scene.tsx': `import type { CSSProperties } from 'react';
import type { SceneProps } from '../_kit/types';
import type { Values } from './config';
import s from './scene.module.css';

export function Scene({ t, assets, values: v }: SceneProps<Values>) {
  return (
    <div className={s.root} style={{ '--accent': v.accent } as CSSProperties}>
      <div className={s.title}>{v.title}</div>
      <div className={s.dot} style={{ left: 960 + 300 * Math.sin(t * 2) - 40 }} />
      <img className={s.logo} src={assets.logo} alt="" />
    </div>
  );
}
`,
  'scene.module.css': `.root{position:absolute;inset:0;background:#FDEFF4;overflow:hidden;color:#1B1B1F;font-family:var(--fd)}
.title{position:absolute;left:138px;top:201px;font-size:86px;line-height:114px;white-space:nowrap;animation:in .6s var(--e-out) .2s both}
@keyframes in{from{opacity:0;transform:translateY(40px)}to{opacity:1;transform:none}}
.dot{position:absolute;top:700px;width:80px;height:80px;border-radius:50%;background:var(--accent)}
.logo{position:absolute;left:67px;top:921px;width:101px;height:93px}
`,
  'canvas.ts': `/* Canvas port of Scene.tsx + scene.module.css — để null cho tới khi port. */
import type { DrawFn } from '../_kit/types';
import type { Values } from './config';

export const draw: DrawFn<Values> | null = null;
`,
};
for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), body);
console.log(`Đã tạo src/scenes/${id}/ → mở http://localhost:5173/#/scenes/${id}`);
