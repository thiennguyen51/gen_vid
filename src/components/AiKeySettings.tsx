/* Ask AI → ⚙ Key: the user's own AI provider / key / model (src/ai/settings.ts), kept in this browser and sent with each
   request; without one the server's own (or its mock) answers. */
import { useState } from 'react';
import { EMPTY, PROVIDERS, saveSettings, type AiSettings, type ProviderId } from '../ai/settings';

export function AiKeySettings({ value, onChange, onClose }: { value: AiSettings | null; onChange: (s: AiSettings | null) => void; onClose: () => void }) {
  const [s, setS] = useState<AiSettings>(value ?? EMPTY), [show, setShow] = useState(false);
  const p = PROVIDERS[s.provider], set = (x: Partial<AiSettings>) => setS(o => ({ ...o, ...x }));
  const missing = !s.key.trim() ? 'Nhập API key' : p.via === 'openai' && !s.model.trim() ? 'Nhập tên model' : s.provider === 'custom' && !/^https?:\/\//.test(s.base.trim()) ? 'Nhập base URL' : '';
  const save = () => { const v = { ...s, key: s.key.trim(), model: s.model.trim(), base: s.base.trim(), imageModel: s.imageModel.trim() }; saveSettings(v); onChange(v); onClose(); };
  const clear = () => { saveSettings(null); onChange(null); setS(EMPTY); };
  return (
    <div className="ai-key">
      <div className="ai-key-row">
        <label>Nhà cung cấp
          <select value={s.provider} onChange={e => set({ provider: e.target.value as ProviderId, model: '', base: '', imageModel: '' })}>
            {(Object.keys(PROVIDERS) as ProviderId[]).map(k => <option key={k} value={k}>{PROVIDERS[k].label}</option>)}
          </select>
        </label>
        <label>Model
          <input value={s.model} onChange={e => set({ model: e.target.value })} placeholder={p.model || 'tên model'} spellCheck={false} />
        </label>
      </div>
      <label><span>API key {p.keyUrl && <a href={p.keyUrl} target="_blank" rel="noreferrer">lấy key ↗</a>}</span>
        <span className="ai-key-in">
          <input type={show ? 'text' : 'password'} value={s.key} onChange={e => set({ key: e.target.value })} placeholder="dán key vào đây" autoComplete="off" spellCheck={false} />
          <button className="lnk" onClick={() => setShow(x => !x)}>{show ? 'Ẩn' : 'Hiện'}</button>
        </span>
      </label>
      {p.via === 'openai' && (
        <label>Model tạo hình <em className="hint" style={{ margin: 0 }}>(AI tạo hình cho template khi Library không có hình hợp)</em>
          <input value={s.imageModel} onChange={e => set({ imageModel: e.target.value })} placeholder={p.imageModel || 'tên model tạo hình (bỏ trống: không tạo hình)'} spellCheck={false} />
        </label>
      )}
      {s.provider === 'custom'
        ? <label>Base URL<input value={s.base} onChange={e => set({ base: e.target.value })} placeholder="https://…/v1" spellCheck={false} /></label>
        : p.base && <div className="hint" style={{ margin: 0 }}>Endpoint: <code>{p.base}</code></div>}
      <div className="hint" style={{ margin: 0 }}>{p.hint} Key chỉ lưu trong trình duyệt này và gửi kèm mỗi lần hỏi qua <code>/api/agent</code>; server dùng rồi bỏ, không lưu. Chi phí / giới hạn tính theo tài khoản của key.</div>
      <div className="zed-bar">
        <button className="btn pri sm" disabled={!!missing} title={missing || undefined} onClick={save}>Lưu</button>
        {value && <button className="btn sec sm" onClick={clear}>Xoá key (dùng của server)</button>}
        <span className="sp" />
        <button className="lnk" onClick={onClose}>Đóng</button>
      </div>
    </div>
  );
}
