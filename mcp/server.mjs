#!/usr/bin/env node
/* MCP server of MoMo Studio: lets an AI list the scene templates, read their inputs, look at frames, render MP4s, split
   a screen recording into clips and build a clip from blocks + an audio track (as "Dựng clip" in the UI).
   How: the app is built (vite) to a temp folder and served locally, opened in a headless Chrome (playwright-core);
   every tool calls window.studio.* (src/automation.ts) — the same code as the UI. Nothing here uses an AI model:
   only what a tool returns (JSON, images when asked) reaches the caller.
   From Ask AI in the page (yarn dev, scripts/ask-claude.ts) MOMO_PAGE is set: no build, no Chrome — every call goes to
   the dev server, which hands it to the user's open tab (window.studio there), and open_in_studio puts a clip on its
   timeline.
   Run: node mcp/server.mjs (stdio). Env: CHROME_PATH (default: installed Google Chrome), MOMO_OUT_DIR (default ./out),
   MOMO_PAGE (the dev server's bridge URL to a tab). */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { build, preview } from 'vite';
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.env.MOMO_OUT_DIR ?? path.join(ROOT, 'out'));
const BRIDGE = process.env.MOMO_PAGE;
const log = (...a) => console.error('[momo-studio]', ...a);      // stdout is the MCP channel

/* ---------- browser ---------- */
let boot = null;            // Promise<{ page, close }>
const allowed = new Set();  // local files the tools were given — the only ones the page may read

async function start() {
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'momo-studio-'));
  await build({ root: ROOT, logLevel: 'silent', build: { outDir: dist, emptyOutDir: true } });
  const srv = await preview({ root: ROOT, logLevel: 'silent', build: { outDir: dist }, preview: { port: 5290, strictPort: false, open: false } });
  const url = srv.resolvedUrls.local[0];
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    headless: true, args: ['--autoplay-policy=no-user-gesture-required'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', e => log('page error:', String(e)));
  await page.route('**/__file/**', route => {
    const p = decodeURIComponent(new URL(route.request().url()).pathname.slice('/__file/'.length));
    if (!allowed.has(p)) return route.fulfill({ status: 403, body: 'not allowed' });
    return route.fulfill({ path: p });
  });
  await page.exposeFunction('__studioProgress', (job, p) => jobs.get(job)?.(p));
  await page.goto(url + '#/mcp');
  await page.waitForFunction(() => window.studio?.ready, null, { timeout: 30000 });
  log('ready at', url);
  const close = async () => { await browser.close().catch(() => {}); await srv.close?.(); fs.rmSync(dist, { recursive: true, force: true }); };
  page.on('close', () => { boot = null; });
  return { page, close };
}
const studio = () => (boot ??= start().catch(e => { boot = null; throw e; }));

/* the user's tab through the dev server (the local files it may read go along) */
async function bridge(name, args) {
  const r = await fetch(BRIDGE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fn: name, args, allow: [...allowed] }) })
    .catch(() => { throw new Error('Không nối được dev server của MoMo Studio (yarn dev đã tắt?)'); });
  const j = await r.json().catch(() => ({ error: `dev server trả lỗi ${r.status}` }));
  if (j.error != null) throw new Error(j.error);
  return j.value;
}
async function invoke(name, args) {
  if (BRIDGE) return bridge(name, args);
  const { page } = await studio();
  return page.evaluate(([n, a]) => window.studio[n](...a), [name, args]);
}
/* one call at a time: one page, one canvas */
let queue = Promise.resolve();
function run(fn) { const r = queue.then(fn, fn); queue = r.catch(() => {}); return r; }
const call = (name, ...args) => run(() => invoke(name, args));

/* progress notifications (when the client asks for them) */
const jobs = new Map();
let jobSeq = 0;
function withProgress(extra) {
  const token = extra?._meta?.progressToken, id = `j${++jobSeq}`;
  let last = -1;
  if (token != null) jobs.set(id, p => {
    const v = Math.round(p * 100);
    if (v === last) return; last = v;
    extra.sendNotification({ method: 'notifications/progress', params: { progressToken: token, progress: v, total: 100 } }).catch(() => {});
  });
  return { id, done: () => jobs.delete(id) };
}

