/* The Ask AI loop over the Messages API, in the page: send the conversation to /api/agent (api/agent.ts — the real API
   with a key, a mock without), append the assistant message as it came (thinking / fallback blocks included), run its
   tool_use blocks on window.studio (one after another: one canvas), send all their results back in one user message;
   until the model ends its turn. Assets are "asset:<id>" (window.studio resolves them, studioLink.ts). */
import type Anthropic from '@anthropic-ai/sdk';
import type { Studio } from '../automation';
import type { FrameId } from '../components/ClipBuilder';
import { refOf, studioApp } from '../studioLink';

export type AgentEvent =
  | { t: 'text'; text: string }
  | { t: 'tool'; id: string; name: string; input: unknown }
  | { t: 'result'; id: string; error: boolean; text: string }
  | { t: 'done'; model: string; stop: string | null; usage: Anthropic.Usage };

const MAX_TURNS = 20;
const studio = () => (window as unknown as { studio: Studio }).studio;
type In = Record<string, unknown>;

const text = (v: unknown) => JSON.stringify(v);
/** one tool on window.studio → the tool_result content (compact JSON, or text + pictures); headers: the user's key (generate_image) */
async function runTool(name: string, i: In, headers: Record<string, string>): Promise<Anthropic.ToolResultBlockParam['content']> {
  const s = studio();
  switch (name) {
    case 'list_templates': {
      const frame = i.frame as string | undefined;
      return text(s.listTemplates().filter(t => (!i.kind || t.kind === i.kind) && (!frame || t.frame === frame)));
    }
    case 'describe_template': return text(s.describeTemplate(String(i.template)));
    case 'list_presets': return text(s.listPresets(i.group as string | undefined, i.frame as FrameId | undefined));
    case 'list_library': return text(s.listLibrary(i.topic as string | undefined, i.query as string | undefined, i.group as string | undefined));
    case 'list_assets': return text(s.listAssets());
    case 'get_timeline': return text(s.getTimeline());
    case 'next_steps': return text(s.nextSteps());
    case 'show_library': return text(s.showLibrary(i.topic as string | undefined, i.query as string | undefined));
    case 'get_asset_images': {
      const imgs = await s.assetImages((i.assets as string[] | undefined) ?? [], Number(i.image_height ?? 600));
      return imgs.flatMap(im => [
        { type: 'text' as const, text: `${im.ref} · màn ${im.screen}` },
        { type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data: im.dataURL.slice(im.dataURL.indexOf(',') + 1) } },
      ]);
    }
    case 'generate_image': {   // /api/image (same provider / key as the chat) → a picture of the Asset tab
      const prompt = String(i.prompt ?? '').trim(), name = String(i.name ?? '').trim() || prompt.slice(0, 32);
      const r = await fetch('/api/image', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({ prompt, width: Number(i.width), height: Number(i.height), transparent: !!i.transparent }) });
      const j = await r.json().catch(() => null) as { url?: string; model?: string; error?: string } | null;
      if (!r.ok || !j?.url) throw new Error(j?.error ?? `Lỗi ${r.status}`);
      const blob = await (await fetch(j.url)).blob();
      const ext = blob.type.includes('svg') ? 'svg' : blob.type.includes('jpeg') ? 'jpg' : 'png';
      const [id] = await studioApp().addFiles([new File([blob], `AI · ${name}.${ext}`, { type: blob.type || 'image/png' })]);
      if (!id) throw new Error('Không thêm được hình vào tab Asset');
      return `Đã tạo hình ${refOf(id)} (${j.model}), thêm vào tab Asset với tên "AI · ${name}" — truyền ${refOf(id)} vào input hình.`;
    }
    case 'open_in_studio': {
      const audio = ((i.audio as In[] | undefined) ?? []).map(a => ({ url: String(a.file), start: a.start as number | undefined, volume: a.volume as number | undefined, speed: a.speed as number | undefined }));
      const r = await s.loadTimeline((i.frame as FrameId | undefined) ?? 'ngang', i.blocks as Parameters<Studio['loadTimeline']>[1], audio, i.mode === 'append' ? 'append' : 'replace');
      return `${r.mode === 'append' ? 'Đã nối thêm vào' : 'Đã đặt lên'} timeline: ${r.blocks.join(' · ')}` + (r.untitled.length ? `\nBlock bước chưa có tiêu đề: ${r.untitled.join(', ')}` : '') +
        (r.audio.length ? `\nAudio: ${r.audio.map(a => `${a.start}s → ${a.end}s`).join(', ')}` : '') + (r.unknown.length ? `\nBỏ qua input không có: ${r.unknown.join(', ')}` : '');
    }
  }
  throw new Error(`Không có tool ${name}`);
}
const shown = (c: Anthropic.ToolResultBlockParam['content']) =>
  typeof c === 'string' ? c : (c ?? []).map(b => (b.type === 'text' ? b.text : '[hình]')).join('\n');

/** run the conversation to the end of the model's turn; returns it with this turn appended */
/** headers: the user's own key / model (src/ai/settings.ts headersOf), none = the server's */
export async function runAgent(history: Anthropic.MessageParam[], on: (e: AgentEvent) => void, signal: AbortSignal, headers: Record<string, string> = {}) {
  const msgs = [...history];
  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const r = await fetch('/api/agent', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ messages: msgs }), signal });
    if (!r.ok) throw new Error((await r.json().catch(() => null))?.error ?? `Lỗi ${r.status}`);
    const m = await r.json() as Anthropic.Message;
    msgs.push({ role: 'assistant', content: m.content as Anthropic.ContentBlockParam[] });
    const uses = m.content.filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use');
    for (const b of m.content) {
      if (b.type === 'text' && b.text.trim()) on({ t: 'text', text: b.text });
      else if (b.type === 'tool_use') on({ t: 'tool', id: b.id, name: b.name, input: b.input });
    }
    if (m.stop_reason !== 'tool_use' || !uses.length) {
      on({ t: 'done', model: m.model, stop: m.stop_reason, usage: m.usage });
      return msgs;
    }
    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const b of uses) {
      signal.throwIfAborted();
      try {
        const content = await runTool(b.name, b.input as In, headers);
        on({ t: 'result', id: b.id, error: false, text: shown(content) });
        results.push({ type: 'tool_result', tool_use_id: b.id, content });
      } catch (e) {
        const msg = String((e as Error)?.message ?? e);
        on({ t: 'result', id: b.id, error: true, text: msg });
        results.push({ type: 'tool_result', tool_use_id: b.id, content: msg, is_error: true });
      }
    }
    msgs.push({ role: 'user', content: results });
  }
  throw new Error(`Dừng sau ${MAX_TURNS} vòng gọi tool`);
}
