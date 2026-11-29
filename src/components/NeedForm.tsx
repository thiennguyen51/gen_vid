/* Step 1 "Nhu cầu": what the clip is about (product, purpose), how it is built (AI picks the chain of scenes, or the user
   picks a preset in the gallery — PresetGallery, centre), the description, how long, which frames — the AI builds the
   timeline from it. The submit button waits for the required ones (`missing`) and, in AI mode, for a scenario every
   chosen frame can play (`aiFrameIssue`: else it says which frame to drop). A preset that no longer fits the purpose /
   duration / frames is dropped (`keepPreset`). "Phong cách hình" (optional, none by default — the AI picks one): which
   Library groups the clip's pictures come from (src/lib/visualStyle.ts). HDSD can take the screen recordings / screenshots here
   (optional — they go into the assets, recordings are cut first). */
import { useRef, useState } from 'react';
import { topics } from 'virtual:library';
import { BUMPER_MAX, PURPOSES, presetOfPurpose, purposeLabel, scenarioById, scenariosFor, type Purpose, type Scenario } from '../lib/scenarios';
import { AI_DURATION, scenarioFits, scenarioFitsAll } from '../lib/aiPlan';
import { STYLES, type VisualStyle } from '../lib/visualStyle';
import type { Asset } from '../types';
import { FRAME_ORDER, type FrameId } from './ClipBuilder';
import './flow.css';

/** ai: the model picks the chain of scenes among the purpose's · preset: the user picked one (`preset`, a scenario id) */
export type BuildMode = 'ai' | 'preset';
/** style: the clip's visual style ('' = none chosen: the AI picks one) */
export type Need = { product: string; purpose: Purpose | ''; mode: BuildMode | ''; preset: string; description: string; duration: number; frames: FrameId[]; style: VisualStyle | '' };
export const EMPTY_NEED: Need = { product: '', purpose: '', mode: '', preset: '', description: '', duration: 0, frames: [], style: '' };
/** the style asked (null: none) */
export const styleOf = (n: Need): VisualStyle | null => n.style || null;
/** the frame edited in the studio: the first chosen of Ngang → Vuông → Dọc */
export const primaryFrame = (frames: FrameId[]): FrameId => FRAME_ORDER.find(f => frames.includes(f)) ?? 'ngang';
/** the frame the presets are shown / checked in: the primary one, Ngang before any is chosen */
export const galleryFrame = (frames: FrameId[]): FrameId => frames.length ? primaryFrame(frames) : 'ngang';
/** the field the guide stands next to: the first one still empty, else the submit button (data-nf of the form / gallery).
    The description is required for the AI mode only: a preset without one is built from its templates' sample texts. */
export type NeedSpot = 'product' | 'purpose' | 'mode' | 'preset' | 'description' | 'duration' | 'frames' | 'files' | 'submit';
export const nextSpot = (n: Need): NeedSpot => !n.product ? 'product' : !n.purpose ? 'purpose' : !n.mode ? 'mode'
  : n.mode === 'preset' && !n.preset ? 'preset' : n.mode === 'ai' && !n.description.trim() ? 'description'
  : !n.duration ? 'duration' : !n.frames.length ? 'frames' : 'submit';
export const missing = (n: Need) => [!n.product && 'Product', !n.purpose && 'Mục đích', !n.mode && 'Cách dựng',
  n.mode === 'preset' && !n.preset && 'Preset', n.mode === 'ai' && !n.description.trim() && 'Mô tả', !n.duration && 'Duration', !n.frames.length && 'Kích thước'].filter(Boolean) as string[];
/** built without the AI: a preset with no description (its templates' own sample texts) */
export const sampleOnly = (n: Need) => n.mode === 'preset' && !!n.preset && !n.description.trim();

/** the shortest clip a how-to fits in */
export const GUIDE_MIN = 15;
const FRAME_SHORT: Record<FrameId, string> = { ngang: 'Ngang', vuong: 'Vuông', doc: 'Dọc' };
const shortList = (fs: FrameId[]) => fs.map(f => FRAME_SHORT[f]).join(', ');
/** the frames a scenario can be played in, in order */
export const framesOf = (sc: Scenario) => FRAME_ORDER.filter(f => scenarioFits(sc, f));
/** why a preset cannot be used now ('' = it can): a chosen frame it has no template for (none chosen yet: Ngang), a
    bumper only at 6 s, the others not at 6 s */
