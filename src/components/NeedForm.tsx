/* Step 1 "Nhu cầu": what the clip is about (product, purpose, description), how long, which frames — the AI builds the
   timeline from it. All fields at once; the submit button waits for the required ones (`missing`). HDSD can take the
   screen recordings / screenshots here (optional — they go into the assets, recordings are cut first). */
import { useRef, useState } from 'react';
import { topics } from 'virtual:library';
import { PURPOSES, type Purpose } from '../lib/scenarios';
import { AI_DURATION } from '../lib/aiPlan';
import type { Asset } from '../types';
import type { FrameId } from './ClipBuilder';
import './flow.css';

export type Need = { product: string; purpose: Purpose | ''; description: string; duration: number; frames: FrameId[] };
export const EMPTY_NEED: Need = { product: '', purpose: '', description: '', duration: 0, frames: [] };
/** the frame edited in the studio: Ngang before Dọc (Vuông: later) */
export const primaryFrame = (frames: FrameId[]): FrameId => frames.includes('ngang') ? 'ngang' : 'doc';
/** the field the guide stands next to: the first one still empty, else the submit button (data-nf of the form) */
export type NeedSpot = 'product' | 'purpose' | 'description' | 'duration' | 'frames' | 'files' | 'submit';
export const nextSpot = (n: Need): NeedSpot => !n.product ? 'product' : !n.purpose ? 'purpose' : !n.description.trim() ? 'description'
  : !n.duration ? 'duration' : !n.frames.length ? 'frames' : 'submit';
export const missing = (n: Need) => [!n.product && 'Product', !n.purpose && 'Mục đích', !n.description.trim() && 'Mô tả', !n.duration && 'Duration', !n.frames.length && 'Kích thước'].filter(Boolean) as string[];

const EXAMPLES = [
  'Hướng dẫn thanh toán hoá đơn điện trên MoMo: mở app, chọn Hoá đơn, chọn Điện, nhập mã khách hàng, bấm Thanh toán. Nhấn mạnh tính năng nhắc hạn hằng tháng.',
  'Hướng dẫn bật thanh toán ưu tiên bằng Ví Trả Sau trên MoMo.',
];
/** the shortest clip a how-to fits in */
const GUIDE_MIN = 15;
const SIZES: { id: FrameId | 'vuong'; label: string; soon?: boolean }[] = [
  { id: 'ngang', label: 'Ngang 16:9' }, { id: 'doc', label: 'Dọc 9:16' }, { id: 'vuong', label: 'Vuông 1:1', soon: true },
];
const ICON: Record<Asset['kind'], string> = { clip: '🎬', image: '🖼', audio: '♪' };

type Props = { need: Need; onNeed: (n: Need) => void; busy: boolean; err: string;
  /** files for HDSD (video / screenshots): into the assets; the recordings are cut first */
  onFiles: (f: File[]) => void; uploads: Asset[]; splitting: boolean;
  /** what reading the files gave (unreadable video, skipped files) · the recording being read */
  notice: string; onNoticeClose: () => void; reading: { name: string; progress: number } | null;
  /** the AI will rebuild over edits */ warn: string; onSubmit: () => void; onCancel: () => void; submitLabel: string };

export function NeedForm({ need, onNeed, busy, err, onFiles, uploads, splitting, notice, onNoticeClose, reading, warn, onSubmit, onCancel, submitLabel }: Props) {
  const [over, setOver] = useState(false), fileEl = useRef<HTMLInputElement>(null);
  const set = (x: Partial<Need>) => onNeed({ ...need, ...x });
  const guide = need.purpose === 'guide';
  const pickPurpose = (p: Purpose) => set({ purpose: p, ...(p === 'guide' && need.duration && need.duration < GUIDE_MIN ? { duration: 0 } : {}) });
  const toggleFrame = (f: FrameId) => set({ frames: need.frames.includes(f) ? need.frames.filter(x => x !== f) : [...need.frames, f] });
  const ready = !missing(need).length && !busy && !splitting;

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
        <div className="seg" role="group" aria-labelledby="nf-purpose">
          {PURPOSES.map(p => <button key={p.id} className={need.purpose === p.id ? 'on' : ''} aria-pressed={need.purpose === p.id} disabled={busy} onClick={() => pickPurpose(p.id)}>{p.label}</button>)}
        </div>
      </div>

      <div className="nf-card" data-nf="description">
        <label className="nf-lab" htmlFor="nf-desc">Mô tả</label>
        <textarea id="nf-desc" className="nf-txt" rows={5} value={need.description} disabled={busy} placeholder={'vd: ' + EXAMPLES[0]}
          onChange={e => set({ description: e.target.value })}
          onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && ready) onSubmit(); }} />
        <div className="nf-row">
          {EXAMPLES.map((x, i) => <button key={i} className="lnk" disabled={busy} onClick={() => set({ description: x })}>Ví dụ {i + 1}</button>)}
        </div>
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
            <label key={s.id} className={'nf-size' + (s.soon ? ' dis' : '')} title={s.soon ? 'sắp có' : undefined}>
              <input type="checkbox" disabled={busy || s.soon} checked={!s.soon && need.frames.includes(s.id as FrameId)}
                onChange={() => !s.soon && toggleFrame(s.id as FrameId)} />
              <span>{s.label}</span>{s.soon && <em>sắp có</em>}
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
        {err && <div className="nf-err">{err}</div>}
        {warn && <div className="nf-warn">⚠ {warn}</div>}
        <div className="nf-row">
          <button className="btn pri nf-go" disabled={!ready} onClick={onSubmit} title="⌘/Ctrl + Enter">{busy ? 'Đang dựng…' : submitLabel}</button>
          {busy && <button className="btn sec" onClick={onCancel}>Huỷ</button>}
        </div>
      </div>
    </div>
  );
}
