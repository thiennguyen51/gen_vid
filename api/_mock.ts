/* Mock of the Messages API for Ask AI without a key (api/agent.ts): answers a turn with an assistant message in the API's
   own format (content blocks text / tool_use, stop_reason tool_use | end_turn, usage), so the page runs its real loop.
   Stateless, like the API: each turn reads the conversation — the request (the last user text: what to build, then
   "---" and the frame + the attached assets the popup adds) and the tool calls made since, with their results — and plans:
     1. list_templates + list_presets + list_assets (+ list_library without an attached picture, + get_timeline to
        append), in parallel
     2. describe_template of the chosen cover / step (their text limits) — a preset's when the request names its kind
        of content (Kudos, Bách khoa, thông báo, story, quảng cáo, hướng dẫn)
     3. open_in_studio: the preset's blocks, or cover (title, a picture) → one step per clip / picture / line → end;
        assets attached or named in the request (file name), audio assets on the track; "thêm / nối" → append steps
     4. end_turn: what was put on the timeline (or the error)
   A question about what to do next ("làm gì tiếp", "còn thiếu gì"…): next_steps, then its steps as the answer.
   Asking to see / find pictures ("xem hình…", "tìm hình…"): list_library (the topics), then show_library with the topic
   the request names (else its words after "hình" as the search). */
import type Anthropic from '@anthropic-ai/sdk';

type Call = { name: string; input: Record<string, unknown>; result?: string; error?: boolean };
type Tpl = { id: string; kind: string; frame: string; isNew?: boolean };
type Field = { name: string; type: string; maxChars?: number; maxLines?: number };
type Pic = { path: string; name: string; topics: string[] };
type Att = { kind: 'video' | 'đoạn video' | 'hình' | 'audio'; name: string; refs: string[] };
type PresetLite = { id: string; group: string; title: string; frame: string; blocks: (Record<string, unknown> & { template: string; kind?: string })[] };
/** kind of content named in the request → preset group */
const KINDS: [RegExp, string][] = [[/kudos|vinh danh/, 'Kudos'], [/bach khoa/, 'Bách khoa'], [/thong bao|an toan|otp|lua dao/, 'Thông báo'],
  [/story|reels|tiktok/, 'Mạng xã hội'], [/quang cao|performance/, 'Quảng cáo'], [/huong dan/, 'Hướng dẫn sử dụng']];
/** a question about what to do next (folded text) */
const NEXT = /(lam gi|buoc tiep|tiep theo|con thieu|what next|next step)/;
/** asking to see / find pictures (folded text) */
const PICS = /(xem|tim|loc|mo|show)( cac| giup| cho)?( toi| minh)?( cac)? hinh/;
type Listed = { images: { ref: string; name: string }[]; audio: { ref: string; name: string }[]; recordings: { ref: string; name: string; clips: { ref: string }[] }[] };

let seq = 0;
const uid = (p: string) => `${p}_mock${Date.now().toString(36)}${(++seq).toString(36)}`;
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
const textOf = (c: Anthropic.MessageParam['content'] | Anthropic.ToolResultBlockParam['content']) =>
  typeof c === 'string' ? c : (c ?? []).map(b => (b.type === 'text' ? b.text : '')).join('\n');
const json = <T>(s: string | undefined): T | null => { try { return s ? JSON.parse(s) as T : null; } catch { return null; } };

/** the request: the text above "---", the frame and the attachments the popup lists under it */
function request(prompt: string) {
  const [body, ctx = ''] = prompt.split(/\n---\n/);
  const frame = /frame "(ngang|doc|vuong)"/.exec(ctx)?.[1] ?? 'ngang';
  const att: Att[] = [...ctx.matchAll(/^- (đoạn video|video|hình|audio) "(.+?)"[^\n]*?: (asset:\S+(?:, asset:\S+)*)$/gm)]
    .map(m => ({ kind: m[1] as Att['kind'], name: m[2], refs: m[3].split(', ') }));
  const lines = body.split('\n').map(l => l.trim()).filter(Boolean);
  const title = (lines[0] ?? '').replace(/^[-*\d.)\s]+/, '') || 'Clip mới';
  const steps = lines.slice(1).map(l => l.replace(/^(bước\s*)?\d+[.):]\s*|^[-*•]\s*/i, '')).filter(Boolean);
  const want = +(/(\d+)\s*bước/i.exec(body)?.[1] ?? 0);
  return { body, title, steps, want: Math.min(want, 8), frame, att, append: /\b(thêm|nối)\b/i.test(body) };
}