/* ---------- local paths in inputs → /__file/… ---------- */
function localPath(s) {
  if (typeof s !== 'string' || !s) return null;
  let p = s.startsWith('file://') ? fileURLToPath(s) : s.startsWith('~/') ? path.join(os.homedir(), s.slice(2)) : s;
  if (!path.isAbsolute(p)) return null;
  p = path.resolve(p);
  return fs.existsSync(p) && fs.statSync(p).isFile() ? p : null;    // /momo/logo.png etc. (app files) are left alone
}
function fileRef(p) { allowed.add(p); return '/__file/' + encodeURIComponent(p); }
const mapSrc = v => { const p = localPath(v); return p ? fileRef(p) : v; };
function prepInputs(inputs = {}) {
  const out = {};
  for (const [k, v] of Object.entries(inputs ?? {})) {
    let val = v;
    if (Array.isArray(val)) val = val.map(it => it && typeof it === 'object' ? { ...it, src: mapSrc(it.src) } : it);
    else if (typeof val === 'string' && val.trim().startsWith('[')) {
      try { const a = JSON.parse(val); if (Array.isArray(a)) val = a.map(it => it && typeof it === 'object' ? { ...it, src: mapSrc(it.src) } : it); } catch { /* plain text */ }
    }
    out[k] = typeof val === 'string' ? mapSrc(val) : typeof val === 'number' || typeof val === 'boolean' ? String(val) : JSON.stringify(val);
  }
  return out;
}
function requireFile(p, what) {
  const f = localPath(p);
  if (!f) throw new Error(`Không thấy ${what}: ${p} (cần đường dẫn tuyệt đối tới file trên máy)`);
  return f;
}

/* ---------- results ---------- */
const saveResult = (key, file) => run(async () => {
  const CH = 4 << 20, parts = [];
  for (let off = 0; ; off += CH) {
    const b64 = await invoke('pull', [key, off, CH]);
    if (!b64) break;
    const buf = Buffer.from(b64, 'base64'); parts.push(buf);
    if (buf.length < CH) break;
  }
  await invoke('drop', [key]);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, Buffer.concat(parts));
  return file;
});
const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; };
function outFile(output, base) {
  if (!output) return path.join(OUT, `${base}-${stamp()}.mp4`);
  const p = path.resolve(output.startsWith('~/') ? path.join(os.homedir(), output.slice(2)) : output);
  return fs.existsSync(p) && fs.statSync(p).isDirectory() ? path.join(p, `${base}-${stamp()}.mp4`) : p;
}
const dataImage = d => ({ type: 'image', data: d.slice(d.indexOf(',') + 1), mimeType: d.slice(5, d.indexOf(';')) });
const text = o => ({ type: 'text', text: typeof o === 'string' ? o : JSON.stringify(o) });   // compact: fewer tokens
const kb = n => n > 1 << 20 ? `${(n / (1 << 20)).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`;
const warn = unknown => unknown?.length ? `\nBỏ qua input không có trong template: ${unknown.join(', ')}` : '';
function tool(handler) {
  return async (args, extra) => {
    try { return await handler(args, extra); }
    catch (e) {   // the page's own message, without the Playwright prefix and the stack
      const m = String(e?.message ?? e).replace(/^page\.evaluate: (Error: )?/, '').split(/\n\s+at /)[0];
      return { isError: true, content: [text(`Lỗi: ${m}`)] };
    }
  };
}

