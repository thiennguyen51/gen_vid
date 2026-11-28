/* "Ask AI" (top bar) — UI demo of the in-page AI: a prompt box (+ attached assets: video, picture, audio — picked,
   dropped, pasted, or a picture of the Library) above, the answer below — as text, or as the
   calls the page's MCP tools would get (analyze_recording for a screen recording, then build_clip: frame + blocks +
   audio, see mcp/server.mjs). No model is called yet: `mockAnswer` reads the prompt (title on the first line, one step
   per following line / numbered item, topic → library picture) and the attachments, and plans a clip with the real
   templates of the frame, so the structure is the one a model would have to produce. Attached files are named
   "asset:<file>" — in the page they would be assets, not paths on a machine. */
import { useEffect, useRef, useState } from 'react';
import items from 'virtual:library';
import { sceneById, scenesOfKind } from '../scenes/_kit/registry';
import { IMAGE_MIME, LibraryPick } from '../scenes/_kit/ConfigPanel';
import { FRAMES, firstFor, type FrameId } from './ClipBuilder';
import { libraryName } from './LibraryPanel';

type Kind = 'video' | 'image' | 'audio';
/** an attached asset: a file (blob URL, revoked when removed) or a library picture (its app path) */
type Attach = { id: number; kind: Kind; name: string; url: string; ref: string; file: boolean; dur?: number };
type Block = { kind: string; template: string; title?: string; label?: string; image?: string; clip?: { analysis_id: string; segment: number }; inputs?: Record<string, string> };
type Call =
  | { tool: 'analyze_recording'; arguments: { video: string } }
  | { tool: 'build_clip'; arguments: { frame: FrameId; blocks: Block[]; audio?: { file: string; volume?: number }[] } };
type Answer = { text: string; calls: Call[] };

const EXAMPLES = [
  'Hướng dẫn chuyển tiền qua ngân hàng\n1. Mở app MoMo, bấm Chuyển tiền\n2. Chọn ngân hàng và nhập số tài khoản\n3. Nhập số tiền rồi bấm Xác nhận',
  'Clip giới thiệu bảo hiểm sức khoẻ, 3 bước mua trên MoMo',
];
const ICON: Record<Kind, string> = { video: '🎬', image: '🖼', audio: '♪' };
const kindOf = (f: File): Kind | null =>
  /^video\//.test(f.type) || /\.(mp4|mov|webm|m4v)$/i.test(f.name) ? 'video'
  : /^image\//.test(f.type) || /\.(png|jpe?g|webp|gif|avif|svg)$/i.test(f.name) ? 'image'
  : /^audio\//.test(f.type) || /\.(mp3|m4a|aac|wav|ogg|flac)$/i.test(f.name) ? 'audio' : null;
const fmtDur = (s?: number) => s == null || !isFinite(s) ? '' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

/** the library picture whose topic / name best matches the prompt */
function pictureFor(prompt: string) {
  const p = fold(prompt), words = p.split(/[^a-z0-9]+/).filter(w => w.length > 2);
  let best: { url: string; tags: string[]; score: number } | null = null;
  for (const it of items) {
    const hay = fold(`${it.tags.join(' ')} ${it.file.replace(/[-_.]/g, ' ')}`);
    const score = it.tags.filter(t => p.includes(fold(t).split(' & ')[0])).length * 3 + words.filter(w => hay.includes(w)).length;
    if (score && (!best || score > best.score)) best = { url: it.url, tags: it.tags, score };
  }
  return best;
}

