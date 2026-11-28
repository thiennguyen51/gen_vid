/* /api/ask — the Ask AI popup's prompt forwarded to the Claude CLI on this machine (dev server only, `yarn dev`).
   Each prompt runs `claude -p` (headless, the CLI's own login — no API key) with only the momo-studio MCP tools
   (mcp/server.mjs: list_templates, open_in_studio, build_clip…; no shell, no file edits), and its stream-json is relayed
   to the page as NDJSON events: session · text · tool (name + input — the MCP input) · result · done | error. A
   follow-up resumes the same session.
   The MCP server runs with MOMO_PAGE = /api/ask/bridge?tab=<the asking tab>: each tool call is handed to that tab over
   Vite's HMR socket (momo:call → momo:ack, momo:result; src/automation.ts) — the tools work on the user's own page, no
   headless Chrome. Local files it lets the page read are served at /__file/<path>.
   Attachments are assets of the page ("asset:<id>", resolved in the tab); rendered videos (./out) are served back so
   the popup can play them.
   CLI: $CLAUDE_BIN, else `claude` on PATH, else the newest VS Code extension's binary. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Plugin } from 'vite';
import type { IncomingMessage, ServerResponse } from 'node:http';

const MCP = 'mcp__momo-studio__';
const SYSTEM = `Bạn đang trả lời trong popup "Ask AI" của MoMo Studio (app dựng clip hướng dẫn / marketing MoMo); các tool momo-studio chạy ngay trong tab người dùng đang mở. ` +
  `Tệp đính kèm là asset của trang (asset:<id>, xem list_assets — video đã được tách thành các đoạn clip); hình Library là đường dẫn /library/… — truyền thẳng vào tool. ` +
  `Dựng clip: list_presets nếu yêu cầu hợp một loại nội dung có sẵn (dùng block của preset làm khung); mặc định dùng open_in_studio (đặt lên timeline để người dùng xem, sửa, tự xuất; sửa clip đang có: get_timeline trước, mode append để nối thêm); ` +
  `chỉ render MP4 (build_clip, render_video, make_tutorial) khi người dùng muốn có file — khi đó nêu đường dẫn file. ` +
  `Trả lời ngắn gọn bằng tiếng Việt.`;

function claudeBin(): string | null {
  if (process.env.CLAUDE_BIN) return process.env.CLAUDE_BIN;
  for (const d of (process.env.PATH ?? '').split(path.delimiter)) if (d && fs.existsSync(path.join(d, 'claude'))) return path.join(d, 'claude');
  const ext = path.join(os.homedir(), '.vscode/extensions');
  const dirs = fs.existsSync(ext) ? fs.readdirSync(ext).filter(n => n.startsWith('anthropic.claude-code-')) : [];
  dirs.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  for (const d of dirs.reverse()) { const f = path.join(ext, d, 'resources/native-binary/claude'); if (fs.existsSync(f)) return f; }
  return null;
}

/** the CLI as a fresh session — not a child of a Claude Code session the dev server may have been started from */
const cleanEnv = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDECODE|CLAUDE_PID|CLAUDE_CODE_(SESSION|CHILD|MESSAGING|ENTRYPOINT|EXECPATH))/.test(k)));

const body = (req: IncomingMessage) => new Promise<Buffer>((ok, ko) => { const b: Buffer[] = []; req.on('data', c => b.push(c)).on('end', () => ok(Buffer.concat(b))).on('error', ko); });
const json = (res: ServerResponse, code: number, v: unknown) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(v)); };
const textOf = (c: unknown): string => typeof c === 'string' ? c
  : Array.isArray(c) ? c.map(x => x?.type === 'text' ? x.text : x?.type === 'image' ? '[hình]' : '').filter(Boolean).join('\n') : '';

function ask(root: string, req: IncomingMessage, res: ServerResponse, bin: string) {
  return body(req).then(raw => {
    const { prompt, session, tab } = JSON.parse(raw.toString() || '{}') as { prompt?: string; session?: string; tab?: string };
    if (!prompt?.trim()) return json(res, 400, { error: 'prompt trống' });
    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    const send = (e: object) => { if (!res.writableEnded) res.write(JSON.stringify(e) + '\n'); };
    // the momo-studio server of .mcp.json, reaching the asking tab
    const mcp = !tab ? path.join(root, '.mcp.json') : JSON.stringify({ mcpServers: { 'momo-studio': {
      command: process.execPath, args: [path.join(root, 'mcp/server.mjs')],
      env: { MOMO_PAGE: `http://${req.headers.host}/api/ask/bridge?tab=${encodeURIComponent(tab)}` } } } });
    const args = ['-p', prompt, '--output-format', 'stream-json', '--verbose',
      '--mcp-config', mcp, '--strict-mcp-config', '--allowedTools', 'mcp__momo-studio', '--tools', '',
      '--append-system-prompt', SYSTEM, ...(session ? ['--resume', session] : []), ...(process.env.ASK_MODEL ? ['--model', process.env.ASK_MODEL] : [])];
    const cli = spawn(bin, args, { cwd: root, env: cleanEnv(), stdio: ['ignore', 'pipe', 'pipe'] });
    let rest = '', err = '', done = false;
    cli.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      const lines = (rest + chunk).split('\n'); rest = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.trim()) continue;
        let m: any; try { m = JSON.parse(line); } catch { continue; }
        if (m.type === 'system' && m.subtype === 'init') send({ t: 'session', id: m.session_id, tools: (m.tools as string[]).filter(n => n.startsWith(MCP)).length });
        else if (m.type === 'assistant') for (const c of m.message?.content ?? []) {
          if (c.type === 'text' && c.text.trim()) send({ t: 'text', text: c.text });
          else if (c.type === 'tool_use') send({ t: 'tool', id: c.id, name: String(c.name).replace(MCP, ''), input: c.input });
        }
        else if (m.type === 'user') for (const c of m.message?.content ?? []) {
          if (c.type === 'tool_result') send({ t: 'result', id: c.tool_use_id, error: !!c.is_error, text: textOf(c.content).slice(0, 6000) });   // segment pictures dropped
        }
        else if (m.type === 'result') { done = true; send({ t: 'done', text: m.result, error: !!m.is_error, cost: m.total_cost_usd, ms: m.duration_ms, session: m.session_id }); }
      }
    });
    cli.stderr.setEncoding('utf8').on('data', (c: string) => { err = (err + c).slice(-4000); });
    cli.on('error', e => { send({ t: 'error', message: `Không chạy được Claude CLI (${bin}): ${e.message}` }); res.end(); });
    cli.on('close', code => {
      if (!done) send({ t: 'error', message: err.trim() || `Claude CLI dừng (mã ${code})` });
      res.end();
    });
    res.on('close', () => { if (cli.exitCode == null) cli.kill('SIGTERM'); });   // the popup stopped / closed
  });
}