/* ---------- tools ---------- */
const server = new McpServer({ name: 'momo-studio', version: '0.2.0' }, {
  instructions:
    'MoMo Studio: template video MoMo (cover, clip toàn khung, bước có điện thoại + highlight, end, banner motion), khung ngang 1920×1080, dọc 1080×1920 hoặc vuông 1200×1200. ' +
    'Template mặc định dùng hình / chữ placeholder — truyền input thật. ' +
    'Banner / 1 template: list_templates → describe_template → render_frame (xem thử) → render_video. ' +
    'Clip theo loại nội dung có sẵn (hướng dẫn, Kudos, Bách khoa…): list_presets lấy khung block rồi điền nội dung. ' +
    'Clip từ video quay màn hình: analyze_recording (tách thành các đoạn, chỉ JSON) → get_segment_images nếu cần đọc màn hình → ' +
    'build_clip (lắp block tuỳ ý: template, đoạn clip, hình + track audio) hoặc make_tutorial (cover → mọi đoạn → end). ' +
    'Ảnh / video / audio là đường dẫn tuyệt đối trên máy; hình có sẵn của app: list_library (lọc theo chủ đề dịch vụ MoMo) → dùng path của nó. Audio chỉnh được âm lượng (volume 0–2) và tốc độ (speed 0.5–2, giữ cao độ). ' +
    'Gọi từ Ask AI trong trang: list_assets / get_asset_images (asset của trang, dạng asset:<id>), get_timeline, next_steps (người dùng hỏi nên làm gì tiếp), show_library (mở tab Library lọc sẵn cho người dùng), open_in_studio đặt clip lên timeline của người dùng (replace / append, không render).',
});

const Inputs = z.record(z.string(), z.any()).optional().describe('Input theo tên field (xem describe_template). Thiếu field nào thì dùng mặc định (placeholder) của template.');
const Frame = z.enum(['ngang', 'doc', 'vuong']).optional().describe('Khung của clip: ngang 1920×1080 (mặc định), doc 1080×1920 hoặc vuong 1200×1200');
const Audio = z.array(z.object({
  file: z.string().describe('Đường dẫn tuyệt đối tới file audio (.mp3 .m4a .wav), hoặc asset:<id> của trang (list_assets)'),
  start: z.number().min(0).optional().describe('Giây bắt đầu trong clip (mặc định: ngay sau audio trước, audio đầu ở 0)'),
  volume: z.number().min(0).max(2).optional().describe('Âm lượng: 0 = tắt tiếng, 1 = như file gốc (mặc định), 2 = to gấp đôi; vd nhạc nền 0.3 dưới giọng đọc 1'),
  speed: z.number().min(0.5).max(2).optional().describe('Tốc độ phát, giữ nguyên cao độ: 0.5 (chậm, dài gấp đôi) – 2 (nhanh, ngắn một nửa); mặc định 1. Độ dài trên clip = độ dài file / speed'),
})).optional().describe('Track audio: các file trộn lại (mỗi file một âm lượng, tốc độ), cắt theo độ dài clip, fade-out 0,8s ở cuối');
const isAsset = v => typeof v === 'string' && v.startsWith('asset:');   // an asset of the page's Asset tab (Ask AI, MOMO_PAGE)
const audioIn = list => (list ?? []).map(a => ({ url: isAsset(a.file) ? a.file : fileRef(requireFile(a.file, 'audio')), ...(a.start != null ? { start: a.start } : {}), ...(a.volume != null ? { volume: a.volume } : {}), ...(a.speed != null ? { speed: a.speed } : {}) }));
const audioNote = a => !a?.length ? '' : `\nAudio: ${a.map(x => `${x.start}s → ${x.end}s${x.volume != null && x.volume !== 1 ? ` (${Math.round(x.volume * 100)}%)` : ''}${x.speed != null && x.speed !== 1 ? ` (×${x.speed})` : ''}${x.cut ? ' (bị cắt ở cuối clip)' : ''}`).join(', ')}`;

server.registerTool('list_templates', {
  title: 'Danh sách template',
  description: 'Các template video: id, loại (cover / clip / step / content / end; banner có loại cover), khung (ngang / doc / vuong — clip chỉ ghép template cùng khung), thời lượng mặc định, mô tả motion.',
  inputSchema: {
    kind: z.enum(['cover', 'clip', 'step', 'content', 'end', 'banner']).optional().describe('Chỉ lấy một loại (banner = các template banner-*)'),
    frame: Frame,
  },
  annotations: { readOnlyHint: true },
}, tool(async ({ kind, frame }) => {
  let list = await call('listTemplates');
  if (kind) list = list.filter(t => (kind === 'banner' ? t.id.startsWith('banner-') : t.kind === kind));
  if (frame) list = list.filter(t => t.frame === frame);
  return { content: [text(list)] };
}));

