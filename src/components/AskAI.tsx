/* "Ask AI" (button at the bottom right of the preview): a prompt box (+ attached assets: video, picture, audio — picked, dropped, pasted, or a picture
   of the Library) at the bottom, the conversation above it — its text, each tool call as one line of what is being done (✓ / ✗ + the error);
   the Debug switch (kept in this browser; like the Claude CLI engine, in development only) opens each call's input / result JSON and the turn's time, model, tokens.
   Two engines, the tools always run in this very tab (open_in_studio puts the clip on its timeline):
   - API (/api/agent, api/agent.ts): the Messages API with a key, a mock in the same format without one — the loop
     runs here (src/ai/agent.ts); a follow-up resends the conversation. Works in `yarn dev` and on Vercel.
   - Claude CLI (yarn dev on a machine with the CLI; scripts/ask-claude.ts: /api/ask): the prompt goes to `claude -p`
     with the momo-studio MCP server bridged to this tab; a follow-up resumes the CLI session; rendered .mp4 are played inline.
   Attachments are assets of the Asset tab (studioLink.ts): a file attached here is added there (a recording split with
   the default cut, no review), a Library picture too, an existing asset is picked or dragged in from the tab; a chip
   goes when its asset is removed there. They are listed under the prompt ("---") as "asset:<id>", with the frame.
   The chat also says what to do next on the clip (coach.ts — worked out by the page, no AI): the active tip at the
   bottom with "Chỉ cho tôi" / "Bỏ qua", the done ones as "✓" lines in their place; while the popup is closed, the tip
   shows in a bubble under the button (✕: just a dot on the button). The tips can be switched off. */
import { useEffect, useRef, useState } from 'react';
import type Anthropic from '@anthropic-ai/sdk';
import { IMAGE_MIME, LibraryPick } from '../scenes/_kit/ConfigPanel';
import { FRAMES, type FrameId } from './ClipBuilder';
import { TAB } from '../automation';
import { runAgent, type AgentEvent } from '../ai/agent';
import { refOf, studioApp, useStudioAssets, type AssetLite } from '../studioLink';
import { ASSET_MIME } from './ClipBuilder';
import { AiKeySettings } from './AiKeySettings';
import { headersOf, labelOf, loadSettings, type AiSettings } from '../ai/settings';
import { COACH_DISABLED, setCoachOff, showTip, skipTip, useCoach, type CoachEntry } from '../coach';

type Kind = 'video' | 'image' | 'audio';
/** a file being added to the Asset tab (a recording: until it is split) */
type Adding = { key: number; name: string; kind: Kind };
/** a turn: its text and tool calls in order */
type Item = { k: 'text'; text: string } | { k: 'tool'; id: string; name: string; input: unknown; state: 'run' | 'ok' | 'err'; out?: string };
type Turn = { prompt: string; names: string[]; items: Item[]; end?: { ms?: number; cost?: number; note?: string }; error?: string; at: number };
type Engine = 'api' | 'cli';