export function presetIssue(sc: Scenario, frames: FrameId[], duration: number): string {
  const want = frames.length ? frames : ['ngang' as const], lack = want.filter(f => !scenarioFits(sc, f));
  if (lack.length) { const has = framesOf(sc); return !has.length ? 'chưa có template' : has.length === 1 ? `Chỉ có khung ${FRAME_SHORT[has[0]]}` : `Thiếu khung ${shortList(lack)}`; }
  if (sc.id === 'bumper') return duration > BUMPER_MAX ? 'chỉ dùng cho 6s' : '';
  if (duration && duration <= BUMPER_MAX) return sc.purposes.includes('guide') ? `HDSD cần ít nhất ${GUIDE_MIN}s` : 'chỉ dùng cho clip ≥ 15s';
  return '';
}
/** the need with its preset dropped when it no longer fits the purpose / duration / frame */
export function keepPreset(n: Need): Need {
  const sc = n.preset ? scenarioById(n.preset) : undefined;
  return n.preset && (!sc || !presetOfPurpose(n.preset, n.purpose) || presetIssue(sc, n.frames, n.duration)) ? { ...n, preset: '' } : n;
}
/** AI Suggest Flow: why the AI cannot be asked with these frames ('' = it can) — no scenario of the purpose (6 s: the
    bumper) is usable in every chosen frame: says which frame(s) to drop (the most frames kept, the main one first), or
    which frames the purpose has. hasVideo: a screen recording was cut (the scenarios made for one count). */
export function aiFrameIssue(n: Need, hasVideo: boolean): string {
  if (n.mode !== 'ai' || !n.purpose || !n.duration || !n.frames.length) return '';
  const pool = scenariosFor(n.purpose, n.duration).filter(sc => !sc.needsVideo || hasVideo);
  const fits = (fs: FrameId[]) => pool.some(sc => scenarioFitsAll(sc, fs));
  if (fits(n.frames)) return '';
  const chosen = FRAME_ORDER.filter(f => n.frames.includes(f)), what = n.duration <= BUMPER_MAX ? 'Bumper 6s' : `đường dây ${purposeLabel(n.purpose)}`;
  // the subsets of the chosen frames, most frames first (in order, so the main frame stays when it can)
  const subsets = Array.from({ length: (1 << chosen.length) - 1 }, (_, m) => chosen.filter((_, i) => (m + 1) & (1 << i)))
    .sort((a, b) => b.length - a.length);
  const keep = subsets.find(fits);
  if (keep) return `Chưa có ${what} nào dựng được cả khung ${shortList(chosen)} — bỏ khung ${shortList(chosen.filter(f => !keep.includes(f)))} để AI dựng.`;
  const any = FRAME_ORDER.filter(f => fits([f]));
  return `Chưa có ${what} nào cho khung ${shortList(chosen)}` + (any.length ? ` — chọn khung ${shortList(any)}.` : '.');
}
/** a preset card clicked: preset mode with it; the purpose follows its group, a bumper sets 6 s */
export function pickPreset(n: Need, id: string): Need {
  const sc = scenarioById(id);
  if (!sc) return n;
  return { ...n, mode: 'preset', preset: id,
    purpose: presetOfPurpose(id, n.purpose) ? n.purpose : sc.purposes[0],
    duration: id === 'bumper' && !n.duration ? BUMPER_MAX : n.duration };
}

/** sample descriptions, per purpose */
const EXAMPLES: Record<Purpose, string[]> = {
  guide: [
    'Hướng dẫn thanh toán hoá đơn điện trên MoMo: mở app, chọn Hoá đơn, chọn Điện, nhập mã khách hàng, bấm Thanh toán. Nhấn mạnh tính năng nhắc hạn hằng tháng.',
    'Hướng dẫn bật thanh toán ưu tiên bằng Ví Trả Sau trên MoMo.',
  ],
  ads: [
    'Giảm 50% khi thanh toán hoá đơn điện qua MoMo trong tháng 12, tối đa 30.000đ. Áp dụng cho khách hàng thanh toán lần đầu.',
    'Nạp điện thoại qua MoMo hoàn tiền 10%, từ 1/12 đến 31/12.',
  ],
  product: [
    'Ví Trả Sau của MoMo: mua trước trả sau, miễn lãi tới 45 ngày, hạn mức tới 5 triệu, đăng ký trong 1 phút.',
    'Cuối tháng hay quên đóng tiền điện? Bật nhắc hạn hoá đơn trên MoMo, tới hạn là có thông báo, thanh toán 1 chạm.',
  ],
  internal: [
    'Vinh danh team Payment: tính năng chuyển tiền nhanh đạt 10 triệu lượt dùng trong tháng 11. Cảm ơn cả team đã nỗ lực!',
    'Thông báo: Year End Party 2026 tổ chức tối 20/12 tại GEM Center. Đăng ký trước 10/12 qua form nội bộ, dress code trắng – hồng.',
  ],
};
const SIZES: { id: FrameId; label: string }[] = [
  { id: 'ngang', label: 'Ngang 16:9' }, { id: 'doc', label: 'Dọc 9:16' }, { id: 'vuong', label: 'Vuông 1:1' },
];
/** what each style takes from the Library (the hint under the field) */
const styleHint = (id: VisualStyle) => `Hình Library: ${STYLES.find(x => x.id === id)!.groups.join(' + ')} + icon dịch vụ.`;
const MODES: { id: BuildMode; label: string; sub: string }[] = [
  { id: 'ai', label: '✨ AI Suggest Flow', sub: 'AI chọn đường dây hợp mô tả' },
  { id: 'preset', label: '📋 Chọn Preset có sẵn', sub: 'Bạn chọn một đường dây' },
];
const ICON: Record<Asset['kind'], string> = { clip: '🎬', image: '🖼', audio: '♪' };