server.registerTool('list_presets', {
  title: 'Preset timeline',
  description: 'Bộ timeline dựng sẵn theo loại nội dung (hướng dẫn sử dụng, Kudos, Bách khoa, thông báo, story dọc, quảng cáo…): khung + các block theo thứ tự ' +
    '(template, chữ mẫu, transition) đúng dạng blocks của open_in_studio / build_clip. Preset là tài nguyên chỉ đọc của trang: dùng = sao chép block làm khung, thay chữ, gắn clip / hình / asset rồi gọi tool dựng — kết quả là timeline mới, preset không đổi.',
  inputSchema: {
    group: z.string().optional().describe('Chỉ lấy một nhóm (tên đúng như trong groups)'),
    frame: Frame,
  },
  annotations: { readOnlyHint: true },
}, tool(async ({ group, frame }) => ({ content: [text(await call('listPresets', group, frame))] })));

server.registerTool('list_library', {
  title: 'Hình trong Library',
  description: 'Hình có sẵn của app (public/library: 3D, icon dịch vụ, illustration, ảnh chụp), mỗi hình gắn chủ đề là dịch vụ MoMo ' +
    '(Chuyển tiền, Bảo hiểm, Giao thông…). Trả về danh sách chủ đề (+ số hình) và các hình khớp bộ lọc. ' +
    '`path` của hình dùng thẳng làm input image / images của template (vd icon, visual) hoặc image của block bước.',
  inputSchema: {
    topic: z.string().optional().describe('Chỉ lấy hình của chủ đề này (tên đúng như trong danh sách topics; gọi không lọc để xem danh sách)'),
    query: z.string().optional().describe('Tìm theo tên file / nhóm / chủ đề, không dấu cũng được (vd "voucher", "bao hiem")'),
    group: z.string().optional().describe('Chỉ lấy một nhóm (thư mục): 3D, BU Icon, Illustration, Photography'),
  },
  annotations: { readOnlyHint: true },
}, tool(async ({ topic, query, group }) => ({ content: [text(await call('listLibrary', topic, query, group))] })));

server.registerTool('describe_template', {
  title: 'Input của template',
  description: 'Các field input của một template: tên, kiểu, nhãn, giá trị mặc định (placeholder). ' +
    'Kiểu: text (chuỗi; banner / bước: mỗi dòng 1 hàng, cụm trong "…" thành chip), image / video (đường dẫn file), color (#rrggbb), ' +
    'box ("x,y,w,h" tỉ lệ 0..1 của ảnh), images (mảng [{src, <vùng>: "x,y,w,h"}]), data (JSON do app tạo).',
  inputSchema: { template: z.string().describe('id template') },
  annotations: { readOnlyHint: true },
}, tool(async ({ template }) => ({ content: [text(await call('describeTemplate', template))] })));

server.registerTool('render_frame', {
  title: 'Xem khung hình',
  description: 'Render template với input đã cho tại một hoặc vài thời điểm, trả về ảnh để xem kết quả trước khi xuất video. ' +
    'Mỗi ảnh tốn token: dùng ít mốc và max_size nhỏ khi chỉ cần xem bố cục.',
  inputSchema: {
    template: z.string(),
    inputs: Inputs,
    times: z.array(z.union([z.number(), z.literal('poster')])).max(8).optional().describe('Giây; "poster" = khung đại diện (mặc định). Tối đa 8.'),
    max_size: z.number().int().min(160).max(1920).optional().describe('Cạnh dài của ảnh trả về, px (mặc định 720)'),
    save_dir: z.string().optional().describe('Lưu thêm ảnh PNG kích thước đầy đủ vào thư mục này'),
  },
  annotations: { readOnlyHint: true },
}, tool(async ({ template, inputs, times, max_size, save_dir }) => {
  const ts = times?.length ? times : ['poster'], ins = prepInputs(inputs);
  const r = await call('renderFrames', template, ins, ts, max_size ?? 720, 'jpeg');
  const saved = [];
  if (save_dir) {
    const full = await call('renderFrames', template, ins, ts, 4096, 'png');
    fs.mkdirSync(save_dir, { recursive: true });
    for (const f of full.frames) {
      const p = path.join(save_dir, `${template}_${f.t.toFixed(2)}s.png`);
      fs.writeFileSync(p, Buffer.from(f.dataURL.slice(f.dataURL.indexOf(',') + 1), 'base64')); saved.push(p);
    }
  }
  return {
    content: [
      text(`${template}: ${r.width}×${r.height}, dài ${r.duration.toFixed(2)}s. Khung: ${r.frames.map(f => f.t.toFixed(2) + 's').join(', ')}` +
        (saved.length ? `\nĐã lưu: ${saved.join(', ')}` : '') + warn(r.unknown)),
      ...r.frames.map(f => dataImage(f.dataURL)),
    ],
  };
}));