const EXAMPLES = [
  'Hướng dẫn chuyển tiền qua ngân hàng\n1. Mở app MoMo, bấm Chuyển tiền\n2. Chọn ngân hàng và nhập số tài khoản\n3. Nhập số tiền rồi bấm Xác nhận',
  'Clip giới thiệu bảo hiểm sức khoẻ, 3 bước mua trên MoMo',
];
const ICON: Record<AssetLite['kind'] | Kind, string> = { video: '🎬', recording: '🎬', clip: '🎞', image: '🖼', audio: '♪' };
const MADE = /Đã xuất (\/\S+?\.mp4)/g;   // a video the tools rendered (render_video, build_clip, make_tutorial — mcp/server.mjs)
/** a tool call as the user reads it (the tools of src/ai/tools.ts and mcp/server.mjs) */
const TOOL_VI: Record<string, string> = {
  list_templates: 'Xem các template', describe_template: 'Xem ô nhập của template', list_presets: 'Xem các preset', list_library: 'Tìm hình trong Library',
  list_assets: 'Xem asset của trang', get_asset_images: 'Xem màn hình các đoạn clip', get_timeline: 'Đọc timeline', next_steps: 'Xem việc nên làm tiếp',
  show_library: 'Mở Library lọc sẵn', generate_image: 'Tạo hình bằng AI', open_in_studio: 'Đặt clip lên timeline',
  analyze_recording: 'Tách video quay màn hình', get_segment_images: 'Xem màn hình các đoạn', render_frame: 'Dựng thử một khung hình',
  render_video: 'Xuất video', build_clip: 'Dựng và xuất clip', make_tutorial: 'Dựng và xuất clip hướng dẫn',
};
/** development only (yarn dev): the Claude CLI engine and the Debug switch */
const DEV = import.meta.env.DEV;
const DEBUG_KEY = 'momo.ai.debug';
const readDebug = () => { try { return localStorage.getItem(DEBUG_KEY) === '1'; } catch { return false; } };
const toolName = (n: string) => TOOL_VI[n.replace(/^mcp__[^_]+(?:-[^_]+)*__/, '')] ?? n;
const kindOf = (f: File): Kind | null =>
  /^video\//.test(f.type) || /\.(mp4|mov|webm|m4v)$/i.test(f.name) ? 'video'
  : /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(f.name) ? 'image'
  : /^audio\//.test(f.type) || /\.(mp3|m4a|aac|wav|ogg|flac)$/i.test(f.name) ? 'audio' : null;
/** the answer's text typed out (once: a text already shown stays whole when the chat opens again) */
const typed = new WeakSet<object>();
const CPS = 260;   // characters per second
function TypeText({ item }: { item: { text: string } }) {
  const [n, setN] = useState(() => typed.has(item) ? item.text.length : 0), el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (n >= item.text.length) { typed.add(item); return; }
    const t0 = performance.now(), n0 = n;
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(item.text.length, n0 + Math.ceil((now - t0) / 1000 * CPS));
      setN(k);
      const chat = el.current?.closest('.ai-chat');
      if (chat) chat.scrollTop = chat.scrollHeight;
      if (k < item.text.length) raf = requestAnimationFrame(step); else typed.add(item);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [item]);   // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={el} className="ai-a">{item.text.slice(0, n)}{n < item.text.length && <i className="ai-caret" />}</div>;
}
/** **…** in a tip: names as written on screen, in bold; {play}: the play button as it looks under the preview */
const PLAY_ICON = <i className="ai-ico-play" aria-label="nút phát"><svg viewBox="0 0 24 24" fill="#fff"><path d="M7 4.5v15l13-7.5z" /></svg></i>;
const bold = (s: string) => s.split(/\*\*(.+?)\*\*/).flatMap((x, i) => i % 2 ? [<b key={i}>{x}</b>]
  : x.split('{play}').flatMap((y, j) => j ? [<span key={`${i}.${j}`}>{PLAY_ICON}</span>, y] : [y]));
/** the active tip: what to do, "Chỉ cho tôi" (opens the place, outlines what to use), "Bỏ qua" (not for this clip) */
function CoachMsg({ e, onShow, onClose }: { e: CoachEntry; onShow: () => void; onClose?: () => void }) {
  return (
    <div className={'ai-coach' + (e.tip.wait ? ' wait' : '')}>
      <small>💡 {e.tip.title ?? 'Bước tiếp theo'}{onClose && <button className="lnk asset-x" onClick={onClose} title="Thu gọn (còn chấm trên nút Ask AI)">✕</button>}</small>
      <div>{bold(e.tip.text)}</div>
      {!e.tip.wait && (
        <div className="ai-coach-acts">
          <button className="btn pri sm" onClick={onShow}>Chỉ cho tôi</button>
          <button className="lnk" onClick={() => skipTip(e.tip.id)} title="Không nhắc việc này nữa (cho clip này)">Bỏ qua</button>
        </div>
      )}
    </div>
  );
}
const fmtDur = (s?: number) => s == null || !isFinite(s) ? '' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

