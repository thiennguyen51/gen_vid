/* Provider "openai" of /api/agent: any OpenAI-compatible chat completions endpoint (OpenAI, Gemini's OpenAI endpoint,
   OpenRouter, Groq, Ollama…: the base URL / key / model of the request — the user's — else OPENAI_BASE_URL +
   OPENAI_API_KEY + AI_MODEL). The page speaks one format — Messages API
   messages and replies (src/ai/agent.ts) — so this translates both ways:
     system → a system message · tools → functions · tool_use → tool_calls · tool_result → tool messages (pictures in a
     tool result → a user message after them: tool messages take text only) · the reply → an assistant message with
     text / tool_use blocks, finish_reason → stop_reason. */
import type Anthropic from '@anthropic-ai/sdk';

type Part = { type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } };
type ChatMsg =
  | { role: 'system' | 'user'; content: string | Part[] }
  | { role: 'assistant'; content: string | null; tool_calls?: { id: string; type: 'function'; function: { name: string; arguments: string } }[] }
  | { role: 'tool'; tool_call_id: string; content: string };
type Choice = { message: { content?: string | null; tool_calls?: { id: string; function: { name: string; arguments: string } }[] }; finish_reason: string };

/** a tool's JSON schema without `additionalProperties` (the default anyway; some endpoints — Gemini — reject the keyword) */
const schemaOf = (v: unknown): unknown => Array.isArray(v) ? v.map(schemaOf)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'additionalProperties').map(([k, x]) => [k, schemaOf(x)])) : v;
const imageUrl = (b: Anthropic.ImageBlockParam) => b.source.type === 'base64' ? `data:${b.source.media_type};base64,${b.source.data}` : b.source.type === 'url' ? b.source.url : '';

function toChat(system: string, messages: Anthropic.MessageParam[]): ChatMsg[] {
  const out: ChatMsg[] = [{ role: 'system', content: system }];
  for (const m of messages) {
    if (typeof m.content === 'string') { out.push({ role: m.role, content: m.content } as ChatMsg); continue; }
    if (m.role === 'assistant') {
      const text = m.content.flatMap(b => (b.type === 'text' ? [b.text] : [])).join('\n');
      const calls = m.content.flatMap(b => (b.type === 'tool_use' ? [{ id: b.id, type: 'function' as const, function: { name: b.name, arguments: JSON.stringify(b.input ?? {}) } }] : []));
      out.push({ role: 'assistant', content: text || null, ...(calls.length ? { tool_calls: calls } : {}) });
      continue;
    }
    const parts: Part[] = [], pics: Part[] = [];
    for (const b of m.content) {
      if (b.type === 'tool_result') {
        const c = typeof b.content === 'string' ? [{ type: 'text' as const, text: b.content }] : b.content ?? [];
        const text = c.flatMap(x => (x.type === 'text' ? [x.text] : x.type === 'image' ? ['[hình kèm ở tin nhắn sau]'] : [])).join('\n');
        out.push({ role: 'tool', tool_call_id: b.tool_use_id, content: (b.is_error ? 'Lỗi: ' : '') + text });
        for (const x of c) if (x.type === 'image') pics.push({ type: 'image_url', image_url: { url: imageUrl(x) } });
      } else if (b.type === 'text') parts.push({ type: 'text', text: b.text });
      else if (b.type === 'image') parts.push({ type: 'image_url', image_url: { url: imageUrl(b) } });
    }
    if (pics.length) out.push({ role: 'user', content: [{ type: 'text', text: 'Hình của kết quả tool ở trên:' }, ...pics] });
    if (parts.length) out.push({ role: 'user', content: parts });
  }
  return out;
}

export async function openaiReply(system: string, tools: Anthropic.Tool[], messages: Anthropic.MessageParam[], cfg: { key?: string; model?: string; base?: string } = {}): Promise<Anthropic.Message> {
  const model = cfg.model || process.env.AI_MODEL;
  if (!model) throw new Error('Chưa có tên model — nhập ở ⚙ Key của Ask AI (hoặc đặt AI_MODEL)');
  const base = (cfg.base || process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, ''), key = cfg.key || process.env.OPENAI_API_KEY;
  const r = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify({
      model, messages: toChat(system, messages),
      tools: tools.map(t => ({ type: 'function', function: { name: t.name, description: t.description, parameters: schemaOf(t.input_schema) } })),
    }),
  });
  const j = await r.json().catch(() => null) as { model?: string; choices?: Choice[]; usage?: { prompt_tokens?: number; completion_tokens?: number }; error?: { message?: string } } | null;
  if (!r.ok || !j?.choices?.length) throw Object.assign(new Error(j?.error?.message ?? `${base} trả lỗi ${r.status}`), { status: r.ok ? 502 : r.status });
  const { message, finish_reason } = j.choices[0];
  const content: Anthropic.ContentBlock[] = [];
  if (message.content) content.push({ type: 'text', text: message.content, citations: null });
  for (const [i, c] of (message.tool_calls ?? []).entries()) {
    let input: unknown = {};
    try { input = JSON.parse(c.function.arguments || '{}'); } catch { input = {}; }
    content.push({ type: 'tool_use', id: c.id || `call_${Date.now().toString(36)}_${i}`, name: c.function.name, input, caller: { type: 'direct' } } as Anthropic.ToolUseBlock);
  }
  const stop = finish_reason === 'tool_calls' || (message.tool_calls?.length ?? 0) > 0 ? 'tool_use' : finish_reason === 'length' ? 'max_tokens' : 'end_turn';
  return {
    id: `msg_oai_${Date.now().toString(36)}`, type: 'message', role: 'assistant', model: j.model ?? model, content,
    stop_reason: stop, stop_sequence: null, stop_details: null,
    usage: { input_tokens: j.usage?.prompt_tokens ?? 0, output_tokens: j.usage?.completion_tokens ?? 0 },
  } as Anthropic.Message;
}