server.registerTool('render_video', {
  title: 'Xuất video từ template',
  description: 'Xuất MP4 (H.264 30fps, + AAC nếu có audio) từ một hoặc nhiều template nối tiếp nhau (cùng khung hình: ngang, doc hoặc vuong), kèm track audio. ' +
    'Dựng từng khung nên mất lâu hơn độ dài video (khoảng 1–3 lần).',
  inputSchema: {
    segments: z.array(z.object({ template: z.string(), inputs: Inputs })).min(1).describe('Các template theo thứ tự'),
    audio: Audio,
    output: z.string().optional().describe(`File .mp4 hoặc thư mục đích (mặc định ${OUT})`),
  },
}, tool(async ({ segments, audio, output }, extra) => {
  const job = withProgress(extra);
  try {
    const r = await call('renderVideo', segments.map(s => ({ template: s.template, inputs: prepInputs(s.inputs) })), job.id, audioIn(audio));
    const file = await saveResult(r.key, outFile(output, segments.length === 1 ? segments[0].template : 'clip'));
    return { content: [text(`Đã xuất ${file}\n${r.width}×${r.height}, ${r.duration}s, ${r.fps}fps, ${kb(r.bytes)}${r.audio ? `, ${r.audio} audio` : ''}${warn(r.unknown)}`)] };
  } finally { job.done(); }
}));

server.registerTool('analyze_recording', {
  title: 'Tách video quay màn hình thành các đoạn',
  description: 'Đọc video quay màn hình điện thoại và tách thành các đoạn clip (mỗi đoạn = một lần bấm, hoặc 2 lần trên cùng màn): ' +
    'mốc thời gian, vùng bấm, popup. Các đoạn là asset để dùng trong build_clip / make_tutorial. ' +
    'Xử lý ảnh trong trình duyệt, không dùng AI; mất khoảng bằng độ dài video. Chỉ trả JSON — dùng get_segment_images để xem ảnh. ' +
    'Gọi lại với analysis_id + level để đổi cách tách mà không đọc lại video.',
  inputSchema: {
    video: z.string().optional().describe('Đường dẫn tuyệt đối tới video (.mp4/.mov H.264)'),
    analysis_id: z.string().optional().describe('Kết quả phân tích trước đó (chỉ đổi level)'),
    level: z.enum(['mid', 'detail']).optional().describe('mid (mặc định, "Gọn"): gộp tối đa 2 lần bấm trên cùng màn; detail ("Chi tiết"): mỗi lần bấm một đoạn'),
  },
  annotations: { readOnlyHint: true },
}, tool(async ({ video, analysis_id, level }, extra) => {
  if (analysis_id) return { content: [text(await call('relevel', analysis_id, level ?? 'mid'))] };
  if (!video) throw new Error('Cần video hoặc analysis_id');
  const f = requireFile(video, 'video'), job = withProgress(extra);
  try {
    const r = await call('analyze', fileRef(f), path.basename(f), level ?? 'mid', job.id);
    return { content: [text(r), text('Toạ độ box: tỉ lệ 0..1 của khung video (x, y góc trên trái). Dùng đoạn: build_clip với block { clip: { analysis_id, segment } }.')] };
  } finally { job.done(); }
}));

