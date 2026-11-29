/* POST /api/image — a picture made by AI for a template's image field (Ask AI's generate_image tool, src/ai/agent.ts):
   { prompt, width, height, transparent? } → { url: data URL, model }. The same provider as /api/agent (api/_user.ts):
   - openai (OpenAI, Gemini through its OpenAI-compatible endpoint, others with /images/generations): the image model of
     the request (x-ai-image-model, ⚙ Key) else AI_IMAGE_MODEL; the size nearest the field's shape;
   - anthropic: Claude makes no pictures → an error saying so;
   - mock (no key anywhere): a placeholder picture with the prompt written on it, so the flow can be tried.
   Vercel function (Web handlers); served by the dev server too (scripts/agent-dev.ts). */
import { mode, userConfig, type Mode, type UserConfig } from './_user.js';

type Ask = { prompt: string; width: number; height: number; transparent?: boolean };

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** mock: a MoMo-pink card of the field's shape, "Hình AI (giả lập)" + the start of the prompt */
function mockImage(a: Ask) {
  const w = Math.round(a.width), h = Math.round(a.height), fs = Math.max(14, Math.round(Math.min(w, h) / 14));
  const words = a.prompt.split(/\s+/), lines: string[] = [];
  for (const wd of words) { const l = lines[lines.length - 1]; if (l && (l + ' ' + wd).length * fs * .55 < w * .8) lines[lines.length - 1] = l + ' ' + wd; else lines.push(wd); }
  const shown = lines.slice(0, 4), y0 = h / 2 - (shown.length - 1) * fs * .65 + fs * .9;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD6E7"/><stop offset="1" stop-color="#E7D9FF"/></linearGradient></defs>` +
    `<rect width="100%" height="100%" rx="${fs}" fill="url(#g)"/><text x="50%" y="${h / 2 - fs}" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="${fs * 1.1}" fill="#A50064">✦ Hình AI (giả lập)</text>` +
    shown.map((l, i) => `<text x="50%" y="${y0 + i * fs * 1.3}" text-anchor="middle" font-family="sans-serif" font-size="${fs * .8}" fill="#6E6A72">${esc(l)}${i === shown.length - 1 && lines.length > shown.length ? '…' : ''}</text>`).join('') + `</svg>`;
  return 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}

/** the OpenAI images API (/images/generations), b64 back; Gemini's compatible endpoint takes no size / background */
async function openaiImage(a: Ask, cfg: Partial<UserConfig>) {
  const base = (cfg.base || process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''), key = cfg.key || process.env.OPENAI_API_KEY;
  const model = cfg.imageModel || process.env.AI_IMAGE_MODEL;
  if (!model) throw Object.assign(new Error('Chưa có model tạo hình — nhập ở Ask AI → ⚙ Key (ô "Model tạo hình")'), { status: 400 });
  const gemini = base.includes('generativelanguage.googleapis.com'), gpt = /^gpt-image/.test(model);
  const r = a.width / a.height, size = r > 1.2 ? '1536x1024' : r < .83 ? '1024x1536' : '1024x1024';
  const body = { model, prompt: a.prompt, n: 1, ...(gemini ? {} : { size }), ...(gpt ? (a.transparent ? { background: 'transparent' } : {}) : { response_format: 'b64_json' }) };
  const res = await fetch(`${base}/images/generations`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => null) as { data?: { b64_json?: string; url?: string }[]; error?: { message?: string } } | null;
  const d = j?.data?.[0];
  if (!res.ok || !(d?.b64_json || d?.url)) throw Object.assign(new Error(j?.error?.message ?? `${base} trả lỗi ${res.status}`), { status: res.ok ? 502 : res.status });
  return { url: d.b64_json ? `data:image/png;base64,${d.b64_json}` : d.url!, model };
}

export async function POST(req: Request) {
  const a = await req.json().catch(() => null) as Ask | null;
  if (!a?.prompt?.trim() || !(a.width > 0) || !(a.height > 0)) return Response.json({ error: 'Cần prompt, width, height' }, { status: 400 });
  let user: UserConfig | null;
  try { user = userConfig(req); } catch (e) { return Response.json({ error: (e as Error).message }, { status: 400 }); }
  const m: Mode = user?.provider ?? mode();
  try {
    if (m === 'mock') return Response.json({ url: mockImage(a), model: 'mock' });
    if (m === 'anthropic') return Response.json({ error: 'Claude không tạo hình — chọn Gemini / OpenAI ở ⚙ Key để tạo hình, hoặc dùng hình Library.' }, { status: 400 });
    return Response.json(await openaiImage(a, user ?? {}));
  } catch (e) {
    const status = (e as { status?: number })?.status;
    return Response.json({ error: `${m}: ${e instanceof Error ? e.message : String(e)}` }, { status: status && status >= 400 ? status : 502 });
  }
}
