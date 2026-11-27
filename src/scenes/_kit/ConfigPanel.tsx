import { useEffect, useRef, useState } from 'react';
import { formatBox, parseBox, parseImages, type ColorField, type Field, type ImageField, type ImageItem, type ImagesField, type SceneConfig, type Values, type VideoField } from './types';
import { HighlightEditor, boxStyle } from '../../components/HighlightEditor';

type Props = {
  config: SceneConfig; values: Values; onChange: (k: string, v: string) => void; onReset: () => void;
  title?: string; resetLabel?: string; className?: string;
  /** per-field values the "mặc định" buttons go back to (default: the template's own defaults) */
  defaults?: Values;
  /** fields changed by the user — tagged "đã sửa" */
  edited?: Set<string>;
};

/** One input per config field: text → ô chữ, color → bảng màu + mã hex, choice → nút chọn trong các lựa chọn có sẵn, image → tải ảnh / mặc định / bỏ,
    box → vùng trên ảnh của trường ảnh đi kèm (khung chọn highlight), images → danh sách ảnh, mỗi ảnh có các vùng riêng. */
export function ConfigPanel({ config, values, onChange, onReset, title = 'Config', resetLabel = 'Đặt lại mặc định', className = 'sc-cfg', defaults, edited }: Props) {
  return (
    <aside className={className}>
      <div className="sc-cfg-h"><b>{title}</b><button className="lnk" onClick={onReset} disabled={edited && !edited.size}>{resetLabel}</button></div>
      {Object.entries(config).map(([k, f0]) => {
        const f = defaults && k in defaults ? { ...f0, default: defaults[k] } as Field : f0;
        return (
          <div key={k} className={'sc-field' + (f.type === 'images' || f.type === 'data' ? ' wide' : '')}>
            <label className="sc-field-l">{f.label} <code>{k}</code>{edited?.has(k) && <span className="sc-edited">đã sửa</span>}</label>
            <FieldInput f={f} value={values[k] ?? ''} values={values} onChange={v => onChange(k, v)} />
          </div>
        );
      })}
    </aside>
  );
}

function FieldInput({ f, value, values, onChange }: { f: Field; value: string; values: Values; onChange: (v: string) => void }) {
  if (f.type === 'video') return <VideoInput f={f} value={value} onChange={onChange} />;
  if (f.type === 'data') return <div className="hint" style={{ margin: 0 }}>{dataSummary(value)}</div>;
  if (f.type === 'box') return <BoxInput def={f.default} value={value} src={values[f.image] ?? ''} onChange={onChange} />;
  if (f.type === 'images') return <ImagesInput f={f} value={value} onChange={onChange} />;
  if (f.type === 'choice') return (
    <div className="sc-choice">
      {f.options.map(o => (
        <button key={o.value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.swatch?.map(c => <i key={c} style={{ background: c }} />)}{o.label}
        </button>
      ))}
    </div>
  );
  if (f.type === 'color') return <ColorInput f={f} value={value} onChange={onChange} />;
  if (f.type === 'image') return <ImageInput f={f} value={value} onChange={onChange} />;
  return f.multiline
    ? <textarea rows={3} value={value} onChange={e => onChange(e.target.value)} />
    : <input type="text" value={value} onChange={e => onChange(e.target.value)} />;
}

const HEX = /^#[0-9a-f]{6}$/i;
function ColorInput({ f, value, onChange }: { f: ColorField; value: string; onChange: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <div className="sc-color">
      <input type="color" value={HEX.test(value) ? value : f.default} onChange={e => onChange(e.target.value.toUpperCase())} />
      <input type="text" value={draft} maxLength={7} spellCheck={false}
        onChange={e => { const v = e.target.value.trim(); setDraft(v); if (HEX.test(v)) onChange(v.toUpperCase()); }}
        onBlur={() => setDraft(value)} />
    </div>
  );
}

function ImageInput({ f, value, onChange }: { f: ImageField; value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="sc-img">
      <div className="sc-img-pv" onClick={() => ref.current?.click()} title="Tải ảnh khác">
        {value ? <img src={value} alt="" /> : <span>+</span>}
      </div>
      <div className="sc-img-act">
        <button className="lnk" onClick={() => ref.current?.click()}>Tải ảnh…</button>
        {f.default && value !== f.default && <button className="lnk" onClick={() => onChange(f.default!)}>Ảnh mặc định</button>}
        {value && <button className="lnk" onClick={() => onChange('')}>Bỏ ảnh</button>}
      </div>
      <input ref={ref} type="file" accept="image/*" hidden
        onChange={e => { const file = e.target.files?.[0]; if (file) onChange(URL.createObjectURL(file)); e.target.value = ''; }} />
    </div>
  );
}