server.registerTool('get_segment_images', {
  title: 'Ảnh màn hình các đoạn',
  description: 'Ảnh màn hình (khung ngay trước lần bấm) của các đoạn đã tách, để đọc nội dung và viết tiêu đề. Mỗi ảnh khoảng vài trăm token ở 600px.',
  inputSchema: {
    analysis_id: z.string(),
    segments: z.array(z.number().int().min(1)).optional().describe('Chỉ lấy các đoạn này (mặc định: tất cả)'),
    image_height: z.number().int().min(200).max(900).optional().describe('Chiều cao ảnh, px (mặc định 600)'),
    save_dir: z.string().optional().describe('Lưu ảnh vào thư mục này thay vì trả về (không tốn token)'),
  },
  annotations: { readOnlyHint: true },
}, tool(async ({ analysis_id, segments, image_height, save_dir }) => {
  const imgs = await call('stepImages', analysis_id, save_dir ? 900 : image_height ?? 600, segments ?? []);
  if (save_dir) {
    fs.mkdirSync(save_dir, { recursive: true });
    const files = imgs.map(im => { const p = path.join(save_dir, `doan${im.segment}_man${im.screen}.jpg`); fs.writeFileSync(p, Buffer.from(im.dataURL.slice(im.dataURL.indexOf(',') + 1), 'base64')); return p; });
    return { content: [text(`Đã lưu ${files.length} ảnh:\n${files.join('\n')}`)] };
  }
  return { content: imgs.flatMap(im => [text(`Đoạn ${im.segment} · màn ${im.screen}`), dataImage(im.dataURL)]) };
}));

const BlockIn = z.object({
  template: z.string().optional().describe('id template (xem list_templates); bỏ trống → template đầu tiên của kind trong khung'),
  kind: z.enum(['cover', 'clip', 'step', 'content', 'end']).optional().describe('Loại block khi không ghi template'),
  clip: z.object({ analysis_id: z.string(), segment: z.number().int().min(1) }).optional()
    .describe('Đoạn clip từ analyze_recording. Không ghi template / kind → block clip toàn khung; kind "step" → điện thoại + highlight'),
  image: z.string().optional().describe('Hình (đường dẫn tuyệt đối, hoặc path từ list_library) làm màn hình trong điện thoại của block bước'),
  asset: z.string().optional().describe('Asset của trang (asset:<id>, list_assets): đoạn clip (kind "step" → điện thoại + highlight, không ghi kind → toàn khung) hoặc hình (block bước). Chỉ khi gọi từ Ask AI trong trang'),
  title: z.string().optional().describe('Tiêu đề (headline / title của template)'),
  title2: z.string().optional().describe('Tiêu đề cho lần bấm thứ 2 (block bước)'),
  transition: z.boolean().optional().describe('Chạy chuyển cảnh cuối của template (template có transition trong list_templates: "text" = chữ rời đi + tối dần, "fade" = tối dần); mặc định tắt'),
  speed: z.number().min(0.5).max(2).optional().describe('Tốc độ animation của cả block: 0.5 (chậm, dài gấp đôi) – 2 (nhanh, ngắn một nửa); mặc định 1'),
  label: z.string().optional().describe('Nhãn block bước, mặc định "Bước N"'),
  inputs: Inputs,
});
const appFile = p => typeof p === 'string' && p.startsWith('/library/') && !localPath(p);   // a picture of the app's library (list_library)
const blockIn = b => ({ ...b, ...(b.image ? { image: appFile(b.image) ? b.image : fileRef(requireFile(b.image, 'hình')) } : {}), inputs: b.inputs ? prepInputs(b.inputs) : undefined });

server.registerTool('build_clip', {
  title: 'Dựng clip từ các block',
  description: 'Dựng MP4 như mục "Dựng clip" của Studio: các block nối tiếp trên track video (mỗi block là một template, ' +
    'có thể mang một đoạn clip đã tách hoặc một hình) + track audio. Mọi block phải hợp khung (ngang / doc / vuong). ' +
    'Ví dụ: [{ kind: "cover", title: "…" }, { clip: { analysis_id, segment: 1 } }, { kind: "step", clip: { analysis_id, segment: 2 }, title: "Bấm …" }, { kind: "end" }].',
  inputSchema: {
    frame: Frame,
    blocks: z.array(BlockIn).min(1).describe('Các block theo thứ tự'),
    audio: Audio,
    output: z.string().optional().describe(`File .mp4 hoặc thư mục đích (mặc định ${OUT})`),
  },
}, tool(async ({ frame, blocks, audio, output }, extra) => {
  const job = withProgress(extra);
  try {
    const r = await call('buildClip', frame ?? 'ngang', blocks.map(blockIn), audioIn(audio), job.id);
    const file = await saveResult(r.key, outFile(output, 'clip'));
    return { content: [text(`Đã xuất ${file}\n${r.width}×${r.height}, ${r.duration}s, ${kb(r.bytes)}\nBlock: ${r.blocks.join(' · ')}` +
      (r.untitled.length ? `\nBlock bước chưa có tiêu đề (dùng "Tiêu đề tạm"): ${r.untitled.join(', ')}` : '') + audioNote(r.audio) + warn(r.unknown))] };
  } finally { job.done(); }
}));

