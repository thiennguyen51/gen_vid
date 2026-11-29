/* The left panel before a clip is made: what the video is about. Product = the topic filter of the Library tab (the
   same value both ways: picking one here filters the Library, and back) · Kích thước = the clip's frame (as the frame
   picker of the top bar, hidden for now: one frame, applied at once) · purpose, description, duration: not used yet.
   "Tạo video" hands the brief to the studio, which shows the Resources panel again. */
import { useState } from 'react';
import items, { topics } from 'virtual:library';
import { FRAMES, type FrameId } from './ClipBuilder';
import { setLibraryFilter, useLibraryFilter } from './LibraryPanel';

export type Purpose = 'promotion' | 'hdsd' | 'feature';
export type Brief = { purpose: Purpose | null; description: string; duration: number | null };

const PURPOSES: [Purpose, string][] = [['promotion', 'Promotion'], ['hdsd', 'HDSD'], ['feature', 'Product feature']];
const DURATIONS = [6, 15, 30, 60];
// the frames come from FRAMES, read at render: ClipBuilder imports this file, so it is not initialised yet at load
const EXAMPLES = [
  'Hướng dẫn thanh toán hoá đơn điện trên MoMo: mở app, chọn Hoá đơn, chọn Điện, nhập mã khách hàng, bấm Thanh toán. Nhấn mạnh tính năng nhắc hạn hằng tháng.',
  'Giới thiệu ưu đãi chuyển tiền miễn phí cuối tuần: chuyển tới mọi ngân hàng, nhận tiền ngay, áp dụng đến hết tháng.',
];

/** pictures of each topic, as the Library's topic filter counts them */
const topicCount = (t: string) => items.filter(it => it.tags.includes(t)).length;

export function BriefPanel({ frame, onFrame, onCreate }: { frame: FrameId; onFrame: (f: FrameId) => void; onCreate: (b: Brief) => void }) {
  const [b, setB] = useState<Brief>({ purpose: null, description: '', duration: null });
  const set = (v: Partial<Brief>) => setB(o => ({ ...o, ...v }));
  const { topic } = useLibraryFilter();
  // "Tạo video" only once everything is filled in (the frame always has one)
  const missing = [!topic && 'sản phẩm', !b.purpose && 'mục đích', !b.description.trim() && 'mô tả', !b.duration && 'duration'].filter(Boolean);
  return (
    <aside className="st-res brief">
      <section className="brief-c">
        <label className="brief-h" htmlFor="brief-product">Product</label>
        <select id="brief-product" className="brief-sel" value={topic} onChange={e => setLibraryFilter({ topic: e.target.value })} title="Lọc hình của Library theo sản phẩm (dịch vụ MoMo)">
          <option value="">— Chọn sản phẩm —</option>
          {topics.filter(t => topicCount(t)).map(t => <option key={t} value={t}>{t} ({topicCount(t)})</option>)}
        </select>
      </section>
      <section className="brief-c">
        <div className="brief-h">Mục đích</div>
        <div className="seg">{PURPOSES.map(([id, label]) => <button key={id} className={b.purpose === id ? 'on' : ''} onClick={() => set({ purpose: id })}>{label}</button>)}</div>
      </section>
      <section className="brief-c">
        <label className="brief-h" htmlFor="brief-desc">Mô tả</label>
        <textarea id="brief-desc" className="brief-ta" rows={4} value={b.description} onChange={e => set({ description: e.target.value })} placeholder={`vd: ${EXAMPLES[0]}`} />
        <div className="brief-ex">{EXAMPLES.map((ex, i) => <button key={i} className="lnk" onClick={() => set({ description: ex })}>Ví dụ {i + 1}</button>)}</div>
      </section>
      <section className="brief-c">
        <div className="brief-h">Duration</div>
        <div className="seg">{DURATIONS.map(d => <button key={d} className={b.duration === d ? 'on' : ''} onClick={() => set({ duration: d })}>{d}s</button>)}</div>
      </section>
      <section className="brief-c">
        <div className="brief-h">Kích thước</div>
        <div className="brief-sizes">{(Object.keys(FRAMES) as FrameId[]).map(f => (
          <label key={f} className={'brief-chk' + (f === frame ? ' on' : '')}>
            <input type="radio" name="brief-frame" checked={f === frame} onChange={() => onFrame(f)} />
            {FRAMES[f].label}
          </label>
        ))}</div>
      </section>
      <button className="btn pri brief-go" disabled={missing.length > 0} onClick={() => onCreate(b)}
        title={missing.length ? `Còn thiếu: ${missing.join(', ')}` : undefined}>Tạo video</button>
    </aside>
  );
}
