/* Provider "anthropic" of /api/agent: the Messages API itself (the key / model of the request — the user's — else
   ANTHROPIC_API_KEY / AI_MODEL, default claude-opus-5-5) — the page's messages go as they are, the reply comes back as it is. */
import Anthropic from '@anthropic-ai/sdk';

export const ANTHROPIC_MODEL = 'claude-opus-5-5';

export async function anthropicReply(system: string, tools: Anthropic.Tool[], messages: Anthropic.MessageParam[], cfg: { key?: string; model?: string } = {}) {
  return await new Anthropic(cfg.key ? { apiKey: cfg.key } : {}).beta.messages.create({
    model: cfg.model || process.env.AI_MODEL || ANTHROPIC_MODEL,
    max_tokens: 16000,
    system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],   // tools + system: the stable prefix
    tools: tools as Anthropic.Beta.BetaTool[],
    messages: messages as Anthropic.Beta.BetaMessageParam[],
    thinking: { type: 'adaptive' },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',   // a declined request is re-run on a fallback model in the same call
  });
}