type Props = { need: Need; onNeed: (n: Need) => void; busy: boolean; err: string;
  /** files for HDSD (video / screenshots): into the assets; the recordings are cut first */
  onFiles: (f: File[]) => void; uploads: Asset[]; splitting: boolean;
  /** what reading the files gave (unreadable video, skipped files) · the recording being read */
  notice: string; onNoticeClose: () => void; reading: { name: string; progress: number } | null;
  /** the AI will rebuild over edits */ warn: string; onSubmit: () => void; onCancel: () => void; submitLabel: string;
  /** a screen recording was cut (AI: the scenarios made for one count) */ hasVideo: boolean };

export function NeedForm({ need, onNeed, busy, err, onFiles, uploads, splitting, notice, onNoticeClose, reading, warn, onSubmit, onCancel, submitLabel, hasVideo }: Props) {
  const [over, setOver] = useState(false), fileEl = useRef<HTMLInputElement>(null);
  const set = (x: Partial<Need>) => onNeed(keepPreset({ ...need, ...x }));
  const guide = need.purpose === 'guide', chosen = need.preset ? scenarioById(need.preset) : undefined;
  const pickPurpose = (p: Purpose) => set({ purpose: p, ...(p === 'guide' && need.duration && need.duration < GUIDE_MIN ? { duration: 0 } : {}) });
  const pickMode = (m: BuildMode) => set({ mode: m, ...(m === 'ai' ? { preset: '' } : {}) });
  const examples = EXAMPLES[need.purpose || 'guide'];
  const toggleFrame = (f: FrameId) => set({ frames: need.frames.includes(f) ? need.frames.filter(x => x !== f) : [...need.frames, f] });
  const frameErr = aiFrameIssue(need, hasVideo);
  const ready = !missing(need).length && !frameErr && !busy && !splitting;

  return (
    <div className="nf">
      <div className="nf-card" data-nf="product">
        <label className="nf-lab" htmlFor="nf-product">Product</label>
        <select id="nf-product" className="nf-sel" value={need.product} disabled={busy} onChange={e => set({ product: e.target.value })}>
          <option value="">— Chọn sản phẩm —</option>
          {topics.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      <div className="nf-card" data-nf="purpose">
        <span className="nf-lab" id="nf-purpose">Mục đích</span>
        <div className="seg nf-grid2" role="group" aria-labelledby="nf-purpose">
          {PURPOSES.map(p => <button key={p.id} className={need.purpose === p.id ? 'on' : ''} aria-pressed={need.purpose === p.id} disabled={busy} onClick={() => pickPurpose(p.id)}>{p.label}</button>)}
        </div>
      </div>

      <div className="nf-card">
        <div className="nf-sub" data-nf="mode">
          <span className="nf-lab" id="nf-mode">Cách dựng</span>
          <div className="nf-modes" role="group" aria-labelledby="nf-mode">
            {MODES.map(m => (
              <button key={m.id} className={'nf-mode' + (need.mode === m.id ? ' on' : '')} aria-pressed={need.mode === m.id} disabled={busy} onClick={() => pickMode(m.id)}>
                <b>{m.label}</b><span>{m.sub}</span>
              </button>
            ))}
          </div>
          {need.mode === 'preset' && (chosen
            ? <div className="nf-pick on">Đã chọn: <b>{chosen.name}</b><span>đổi ở khung bên phải</span></div>
            : <div className="nf-pick">Chọn một đường dây ở khung bên phải →</div>)}
        </div>
        {need.mode && (
          <div className="nf-sub nf-desc" data-nf="description">
            <label className="nf-lab" htmlFor="nf-desc">{need.mode === 'preset' ? 'Mô tả (không bắt buộc)' : 'Mô tả'}</label>
            <textarea id="nf-desc" className="nf-txt" rows={5} value={need.description} disabled={busy}
              placeholder="AI sẽ propose nội dung từ mô tả của bạn"
              onChange={e => set({ description: e.target.value })}
              onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && ready) onSubmit(); }} />
            <div className="nf-row">
              {examples.map((x, i) => <button key={i} className="lnk" disabled={busy} onClick={() => set({ description: x })}>Ví dụ {i + 1}</button>)}
            </div>
          </div>
        )}
      </div>

      <div className="nf-card" data-nf="style">
        <span className="nf-lab" id="nf-style">Phong cách hình (tuỳ chọn)</span>
        <div className="seg" role="group" aria-labelledby="nf-style">
          {STYLES.map(o => {
            const on = need.style === o.id;
            return <button key={o.id} className={on ? 'on' : ''} aria-pressed={on} disabled={busy} title={styleHint(o.id)}
              onClick={() => set({ style: on ? '' : o.id })}>{o.label}</button>;
          })}
        </div>
        <div className="hint">{need.style ? styleHint(need.style) : 'Không chọn: AI tự chọn phong cách hợp với nội dung.'}</div>
      </div>

      <div className="nf-card" data-nf="duration">
        <span className="nf-lab" id="nf-dur">Duration</span>
        <div className="seg" role="group" aria-labelledby="nf-dur" aria-describedby={guide ? 'nf-dur-hint' : undefined}>
          {AI_DURATION.choices.map(c => {
            const off = guide && c < GUIDE_MIN;
            return <button key={c} className={need.duration === c ? 'on' : ''} aria-pressed={need.duration === c} disabled={busy || off} title={off ? `HDSD cần ít nhất ${GUIDE_MIN}s` : undefined}
              onClick={() => set({ duration: c })}>{c}s</button>;
          })}
        </div>
        {guide && <div className="hint" id="nf-dur-hint">HDSD cần ít nhất {GUIDE_MIN}s</div>}
      </div>

      <div className="nf-card" data-nf="frames">
        <span className="nf-lab" id="nf-size">Kích thước</span>
        <div className="nf-sizes" role="group" aria-labelledby="nf-size">
          {SIZES.map(s => (
            <label key={s.id} className="nf-size">
              <input type="checkbox" disabled={busy} checked={need.frames.includes(s.id)} onChange={() => toggleFrame(s.id)} />
              <span>{s.label}</span>
            </label>
          ))}
        </div>
      </div>

      {guide && (
        <div className="nf-card" data-nf="files">
          <span className="nf-lab" id="nf-files">Video / ảnh màn hình (không bắt buộc)</span>
          <div className={'drop sm' + (over ? ' over' : '') + (busy ? ' dis' : '')} role="button" tabIndex={0}
            onClick={() => !busy && fileEl.current?.click()}
            onKeyDown={e => { if (!busy && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); fileEl.current?.click(); } }}
            onDragOver={e => { e.preventDefault(); if (!busy) setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={e => { e.preventDefault(); setOver(false); if (!busy && e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]); }}>
            <span><b>Thả video quay màn hình</b> hoặc ảnh chụp màn hình vào đây</span>
            <span className="hint">hoặc bấm để chọn file — video sẽ được tách thành từng bước</span>
          </div>
          <input ref={fileEl} type="file" accept="video/*,image/*" multiple hidden
            onChange={e => { if (e.target.files?.length) onFiles([...e.target.files]); e.target.value = ''; }} />
          {uploads.length > 0 && (
            <div className="nf-chips">
              {uploads.map(a => (
                <div key={a.id} className={`nf-chip k-${a.kind}`}>
                  {a.kind === 'image' ? <img src={a.url} alt="" /> : a.kind === 'clip' && a.units[0]?.thumbURL ? <img src={a.units[0].thumbURL} alt="" /> : <i>{ICON[a.kind]}</i>}
                  <span>{a.kind === 'clip' ? `Đoạn ${a.n}` : a.name}</span>
                </div>
              ))}
            </div>
          )}
          {reading && (
            <div className="ap-reading">
              <b>Đang đọc {reading.name}…</b>
              <div className="prog"><i style={{ width: (reading.progress * 100).toFixed(0) + '%' }} /></div>
            </div>
          )}
          {notice && <div className="notice" role="alert">{notice}<button className="lnk asset-x" onClick={onNoticeClose} title="Đóng" aria-label="Đóng thông báo">✕</button></div>}
          {splitting && <div className="hint">Đang tách video quay màn hình — duyệt cách tách xong mới tạo video được.</div>}
        </div>
      )}

      <div className="nf-foot" data-nf="submit">
        {(frameErr || err) && <div className="nf-err">{frameErr || err}</div>}
        {warn && <div className="nf-warn">⚠ {warn}</div>}
        <div className="nf-row">
          <button className="btn pri nf-go" disabled={!ready} onClick={onSubmit} title="⌘/Ctrl + Enter">{busy ? 'Đang dựng…' : submitLabel}</button>
          {busy && <button className="btn sec" onClick={onCancel}>Huỷ</button>}
        </div>
      </div>
    </div>
  );
}