export function AskAI({ frame }: { frame: FrameId }) {
  const [open, setOpen] = useState(false), [prompt, setPrompt] = useState(''), [busy, setBusy] = useState(false);
  // attachments: asset ids of the Asset tab (+ files still being added)
  const [sel, setSel] = useState<string[]>([]), [adding, setAdding] = useState<Adding[]>([]), [over, setOver] = useState(false), [skipped, setSkipped] = useState('');
  const { assets } = useStudioAssets();
  const [turns, setTurns] = useState<Turn[]>([]), [session, setSession] = useState('');
  // engines: /api/agent (API or its mock: { mode, model }), the Claude CLI (yarn dev); null = not checked yet
  const [api, setApi] = useState<{ mode: string; model: string } | false | null>(null), [cli, setCli] = useState<boolean | null>(null), [engine, setEngine] = useState<Engine>('api');
  const history = useRef<Anthropic.MessageParam[]>([]);   // API: the conversation
  // the user's own key (⚙ Key, kept in this browser) — none: the server's
  const [mine, setMine] = useState<AiSettings | null>(() => { const s = loadSettings(); return s.key ? s : null; }), [keyOpen, setKeyOpen] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null), fileEl = useRef<HTMLInputElement>(null), seq = useRef(0);
  const stop = useRef<AbortController | null>(null), chat = useRef<HTMLDivElement>(null);
  const coach = useCoach(), tipOn = !coach.off && !!coach.active;
  const [debug, setDebugState] = useState(() => DEV && readDebug());
  const setDebug = (v: boolean) => { setDebugState(v); try { localStorage.setItem(DEBUG_KEY, v ? '1' : '0'); } catch { /* private window */ } };
  const [folded, setFolded] = useState(0);   // the tip (entry key) folded into the dot: the bubble shows again for a new one
  useEffect(() => {
    if (!open) return;
    box.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('keydown', esc); return () => removeEventListener('keydown', esc);
  }, [open]);
  useEffect(() => () => stop.current?.abort(), []);
  useEffect(() => {   // which engines answer here
    if (!open || api !== null) return;
    fetch('/api/agent').then(r => r.ok ? r.json() : false).then(setApi).catch(() => setApi(false));
    if (DEV) fetch('/api/ask/status').then(r => r.ok ? r.json() : null).then(s => setCli(!!s?.ok)).catch(() => setCli(false));
    else setCli(false);
  }, [open, api]);
  useEffect(() => { if (api === false && cli) setEngine('cli'); }, [api, cli]);
  useEffect(() => { chat.current?.scrollTo({ top: chat.current.scrollHeight }); }, [turns, coach.log, open]);

  /** the attached assets that still exist (one removed from the Asset tab leaves the popup too) */
  const att = sel.flatMap(id => assets.filter(a => a.id === id));
  const pick = (id: string | null) => { if (id) setSel(x => x.includes(id) ? x : [...x, id]); };
  /** files → the Asset tab (a recording is split there, no review) → attached */
  const addFiles = (files: Iterable<File>) => {
    const bad: string[] = [];
    for (const f of files) {
      const kind = kindOf(f);
      if (!kind) { bad.push(f.name); continue; }
      const key = ++seq.current;
      setAdding(x => [...x, { key, name: f.name, kind }]);
      studioApp().addFiles([f]).then(([id]) => { pick(id); if (!id) setSkipped(`Không đọc được ${f.name}.`); })
        .finally(() => setAdding(x => x.filter(y => y.key !== key)));
    }
    setSkipped(bad.length ? `Không nhận: ${bad.join(', ')} — chỉ video, hình, audio.` : '');
  };
  const addPicture = (url: string) => pick(studioApp().addLibrary(url));   // a Library picture: picked, or dragged in
  const remove = (id: string) => setSel(x => x.filter(y => y !== id));   // only from the message: the asset stays in the tab
  /** an attachment as the request lists it */
  const line = (a: AssetLite) => {
    if (a.kind === 'image') return `- hình "${a.name}": ${refOf(a.id)}`;
    if (a.kind === 'audio') return `- audio "${a.name}" (${fmtDur(a.dur)}): ${refOf(a.id)}`;
    if (a.kind === 'clip') return `- đoạn video "${a.name}": ${refOf(a.id)}`;
    return `- video "${a.name}" (${fmtDur(a.dur)}), đã tách ${a.clips.length} đoạn: ${a.clips.map(refOf).join(', ')}`;
  };
  const addable = assets.filter(a => a.kind !== 'clip' && !sel.includes(a.id));

  /** the last turn, changed by a streamed event */
  const patch = (f: (t: Turn) => Turn) => setTurns(ts => ts.map((t, i) => i === ts.length - 1 ? f(t) : t));
  const onEvent = (e: Exclude<AgentEvent, { t: 'done' }>) => {
    if (e.t === 'text') patch(t => ({ ...t, items: [...t.items, { k: 'text', text: e.text }] }));
    else if (e.t === 'tool') patch(t => ({ ...t, items: [...t.items, { k: 'tool', id: e.id, name: e.name, input: e.input, state: 'run' }] }));
    else if (e.t === 'result') patch(t => ({ ...t, items: t.items.map(x => x.k === 'tool' && x.id === e.id ? { ...x, state: e.error ? 'err' : 'ok', out: e.text } : x) }));
  };
  /** the request as sent: the text, then the frame and the attachments (by their asset ref) */
  const withContext = (text: string, files: AssetLite[]) =>
    `${text || 'Dựng clip từ các tệp đính kèm.'}\n\n---\n` + [`Khung đang chọn: ${FRAMES[frame].label} (frame "${frame}")`,
      ...(files.length ? ['Tệp đính kèm (asset của trang):', ...files.map(line)] : [])].join('\n');
  const begin = () => {
    const ctrl = new AbortController(); stop.current = ctrl;
    const sent = att, text = prompt.trim();
    setTurns(ts => [...ts, { prompt: text, names: sent.map(a => a.name), items: [], at: Date.now() }]);
    setPrompt(''); setSel([]);
    return { ctrl, sent, text };
  };
  const fail = (ctrl: AbortController, e: unknown) => patch(t => ({ ...t, error: ctrl.signal.aborted ? 'Đã dừng.' : String((e as Error).message ?? e) }));
  /** API engine: the loop runs here, tools on window.studio */
  const askApi = async () => {
    const { ctrl, sent, text } = begin(), t0 = performance.now();
    try {
      const msgs = await runAgent([...history.current, { role: 'user', content: withContext(text, sent) }], e => {
        if (e.t !== 'done') return onEvent(e);
        patch(t => ({ ...t, end: { ms: performance.now() - t0, note: `${e.model} · ${e.usage.input_tokens} → ${e.usage.output_tokens} token${e.stop !== 'end_turn' ? ` · ${e.stop}` : ''}` } }));
      }, ctrl.signal, headersOf(mine));
      history.current = msgs;
    } catch (e) { fail(ctrl, e); } finally { stop.current = null; setBusy(false); }
  };
  /** CLI engine: the prompt to `claude -p`, its events streamed back */
  const askClaude = async () => {
    const { ctrl, sent, text } = begin();
    try {
      const r = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
        body: JSON.stringify({ prompt: withContext(text, sent), session: session || undefined, tab: TAB }) });
      if (!r.ok || !r.body) throw new Error((await r.json().catch(() => null))?.error ?? `Lỗi ${r.status}`);
      const read = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let rest = '';
      for (;;) {
        const { value, done } = await read.read();
        if (done) break;
        const lines = (rest + value).split('\n'); rest = lines.pop() ?? '';
        for (const line of lines) {
          if (!line.trim()) continue;
          const e = JSON.parse(line);
          if (e.t === 'session') setSession(e.id);
          else if (e.t === 'text' || e.t === 'tool' || e.t === 'result') onEvent(e);
          else if (e.t === 'done') { if (e.session) setSession(e.session); patch(t => ({ ...t, end: { ms: e.ms, cost: e.cost }, ...(e.error ? { error: e.text || 'Lỗi' } : {}) })); }
          else if (e.t === 'error') patch(t => ({ ...t, error: e.message }));
        }
      }
    } catch (e) { fail(ctrl, e); } finally { stop.current = null; setBusy(false); }
  };
  const ready = engine === 'api' ? !!api : !!cli;
  const ask = () => {
    if ((!prompt.trim() && !att.length) || busy || !ready || adding.length) return;
    setBusy(true);
    (engine === 'api' ? askApi : askClaude)();
  };
  const fresh = () => { stop.current?.abort(); setTurns([]); setSession(''); history.current = []; };
  const switchTo = (e: Engine) => { if (e !== engine && !busy) { fresh(); setEngine(e); } };
  const drop = {
    onDragOver: (e: React.DragEvent) => { if (['Files', IMAGE_MIME, ASSET_MIME].some(t => e.dataTransfer.types.includes(t))) { e.preventDefault(); setOver(true); } },
    onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault(); setOver(false);
      const asset = e.dataTransfer.getData(ASSET_MIME);   // "<kind>|<id>" from the Asset tab
      if (asset) pick(asset.split('|')[1] ?? null);
      else if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
      else { const url = e.dataTransfer.getData(IMAGE_MIME); if (url) addPicture(url); }
    },
  };
  /** "Chỉ cho tôi" from the popup: closed first, so the place shows */
  const showFromChat = (e: CoachEntry) => { setOpen(false); showTip(e.tip); };
  const done = coach.off ? [] : coach.log.filter(e => e.state === 'done');
  /** the chat in order: turns and done tips by time */
  const feed = [...turns.map((turn, i) => ({ at: turn.at, turn, i })), ...done.map(e => ({ at: e.at, key: 'c' + e.key, done: e }))].sort((a, b) => a.at - b.at);
  /** a turn: the prompt, its text and tool calls in order, the videos made, how it ended */
  const turnView = (t: Turn, i: number) => (
    <div key={i} className="ai-turn">
      <div className="ai-q">{t.prompt || <i>(chỉ tệp đính kèm)</i>}{t.names.length > 0 && <small>📎 {t.names.join(', ')}</small>}</div>
      {t.items.map((x, j) => x.k === 'text' ? <TypeText key={j} item={x} /> : (
        debug ? (
          <details key={j} className={`ai-tool dbg s-${x.state}`}>
            <summary><b>{x.state === 'run' ? '⏳' : x.state === 'ok' ? '✓' : '✗'} {toolName(x.name)}</b> <code>{x.name}</code></summary>
            <pre>{JSON.stringify(x.input, null, 2)}{x.out != null ? `\n\n→ ${x.out}` : ''}</pre>
          </details>
        ) : (
          <div key={j} className={`ai-tool s-${x.state}`}>
            <b>{x.state === 'run' ? '⏳' : x.state === 'ok' ? '✓' : '✗'} {toolName(x.name)}</b>{x.state === 'err' && x.out && <span>{x.out}</span>}
          </div>
        )))}
      {videos(t).map(v => <video key={v} className="ai-vid" src={`/api/ask/file?path=${encodeURIComponent(v)}`} controls preload="metadata" title={v} />)}
      {i === turns.length - 1 && busy && !t.error && !t.end && <div className="ai-wait">Đang nghĩ…</div>}
      {t.error ? <div className="ai-err">{t.error}</div>
        : debug && t.end && <div className="ai-meta">{t.end.ms != null && `${(t.end.ms / 1000).toFixed(1)}s`}{t.end.cost != null && ` · $${t.end.cost.toFixed(3)}`}{t.end.note && ` · ${t.end.note}`}</div>}
    </div>
  );
  const videos = (t: Turn) => [...new Set(t.items.flatMap(x => x.k === 'tool' && x.out ? [...x.out.matchAll(MADE)].map(m => m[1]) : []))];

  return (
    <>
      <span className="ai-btn-w">
        <button className="ai-btn" onClick={() => setOpen(true)} title="Ask AI — nhờ AI dựng clip · xem bước tiếp theo" aria-label="Ask AI">
          {/* sparkles: the big one breathes, the small one twinkles; the gradient behind them drifts (styles.css) */}
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path className="s1" d="M11 5c.7 5 2.3 6.6 7.3 7.3-5 .7-6.6 2.3-7.3 7.3-.7-5-2.3-6.6-7.3-7.3 5-.7 6.6-2.3 7.3-7.3z" />
            <path className="s2" d="M18.5 2.5c.3 1.9.9 2.6 2.9 2.9-2 .3-2.6.9-2.9 2.9-.3-2-.9-2.6-2.9-2.9 2-.3 2.6-1 2.9-2.9z" />
          </svg>
          {tipOn && <i className="ai-dot" title={`Còn ${coach.left} việc nên làm`} />}
        </button>
        {tipOn && !open && folded !== coach.active!.key && (
          <div className="ai-bubble">
            <CoachMsg e={coach.active!} onShow={() => showTip(coach.active!.tip)} onClose={() => setFolded(coach.active!.key)} />
            <button className="lnk ai-bubble-off" onClick={() => setCoachOff(true)} title="Bật lại trong Ask AI">Tắt nhắc</button>
          </div>
        )}
      </span>
      {open && (
        <div className="modal on" onClick={e => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="mbox wide ai-box">
            <div className="zed-bar">
              <h3 style={{ margin: 0 }}>Ask AI</h3>
              {api && cli && (
                <div className="seg ai-view" title="Gọi AI qua đâu">
                  <button className={engine === 'api' ? 'on' : ''} onClick={() => switchTo('api')}>API</button>
                  <button className={engine === 'cli' ? 'on' : ''} onClick={() => switchTo('cli')}>Claude CLI</button>
                </div>
              )}
              {engine === 'api' ? (api ? (mine ? <span className="tag-demo live" title="Key của bạn (⚙ Key), gửi kèm mỗi lần hỏi">API · {labelOf(mine)}</span>
                : <span className={'tag-demo' + (api.mode === 'mock' ? '' : ' live')} title={api.mode === 'mock' ? 'Chưa có API key: /api/agent trả lời bằng bản giả lập, cùng định dạng — nhập key ở ⚙ Key' : `/api/agent → ${api.mode} (key của server)`}>
                  {api.mode === 'mock' ? 'API · giả lập' : `API · ${api.model}`}</span>)
                : api === false && <span className="tag-demo" title="Không có /api/agent (vite preview?)">không có API</span>)
                : cli && <span className="tag-demo live" title="Prompt gửi tới Claude CLI trên máy này (chỉ dùng tool momo-studio)">Claude CLI · local</span>}
              {engine === 'api' && api && <button className={'btn sec sm' + (keyOpen ? ' on' : '')} onClick={() => setKeyOpen(x => !x)} title="Dùng API key của bạn (Gemini, OpenAI, OpenRouter, Claude…)">⚙ Key</button>}
              <span className="sp" />
              {!COACH_DISABLED && <label className="ai-toggle" title="Gợi ý bước tiếp theo khi dựng clip (trang tự kiểm tra, không dùng AI)">
                <input type="checkbox" checked={!coach.off} onChange={e => setCoachOff(!e.target.checked)} /><i />Gợi ý
              </label>}
              {DEV && (
                <label className="ai-toggle" title="Hiện chi tiết từng lệnh tool (input / kết quả JSON), thời gian, model, token (chỉ khi dev)">
                  <input type="checkbox" checked={debug} onChange={e => setDebug(e.target.checked)} /><i />Debug
                </label>
              )}
              {turns.length > 0 && <button className="btn sec sm" onClick={fresh} title="Bỏ lịch sử, hỏi lại từ đầu">Cuộc mới</button>}
              <button className="btn sec sm" onClick={() => setOpen(false)}>Đóng</button>
            </div>

            {keyOpen && engine === 'api' && <AiKeySettings value={mine} onChange={s => { setMine(s); fresh(); }} onClose={() => setKeyOpen(false)} />}
            <div className="ai-out">
              {!turns.length && !done.length && !tipOn ? <div className="ai-empty">{engine === 'api'
                  ? <>Mô tả clip cần dựng, hỏi cách làm, hoặc hỏi "nên làm gì tiếp" — AI dựng clip ngay trên timeline để bạn xem, sửa rồi tự xuất{mine ? ` (dùng key ${labelOf(mine)} của bạn)` : api && api.mode === 'mock' ? ' (chưa có API key nên đang là bản giả lập — nhập key của bạn ở ⚙ Key)' : ''}.</>
                  : <>Prompt gửi tới Claude CLI trên máy này, kèm khung đang chọn và tệp đính kèm. Clip dựng xong nằm trên timeline (muốn file MP4 thì nói rõ).</>}</div>
                : <div className="ai-chat" ref={chat}>
                  {feed.map(x => 'done' in x ? <div key={x.key} className="ai-coach-done">✓ {x.done.tip.done}</div> : turnView(x.turn, x.i))}
                  {tipOn && <CoachMsg e={coach.active!} onShow={() => showFromChat(coach.active!)} />}
                </div>}
            </div>

            <div className={'ai-in' + (over ? ' over' : '')} {...drop}>
              <textarea ref={box} rows={3} value={prompt} placeholder={(turns.length ? 'Hỏi tiếp / sửa yêu cầu…' : 'Mô tả clip cần dựng, vd:\n' + EXAMPLES[0]) + '\n\nĐính kèm video quay màn hình, hình, audio: kéo thả vào đây (cả từ tab Asset), dán, hoặc bấm 📎 — tệp mới được thêm vào tab Asset'}
                onChange={e => setPrompt(e.target.value)}
                onPaste={e => { if (e.clipboardData.files.length) { e.preventDefault(); addFiles(e.clipboardData.files); } }}
                // Enter sends, Shift + Enter breaks the line; not while an IME is composing (Vietnamese Telex / VNI)
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(); } }} />
              {(att.length > 0 || adding.length > 0) && (
                <div className="ai-att">
                  {att.map(a => (
                    <div key={a.id} className={`ai-chip k-${a.kind === 'recording' || a.kind === 'clip' ? 'video' : a.kind}`} title={`${refOf(a.id)} · trong tab Asset`}>
                      {a.kind === 'image' ? <img src={a.url} alt="" /> : <i>{ICON[a.kind]}</i>}
                      <span>{a.name}</span>
                      {(a.kind === 'audio' || a.kind === 'recording') && <em>{fmtDur(a.dur)}{a.kind === 'recording' && ` · ${a.clips.length} đoạn`}</em>}
                      <button onClick={() => remove(a.id)} title="Bỏ khỏi tin nhắn (vẫn còn trong tab Asset)">✕</button>
                    </div>
                  ))}
                  {adding.map(a => (
                    <div key={`+${a.key}`} className={`ai-chip k-${a.kind} wait`} title="Đang thêm vào tab Asset">
                      <i>{ICON[a.kind]}</i><span>{a.name}</span><em>{a.kind === 'video' ? 'đang tách…' : 'đang thêm…'}</em>
                    </div>
                  ))}
                </div>
              )}
              {skipped && <div className="hint" style={{ margin: 0, color: '#c0392b' }}>{skipped}</div>}
              <div className="zed-bar">
                <button className="btn sec sm" onClick={() => fileEl.current?.click()} title="Đính kèm video quay màn hình, hình, audio">📎 Đính kèm</button>
                <LibraryPick label="🖼 Từ Library" onPick={addPicture} />
                {addable.length > 0 && (
                  <select className="ai-pick" value="" onChange={e => pick(e.target.value || null)} title="Đính kèm asset có sẵn trong tab Asset">
                    <option value="">📂 Từ Asset…</option>
                    {addable.map(a => <option key={a.id} value={a.id}>{ICON[a.kind]} {a.name}{a.kind === 'recording' ? ` (${a.clips.length} đoạn)` : ''}</option>)}
                  </select>
                )}
                <input ref={fileEl} type="file" accept="video/*,image/*,audio/*" multiple hidden onChange={e => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }} />
                <span className="hint" style={{ margin: 0 }}>Khung {FRAMES[frame].label} · Enter để gửi · Shift + Enter xuống dòng</span>
                {EXAMPLES.map((x, i) => <button key={i} className="lnk" onClick={() => setPrompt(x)}>Ví dụ {i + 1}</button>)}
                <span className="sp" />
                {busy ? <button className="btn sec sm" onClick={() => stop.current?.abort()}>Dừng</button>
                  : <button className="btn pri sm" disabled={(!prompt.trim() && !att.length) || !ready || adding.length > 0} title={adding.length ? 'Chờ thêm xong tệp vào tab Asset' : undefined} onClick={ask}>Gửi</button>}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
