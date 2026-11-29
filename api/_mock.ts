/* Mock of the Messages API for Ask AI without a key (api/agent.ts): answers a turn with an assistant message in the API's
   own format (content blocks text / tool_use, stop_reason tool_use | end_turn, usage), so the page runs its real loop.
   Stateless, like the API: each turn reads the conversation — the request (the last user text: what to build, then
   "---" and the frame + the attached assets the popup adds) and the tool calls made since, with their results — and plans:
     0. the frame: the one the request asks for (FRAME_WORDS: dọc / story / TikTok…, vuông / bài đăng…, ngang / YouTube…),
        else the page's — a switch is said; a frame without step templates (vuông) builds cover → end and says so
     1. list_templates + list_presets + list_assets (+ list_library without an attached picture, + get_timeline to
        append), in parallel
     2. describe_template of the chosen cover / step (their text limits) — a preset's when the request names its kind
        of content (Kudos, Bách khoa, thông báo, story, quảng cáo, hướng dẫn); the request's topic (MoMo service, by
        name or a word for it: TOPIC_WORDS) said and the Library tab filtered to it (show_library)
     3. open_in_studio: the preset's blocks, or cover (title, a picture) → one step per clip / picture / line → end;
        the user's pictures by shape (list_assets size): wide = the service badge (the clip-wide badge / logo field),
        tall = app screens for the steps, the others the cover's picture — the Library only for what they leave empty;
        assets attached or named in the request (file name), audio assets on the track; "thêm / nối" → append steps;
        the cover's Library picture taken from the topic, from the groups that fit its field (coverGroups); the badge,
        without one of the user's, the topic's service icon (Library "BU Icon")
     4. end_turn: what was put on the timeline (or the error)
   A question about what to do next ("làm gì tiếp", "còn thiếu gì"…): next_steps, then its steps as the answer.
   Asking to see / find pictures ("xem hình…", "tìm hình…"): list_library (the topics), then show_library with the topic
   the request names (else its words after "hình" as the search). */
import type Anthropic from '@anthropic-ai/sdk';

type Call = { name: string; input: Record<string, unknown>; result?: string; error?: boolean };
type Tpl = { id: string; kind: string; frame: string; isNew?: boolean };
type Field = { name: string; type: string; shared?: boolean; maxChars?: number; maxLines?: number };
type Pic = { path: string; name: string; group: string; topics: string[] };
/** Library groups that fit a cover picture field, best first: an icon field takes a 3D icon, a main visual / illustration
    a scene (Illustration, Photography) — never "BU Icon" (the services' app icons, logo-like) */
const coverGroups = (field: string) => /icon/i.test(field) ? ['3D', 'Illustration'] : ['Illustration', 'Photography', '3D'];
type Att = { kind: 'video' | 'đoạn video' | 'hình' | 'audio'; name: string; refs: string[] };
type PresetLite = { id: string; group: string; title: string; frame: string; blocks: (Record<string, unknown> & { template: string; kind?: string })[] };
/** kind of content named in the request → preset group */
const KINDS: [RegExp, string][] = [[/kudos|vinh danh/, 'Kudos'], [/bach khoa/, 'Bách khoa'], [/thong bao|an toan|otp|lua dao/, 'Thông báo'],
  [/story|reels|tiktok/, 'Mạng xã hội'], [/quang cao|performance/, 'Quảng cáo'], [/huong dan/, 'Hướng dẫn sử dụng']];
/** the request's topic: a Library topic (public/library/tags.json) by its name or a word for it, in folded text — the
    more specific first */
