/* "Ask AI" (top bar) — the screens of the spec "Luồng AI MoMo Studio":
     W1 Nhập mô tả    the description, the frame, the wanted length, the assets (the ones of the Asset tab; files added
                      here go there too — a screen recording is cut into clips by the app first)
     W2 AI đang dựng  the 5 stages, each with its result when it is done
     W3 Kết quả       the best preset is loaded into the timeline; the top bar shows the preset, its score, "Đổi preset"
                      and "Tạo lại". Every input stays editable in the Inspector.
     W4 Đổi preset    the presets kept for this clip (4 at most), what switching keeps / changes / sets aside. Switching
                      does not call the AI again, and inputs the user edited follow into the new preset.
   The pipeline itself (what the AI does, what the code does) is src/lib/aiPlan.ts; the model is called by /api/ai-plan.
   Sửa mô tả, khung hoặc asset → the AI runs again; đổi thời lượng → only the presets are scored and put together again. */
import { useEffect, useRef, useState } from 'react';
import { IMAGE_MIME, LibraryPick } from '../scenes/_kit/ConfigPanel';
import { FRAMES, type FrameId } from './ClipBuilder';
import { LIB_ID, libraryName } from './LibraryPanel';
import { AI_DURATION, PURPOSE_LABEL, WEIGHTS, contextOf, askDraft, buildPlan, diffPresets, type Applied, type Draft, type Plan, type PlanAudio, type PlanPreset } from '../lib/aiPlan';
import type { Asset, VideoSource } from '../types';

const EXAMPLES = [
  'Hướng dẫn thanh toán hoá đơn điện trên MoMo: mở app, chọn Hoá đơn, chọn Điện, nhập mã khách hàng, bấm Thanh toán. Nhấn mạnh tính năng nhắc hạn hằng tháng.',
  'Hướng dẫn bật thanh toán ưu tiên bằng Ví Trả Sau trên MoMo.',
];
const ICON: Record<Asset['kind'], string> = { clip: '🎬', image: '🖼', audio: '♪' };
const STAGES = ['Đọc mô tả', 'Đọc asset', 'Chọn preset', 'Viết nội dung', 'Lắp và kiểm tra'] as const;
type Stage = { state: 'wait' | 'run' | 'done'; text: string };
const WAIT: Stage = { state: 'wait', text: '' };
const fmtDur = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const picName = (url: string) => libraryName(decodeURIComponent(url.split('/').pop() ?? ''));

type Props = {
  frame: FrameId;
  onFrame: (f: FrameId) => void;
  assets: Asset[];
  sources: VideoSource[];
  /** blocks on the timeline now, and how many of them a preset put there */
  blocks: number;
  aiBlocks: number;
  /** inputs the user changed on those blocks (they follow into another preset) */
  edited: number;
  /** a recording is still being cut: its clips are not assets yet */
  splitting: boolean;
  /** files added here: into the assets of the page */
  onFiles: (files: File[]) => void;
  /** context: what the clip is about (for a later "Viết lại" of one field) */
  onApply: (preset: PlanPreset, audio: PlanAudio[], context: string) => Applied;
};

/** the chain of blocks, each as wide as it is long */
function Track({ p, labels }: { p: PlanPreset; labels?: boolean }) {
  return (
    <div className={'ai-track' + (labels ? ' big' : '')}>
      {p.blocks.map((b, i) => <span key={i} className={`k-${b.kind}`} style={{ flex: `${b.seconds} 1 0` }} title={`${b.name} dài ${b.seconds.toFixed(1)} giây`}>{labels && <>{b.name}<small>{b.seconds.toFixed(1)}s</small></>}</span>)}
    </div>
  );
}

