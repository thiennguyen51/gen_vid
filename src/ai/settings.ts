/* The user's own AI key (Ask AI → ⚙ Key): provider, key, model, endpoint — kept in this browser (localStorage, may be
   unavailable: then only for this visit) and sent with each /api/agent request as headers (api/agent.ts uses it for that
   request instead of the server's environment, never stores it). */
export type ProviderId = 'gemini' | 'openai' | 'openrouter' | 'anthropic' | 'custom';
export type AiSettings = { provider: ProviderId; key: string; model: string; base: string };

/** the providers offered: how the server talks to them (anthropic = Messages API, openai = OpenAI-compatible), their endpoint */
export const PROVIDERS: Record<ProviderId, { label: string; via: 'anthropic' | 'openai'; base: string; model: string; keyUrl?: string; hint: string }> = {
  gemini: { label: 'Google Gemini', via: 'openai', base: 'https://generativelanguage.googleapis.com/v1beta/openai', model: '', keyUrl: 'https://aistudio.google.com/apikey', hint: 'Tên model lấy trong Google AI Studio (vd một model dòng Flash).' },
  openai: { label: 'OpenAI', via: 'openai', base: 'https://api.openai.com/v1', model: '', keyUrl: 'https://platform.openai.com/api-keys', hint: 'Tên model của OpenAI có hỗ trợ gọi tool.' },
  openrouter: { label: 'OpenRouter', via: 'openai', base: 'https://openrouter.ai/api/v1', model: '', keyUrl: 'https://openrouter.ai/keys', hint: 'Tên model dạng nhà-cung-cấp/model, chọn model có hỗ trợ tool.' },
  anthropic: { label: 'Anthropic Claude', via: 'anthropic', base: '', model: 'claude-opus-5-5', keyUrl: 'https://console.anthropic.com/settings/keys', hint: 'Để trống model = claude-opus-5-5.' },
  custom: { label: 'Endpoint chuẩn OpenAI khác', via: 'openai', base: '', model: '', hint: 'Base URL https://… có /chat/completions (Groq, Together, server nội bộ…).' },
};

const STORE = 'momo.ai.settings';
export const EMPTY: AiSettings = { provider: 'gemini', key: '', model: '', base: '' };

export function loadSettings(): AiSettings {
  try { const v = JSON.parse(localStorage.getItem(STORE) ?? 'null'); return v && v.provider in PROVIDERS ? { ...EMPTY, ...v } : EMPTY; }
  catch { return EMPTY; }
}
export function saveSettings(s: AiSettings | null) {
  try { if (s) localStorage.setItem(STORE, JSON.stringify(s)); else localStorage.removeItem(STORE); } catch { /* storage blocked: kept for this visit only */ }
}

/** the headers that make /api/agent use these settings (none without a key: the server's own) */
export function headersOf(s: AiSettings | null): Record<string, string> {
  if (!s?.key.trim()) return {};
  const p = PROVIDERS[s.provider], base = (s.base || p.base).trim(), model = (s.model || p.model).trim();
  return { 'x-ai-provider': p.via, 'x-ai-key': s.key.trim(), ...(model ? { 'x-ai-model': model } : {}), ...(p.via === 'openai' && base ? { 'x-ai-base': base } : {}) };
}
/** what the popup's tag shows for these settings */
export const labelOf = (s: AiSettings) => `${PROVIDERS[s.provider].label}${(s.model || PROVIDERS[s.provider].model) ? ` · ${s.model || PROVIDERS[s.provider].model}` : ''}`;