/** the first template of a kind for the frame: the studio's own before the new ones */
function pick(list: Tpl[], kind: string, frame: string) {
  const ok = list.filter(t => t.kind === kind && t.frame === frame);
  const rank = (t: Tpl) => (t.isNew ? 2 : 0) + (t.id.startsWith('banner-') ? 1 : 0);
  return [...ok].sort((a, b) => rank(a) - rank(b))[0]?.id ?? null;
}
/** the Library picture whose topics / name best match the request */
function pictureFor(body: string, pics: Pic[]) {
  const p = fold(body), words = p.split(/[^a-z0-9]+/).filter(w => w.length > 2);
  let best: (Pic & { score: number }) | null = null;
  for (const it of pics) {
    const hay = fold(`${it.topics.join(' ')} ${it.name}`);
    const score = it.topics.filter(t => p.includes(fold(t).split(' & ')[0])).length * 3 + words.filter(w => hay.includes(w)).length;
    if (score && (!best || score > best.score)) best = { ...it, score };
  }
  return best;
}
/** a text within a field's limits: words wrapped onto at most maxLines rows of maxChars, the rest cut */
function fit(text: string, f?: Field) {
  if (!f?.maxChars) return text;
  const rows: string[] = [];
  for (const w of text.split(/\s+/)) {
    const last = rows.length - 1;
    if (last >= 0 && (rows[last] + ' ' + w).length <= f.maxChars) rows[last] += ' ' + w;
    else rows.push(w.slice(0, f.maxChars));
  }
  const max = f.maxLines ?? 1;
  if (rows.length > max) { rows.length = max; rows[max - 1] = rows[max - 1].slice(0, f.maxChars - 1) + '…'; }
  return rows.join('\n');
}