function mockAnswer(prompt: string, frame: FrameId, att: Attach[]): Answer {
  const videos = att.filter(a => a.kind === 'video'), images = att.filter(a => a.kind === 'image'), audios = att.filter(a => a.kind === 'audio');
  const lines = prompt.split('\n').map(l => l.trim()).filter(Boolean);
  const title = (lines[0] ?? '').replace(/^[-*\d.)\s]+/, '') || 'Clip mới';
  let steps = lines.slice(1).map(l => l.replace(/^(bước\s*)?\d+[.):]\s*|^[-*•]\s*/i, '')).filter(Boolean);
  // no steps written: as many as the pictures (no recording), or "N bước", or 3 — titles to fill
  const want = videos.length ? 0 : images.length;
  if (steps.length < want || !steps.length) {
    const n = Math.max(want, steps.length || Math.min(+(prompt.match(/(\d+)\s*bước/i)?.[1] ?? 3), 8));
    steps = Array.from({ length: n }, (_, i) => steps[i] ?? `Bước ${i + 1} (cần nội dung)`);
  }
  const pick = (k: 'cover' | 'step' | 'end') => { const all = scenesOfKind(k); return firstFor(all.filter(sc => !sc.isNew), frame) ?? firstFor(all, frame); };   // the studio's own before the extra ones
  const cover = pick('cover'), step = pick('step'), end = pick('end');
  const picField = cover && Object.entries(sceneById(cover)?.config ?? {}).find(([, f]) => f.type === 'image')?.[0];   // its main visual
  // cover picture: an attached one when the pictures are not the steps' screens (there is a recording), else the library's
  const own = videos.length ? images[0] : undefined, lib = own ? null : pictureFor(prompt);
  const coverPic = own?.ref ?? lib?.url;

  const calls: Call[] = videos.map(v => ({ tool: 'analyze_recording', arguments: { video: v.ref } }));
  const rec = videos.length ? 'rec1' : null;   // the analysis_id analyze_recording returns (known only after the call)
  const blocks: Block[] = [];
  if (cover) blocks.push({ kind: 'cover', template: cover, title, ...(coverPic && picField ? { inputs: { [picField]: coverPic } } : {}) });
  if (step) steps.forEach((s, i) => blocks.push({
    kind: 'step', template: step, label: `Bước ${i + 1}`, title: s,
    ...(rec ? { clip: { analysis_id: rec, segment: i + 1 } } : images[i] ? { image: images[i].ref } : {}),
  }));
  if (end) blocks.push({ kind: 'end', template: end });
  // audio: the first file as recorded, the others under it (background music)
  const audio = audios.map((a, i) => ({ file: a.ref, ...(i ? { volume: .3 } : {}) }));
  calls.push({ tool: 'build_clip', arguments: { frame, blocks, ...(audio.length ? { audio } : {}) } });

  const text = [
    `Mình sẽ dựng clip ${FRAMES[frame].label} "${title}" gồm ${blocks.length} block:`,
    ...blocks.map((b, i) => `${i + 1}. ${b.kind === 'cover' ? 'Mở đầu' : b.kind === 'end' ? 'Kết' : b.label} — ${b.template}${b.title ? `: "${b.title}"` : ''}` +
      (b.clip ? ` · đoạn ${b.clip.segment} của ${videos[0].name}` : b.image ? ` · màn hình ${images.find(x => x.ref === b.image)?.name ?? ''}` : '')),
    '',
    ...(videos.length ? [`Tách ${videos.map(v => v.name).join(', ')} thành các đoạn (analyze_recording) trước, rồi gắn đoạn 1…${steps.length} vào các bước — số đoạn thật chỉ biết sau khi tách.` +
      (videos.length > 1 ? ` Bản demo chỉ dùng video đầu cho các bước.` : '')] : []),
    ...(!videos.length && images.length ? [`${images.length} hình đính kèm làm màn hình trong điện thoại của ${Math.min(images.length, steps.length)} bước đầu.`] : []),
    coverPic && picField ? `Hình mở đầu (${picField}): ${own ? `${own.name} (đính kèm)` : `Library — ${lib!.tags.join(', ') || 'không chủ đề'}: ${decodeURIComponent(lib!.url)}`}` : 'Hình mở đầu: placeholder (không có hình hợp chủ đề).',
    ...(audios.length ? [`Audio: ${audios.map((a, i) => `${a.name}${i ? ' (nhạc nền 30%)' : ''}`).join(', ')} — trộn theo track, cắt theo độ dài clip.`] : []),
    !step ? `Khung ${FRAMES[frame].label} chưa có template bước.` : !videos.length && images.length < steps.length ? 'Các bước chưa có hình / đoạn clip chỉ hiện chữ — đính kèm video quay màn hình hoặc ảnh màn hình.' : '',
  ].filter(Boolean).join('\n');
  return { text, calls };
}