export function askClaude(): Plugin {
  return {
    name: 'momo-ask-claude',
    apply: 'serve',
    configureServer(server) {
      const root = server.config.root, out = path.resolve(process.env.MOMO_OUT_DIR ?? path.join(root, 'out'));
      /* the bridge: a tool call of the MCP server → the tab (HMR socket) → its answer */
      const allowed = new Set<string>(), waiting = new Map<string, { res: ServerResponse; timer: NodeJS.Timeout }>();
      let seq = 0;
      const answer = (id: string, v: object) => { const w = waiting.get(id); if (!w) return; waiting.delete(id); clearTimeout(w.timer); json(w.res, 200, v); };
      server.ws.on('momo:ack', ({ id }: { id: string }) => { const w = waiting.get(id); if (w) clearTimeout(w.timer); });
      server.ws.on('momo:result', ({ id, value, error }: { id: string; value?: unknown; error?: string }) => answer(id, error != null ? { error } : { value: value ?? null }));
      server.middlewares.use('/__file/', (req, res) => {   // a local file a tool was given, read by the tab
        const f = decodeURIComponent((req.url ?? '/').slice(1).split('?')[0]);
        if (!allowed.has(f) || !fs.existsSync(f)) return json(res, 403, { error: 'không được đọc file này' });
        res.setHeader('Content-Length', fs.statSync(f).size);
        fs.createReadStream(f).pipe(res);
      });
      server.middlewares.use('/api/ask', (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://x'), bin = claudeBin();
        const fail = (e: unknown) => json(res, 500, { error: String((e as Error)?.message ?? e) });
        if (url.pathname === '/status') return json(res, 200, { ok: !!bin, bin });
        if (url.pathname === '/file') {   // a rendered video, played in the popup
          const f = path.resolve(url.searchParams.get('path') ?? '');
          if (!f.startsWith(out + path.sep) || !fs.existsSync(f)) return json(res, 404, { error: 'không có file' });
          const size = fs.statSync(f).size, range = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? '');
          res.setHeader('Content-Type', /\.mp4$/i.test(f) ? 'video/mp4' : /\.png$/i.test(f) ? 'image/png' : 'application/octet-stream');
          res.setHeader('Accept-Ranges', 'bytes');
          if (!range) { res.setHeader('Content-Length', size); return fs.createReadStream(f).pipe(res); }
          const a = range[1] ? +range[1] : 0, b = range[2] ? +range[2] : size - 1;
          res.statusCode = 206; res.setHeader('Content-Range', `bytes ${a}-${b}/${size}`); res.setHeader('Content-Length', b - a + 1);
          return fs.createReadStream(f, { start: a, end: b }).pipe(res);
        }
        if (req.method !== 'POST') return next();
        if (url.pathname === '/bridge') return body(req).then(raw => {
          const { fn, args, allow } = JSON.parse(raw.toString()) as { fn: string; args: unknown[]; allow?: string[] };
          allow?.forEach(f => allowed.add(f));
          const id = `c${++seq}`, tab = url.searchParams.get('tab') ?? '';
          waiting.set(id, { res, timer: setTimeout(() => answer(id, { error: 'Không thấy tab MoMo Studio đã hỏi — trang bị đóng / tải lại? Hỏi lại từ trang.' }), 8000) });
          res.on('close', () => { const w = waiting.get(id); if (w) { clearTimeout(w.timer); waiting.delete(id); } });
          server.ws.send('momo:call', { id, tab, fn, args });
        }).catch(fail);
        if (url.pathname === '/' || url.pathname === '') {
          if (!bin) return json(res, 503, { error: 'Không tìm thấy Claude CLI — cài `claude` hoặc đặt CLAUDE_BIN' });
          return ask(root, req, res, bin).catch(fail);
        }
        next();
      });
    },
  };
}
