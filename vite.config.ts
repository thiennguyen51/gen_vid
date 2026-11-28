import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { plan } from './api/ai-plan';

/* virtual:library — the pictures in public/library (one folder = one group), listed when the app is built / served,
   so files dropped there show up in the Library tab without touching the code. public/library/tags.json gives each
   picture its topics (MoMo services: "Chuyển tiền", "Bảo hiểm"…) — `topics` is the filter order, `tags` maps
   "<folder>/<file>" to a list of them. */
const LIB = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public/library');
const PIC = /\.(png|jpe?g|webp|gif|avif|svg)$/i;
const TAGS = path.join(LIB, 'tags.json');
function library(): Plugin {
  const ID = 'virtual:library', RID = '\0' + ID;
  const walk = (dir: string): string[] => !fs.existsSync(dir) ? [] : fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.name.startsWith('.') ? [] : e.isDirectory() ? walk(path.join(dir, e.name)) : PIC.test(e.name) ? [path.join(dir, e.name)] : []);
  return {
    name: 'momo-library',
    resolveId: id => (id === ID ? RID : undefined),
    load(id) {
      if (id !== RID) return;
      const meta: { topics?: string[]; tags?: Record<string, string[]> } = fs.existsSync(TAGS) ? JSON.parse(fs.readFileSync(TAGS, 'utf8')) : {};
      const topics = meta.topics ?? [], tagged = meta.tags ?? {};
      const items = walk(LIB).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map(f => {
        const rel = path.relative(LIB, f).split(path.sep), tags = tagged[rel.join('/')] ?? [];
        for (const t of tags) if (!topics.includes(t)) { this.warn(`tags.json: "${rel.join('/')}" có chủ đề "${t}" không nằm trong topics — thêm vào topics`); topics.push(t); }
        return { url: '/library/' + rel.map(encodeURIComponent).join('/'), group: rel.length > 1 ? rel[0] : '', file: rel[rel.length - 1], tags };
      });
      return `export const topics = ${JSON.stringify(topics)};\nexport default ${JSON.stringify(items)};`;
    },
    configureServer(server) {   // a file added / removed / tags.json edited → list again
      server.watcher.add(LIB);
      const again = (f: string) => {
        if (!f.startsWith(LIB)) return;
        const m = server.moduleGraph.getModuleById(RID);
        if (m) { server.moduleGraph.invalidateModule(m); server.ws.send({ type: 'full-reload' }); }
      };
      server.watcher.on('add', again); server.watcher.on('unlink', again);
      server.watcher.on('change', f => { if (f === TAGS) again(f); });
    },
  };
}

/* THIRD_PARTY_NOTICES.txt — the packages that ship in the app (the runtime dependencies of package.json, and theirs):
   name, version, licence, source and the licence text, served in dev and written next to the build. A chunk holding an
   (L)GPL package keeps a /*! … *\/ banner (the minifier drops the package's own header), and such a package is loaded
   as its own chunk (dynamic import) so it can be swapped — what LGPL-2.1 asks of a library linked into closed code. */
