import { useEffect, useRef, useState, type ReactNode } from 'react';
import { accepts, formatBox, overLimit, parseBox, textSize, type TextLimit, parseBoxes, parseImages, parseShots, type ShotItem, type ShotsField, type ColorField, type Field, type ImageField, type ImageItem, type ImagesField, type NumberField, type SceneConfig, type Values, type VideoField } from './types';
import { HighlightEditor, boxStyle } from '../../components/HighlightEditor';
import { LibraryPanel } from '../../components/LibraryPanel';

type Props = {
  config: SceneConfig; values: Values; onChange: (k: string, v: string) => void; onReset: () => void;
  title?: string; resetLabel?: string; className?: string;
  /** per-field values the "mặc định" buttons go back to (default: the template's own defaults) */
  defaults?: Values;
  /** fields changed by the user — tagged "đã sửa" */
  edited?: Set<string>;
  /** only these fields (default: all of the config) — e.g. one tab of the Inspector */
  only?: (name: string, f: Field) => boolean;
  /** above the fields, under the header (e.g. the Inspector's tabs) */
  head?: ReactNode;
};

/** One input per config field: text → ô chữ, color → bảng màu + mã hex, choice → nút chọn trong các lựa chọn có sẵn, image → tải ảnh / mặc định / bỏ,
    box → vùng trên ảnh của trường ảnh đi kèm (khung chọn highlight), boxes → danh sách vùng trên ảnh đó (1 hoặc nhiều, theo thứ tự),
    shots → danh sách cảnh (mỗi cảnh: ảnh hoặc clip + chữ, theo thứ tự), images → danh sách ảnh, mỗi ảnh có các vùng riêng. */