const pageOnly = () => { if (!BRIDGE) throw new Error('Không có tab Studio (chỉ dùng được từ Ask AI trong trang).'); };
server.registerTool('list_assets', {
  title: 'Asset của trang',
  description: 'Tab Asset của tab MoMo Studio đang mở: hình, audio, video quay màn hình (đã tách thành các đoạn clip) — mỗi mục một ref asset:<id> dùng trong open_in_studio / build_clip; on_timeline = đang dùng. ' +
    'Tệp người dùng đính kèm trong Ask AI cũng nằm ở đây. Chỉ khi gọi từ Ask AI trong trang.',
  inputSchema: {},
  annotations: { readOnlyHint: true },
}, tool(async () => { pageOnly(); return { content: [text(await call('listAssets'))] }; }));

server.registerTool('get_asset_images', {
  title: 'Ảnh của asset',
  description: 'Ảnh của asset trang: đoạn clip → ảnh từng màn hình (ngay trước lần bấm), hình → chính nó. Để đọc nội dung, viết tiêu đề.',
  inputSchema: { assets: z.array(z.string()).min(1).describe('asset:<id> (list_assets)'), image_height: z.number().int().min(200).max(900).optional().describe('Chiều cao ảnh, px (mặc định 600)') },
  annotations: { readOnlyHint: true },
}, tool(async ({ assets, image_height }) => {
  pageOnly();
  const imgs = await call('assetImages', assets, image_height ?? 600);
  return { content: imgs.flatMap(im => [text(`${im.ref} · màn ${im.screen}`), dataImage(im.dataURL)]) };
}));

server.registerTool('get_timeline', {
  title: 'Timeline hiện tại',
  description: 'Timeline của tab đang mở: khung, các block (template, asset, input đã sửa, tốc độ, chuyển cảnh), track audio, input dùng chung. Đọc trước khi sửa clip đang có.',
  inputSchema: {},
  annotations: { readOnlyHint: true },
}, tool(async () => { pageOnly(); return { content: [text(await call('getTimeline'))] }; }));

server.registerTool('show_library', {
  title: 'Mở Library lọc sẵn cho người dùng',
  description: 'Mở tab Library của tab đang mở, lọc sẵn theo chủ đề (dịch vụ MoMo — đúng tên trong list_library) và / hoặc từ khoá; người dùng tự chọn hình và kéo vào. Trả về số hình hiện ra và vài tên ví dụ.',
  inputSchema: {
    topic: z.string().optional().describe('Chủ đề, vd "Bảo hiểm" (list_library → topics)'),
    query: z.string().optional().describe('Từ khoá tìm trong tên hình / nhóm'),
  },
}, tool(async ({ topic, query }) => { pageOnly(); return { content: [text(await call('showLibrary', topic, query))] }; }));

server.registerTool('next_steps', {
  title: 'Việc nên làm tiếp',
  description: 'Việc nên làm tiếp trên clip của tab đang mở, theo thứ tự ưu tiên — đúng các gợi ý "Bước tiếp theo" trang đang hiện (timeline trống, block thiếu video, chữ / hình mẫu còn sót, bộ màu, xem lại rồi xuất). Gọi khi người dùng hỏi nên làm gì tiếp.',
  inputSchema: {},
  annotations: { readOnlyHint: true },
}, tool(async () => { pageOnly(); return { content: [text(await call('nextSteps'))] }; }));