const TOPIC_WORDS: [RegExp, string][] = [
  [/vietlott|xo so|jackpot/, 'Vietlott'], [/\bqr\b|quet ma/, 'Thanh toán QR'], [/bao mat|lua dao|\botp\b|mat khau|an toan/, 'An toàn bảo mật'],
  [/bao hiem/, 'Bảo hiểm'], [/tiet kiem|dau tu|tui than tai|chung chi quy/, 'Tiết kiệm & Đầu tư'], [/vay tien|vay von|vay nhanh|khoan vay|tin dung|tra sau/, 'Tài chính & Vay'],
  [/chuyen tien|nhan tien|chuyen khoan/, 'Chuyển tiền'], [/nap tien|nap data|\bdata\b|the cao|nap dien thoai/, 'Nạp tiền & Data'],
  [/hoa don|tien dien(?! thoai)|tien nuoc|internet|truyen hinh/, 'Thanh toán hoá đơn'], [/ve may bay|du lich|khach san|\bve tau\b|xe khach/, 'Du lịch & Đi lại'],
  [/giao thong|gui xe|xang|thu phi|\bgrab\b|taxi/, 'Giao thông'], [/phim|game|giai tri|ve xem/, 'Giải trí'],
  [/chi tieu|ngan sach|so thu chi/, 'Quản lý chi tiêu'], [/uu dai|voucher|qua tang|khuyen mai|hoan tien/, 'Ưu đãi & Quà tặng'],
  [/dich vu cong|thue|hanh chinh|bhxh/, 'Dịch vụ công'], [/gioi thieu momo|vi momo|mo vi/, 'Giới thiệu MoMo'],
];
const topicFrom = (body: string) => { const f = fold(body); return TOPIC_WORDS.find(([re]) => re.test(f))?.[1]; };
/** the frame the request asks for (folded text): the format or the platform it names */
const FRAME_WORDS: [RegExp, 'ngang' | 'doc' | 'vuong'][] = [
  // "dọc" / "đọc", "vuông" / "vương" fold alike: the format words only after a word for the clip / frame
  [/(khung|video|clip|dang|ban|man hinh) doc\b|9 ?: ?16|story|tiktok|reels?|shorts/, 'doc'],
  [/(khung|video|clip|dang|ban|hinh) vuong\b|1 ?: ?1|bai dang|\bfeed\b|\bpost\b/, 'vuong'],
  [/(khung|video|clip|dang|ban|man hinh) ngang\b|16 ?: ?9|youtube|\btv\b|man hinh lon|trinh chieu/, 'ngang'],
];
const FRAME_VI = { ngang: 'Ngang 16:9', doc: 'Dọc 9:16', vuong: 'Vuông 1:1' };
const frameFrom = (body: string) => { const f = fold(body); return FRAME_WORDS.find(([re]) => re.test(f))?.[1]; };
/** a question about what to do next (folded text) */
const NEXT = /(lam gi|buoc tiep|tiep theo|con thieu|what next|next step)/;
/** asking to see / find pictures (folded text) */
const PICS = /(xem|tim|loc|mo|show)( cac| giup| cho)?( toi| minh)?( cac)? hinh/;
type Listed = { images: { ref: string; name: string; size?: string }[]; audio: { ref: string; name: string }[]; recordings: { ref: string; name: string; clips: { ref: string }[] }[] };

let seq = 0;
const uid = (p: string) => `${p}_mock${Date.now().toString(36)}${(++seq).toString(36)}`;
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
const textOf = (c: Anthropic.MessageParam['content'] | Anthropic.ToolResultBlockParam['content']) =>
  typeof c === 'string' ? c : (c ?? []).map(b => (b.type === 'text' ? b.text : '')).join('\n');
const json = <T>(s: string | undefined): T | null => { try { return s ? JSON.parse(s) as T : null; } catch { return null; } };