function BoxInput({ def, value, src, onChange, name = 'vùng' }: { def?: string; value: string; src: string; onChange: (v: string) => void; name?: string }) {
  const [open, setOpen] = useState(false), [ar, setAr] = useState(0), b = parseBox(value);
  useEffect(() => {
    setAr(0); if (!src) return;
    const im = new Image(); im.onload = () => setAr(im.naturalWidth / im.naturalHeight); im.src = src;
  }, [src]);
  if (!src) return <div className="hint" style={{ margin: 0 }}>Chọn ảnh trước để khoanh vùng.</div>;
  return (
    <div className="sc-img">
      <div className="sc-box-pv" style={{ aspectRatio: ar || undefined }} onClick={() => ar && setOpen(true)} title="Chọn vùng trên ảnh">
        <img src={src} alt="" />
        {b && <i className="box" style={boxStyle(b)} />}
      </div>
      <div className="sc-img-act">
        <button className="lnk" disabled={!ar} onClick={() => setOpen(true)}>{b ? `Chọn lại ${name}…` : `Chọn ${name}…`}</button>
        {def && value !== def && <button className="lnk" onClick={() => onChange(def)}>Mặc định</button>}
        {b && <button className="lnk" onClick={() => onChange('')}>Bỏ khung</button>}
      </div>
      {open && <HighlightEditor src={src} aspect={ar} initial={b} onCancel={() => setOpen(false)} onDone={nb => { onChange(formatBox(nb)); setOpen(false); }} />}
    </div>
  );
}

/** list of pictures: add (several at once), replace, reorder, remove; each picture has its own regions (f.boxes) */
function ImagesInput({ f, value, onChange }: { f: ImagesField; value: string; onChange: (v: string) => void }) {
  const items = parseImages(value), add = useRef<HTMLInputElement>(null), repl = useRef<HTMLInputElement>(null), [at, setAt] = useState(-1);
  const save = (list: ImageItem[]) => onChange(JSON.stringify(list));
  const blank = (src: string): ImageItem => ({ src, ...Object.fromEntries(Object.keys(f.boxes).map(k => [k, ''])) });
  const move = (i: number, d: number) => { const l = [...items]; [l[i], l[i + d]] = [l[i + d], l[i]]; save(l); };
  return (
    <div className="sc-imgs">
      {items.map((it, i) => (
        <div key={i} className="sc-imgs-it">
          <div className="sc-imgs-h">
            <b>#{i + 1}</b>
            <button className="lnk" onClick={() => { setAt(i); repl.current?.click(); }}>Đổi ảnh</button>
            {i > 0 && <button className="lnk" onClick={() => move(i, -1)} title="Lên trước">↑</button>}
            {i < items.length - 1 && <button className="lnk" onClick={() => move(i, 1)} title="Xuống sau">↓</button>}
            <button className="lnk" onClick={() => save(items.filter((_, k) => k !== i))}>Bỏ</button>
          </div>
          {Object.entries(f.boxes).map(([k, label]) => (
            <BoxInput key={k} name={label.toLowerCase()} value={it[k] ?? ''} src={it.src}
              onChange={v => save(items.map((x, j) => j === i ? { ...x, [k]: v } : x))} />
          ))}
        </div>
      ))}
      <div className="sc-img-act" style={{ flexDirection: 'row', gap: 12 }}>
        <button className="lnk" onClick={() => add.current?.click()}>+ Thêm ảnh…</button>
        {f.default !== '[]' && value !== f.default && <button className="lnk" onClick={() => onChange(f.default)}>Ảnh mặc định</button>}
        {items.length > 0 && <button className="lnk" onClick={() => save([])}>Bỏ hết</button>}
      </div>
      <input ref={add} type="file" accept="image/*" multiple hidden
        onChange={e => { const fs = [...(e.target.files ?? [])]; if (fs.length) save([...items, ...fs.map(x => blank(URL.createObjectURL(x)))]); e.target.value = ''; }} />
      <input ref={repl} type="file" accept="image/*" hidden
        onChange={e => { const x = e.target.files?.[0]; if (x && at >= 0) save(items.map((it, j) => j === at ? blank(URL.createObjectURL(x)) : it)); e.target.value = ''; }} />
    </div>
  );
}

function VideoInput({ f, value, onChange }: { f: VideoField; value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <div className="sc-img">
      <div className="sc-img-pv" onClick={() => ref.current?.click()} title="Tải video khác">
        {value ? <video src={value} muted playsInline preload="metadata" /> : <span>+</span>}
      </div>
      <div className="sc-img-act">
        <button className="lnk" onClick={() => ref.current?.click()}>Tải video…</button>
        {f.default && value !== f.default && <button className="lnk" onClick={() => onChange(f.default!)}>Video mặc định</button>}
        {value && <button className="lnk" onClick={() => onChange('')}>Bỏ video</button>}
      </div>
      <input ref={ref} type="file" accept="video/*" hidden
        onChange={e => { const file = e.target.files?.[0]; if (file) onChange(URL.createObjectURL(file)); e.target.value = ''; }} />
    </div>
  );
}

function dataSummary(value: string) {
  try { const d = JSON.parse(value); return Array.isArray(d) ? `${d.length} mục · do trang Tách bước truyền vào` : 'Dữ liệu do code truyền vào'; }
  catch { return 'Dữ liệu không hợp lệ'; }
}