function plan(prompt: string, calls: Call[]): { content: Anthropic.ContentBlock[]; stop: 'tool_use' | 'end_turn' } {
  const r = request(prompt);
  const done = (name: string) => calls.filter(c => c.name === name && c.result != null);
  const say = (text: string): Anthropic.TextBlock => ({ type: 'text', text, citations: null });
  const use = (name: string, input: Record<string, unknown>) => ({ type: 'tool_use', id: uid('toolu'), name, input, caller: { type: 'direct' } } as Anthropic.ToolUseBlock);
  const attPics = r.att.filter(a => a.kind === 'hình');

  // "show me pictures of …": the Library tab, filtered
  if (PICS.test(fold(r.body))) {
    const shown = done('show_library').at(-1);
    if (shown) return { stop: 'end_turn', content: [say(shown.error ? `Không mở được Library: ${shown.result}`
      : `Đã mở tab Library lọc sẵn (${json<{ shown: number }>(shown.result)?.shown ?? 0} hình) — kéo hình vào ô hình ở Inspector hoặc xuống timeline.`)] };
    const lib = done('list_library').at(-1);
    if (!lib) return { stop: 'tool_use', content: [say('Mình xem các chủ đề trong Library.'), use('list_library', {})] };
    const topics = json<{ topics: { topic: string }[] }>(lib.result)?.topics.map(t => t.topic) ?? [];
    const topic = topics.find(t => fold(r.body).includes(fold(t).split(' & ')[0]));
    const query = topic ? undefined : fold(r.body).split(/hinh( anh)?( ve)?/).pop()?.trim().split(/\s+/).slice(0, 2).join(' ') || undefined;
    return { stop: 'tool_use', content: [use('show_library', { ...(topic ? { topic } : {}), ...(query ? { query } : {}) })] };
  }

  // "what next?": the page's own tips
  if (NEXT.test(fold(r.body))) {
    const got = done('next_steps').at(-1);
    if (!got) return { stop: 'tool_use', content: [say('Mình xem clip còn thiếu gì.'), use('next_steps', {})] };
    const steps = json<{ steps: { order: number; todo: string }[] }>(got.result)?.steps ?? [];
    return { stop: 'end_turn', content: [say(steps.length
      ? `Việc nên làm tiếp:\n${steps.slice(0, 4).map(x => `${x.order}. ${x.todo}`).join('\n')}${steps.length > 4 ? `\n… còn ${steps.length - 4} việc nữa.` : ''}\n\nBấm "Chỉ cho tôi" ở ô gợi ý để xem chỗ cần làm.`
      : 'Clip đã xong hết — không còn việc gì phải làm.')] };
  }

  // 4. the clip is on the timeline (or failed): report
  const opened = done('open_in_studio').at(-1);
  if (opened) return { stop: 'end_turn', content: [say(opened.error
    ? `Không đặt được clip lên timeline: ${opened.result}\n\n(Bản giả lập không tự sửa — thử viết tiêu đề ngắn hơn hoặc đổi yêu cầu.)`
    : `Xong — ${r.append ? 'đã nối thêm vào timeline' : `clip "${r.title}" đã nằm trên timeline (khung ${r.frame})`}. Bạn xem preview, sửa từng block ở Inspector rồi bấm Xuất video.\n\n${opened.result}\n\n(Trả lời từ bản giả lập: chưa có API key, các bước được lập theo quy tắc cố định.)`)] };

  // 1. what there is: templates, the page's assets, Library pictures, the timeline (to append)
  const tpls = json<Tpl[]>(done('list_templates')[0]?.result);
  if (!tpls) return { stop: 'tool_use', content: [
    say(`Mình xem các template khung ${r.frame}, asset của trang${attPics.length ? '' : ', hình hợp chủ đề trong Library'}${r.append ? ' và timeline hiện tại' : ''}.`),
    use('list_templates', { frame: r.frame }), ...(r.append ? [] : [use('list_presets', { frame: r.frame })]), use('list_assets', {}),
    ...(attPics.length ? [] : [use('list_library', {})]),
    ...(r.append ? [use('get_timeline', {})] : []),
  ] };
  const presets = json<{ presets: PresetLite[] }>(done('list_presets')[0]?.result)?.presets ?? [];
  const group = KINDS.find(([re]) => re.test(fold(r.body)))?.[1], preset = r.append || !group ? undefined : presets.find(x => x.group === group);
  const first = (k: string) => preset?.blocks.find(b => b.kind === k)?.template ?? null;
  const cover = r.append ? null : preset ? first('cover') : pick(tpls, 'cover', r.frame), step = preset ? first('step') : pick(tpls, 'step', r.frame);
  const end = r.append ? null : preset ? first('end') : pick(tpls, 'end', r.frame);

  // 2. the text limits of the chosen templates
  const described = new Map(done('describe_template').map(c => [String(c.input.template), json<{ fields: Field[] }>(c.result)?.fields ?? []]));
  const need = [cover, step].filter((t): t is string => !!t && !described.has(t));
  if (need.length) return { stop: 'tool_use', content: [
    say(`${preset ? `Dùng preset "${preset.title}" (${preset.group}) làm khung. ` : ''}Chọn ${[cover && `cover ${cover}`, step && `bước ${step}`, end && `end ${end}`].filter(Boolean).join(', ')}. Xem giới hạn chữ của chúng trước khi điền.`),
    ...need.map(t => use('describe_template', { template: t })),
  ] };

  // 3. the clip: attached assets + the ones the request names (by file name)
  const listed = json<Listed>(done('list_assets')[0]?.result) ?? { images: [], audio: [], recordings: [] };
  const named = (n: string) => { const f = fold(n), base = f.replace(/\.[a-z0-9]+$/, ''); return fold(r.body).includes(base); };
  const uniq = (xs: string[]) => [...new Set(xs)];
  const clips = uniq([...r.att.filter(a => a.kind === 'video' || a.kind === 'đoạn video').flatMap(a => a.refs),
    ...listed.recordings.filter(x => named(x.name)).flatMap(x => x.clips.map(c => c.ref))]);
  const pics = uniq([...attPics.flatMap(a => a.refs), ...listed.images.filter(x => named(x.name)).map(x => x.ref)]);
  const sounds = uniq([...r.att.filter(a => a.kind === 'audio').flatMap(a => a.refs), ...listed.audio.filter(x => named(x.name)).map(x => x.ref)]);
  // pictures are the steps' screens unless there are clips: then the first one is the cover's
  const coverOwn = clips.length ? pics[0] : undefined, screens = clips.length ? [] : pics;
  const n = clips.length || Math.max(r.steps.length, screens.length, r.want) || 3;
  const field = (t: string | null, ...names: string[]) => (t ? described.get(t) ?? [] : []).find(f => names.includes(f.name));
  const picField = (cover ? described.get(cover) ?? [] : []).find(f => f.type === 'image')?.name;
  const lib = coverOwn || pics.length ? null : pictureFor(r.body, json<{ items: Pic[] }>(done('list_library')[0]?.result)?.items ?? []);
  const coverPic = coverOwn ?? lib?.path;
  let blocks: Record<string, unknown>[] = [];
  if (preset) {
    // the preset's blocks: the request's title on its cover, its steps / clips take the lines and the assets in order
    const slots = preset.blocks.filter(b => b.kind === 'step' || b.kind === 'clip').length, extra = Math.max(0, (clips.length || r.steps.length) - slots);
    const last = preset.blocks.map(b => b.kind).lastIndexOf(preset.blocks.some(b => b.kind === 'step') ? 'step' : 'clip');
    const src = last < 0 ? preset.blocks : [...preset.blocks.slice(0, last + 1), ...Array.from({ length: extra }, () => ({ ...preset.blocks[last] })), ...preset.blocks.slice(last + 1)];
    let k = 0;
    blocks = src.map(b => {
      const out: Record<string, unknown> = { ...b };
      if (b.kind === 'cover' && cover) out.title = fit(r.title, field(cover, 'title', 'headline'));
      if (b.kind === 'step' || b.kind === 'clip') {
        const i = k++;
        if (b.kind === 'step' && r.steps[i]) out.title = fit(r.steps[i], field(step, 'headline', 'title'));
        const a = clips[i] ?? screens[i];
        if (a) out.asset = a;
      }
      return out;
    });
  }
  if (!preset && cover) blocks.push({ template: cover, title: fit(r.title, field(cover, 'title', 'headline')), ...(coverPic && picField ? { inputs: { [picField]: coverPic } } : {}) });
  if (!preset && step) for (let i = 0; i < n; i++) blocks.push({
    kind: 'step', template: step, title: fit(r.steps[i] ?? `Nội dung bước ${i + 1}`, field(step, 'headline', 'title')),
    ...(clips[i] ? { asset: clips[i] } : screens[i] ? { asset: screens[i] } : {}),
  });
  if (!preset && end) blocks.push({ template: end });
  const audio = sounds.map((ref, i) => ({ file: ref, ...(i ? { volume: .3 } : {}) }));
  return { stop: 'tool_use', content: [
    say(preset ? `Đặt preset "${preset.title}" lên timeline: ${blocks.length} block${cover ? ', tiêu đề của bạn trên cover' : ' (chữ mẫu — sửa ở Inspector)'}${r.steps.length && step ? ', các dòng làm tiêu đề bước' : ''}${clips.length || screens.length ? ', asset gắn vào các bước' : ''}.` : `${r.append ? 'Nối thêm' : 'Đặt lên timeline'} ${blocks.length} block: ${[cover && 'cover', step && `${n} bước${clips.length ? ' (mỗi bước một đoạn video)' : screens.length ? ` (${screens.length} hình làm màn hình)` : ''}`, end && 'end'].filter(Boolean).join(', ')}` +
      `${coverOwn ? '; hình mở đầu: hình đính kèm' : lib ? `; hình mở đầu từ Library: ${lib.name}` : ''}${audio.length ? `; ${audio.length} audio` : ''}.`),
    use('open_in_studio', { frame: r.frame, ...(r.append ? { mode: 'append' } : {}), blocks, ...(audio.length ? { audio } : {}) }),
  ] };
}

export function mockReply(messages: Anthropic.MessageParam[]): Anthropic.Message {
  // the request = the last user message with text (tool results come back as user messages too)
  let at = messages.length - 1;
  while (at > 0 && !(messages[at].role === 'user' && textOf(messages[at].content).trim())) at--;
  const calls = new Map<string, Call>();
  for (const m of messages.slice(at + 1)) for (const b of typeof m.content === 'string' ? [] : m.content) {
    if (b.type === 'tool_use') calls.set(b.id, { name: b.name, input: b.input as Record<string, unknown> });
    else if (b.type === 'tool_result') { const c = calls.get(b.tool_use_id); if (c) { c.result = textOf(b.content); c.error = !!b.is_error; } }
  }
  const { content, stop } = plan(textOf(messages[at].content), [...calls.values()]);
  const size = (v: unknown) => Math.ceil(JSON.stringify(v).length / 4);   // ~ tokens
  return {
    id: uid('msg'), type: 'message', role: 'assistant', model: 'mock', content, stop_reason: stop, stop_sequence: null, stop_details: null,
    usage: { input_tokens: size(messages), output_tokens: size(content) },
  } as Anthropic.Message;
}
