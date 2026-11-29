/* Which AI a request uses — shared by /api/agent and /api/image. The environment's (AI_PROVIDER = anthropic | openai |
   mock; unset → the one whose key is set: ANTHROPIC_API_KEY, OPENAI_API_KEY, else mock), or the user's own from Ask AI →
   ⚙ Key, sent as headers x-ai-provider, x-ai-key, x-ai-model, x-ai-base (+ x-ai-image-model) — used for that request,
   never stored or logged. */
export type Mode = 'anthropic' | 'openai' | 'mock';
export type UserConfig = { provider: 'anthropic' | 'openai'; key: string; model?: string; base?: string; imageModel?: string };

const env = process.env;
export function mode(): Mode {
  const p = env.AI_PROVIDER?.trim().toLowerCase();
  if (p === 'anthropic' || p === 'openai' || p === 'mock') return p;
  return env.ANTHROPIC_API_KEY ? 'anthropic' : env.OPENAI_API_KEY || env.OPENAI_BASE_URL ? 'openai' : 'mock';
}

const bad = (message: string) => Object.assign(new Error(message), { status: 400 });
/** the user's own key / model / endpoint, if the request has one (else null: the environment's) */
export function userConfig(req: Request): UserConfig | null {
  const h = (k: string) => req.headers.get(k)?.trim() || undefined;
  const key = h('x-ai-key'), provider = h('x-ai-provider');
  if (!key) return null;
  if (provider !== 'anthropic' && provider !== 'openai') throw bad('x-ai-provider chỉ nhận anthropic / openai');
  const base = h('x-ai-base');
  if (base) {   // an https endpoint (http only to this machine, in dev): the server fetches it
    let u: URL;
    try { u = new URL(base); } catch { throw bad('Base URL không hợp lệ'); }
    const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname);
    if (!(u.protocol === 'https:' || (u.protocol === 'http:' && local && !env.VERCEL))) throw bad('Base URL phải là https://');
  }
  return { provider, key, model: h('x-ai-model'), base, imageModel: h('x-ai-image-model') };
}
