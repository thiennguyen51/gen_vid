/* POST /api/agent — one turn of Ask AI: { messages } (the conversation so far, tool results included, in the Messages
   API's format) → the assistant message in that same format (content: text / tool_use…, stop_reason). The loop and the
   tools run in the page (src/ai/agent.ts); this holds the key and adds the system prompt + tools (src/ai/tools.ts).
   Provider: AI_PROVIDER = anthropic (api/_anthropic.ts) | openai (any OpenAI-compatible endpoint, api/_openai.ts) | mock
   (api/_mock.ts, same format, no key); unset → the one whose key is set (ANTHROPIC_API_KEY, OPENAI_API_KEY), else mock.
   GET → { mode, model }. Vercel function (Web handlers); served by the dev server too (scripts/agent-dev.ts). */
import type Anthropic from '@anthropic-ai/sdk';
import { SYSTEM, TOOLS } from '../src/ai/tools.js';
import { ANTHROPIC_MODEL, anthropicReply } from './_anthropic.js';
import { openaiReply } from './_openai.js';
import { mockReply } from './_mock.js';

type Mode = 'anthropic' | 'openai' | 'mock';
const env = process.env;
function mode(): Mode {
  const p = env.AI_PROVIDER?.trim().toLowerCase();
  if (p === 'anthropic' || p === 'openai' || p === 'mock') return p;
  return env.ANTHROPIC_API_KEY ? 'anthropic' : env.OPENAI_API_KEY || env.OPENAI_BASE_URL ? 'openai' : 'mock';
}
const modelOf = (m: Mode) => m === 'mock' ? 'mock' : env.AI_MODEL ?? (m === 'anthropic' ? ANTHROPIC_MODEL : '(chưa đặt AI_MODEL)');

export function GET() {
  const m = mode();
  return Response.json({ mode: m, model: modelOf(m) });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null) as { messages?: Anthropic.MessageParam[] } | null;
  const messages = body?.messages;
  if (!Array.isArray(messages) || !messages.length) return Response.json({ error: 'Cần messages' }, { status: 400 });
  const m = mode();
  try {
    if (m === 'mock') return Response.json(mockReply(messages));
    return Response.json(m === 'anthropic' ? await anthropicReply(SYSTEM, TOOLS, messages) : await openaiReply(SYSTEM, TOOLS, messages));
  } catch (e) {
    const status = (e as { status?: number })?.status;
    return Response.json({ error: `${m}: ${e instanceof Error ? e.message : String(e)}` }, { status: status && status >= 400 ? status : 502 });
  }
}
