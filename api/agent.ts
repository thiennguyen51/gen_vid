/* POST /api/agent — one turn of Ask AI: { messages } (the conversation so far, tool results included, in the Messages
   API's format) → the assistant message in that same format (content: text / tool_use…, stop_reason). The loop and the
   tools run in the page (src/ai/agent.ts); this holds the key and adds the system prompt + tools (src/ai/tools.ts).
   Provider (api/_user.ts: the environment's, or the user's own key from Ask AI → ⚙ Key, sent as headers): anthropic
   (api/_anthropic.ts) | openai (any OpenAI-compatible endpoint, api/_openai.ts) | mock (api/_mock.ts, same format, no key).
   GET → { mode, model }. Vercel function (Web handlers); served by the dev server too (scripts/agent-dev.ts). */
import type Anthropic from '@anthropic-ai/sdk';
import { SYSTEM, TOOLS } from '../src/ai/tools.js';
import { ANTHROPIC_MODEL, anthropicReply } from './_anthropic.js';
import { openaiReply } from './_openai.js';
import { mockReply } from './_mock.js';
import { mode, userConfig, type Mode } from './_user.js';

const env = process.env;
const modelOf = (m: Mode) => m === 'mock' ? 'mock' : env.AI_MODEL ?? (m === 'anthropic' ? ANTHROPIC_MODEL : '(chưa đặt AI_MODEL)');

export function GET() {
  const m = mode();
  return Response.json({ mode: m, model: modelOf(m) });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null) as { messages?: Anthropic.MessageParam[] } | null;
  const messages = body?.messages;
  if (!Array.isArray(messages) || !messages.length) return Response.json({ error: 'Cần messages' }, { status: 400 });
  let user: ReturnType<typeof userConfig>;
  try { user = userConfig(req); } catch (e) { return Response.json({ error: (e as Error).message }, { status: 400 }); }
  const m: Mode = user?.provider ?? mode();
  try {
    if (m === 'mock') {   // a moment to "think", as a real model takes: the page shows the turn coming
      await new Promise(r => setTimeout(r, 600 + Math.random() * 600));
      return Response.json(mockReply(messages));
    }
    return Response.json(m === 'anthropic' ? await anthropicReply(SYSTEM, TOOLS, messages, user ?? {}) : await openaiReply(SYSTEM, TOOLS, messages, user ?? {}));
  } catch (e) {
    const status = (e as { status?: number })?.status;
    return Response.json({ error: `${m}: ${e instanceof Error ? e.message : String(e)}` }, { status: status && status >= 400 ? status : 502 });
  }
}
