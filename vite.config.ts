import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/* virtual:library — the pictures in public/library (one folder = one group), listed when the app is built / served,
   so files dropped there show up in the Library tab without touching the code. */
const LIB = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public/library');
const PIC = /\.(png|jpe?g|webp|gif|avif|svg)$/i;
function library(): Plugin {
  const ID = 'virtual:library', RID = '\0' + ID;
  const walk = (dir: string): string[] => !fs.existsSync(dir) ? [] : fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
    e.name.startsWith('.') ? [] : e.isDirectory() ? walk(path.join(dir, e.name)) : PIC.test(e.name) ? [path.join(dir, e.name)] : []);
  return {
    name: 'momo-library',
    resolveId: id => (id === ID ? RID : undefined),
    load(id) {
      if (id !== RID) return;
      const items = walk(LIB).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).map(f => {
        const rel = path.relative(LIB, f).split(path.sep);
        return { url: '/library/' + rel.map(encodeURIComponent).join('/'), group: rel.length > 1 ? rel[0] : '', file: rel[rel.length - 1] };
      });
      return `export default ${JSON.stringify(items)};`;
    },
    configureServer(server) {   // a file added / removed → list again
      server.watcher.add(LIB);
      const again = (f: string) => {
        if (!f.startsWith(LIB)) return;
        const m = server.moduleGraph.getModuleById(RID);
        if (m) { server.moduleGraph.invalidateModule(m); server.ws.send({ type: 'full-reload' }); }
      };
      server.watcher.on('add', again); server.watcher.on('unlink', again);
    },
  };
}

export default defineConfig({
  plugins: [react(), library()],
  server: { port: 5173 },
});