export function AskAI({ frame, onFrame, assets, sources, blocks, aiBlocks, edited, splitting, onFiles, onApply }: Props) {
  const [mode, setMode] = useState<null | 'new' | 'switch'>(null);
  const [prompt, setPrompt] = useState(''), [duration, setDuration] = useState(AI_DURATION.default), [other, setOther] = useState(false);
  const [pics, setPics] = useState<string[]>([]), [over, setOver] = useState(false);
  const [stages, setStages] = useState<Stage[] | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  /** what the AI wrote, what it was asked with (the same question is not asked twice), the presets built from it */
  const [draft, setDraft] = useState<{ d: Draft; sig: string } | null>(null), [plan, setPlan] = useState<Plan | null>(null);
  const [curId, setCurId] = useState<string | null>(null), [pick, setPick] = useState<string | null>(null), [note, setNote] = useState('');
  const box = useRef<HTMLTextAreaElement>(null), fileEl = useRef<HTMLInputElement>(null), abort = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!mode) return;
    if (mode === 'new') box.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMode(null); };
    addEventListener('keydown', esc); return () => removeEventListener('keydown', esc);
  }, [mode]);
  useEffect(() => () => abort.current?.abort(), []);
  const asked = useRef('');   // the description the draft was made from

  const mine = assets.filter(a => !a.id.startsWith(LIB_ID));   // Library pictures put on the timeline are not the user's files
  const clips = mine.filter(a => a.kind === 'clip');
  const sig = JSON.stringify([prompt.trim(), frame, mine.map(a => a.id), pics]);
  const addPicture = (url: string) => { if (url.startsWith('/library/')) setPics(x => x.includes(url) ? x : [...x, url]); };
  const ok = !!prompt.trim() && !busy && !splitting;
  const cur = plan?.presets.find(p => p.id === curId) ?? null;
  /** the timeline still holds what a preset put there, in the frame it was made for */
  const live = !!plan && !!cur && aiBlocks > 0 && plan.frame === frame;

  const load = (pl: Plan, d: Draft, id: string) => {
    const p = pl.presets.find(x => x.id === id)!, r = onApply(p, d.audio, contextOf(asked.current, d));
    setCurId(id);
    return { p, r };
  };

  /** fresh: ask the AI even when the question has not changed ("Tạo lại") */
  async function run(fresh = false) {
    if (!ok) return;
    if (blocks > 0 && aiBlocks === 0 && !confirm(`Timeline đang có ${blocks} block — AI sẽ thay bằng clip mới. Tiếp tục?`)) return;
    const ac = new AbortController(); abort.current = ac;
    setErr(''); setNote(''); setBusy(true);
    const st: Stage[] = STAGES.map(() => WAIT), put = (i: number, s: Stage) => { st[i] = s; setStages([...st]); };
    const taps = clips.reduce((n, a) => n + (a.kind === 'clip' ? a.units.filter(u => u.hl).length : 0), 0);
    put(1, { state: 'done', text: clips.length ? `${clips.length} đoạn video · ${taps} điểm bấm` : mine.some(a => a.kind === 'image') ? `${mine.filter(a => a.kind === 'image').length} hình · không có video` : 'Không có asset — bước chỉ có chữ' });
    try {
      let d = !fresh && draft?.sig === sig ? draft.d : null;
      if (!d) {
        d = await askDraft({ description: prompt.trim(), frame, duration, assets: mine, sources, pictures: pics }, s => {
          if (s === 'write') { put(0, { state: 'run', text: 'AI đang đọc…' }); put(3, { state: 'run', text: 'AI đang viết…' }); }
          if (s === 'fix') put(4, { state: 'run', text: 'AI rút gọn chữ vượt giới hạn của template…' });
        }, ac.signal);
        setDraft({ d, sig }); asked.current = prompt.trim();
      }
      const b = d.brief;
      put(0, { state: 'done', text: [PURPOSE_LABEL[b.type], b.service, b.steps.length ? `${b.steps.length} bước` : '', b.chip && `chip “${b.chip}”`].filter(Boolean).join(' · ') });
      put(3, { state: 'done', text: [d.shared.titleLong && `“${d.shared.titleLong.replace(/\n/g, ' ')}”`, d.shared.sub && `“${d.shared.sub.replace(/\n/g, ' ')}”`].filter(Boolean).join(' · ') || `${Object.keys(d.content).length} template · ${d.steps.length} bước` });
      const pl = buildPlan(d, frame, duration, mine, sources);
      if (!pl.presets.length) throw new Error(`Không preset nào dựng được: ${pl.skipped.join('; ') || 'thiếu template cho khung này'}.`);
      setPlan(pl);
      const top = pl.presets[0];
      put(2, { state: 'done', text: `${top.name} (${top.score} điểm)${pl.presets.length > 1 ? ` · ${pl.presets.length - 1} preset dự phòng` : ''}` });
      const { r } = load(pl, d, top.id);
      put(4, { state: 'done', text: `${r.blocks} block · ${top.seconds.toFixed(1)} giây / mục tiêu ${duration} giây${r.kept ? ` · giữ ${r.kept} input đã sửa` : ''}` });
    } catch (e) {
      if (!ac.signal.aborted) setErr(e instanceof Error ? e.message : 'Có lỗi khi gọi AI.');
      setStages(null);
    } finally { if (abort.current === ac) abort.current = null; setBusy(false); }
  }
  function apply(id: string) {
    if (!plan || !draft) return;
    const { p, r } = load(plan, draft.d, id);
    setNote(`Đã đổi sang “${p.name}”: ${r.blocks} block · ${p.seconds.toFixed(1)} giây${r.kept ? ` · giữ ${r.kept} input đã sửa` : ''}.`);
  }
  const openSwitch = () => { setPick(curId); setNote(''); setMode('switch'); };

  const drop = {
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes('Files') || e.dataTransfer.types.includes(IMAGE_MIME)) { e.preventDefault(); setOver(true); } },
    onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault(); setOver(false);
      if (e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]);
      else addPicture(e.dataTransfer.getData(IMAGE_MIME));
    },
  };
  const d = draft?.d, done = !!stages && !busy && stages.every(s => s.state === 'done');
  const sel = plan?.presets.find(p => p.id === pick) ?? cur;
  const diff = plan && cur && sel && sel !== cur ? diffPresets(cur, sel, plan.target) : null;
  const max = Math.max(1, ...(plan?.presets.map(p => p.score) ?? [1]));

  return (
    <>
      <button className="btn sec sm ai-btn" onClick={() => setMode('new')} title="Mô tả clip → AI chọn preset, viết chữ, chọn hình → nạp vào timeline">✨ Ask AI</button>
      {live && cur && plan && (
        <div className="ai-cur" title={`Preset AI đang dùng · mục tiêu ${plan.target} giây`}>
          <span>Preset</span><b>{cur.name}</b><i className="ai-score">{cur.score}</i>
          <button className="lnk" onClick={openSwitch}>⇄ Đổi preset</button>
          <button className="lnk" onClick={() => setMode('new')} title={`Mục tiêu ${plan.target} giây — sửa mô tả, thời lượng hoặc gọi lại AI`}>✦ Tạo lại</button>
        </div>
      )}

      {mode === 'new' && (
        <div className="modal on" onClick={e => { if (e.target === e.currentTarget) setMode(null); }}>
          <div className="mbox wide ai-box">
            <div className="zed-bar"><h3 style={{ margin: 0 }}>✨ Ask AI</h3><span className="hint" style={{ margin: 0 }}>Mô tả clip → AI chọn preset, viết chữ, chọn hình → nạp vào timeline</span><span className="sp" /><button className="btn sec sm" onClick={() => setMode(null)}>Đóng</button></div>

            <div className={'ai-in' + (over ? ' over' : '')} {...drop}>
              <label className="ai-lab">Mô tả clip</label>
              <textarea ref={box} rows={4} value={prompt} placeholder={'vd: ' + EXAMPLES[0]}
                onChange={e => setPrompt(e.target.value)}
                onPaste={e => { if (e.clipboardData.files.length) { e.preventDefault(); onFiles([...e.clipboardData.files]); } }}
                onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) run(); }} />
              <div className="ai-row">
                <div>
                  <label className="ai-lab">Kích thước</label>
                  <div className="seg ai-seg">
                    {(Object.keys(FRAMES) as FrameId[]).map(f => <button key={f} className={f === frame ? 'on' : ''} disabled={busy} onClick={() => onFrame(f)}>{FRAMES[f].label}<small>{FRAMES[f].w}×{FRAMES[f].h}</small></button>)}
                  </div>
                </div>
                <div>
                  <label className="ai-lab">Thời lượng mục tiêu</label>
                  <div className="seg ai-seg">
                    {AI_DURATION.choices.map(c => <button key={c} className={!other && duration === c ? 'on' : ''} onClick={() => { setOther(false); setDuration(c); }}>{c} giây</button>)}
                    <button className={other ? 'on' : ''} onClick={() => setOther(true)}>Khác</button>
                    {other && <input type="number" className="ai-num" min={AI_DURATION.min} max={AI_DURATION.max} value={duration} autoFocus
                      onChange={e => setDuration(Math.round(+e.target.value) || 0)}
                      onBlur={() => setDuration(x => Math.min(AI_DURATION.max, Math.max(AI_DURATION.min, x || AI_DURATION.default)))} />}
                  </div>
                </div>
              </div>
              <label className="ai-lab">Asset (không bắt buộc)</label>
              <div className="ai-att">
                {mine.map(a => (
                  <div key={a.id} className={`ai-chip k-${a.kind === 'clip' ? 'video' : a.kind}`} title="Asset của clip (tab Asset)">
                    {a.kind === 'image' ? <img src={a.url} alt="" /> : a.kind === 'clip' && a.units[0].thumbURL ? <img src={a.units[0].thumbURL} alt="" /> : <i>{ICON[a.kind]}</i>}
                    <span>{a.kind === 'clip' ? `Đoạn ${a.n}` : a.name}</span>
                    {a.kind === 'clip' && <em>{fmtDur(a.units[a.units.length - 1].end - a.units[0].a)} · {a.units.filter(u => u.hl).length} lần bấm</em>}
                    {a.kind === 'audio' && <em>{fmtDur(a.dur)}</em>}
                  </div>
                ))}
                {pics.map(u => (
                  <div key={u} className="ai-chip k-image" title="Hình Library muốn dùng">
                    <img src={u} alt="" /><span>{picName(u)}</span>
                    <button onClick={() => setPics(x => x.filter(y => y !== u))} title="Bỏ">✕</button>
                  </div>
                ))}
                <button className="btn sec sm" onClick={() => fileEl.current?.click()} title="Video quay màn hình, ảnh, logo, audio — vào tab Asset">+ Video, ảnh, audio</button>
                <LibraryPick label="🖼 Từ Library" onPick={addPicture} />
                <input ref={fileEl} type="file" accept="video/*,image/*,audio/*" multiple hidden onChange={e => { if (e.target.files) onFiles([...e.target.files]); e.target.value = ''; }} />
              </div>
              {splitting && <div className="hint" style={{ margin: 0 }}>Đang tách video quay màn hình — duyệt cách tách xong mới dựng được (các đoạn clip sẽ thành asset).</div>}
              <div className="zed-bar">
                {EXAMPLES.map((x, i) => <button key={i} className="lnk" onClick={() => setPrompt(x)}>Ví dụ {i + 1}</button>)}
                <span className="sp" />
                {busy ? <button className="btn sec sm" onClick={() => abort.current?.abort()}>Huỷ</button>
                  : <>
                      {draft && <button className="btn sec sm" disabled={!ok} onClick={() => run(true)} title="Gọi lại AI với cùng mô tả">✦ Tạo lại</button>}
                      <button className="btn pri sm" disabled={!ok} onClick={() => run()} title="⌘/Ctrl + Enter">✦ Dựng clip bằng AI</button>
                    </>}
              </div>
            </div>

            <div className="ai-out">
              {err && <div className="ai-err">{err}</div>}
              {!stages ? (!err && <div className="ai-empty">AI đọc mô tả và viết nội dung; Studio chọn preset (một thứ tự cảnh dựng bằng template có sẵn), lắp block và canh thời lượng. Preset điểm cao nhất được nạp vào timeline, tối đa 4 preset được giữ lại để đổi — đổi preset không gọi lại AI.</div>)
                : (
                  <div className="ai-plan">
                    <ol className="ai-stages">
                      {STAGES.map((name, i) => (
                        <li key={i} className={stages[i].state}>
                          <i>{stages[i].state === 'done' ? '✓' : i + 1}</i><b>{name}</b><span>{stages[i].text}</span>
                        </li>
                      ))}
                    </ol>
                    {done && d && cur && plan && (
                      <>
                        <div className="ai-brief">
                          {d.brief.purpose && <div><b>Mục đích</b> {d.brief.purpose}</div>}
                          {d.brief.message && <div><b>Thông điệp</b> {d.brief.message}</div>}
                          {d.brief.steps.length > 0 && <div><b>Các bước</b> {d.brief.steps.map((x, i) => `${i + 1}. ${x}`).join(' · ')}</div>}
                          {d.shared.titleShort && <div><b>Tiêu đề ngắn</b> {d.shared.titleShort.replace(/\n/g, ' ')}</div>}
                        </div>
                        <Track p={cur} labels />
                        {[...cur.need.map(x => `Preset: ${x}`), ...d.notes].map((w, i) => <div key={i} className="ai-warn">⚠ {w}</div>)}
                        <div className="zed-bar">
                          <span className="ai-done">Đã nạp “{cur.name}” vào timeline.</span>
                          <span className="hint" style={{ margin: 0 }}>{d.model}{mine.some(a => a.kind !== 'audio') && !d.sawImages ? ' · AI không xem ảnh màn hình' : ''}</span>
                          <span className="sp" />
                          {plan.presets.length > 1 && <button className="btn sec sm" onClick={openSwitch}>⇄ Đổi preset</button>}
                          <button className="btn pri sm" onClick={() => setMode(null)}>Xem timeline</button>
                        </div>
                      </>
                    )}
                  </div>
                )}
            </div>
          </div>
        </div>
      )}

      {mode === 'switch' && plan && cur && sel && (
        <div className="modal on" onClick={e => { if (e.target === e.currentTarget) setMode(null); }}>
          <div className="mbox wide ai-box">
            <div className="zed-bar"><h3 style={{ margin: 0 }}>⇄ Đổi preset</h3>
              <span className="hint" style={{ margin: 0 }}>Chữ giữ nguyên, chỉ đổi chuỗi block · {FRAMES[plan.frame].label} · {plan.target} giây{d?.brief.steps.length ? ` · ${d.brief.steps.length} bước` : ''}</span>
              <span className="sp" /><button className="btn sec sm" onClick={() => setMode(null)}>✕</button></div>
            <div className="ai-switch">
              <div className="ai-cards">
                <div className="ai-lab">Gợi ý cho clip này ({plan.presets.length})</div>
                {plan.presets.map(p => (
                  <button key={p.id} className={'ai-card' + (p === sel ? ' on' : '')} onClick={() => { setPick(p.id); setNote(''); }} aria-pressed={p === sel}>
                    <div className="top"><b>{p.name}</b>{p === cur && <span className="ai-badge">ĐANG DÙNG</span>}<span className="sp" />
                      <span className="ai-meter"><i style={{ width: `${p.score / max * 100}%` }} /></span><b>{p.score}</b></div>
                    <Track p={p} />
                    <div className="why">{p.why.map((w, i) => <span key={i}>✓ {w}</span>)}{p.need.map((w, i) => <span key={'n' + i} className="need">! {w}</span>)}</div>
                  </button>
                ))}
                {plan.hidden.length > 0 && <div className="hint" style={{ margin: 0 }}>Ẩn vì khác kích thước: {plan.hidden.join(', ')}.</div>}
                {plan.skipped.length > 0 && <div className="hint" style={{ margin: 0 }}>Không dựng được: {plan.skipped.join('; ')}.</div>}
              </div>
              <div className="ai-diff">
                <h4>{sel === cur ? 'Đang dùng' : 'Nếu đổi sang'}: {sel.name}</h4>
                <Track p={sel} labels />
                <div className="hint" style={{ margin: 0 }}>Tổng {sel.seconds.toFixed(1)} giây / mục tiêu {plan.target} giây</div>
                <div className="ai-parts" title="Điểm = 0.3 × Thời lượng + 0.3 × Mục đích + 0.2 × Asset + 0.2 × Số bước">
                  <span>Thời lượng <b>{sel.parts.duration}</b> ×{WEIGHTS.duration}%</span><span>Mục đích <b>{sel.parts.purpose}</b> ×{WEIGHTS.purpose}%</span>
                  <span>Asset <b>{sel.parts.assets}</b> ×{WEIGHTS.assets}%</span><span>Số bước <b>{sel.parts.steps}</b> ×{WEIGHTS.steps}%</span><span>= <b>{sel.score}</b></span>
                </div>
                {diff ? (
                  <div className="ai-kcp">
                    <div><h5>Giữ</h5><ul>{(diff.keep.length ? diff.keep : ['Không có']).map((x, i) => <li key={i}>{x}</li>)}</ul></div>
                    <div><h5>Đổi</h5><ul>{(diff.chg.length ? diff.chg : ['Không có']).map((x, i) => <li key={i}>{x}</li>)}</ul></div>
                    <div><h5>Tạm cất</h5><ul>{(diff.park.length ? diff.park : ['Không có']).map((x, i) => <li key={i}>{x}</li>)}</ul></div>
                  </div>
                ) : <div className="hint" style={{ margin: 0 }}>Preset đang dùng. Bấm một preset khác để xem thay đổi.</div>}
                <div className="zed-bar">
                  {!live ? <span className="ai-warn">Timeline không còn là clip AI dựng ({plan.frame !== frame ? 'khung đã đổi' : 'block đã bị thay'}) — áp dụng sẽ thay toàn bộ timeline.</span>
                    : edited > 0 && sel !== cur && <span className="hint" style={{ margin: 0 }}>Giữ {edited} input đã sửa (nếu block mới có field đó)</span>}
                  {note && <span className="ai-done">{note}</span>}
                  <span className="sp" />
                  <button className="btn sec sm" onClick={() => setMode('new')}>✦ Tạo lại…</button>
                  <button className="btn pri sm" disabled={(sel === cur && live) || plan.frame !== frame} onClick={() => apply(sel.id)}>{sel === cur && live ? 'Đang dùng' : 'Áp dụng'}</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