export function AskAI({ frame }: { frame: FrameId }) {
  const [open, setOpen] = useState(false), [prompt, setPrompt] = useState(''), [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState<Answer | null>(null), [view, setView] = useState<'text' | 'mcp'>('text'), [copied, setCopied] = useState(false);
  const [att, setAtt] = useState<Attach[]>([]), [over, setOver] = useState(false), [skipped, setSkipped] = useState('');
  const timer = useRef(0), box = useRef<HTMLTextAreaElement>(null), fileEl = useRef<HTMLInputElement>(null), seq = useRef(0), attRef = useRef(att);
  attRef.current = att;
  useEffect(() => {
    if (!open) return;
    box.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('keydown', esc); return () => { removeEventListener('keydown', esc); clearTimeout(timer.current); };
  }, [open]);
  useEffect(() => () => attRef.current.forEach(a => a.file && URL.revokeObjectURL(a.url)), []);

  const addFiles = (files: Iterable<File>) => {
    const bad: string[] = [];
    for (const f of files) {
      const kind = kindOf(f);
      if (!kind) { bad.push(f.name); continue; }
      const a: Attach = { id: ++seq.current, kind, name: f.name, url: URL.createObjectURL(f), ref: `asset:${f.name}`, file: true };
      setAtt(x => [...x, a]);
      if (kind !== 'image') {   // its length, for the chip
        const el = document.createElement(kind); el.preload = 'metadata';
        el.onloadedmetadata = () => setAtt(x => x.map(y => y.id === a.id ? { ...y, dur: el.duration } : y));
        el.src = a.url;
      }
    }
    setSkipped(bad.length ? `Không nhận: ${bad.join(', ')} — chỉ video, hình, audio.` : '');
  };
  const addPicture = (url: string) => {   // picked in the Library, or dragged in
    if (attRef.current.some(a => a.url === url)) return;
    const name = url.startsWith('/library/') ? libraryName(decodeURIComponent(url.split('/').pop() ?? '')) : 'hình';
    setAtt(x => [...x, { id: ++seq.current, kind: 'image', name, url, ref: url.startsWith('/library/') ? decodeURIComponent(url) : `asset:${name}`, file: false }]);
  };
  const remove = (a: Attach) => { if (a.file) URL.revokeObjectURL(a.url); setAtt(x => x.filter(y => y.id !== a.id)); };

  const ask = () => {
    if ((!prompt.trim() && !att.length) || busy) return;
    setBusy(true); setCopied(false);
    timer.current = window.setTimeout(() => { setAnswer(mockAnswer(prompt, frame, att)); setBusy(false); }, 700);   // fake latency
  };
  const json = answer ? JSON.stringify(answer.calls.length === 1 ? answer.calls[0] : answer.calls, null, 2) : '';
  const drop = {
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes('Files') || e.dataTransfer.types.includes(IMAGE_MIME)) { e.preventDefault(); setOver(true); } },
    onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault(); setOver(false);
      if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
      else { const url = e.dataTransfer.getData(IMAGE_MIME); if (url) addPicture(url); }
    },
  };

  return (
    <>
      <button className="btn sec sm ai-btn" onClick={() => setOpen(true)} title="Nhờ AI dựng clip (demo)">✨ Ask AI</button>
      {open && (
        <div className="modal on" onClick={e => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="mbox wide ai-box">
            <div className="zed-bar"><h3 style={{ margin: 0 }}>Ask AI</h3><span className="tag-demo">demo · chưa nối AI</span><span className="sp" /><button className="btn sec sm" onClick={() => setOpen(false)}>Đóng</button></div>

            <div className={'ai-in' + (over ? ' over' : '')} {...drop}>
              <textarea ref={box} rows={5} value={prompt} placeholder={'Mô tả clip cần dựng, vd:\n' + EXAMPLES[0] + '\n\nĐính kèm video quay màn hình, hình, audio: kéo thả vào đây, dán, hoặc bấm 📎'}
                onChange={e => setPrompt(e.target.value)}
                onPaste={e => { if (e.clipboardData.files.length) { e.preventDefault(); addFiles(e.clipboardData.files); } }}
                onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) ask(); }} />
              {att.length > 0 && (
                <div className="ai-att">
                  {att.map(a => (
                    <div key={a.id} className={`ai-chip k-${a.kind}`} title={a.ref}>
                      {a.kind === 'image' ? <img src={a.url} alt="" /> : <i>{ICON[a.kind]}</i>}
                      <span>{a.name}</span>
                      {a.dur != null && <em>{fmtDur(a.dur)}</em>}
                      <button onClick={() => remove(a)} title="Bỏ">✕</button>
                    </div>
                  ))}
                </div>
              )}
              {skipped && <div className="hint" style={{ margin: 0, color: '#c0392b' }}>{skipped}</div>}
              <div className="zed-bar">
                <button className="btn sec sm" onClick={() => fileEl.current?.click()} title="Đính kèm video quay màn hình, hình, audio">📎 Đính kèm</button>
                <LibraryPick label="🖼 Từ Library" onPick={addPicture} />
                <input ref={fileEl} type="file" accept="video/*,image/*,audio/*" multiple hidden onChange={e => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }} />
                <span className="hint" style={{ margin: 0 }}>Khung {FRAMES[frame].label} · ⌘/Ctrl + Enter để gửi</span>
                {EXAMPLES.map((x, i) => <button key={i} className="lnk" onClick={() => setPrompt(x)}>Ví dụ {i + 1}</button>)}
                <span className="sp" />
                <button className="btn pri sm" disabled={(!prompt.trim() && !att.length) || busy} onClick={ask}>{busy ? 'Đang nghĩ…' : 'Gửi'}</button>
              </div>
            </div>

            <div className="ai-out">
              <div className="zed-bar">
                <div className="seg ai-view">
                  <button className={view === 'text' ? 'on' : ''} onClick={() => setView('text')}>Trả lời</button>
                  <button className={view === 'mcp' ? 'on' : ''} onClick={() => setView('mcp')}>Input MCP{answer && answer.calls.length > 1 ? ` (${answer.calls.length} lệnh)` : ''}</button>
                </div>
                <span className="sp" />
                {answer && view === 'mcp' && <button className="lnk" onClick={() => { navigator.clipboard?.writeText(json); setCopied(true); }}>{copied ? 'Đã copy' : 'Copy JSON'}</button>}
              </div>
              {busy ? <div className="ai-empty">Đang nghĩ…</div>
                : !answer ? <div className="ai-empty">Kết quả hiện ở đây — trả lời dạng chữ, hoặc input mà trang sẽ nạp vào tool MCP (<code>analyze_recording</code> nếu có video quay màn hình, rồi <code>build_clip</code>).</div>
                : view === 'text' ? <pre className="ai-text">{answer.text}</pre>
                : <pre className="ai-json">{json}</pre>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