const ROOT = path.dirname(fileURLToPath(import.meta.url)), NOTICES = 'THIRD_PARTY_NOTICES.txt';
type Pkg = { name: string; version: string; license: string; repo: string; text: string; copyleft: boolean };
function shipped(): Pkg[] {
  const seen = new Map<string, Pkg>();
  const visit = (name: string) => {
    if (seen.has(name) || name.startsWith('@types/')) return;   // types: not in the bundle
    const dir = path.join(ROOT, 'node_modules', name), j = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    const file = fs.readdirSync(dir).find(f => /^(licen[sc]e|copying)(\.|$)/i.test(f));
    const license = typeof j.license === 'string' ? j.license : j.license?.type ?? '?';
    const repo = (typeof j.repository === 'string' ? j.repository : j.repository?.url ?? j.homepage ?? '')
      .replace(/^git\+/, '').replace(/^git:\/\//, 'https://').replace(/\.git$/, '').replace(/^([\w.-]+\/[\w.-]+)$/, 'https://github.com/$1');
    seen.set(name, { name, version: j.version, license, repo, text: file ? fs.readFileSync(path.join(dir, file), 'utf8').trim() : '', copyleft: /GPL/i.test(license) });
    Object.keys(j.dependencies ?? {}).filter(d => fs.existsSync(path.join(ROOT, 'node_modules', d))).forEach(visit);
  };
  Object.keys(JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).dependencies ?? {}).forEach(visit);
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
}
function noticesText() {
  const pkgs = shipped(), line = '='.repeat(78);
  return [
    'MoMo Studio — thư viện bên thứ ba / third-party software', '',
    'Ứng dụng có dùng các thư viện mã nguồn mở dưới đây, theo giấy phép của từng thư viện.',
    ...pkgs.filter(p => p.copyleft).map(p =>
      `\n${p.name} ${p.version} dùng giấy phép ${p.license}: thư viện được dùng nguyên bản, không sửa đổi, nằm trong một file JS riêng ` +
      `(assets/${p.name}-*.js) có thể thay bằng bản khác tương thích. Mã nguồn: ${p.repo} (bản ${p.version}: https://www.npmjs.com/package/${p.name}/v/${p.version}).`),
    '', ...pkgs.map(p => `- ${p.name} ${p.version} — ${p.license} — ${p.repo}`),
    ...pkgs.flatMap(p => ['', line, `${p.name} ${p.version} — ${p.license}`, p.repo, line, '', p.text || `(gói không kèm file giấy phép — ${p.license})`]),
    '',
  ].join('\n');
}
function notices(): Plugin {
  return {
    name: 'momo-notices',
    configureServer(server) {
      server.middlewares.use('/' + NOTICES, (_req, res) => { res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.end(noticesText()); });
    },
    generateBundle(_o, bundle) {
      const copyleft = shipped().filter(p => p.copyleft);
      for (const c of Object.values(bundle)) {
        if (c.type !== 'chunk') continue;
        const inside = copyleft.filter(p => Object.keys(c.modules).some(id => id.includes(`/node_modules/${p.name}/`)));
        if (inside.length) c.code = inside.map(p => `/*! ${p.name} ${p.version} — ${p.license} — ${p.repo} — xem /${NOTICES} */\n`).join('') + c.code;
      }
      this.emitFile({ type: 'asset', fileName: NOTICES, source: noticesText() });
    },
  };
}

/* /api/ai-plan in `yarn dev` and `yarn preview`: the Vercel function of api/ai-plan.ts, run by this server. Its
   variables (AI_API_KEY, AI_BASE_URL, AI_MODEL…) come from the environment or .env.local — never from the page. */
/** the log of the AI calls made through the dev server (git-ignored) */
const AI_LOG = path.join(ROOT, 'ai-plan.log');
function aiApi(): Plugin {
  const handler = (mode: string): Connect.NextHandleFunction => async (req, res) => {
    const env = { ...loadEnv(mode, ROOT, ''), ...process.env };
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const r = await plan(new Request('http://localhost/api/ai-plan', { method: req.method, body: req.method === 'POST' ? Buffer.concat(chunks) : undefined }), env)
      .catch(() => new Response(JSON.stringify({ error: 'Lỗi trong /api/ai-plan.' }), { status: 500 }));
    const out = await r.text();
    // dev only: what was asked and what the model answered, one JSON line per call (screenshots left out)
    try {
      const b = JSON.parse(Buffer.concat(chunks).toString() || '{}'), shots = Array.isArray(b.shots) ? b.shots.length : 0;
      delete b.shots; delete b.library;
      fs.appendFileSync(AI_LOG, JSON.stringify({ at: new Date().toISOString(), status: r.status, request: { ...b, shots }, response: JSON.parse(out) }) + '\n');
    } catch { /* logging never breaks the call */ }
    res.statusCode = r.status; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(out);
  };
  return {
    name: 'momo-ai-api',
    configureServer(server) { server.middlewares.use('/api/ai-plan', handler(server.config.mode)); },
    configurePreviewServer(server) { server.middlewares.use('/api/ai-plan', handler(server.config.mode)); },
  };
}

export default defineConfig({
  plugins: [react(), library(), notices(), aiApi()],
  build: {
    rollupOptions: {   // the (L)GPL packages in a chunk named after them (THIRD_PARTY_NOTICES.txt points at it)
      output: {
        chunkFileNames: c => {
          const p = shipped().find(p => p.copyleft && c.moduleIds.some(id => id.includes(`/node_modules/${p.name}/`)));
          return p ? `assets/${p.name}-[hash].js` : 'assets/[name]-[hash].js';
        },
      },
    },
  },
  server: { port: 5173 },
});