export function ConfigPanel({ config, values, onChange, onReset, title = 'Config', resetLabel = 'Đặt lại mặc định', className = 'sc-cfg', defaults, edited, only, head }: Props) {
  return (
    <aside className={className}>
      <div className="sc-cfg-h"><b>{title}</b><button className="lnk" onClick={onReset} disabled={edited && !edited.size}>{resetLabel}</button></div>
      {head}
      {Object.entries(config).filter(([k, f]) => !only || only(k, f)).map(([k, f0]) => {
        const f = defaults && k in defaults ? { ...f0, default: defaults[k] } as Field : f0;
        return (
          <div key={k} data-coach={`field:${k}`} className={'sc-field' + (f.type === 'images' || f.type === 'boxes' || f.type === 'shots' || f.type === 'data' ? ' wide' : '')}>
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
  if (f.type === 'shots') return <ShotsInput f={f} value={value} onChange={onChange} />;
  if (f.type === 'boxes') return <BoxesInput def={f.default} value={value} src={values[f.image] ?? ''} onChange={onChange} />;
  if (f.type === 'images') return <ImagesInput f={f} value={value} onChange={onChange} />;
  if (f.type === 'number') return (
    <div className="sc-num">
      <input type="range" min={f.min} max={f.max} step={f.step} value={Number(value)} onChange={e => onChange(e.target.value)} />
      <NumberBox f={f} value={value} onChange={onChange} />
    </div>
  );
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
  return <LimitedText f={f} value={value} onChange={onChange} />;
}

/** "18 / 26 ký tự · 2 / 3 dòng" under a text with limits; red (with what is over) once over them — a warning, the text is kept */
function LimitCount({ f, value }: { f: TextLimit; value: string }) {
  if (!f.maxChars && !f.maxLines) return null;
  const s = textSize(value), over = overLimit(f, value);
  return (
    <div className={'sc-count' + (over ? ' over' : '')} title={over ? 'Vượt giới hạn của template: chữ có thể tràn hoặc đè lên hình' : undefined}>
      {f.maxChars ? `${s.chars} / ${f.maxChars} ký tự` : ''}{f.maxChars && f.maxLines ? ' · ' : ''}{f.maxLines ? `${s.lines} / ${f.maxLines} dòng` : ''}
      {over && <b> · vượt giới hạn</b>}
    </div>
  );
}
function LimitedText({ f, value, onChange, rows = 3 }: { f: TextLimit & { multiline?: boolean }; value: string; onChange: (v: string) => void; rows?: number }) {
  const cls = overLimit(f, value) ? 'over' : undefined;
  return (
    <>
      {f.multiline
        ? <textarea className={cls} rows={rows} value={value} onChange={e => onChange(e.target.value)} />
        : <input className={cls} type="text" value={value} onChange={e => onChange(e.target.value)} />}
      <LimitCount f={f} value={value} />
    </>
  );
}

/** typed number: kept as a draft while it is out of range / incomplete, applied once it is valid */
function NumberBox({ f, value, onChange }: { f: NumberField; value: string; onChange: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <label className="sc-num-box">
      <input type="number" min={f.min} max={f.max} step={f.step} value={draft}
        onChange={e => { setDraft(e.target.value); if (accepts(f, e.target.value)) onChange(String(Number(e.target.value))); }}
        onBlur={() => setDraft(value)} />
      {f.unit && <span>{f.unit}</span>}
    </label>
  );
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

/** drag & drop of a picture: its url (Library / Asset tabs of the studio) */
export const IMAGE_MIME = 'application/x-momo-image';
/** drop target for a picture: an url dragged from the Library / Asset tabs, or an image file */
function dropPicture(onPick: (url: string) => void, setOver: (b: boolean) => void) {
  const ok = (dt: DataTransfer) => dt.types.includes(IMAGE_MIME) || dt.types.includes('Files');
  return {
    onDragOver: (e: React.DragEvent) => { if (!ok(e.dataTransfer)) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = 'copy'; setOver(true); },
    onDragLeave: () => setOver(false),
    onDrop: (e: React.DragEvent) => {
      if (!ok(e.dataTransfer)) return;
      e.preventDefault(); e.stopPropagation(); setOver(false);
      const url = e.dataTransfer.getData(IMAGE_MIME), file = [...e.dataTransfer.files].find(x => x.type.startsWith('image/'));
      if (url) onPick(url); else if (file) onPick(URL.createObjectURL(file));
    },
  };
}

/** "Chọn từ Library…": the pictures of public/library in a dialog — click one to take it */
export function LibraryPick({ label = 'Chọn từ Library…', selected, onPick }: { label?: string; selected?: string; onPick: (url: string) => void }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('keydown', esc); return () => removeEventListener('keydown', esc);
  }, [open]);
  return (
    <>
      <button className="lnk" onClick={() => setOpen(true)}>{label}</button>
      {open && (
        <div className="modal on" onClick={e => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="mbox wide lib-pick">
            <div className="zed-bar"><h3 style={{ margin: 0 }}>Chọn hình từ Library</h3><span className="sp" /><button className="btn sec sm" onClick={() => setOpen(false)}>Đóng</button></div>
            <div className="lib-pick-b"><LibraryPanel selected={selected} onPick={url => { onPick(url); setOpen(false); }} /></div>
          </div>
        </div>
      )}
    </>
  );
}

function ImageInput({ f, value, onChange }: { f: ImageField; value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null), [over, setOver] = useState(false);
  return (
    <div className={'sc-img' + (over ? ' over' : '')} {...dropPicture(onChange, setOver)} title="Bấm để tải ảnh, hoặc kéo hình từ Library / Asset vào đây">
      <div className="sc-img-pv" onClick={() => ref.current?.click()} title="Tải ảnh khác">
        {value ? <img src={value} alt="" /> : <span>+</span>}
      </div>
      <div className="sc-img-act">
        <button className="lnk" onClick={() => ref.current?.click()}>Tải ảnh…</button>
        <LibraryPick selected={value} onPick={onChange} />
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

/** shots, in order: each one picture or clip + its text; add (several files at once), change the file, reorder, remove */
function ShotsInput({ f, value, onChange }: { f: ShotsField; value: string; onChange: (v: string) => void }) {
  const items = parseShots(value), add = useRef<HTMLInputElement>(null), repl = useRef<HTMLInputElement>(null), [at, setAt] = useState(-1);
  const save = (l: ShotItem[]) => onChange(JSON.stringify(l));
  const fileShot = (file: File, text: string): ShotItem => ({ src: URL.createObjectURL(file), kind: file.type.startsWith('video/') ? 'video' : 'image', text });
  const move = (i: number, d: number) => { const l = [...items]; [l[i], l[i + d]] = [l[i + d], l[i]]; save(l); };
  return (
    <div className="sc-imgs">
      {items.map((it, i) => (
        <div key={i} className="sc-imgs-it">
          <div className="sc-imgs-h">
            <b>Cảnh {i + 1}</b>
            <button className="lnk" onClick={() => { setAt(i); repl.current?.click(); }}>Đổi file</button>
            {i > 0 && <button className="lnk" onClick={() => move(i, -1)} title="Lên trước">↑</button>}
            {i < items.length - 1 && <button className="lnk" onClick={() => move(i, 1)} title="Xuống sau">↓</button>}
            <button className="lnk" onClick={() => save(items.filter((_, k) => k !== i))}>Bỏ</button>
          </div>
          <div className="sc-shot">
            <div className="sc-img-pv" onClick={() => { setAt(i); repl.current?.click(); }} title={it.kind === 'video' ? 'Clip · bấm để đổi file' : 'Hình · bấm để đổi file'}>
              {!it.src ? <span>+</span> : it.kind === 'video' ? <video src={it.src} muted playsInline preload="metadata" /> : <img src={it.src} alt="" />}
            </div>
            <label>{f.textLabel}
              <LimitedText f={f} value={it.text} onChange={t => save(items.map((x, j) => j === i ? { ...x, text: t } : x))} />
            </label>
          </div>
        </div>
      ))}
      <div className="sc-img-act" style={{ flexDirection: 'row', gap: 12 }}>
        <button className="lnk" onClick={() => add.current?.click()}>+ Thêm cảnh (hình / clip)…</button>
        <LibraryPick label="+ Thêm cảnh từ Library…" onPick={url => save([...items, { src: url, kind: 'image', text: items.at(-1)?.text ?? '' }])} />
        {value !== f.default && <button className="lnk" onClick={() => onChange(f.default)}>Cảnh mặc định</button>}
        {items.length > 0 && <button className="lnk" onClick={() => save([])}>Bỏ hết</button>}
      </div>
      <input ref={add} type="file" accept="image/*,video/*" multiple hidden
        onChange={e => { const fs = [...(e.target.files ?? [])], text = items.at(-1)?.text ?? ''; if (fs.length) save([...items, ...fs.map(x => fileShot(x, text))]); e.target.value = ''; }} />
      <input ref={repl} type="file" accept="image/*,video/*" hidden
        onChange={e => { const x = e.target.files?.[0]; if (x && at >= 0) save(items.map((it, j) => j === at ? fileShot(x, it.text) : it)); e.target.value = ''; }} />
    </div>
  );
}

/** regions on one picture, in order: add (draw a new one), redraw, reorder, remove */
function BoxesInput({ def, value, src, onChange }: { def: string; value: string; src: string; onChange: (v: string) => void }) {
  const list = parseBoxes(value).map(formatBox), save = (l: string[]) => onChange(JSON.stringify(l));
  const move = (i: number, d: number) => { const l = [...list]; [l[i], l[i + d]] = [l[i + d], l[i]]; save(l); };
  if (!src) return <div className="hint" style={{ margin: 0 }}>Chọn ảnh trước để khoanh vùng.</div>;
  return (
    <div className="sc-imgs">
      {list.map((b, i) => (
        <div key={i} className="sc-imgs-it">
          <div className="sc-imgs-h">
            <b>Vùng {i + 1}</b>
            {i > 0 && <button className="lnk" onClick={() => move(i, -1)} title="Lên trước">↑</button>}
            {i < list.length - 1 && <button className="lnk" onClick={() => move(i, 1)} title="Xuống sau">↓</button>}
            <button className="lnk" onClick={() => save(list.filter((_, k) => k !== i))}>Bỏ</button>
          </div>
          <BoxInput name={`vùng ${i + 1}`} value={b} src={src} onChange={v => save(v ? list.map((x, k) => k === i ? v : x) : list.filter((_, k) => k !== i))} />
        </div>
      ))}
      <div className="sc-img-act" style={{ flexDirection: 'row', gap: 12 }}>
        <BoxAdd src={src} onAdd={v => save([...list, v])} />
        {value !== def && <button className="lnk" onClick={() => onChange(def)}>Vùng mặc định</button>}
        {list.length > 0 && <button className="lnk" onClick={() => save([])}>Bỏ hết</button>}
      </div>
    </div>
  );
}
/** "+ Thêm vùng…": draw a new region on the picture */
function BoxAdd({ src, onAdd }: { src: string; onAdd: (v: string) => void }) {
  const [open, setOpen] = useState(false), [ar, setAr] = useState(0);
  useEffect(() => { setAr(0); const im = new Image(); im.onload = () => setAr(im.naturalWidth / im.naturalHeight); im.src = src; }, [src]);
  return (
    <>
      <button className="lnk" disabled={!ar} onClick={() => setOpen(true)}>+ Thêm vùng…</button>
      {open && <HighlightEditor src={src} aspect={ar} initial={null} onCancel={() => setOpen(false)} onDone={b => { if (b) onAdd(formatBox(b)); setOpen(false); }} />}
    </>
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
        <LibraryPick label="+ Thêm từ Library…" onPick={url => save([...items, blank(url)])} />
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