/** the request: the text above "---", the frame and the attachments the popup lists under it */
function request(prompt: string) {
  const [body, ctx = ''] = prompt.split(/\n---\n/);
  const current = /frame "(ngang|doc|vuong)"/.exec(ctx)?.[1] ?? 'ngang', asked = frameFrom(body), frame = asked ?? current;
  const att: Att[] = [...ctx.matchAll(/^- (đoạn video|video|hình|audio) "(.+?)"[^\n]*?: (asset:\S+(?:, asset:\S+)*)$/gm)]
    .map(m => ({ kind: m[1] as Att['kind'], name: m[2], refs: m[3].split(', ') }));
  const lines = body.split('\n').map(l => l.trim()).filter(Boolean);
  const title = (lines[0] ?? '').replace(/^[-*\d.)\s]+/, '') || 'Clip mới';
  const steps = lines.slice(1).map(l => l.replace(/^(bước\s*)?\d+[.):]\s*|^[-*•]\s*/i, '')).filter(Boolean);
  const want = +(/(\d+)\s*bước/i.exec(body)?.[1] ?? 0);
  return { body, title, steps, want: Math.min(want, 8), frame, switched: asked && asked !== current ? asked : null, att, append: /\b(thêm|nối)\b/i.test(body) };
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
    const named = topicFrom(r.body), topic = named && topics.includes(named) ? named : topics.find(t => fold(r.body).includes(fold(t).split(' & ')[0]));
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

  // the request's topic: said once, the Library tab filtered to it (with the next tool calls)
  const topic = topicFrom(r.body), shown = calls.find(c => c.name === 'show_library');
  const libShown = shown && !shown.error ? String(shown.input.topic ?? '') : '';
  const showLib = topic && !shown ? [use('show_library', { topic })] : [];
  const topicSay = topic && !shown ? ` Chủ đề nhận ra: ${topic} — mở tab Library lọc sẵn chủ đề này.` : '';

  // 4. the clip is on the timeline (or failed): report
  const opened = done('open_in_studio').at(-1);
  if (opened) return { stop: 'end_turn', content: [say(opened.error
    ? `Không đặt được clip lên timeline: ${opened.result}\n\n(Bản giả lập không tự sửa — thử viết tiêu đề ngắn hơn hoặc đổi yêu cầu.)`
    : `Xong — ${r.append ? 'đã nối thêm vào timeline' : `clip "${r.title}" đã nằm trên timeline (khung ${r.frame})`}. Bạn xem preview, sửa từng block ở Inspector rồi bấm Xuất video.${libShown ? ` Tab Library đã lọc sẵn chủ đề ${libShown} — kéo hình vào ô hình nếu muốn đổi.` : ''}\n\n${opened.result}\n\n(Trả lời từ bản giả lập: chưa có API key, các bước được lập theo quy tắc cố định.)`)] };

  // 1. what there is: templates, the page's assets, Library pictures, the timeline (to append)
  const tpls = json<Tpl[]>(done('list_templates')[0]?.result);
  if (!tpls) return { stop: 'tool_use', content: [
    say(`${r.switched && !r.append ? `Yêu cầu hợp khung ${FRAME_VI[r.switched]} nên mình dựng ở khung này (timeline sẽ chuyển sang ${FRAME_VI[r.switched]}). ` : ''}Mình xem các template khung ${FRAME_VI[r.frame as keyof typeof FRAME_VI] ?? r.frame}, asset của trang${attPics.length ? ' (hình bạn đính kèm trước)' : ''}, hình hợp chủ đề trong Library${r.append ? ' và timeline hiện tại' : ''}.`),
    use('list_templates', { frame: r.frame }), ...(r.append ? [] : [use('list_presets', { frame: r.frame })]), use('list_assets', {}),
    use('list_library', {}),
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
    say(`${preset ? `Dùng preset "${preset.title}" (${preset.group}) làm khung. ` : ''}Chọn ${[cover && `cover ${cover}`, step && `bước ${step}`, end && `end ${end}`].filter(Boolean).join(', ')}. Xem giới hạn chữ của chúng trước khi điền.${topicSay}`),
    ...need.map(t => use('describe_template', { template: t })), ...showLib,
  ] };

  // 3. the clip: attached assets + the ones the request names (by file name)
  const listed = json<Listed>(done('list_assets')[0]?.result) ?? { images: [], audio: [], recordings: [] };
  const named = (n: string) => { const f = fold(n), base = f.replace(/\.[a-z0-9]+$/, ''); return fold(r.body).includes(base); };
  const uniq = (xs: string[]) => [...new Set(xs)];
  const clips = uniq([...r.att.filter(a => a.kind === 'video' || a.kind === 'đoạn video').flatMap(a => a.refs),
    ...listed.recordings.filter(x => named(x.name)).flatMap(x => x.clips.map(c => c.ref))]);
  const pics = uniq([...attPics.flatMap(a => a.refs), ...listed.images.filter(x => named(x.name)).map(x => x.ref)]);
  const sounds = uniq([...r.att.filter(a => a.kind === 'audio').flatMap(a => a.refs), ...listed.audio.filter(x => named(x.name)).map(x => x.ref)]);
  // the user's pictures by shape: wide → the badge, tall → app screens (steps; none when there are clips), the others →
  // the cover's picture (the first; the rest are screens too when there are no clips)
  const sizeOf = (ref: string) => { const m = /(\d+)×(\d+)/.exec(listed.images.find(x => x.ref === ref)?.size ?? ''); return m ? { w: +m[1], h: +m[2] } : null; };
  const shape = (ref: string) => { const z = sizeOf(ref); return !z ? 'cover' : z.w / z.h >= 2 ? 'badge' : z.h / z.w >= 1.6 ? 'screen' : 'cover'; };
  const badgeOwn = pics.find(x => shape(x) === 'badge'), covers = pics.filter(x => shape(x) === 'cover'), tall = pics.filter(x => shape(x) === 'screen');
  const coverOwn = covers[0], screens = clips.length ? [] : [...tall, ...covers.slice(1)];
  const n = clips.length || Math.max(r.steps.length, screens.length, r.want) || 3;
  const field = (t: string | null, ...names: string[]) => (t ? described.get(t) ?? [] : []).find(f => names.includes(f.name));
  const picField = (cover ? described.get(cover) ?? [] : []).find(f => f.type === 'image' && !f.shared)?.name;   // its picture, not the clip's logo / badge
  const badgeField = (cover ? described.get(cover) ?? [] : []).find(f => f.type === 'image' && f.shared && (f.name === 'badge' || f.name === 'logo'))?.name;
  const libItems = json<{ items: Pic[] }>(done('list_library')[0]?.result)?.items ?? [], ofTopic = topic ? libItems.filter(it => it.topics.includes(topic)) : [];
  // the cover's picture: group by group (the ones that fit the field, best first), the best match of the request among the
  // topic's pictures of that group — the first group with a match wins
  const groups = coverGroups(picField ?? ''), pool = ofTopic.some(it => groups.includes(it.group)) ? ofTopic : libItems;
  const byGroup = groups.map(g => pool.filter(it => it.group === g));
  const lib = coverOwn || !picField ? null
    : byGroup.map(list => pictureFor(r.body, list)).find(Boolean) ?? (byGroup.flat()[0] ? { ...byGroup.flat()[0], score: 0 } : null);
  const coverPic = coverOwn ?? lib?.path;
  // the badge: the user's (wide picture), else the topic's service icon of the Library
  const icons = libItems.filter(it => it.group === 'BU Icon' && (!topic || it.topics.includes(topic)));
  const badgeLib = badgeOwn || !badgeField || !topic ? null : pictureFor(r.body, icons) ?? (icons[0] ? { ...icons[0], score: 0 } : null);
  const badgePic = badgeOwn ?? badgeLib?.path;
  const coverInputs = { ...(coverPic && picField ? { [picField]: coverPic } : {}), ...(badgePic && badgeField ? { [badgeField]: badgePic } : {}) };
  const picNote = `${coverPic && picField ? coverOwn ? '; hình cover: hình của bạn' : `; hình cover từ Library: ${lib!.name}` : ''}${badgeOwn && badgeField ? '; huy hiệu: hình của bạn' : badgeLib ? `; huy hiệu từ Library: ${badgeLib.name}` : ''}`;
  let blocks: Record<string, unknown>[] = [];
  if (preset) {
    // the preset's blocks: the request's title on its cover, its steps / clips take the lines and the assets in order
    const slots = preset.blocks.filter(b => b.kind === 'step' || b.kind === 'clip').length, extra = Math.max(0, (clips.length || r.steps.length) - slots);
    const last = preset.blocks.map(b => b.kind).lastIndexOf(preset.blocks.some(b => b.kind === 'step') ? 'step' : 'clip');
    const src = last < 0 ? preset.blocks : [...preset.blocks.slice(0, last + 1), ...Array.from({ length: extra }, () => ({ ...preset.blocks[last] })), ...preset.blocks.slice(last + 1)];
    let k = 0;
    blocks = src.map(b => {
      const out: Record<string, unknown> = { ...b };
      if (b.kind === 'cover' && cover) {
        out.title = fit(r.title, field(cover, 'title', 'headline'));
        if (Object.keys(coverInputs).length) out.inputs = { ...(b.inputs as Record<string, unknown> | undefined), ...coverInputs };   // its picture, the badge
      }
      if (b.kind === 'step' || b.kind === 'clip') {
        const i = k++;
        if (b.kind === 'step' && r.steps[i]) out.title = fit(r.steps[i], field(step, 'headline', 'title'));
        const a = clips[i] ?? screens[i];
        if (a) out.asset = a;
      }
      return out;
    });
  }
  if (!preset && cover) blocks.push({ template: cover, title: fit(r.title, field(cover, 'title', 'headline')), ...(Object.keys(coverInputs).length ? { inputs: coverInputs } : {}) });
  if (!preset && step) for (let i = 0; i < n; i++) blocks.push({
    kind: 'step', template: step, title: fit(r.steps[i] ?? `Nội dung bước ${i + 1}`, field(step, 'headline', 'title')),
    ...(clips[i] ? { asset: clips[i] } : screens[i] ? { asset: screens[i] } : {}),
  });
  if (!preset && end) blocks.push({ template: end });
  const audio = sounds.map((ref, i) => ({ file: ref, ...(i ? { volume: .3 } : {}) }));
  return { stop: 'tool_use', content: [
    say(preset ? `Đặt preset "${preset.title}" lên timeline: ${blocks.length} block${cover ? ', tiêu đề của bạn trên cover' : ' (chữ mẫu — sửa ở Inspector)'}${r.steps.length && step ? ', các dòng làm tiêu đề bước' : ''}${clips.length || screens.length ? ', asset gắn vào các bước' : ''}${picNote}.` : `${r.append ? 'Nối thêm' : 'Đặt lên timeline'} ${blocks.length} block: ${[cover && 'cover', step && `${n} bước${clips.length ? ' (mỗi bước một đoạn video)' : screens.length ? ` (${screens.length} hình làm màn hình)` : ''}`, end && 'end'].filter(Boolean).join(', ')}` +
      `${picNote}${audio.length ? `; ${audio.length} audio` : ''}.${topicSay}${!step ? ` Khung ${FRAME_VI[r.frame as keyof typeof FRAME_VI] ?? r.frame} chưa có template bước nên chỉ dựng cover → end — cần từng bước thì chọn khung Ngang hoặc Dọc.` : ''}`),
    ...showLib, use('open_in_studio', { frame: r.frame, ...(r.append ? { mode: 'append' } : {}), blocks, ...(audio.length ? { audio } : {}) }),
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