server.registerTool('open_in_studio', {
  title: 'Mở clip trên timeline của Studio',
  description: 'Như build_clip (cùng block, audio) nhưng không xuất MP4: đặt clip lên timeline của tab MoMo Studio người dùng đang mở ' +
    'để họ xem preview, sửa tay rồi tự xuất. mode replace (mặc định): thay timeline; append: nối thêm vào cuối (trước block end nếu có), cùng khung. ' +
    'Video / hình / audio theo đường dẫn thành asset mới; asset:<id> dùng asset có sẵn. Nhanh, không render. Chỉ dùng được khi được gọi từ Ask AI trong trang.',
  inputSchema: { frame: Frame, mode: z.enum(['replace', 'append']).optional(), blocks: z.array(BlockIn).min(1).describe('Các block theo thứ tự'), audio: Audio },
}, tool(async ({ frame, mode, blocks, audio }) => {
  pageOnly();
  const r = await call('loadTimeline', frame ?? 'ngang', blocks.map(blockIn), audioIn(audio), mode ?? 'replace');
  return { content: [text(`${r.mode === 'append' ? 'Đã nối thêm vào' : 'Đã đặt lên'} timeline (khung ${frame ?? 'ngang'}): ${r.blocks.join(' · ')}` +
    (r.untitled.length ? `\nBlock bước chưa có tiêu đề (dùng "Tiêu đề tạm"): ${r.untitled.join(', ')}` : '') + audioNote(r.audio) + warn(r.unknown))] };
}));

const Fixed = z.object({ template: z.string(), inputs: Inputs });
server.registerTool('make_tutorial', {
  title: 'Dựng clip hướng dẫn (nhanh)',
  description: 'Lối tắt của build_clip cho một video đã analyze_recording: [cover] → mọi đoạn theo thứ tự → [end], + track audio. ' +
    'as "step" (mặc định): mỗi đoạn là một bước có điện thoại + highlight + tiêu đề (khung ngang); as "clip": mỗi đoạn phát toàn khung.',
  inputSchema: {
    analysis_id: z.string(),
    as: z.enum(['step', 'clip']).optional(),
    frame: Frame,
    steps: z.array(z.object({
      title: z.string().optional().describe('Tiêu đề bước (headline)'),
      title2: z.string().optional().describe('Dòng tiêu đề cho lần bấm thứ 2 (headline2)'),
      label: z.string().optional().describe('Nhãn, mặc định "Bước N"'),
      template: z.string().optional(),
      inputs: Inputs,
    })).optional().describe('Theo thứ tự các đoạn của analyze_recording (as "step")'),
    step_template: z.string().optional().describe('Template bước (mặc định: template step đầu tiên của khung)'),
    cover: Fixed.optional().describe('Màn mở đầu, vd { template: "cover-mv", inputs: { title: "…" } }'),
    end: Fixed.optional().describe('Màn kết'),
    audio: Audio,
    output: z.string().optional().describe(`File .mp4 hoặc thư mục (mặc định ${OUT})`),
  },
}, tool(async ({ analysis_id, as, frame, steps, step_template, cover, end, audio, output }, extra) => {
  const job = withProgress(extra);
  try {
    const r = await call('tutorial', analysis_id,
      (steps ?? []).map(s => ({ ...s, inputs: s.inputs ? prepInputs(s.inputs) : undefined })),
      cover ? { template: cover.template, inputs: prepInputs(cover.inputs) } : null,
      end ? { template: end.template, inputs: prepInputs(end.inputs) } : null,
      step_template ?? null, as ?? 'step', frame ?? 'ngang', audioIn(audio), job.id);
    const file = await saveResult(r.key, outFile(output, 'huong-dan'));
    return { content: [text(`Đã xuất ${file}\n${r.width}×${r.height}, ${r.duration}s, ${kb(r.bytes)}\nBlock: ${r.blocks.join(' · ')}` +
      (r.untitled.length ? `\nBlock bước chưa có tiêu đề (dùng "Tiêu đề tạm"): ${r.untitled.join(', ')}` : '') + audioNote(r.audio) + warn(r.unknown))] };
  } finally { job.done(); }
}));

/* ---------- run ---------- */
await server.connect(new StdioServerTransport());
log('MCP server started (stdio). Output:', OUT);
const quit = async () => { if (boot) (await boot.catch(() => null))?.close(); process.exit(0); };
process.on('SIGINT', quit); process.on('SIGTERM', quit); process.stdin.on('close', quit);
