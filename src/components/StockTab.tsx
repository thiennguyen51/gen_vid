/* Tab "Stock" of the detail panel: the pictures / videos of the selected scene, compact.
     Hình / video        one row per media slot: thumbnail · ⬆ Tải lên · Library · ↺ · ✕. A picture field and the video
                         field that replaces it (art + artVideo, footage + video, bg + bgVideo…) are ONE slot: the upload
                         takes a picture or a video and fills the matching field (a picture clears the video, which
                         would otherwise win). A full-frame Clip scene picks its cut clip here too.
     Màn hình app        only for the Mock Up templates (a phone / app UI on screen): the screen recording or screenshot
     (Mock up)           of the step, the screens and their highlights. Other templates never take a recording.
     Kho asset · Library the user's files and the Library, folded by default (drag onto a slot or the timeline). */
import { useRef, useState, type ReactNode } from 'react';
import { groupOf } from '../scenes/_kit/groups';
import { IMAGE_MIME, LibraryPick } from '../scenes/_kit/ConfigPanel';
import type { Field, Values } from '../scenes/_kit/types';
import { TemplateInputs, autoValues, type AiInputs } from './TemplateInputs';
import { LibraryPanel } from './LibraryPanel';
import { sharedOf, type AssetRef, type ClipBlock } from './ClipBuilder';
import type { Seg } from './clipStage';
import './flow.css';

/** a phone screen of a Mock Up template: its screens, their highlights, a screenshot in the phone */
const SCREEN_LABEL = /màn hình|screen/i;
const isScreen = (f: Field) => f.type === 'images' || f.type === 'boxes' || f.type === 'box' || (f.type === 'image' && SCREEN_LABEL.test(f.label));
type Slot = { image?: string; video?: string; label: string };

/** the media slots of a template: each video field joined to its picture (same key prefix, else the nearest picture
    field around it), the other pictures alone; `skip`: fields shown elsewhere (the mock-up screen) */
function slotsOf(cfg: Record<string, Field>, skip: (k: string, f: Field) => boolean): Slot[] {
  const keys = Object.keys(cfg).filter(k => (cfg[k].type === 'image' || cfg[k].type === 'video') && !skip(k, cfg[k]));
  const imgs = keys.filter(k => cfg[k].type === 'image'), used = new Set<string>(), slots: Slot[] = [];
  const common = (a: string, b: string) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; };
  for (const v of keys.filter(k => cfg[k].type === 'video')) {
    const free = imgs.filter(k => !used.has(k) && !cfg[k].shared);
    const at = keys.indexOf(v);
    const img = free.find(k => v.startsWith(k)) ?? free.find(k => common(k, v) >= 3)
      ?? [...free].sort((a, b) => Math.abs(keys.indexOf(a) - at) - Math.abs(keys.indexOf(b) - at))[0];
    if (img) used.add(img);
    slots.push({ image: img, video: v, label: (img ? cfg[img].label : cfg[v].label).split(' (')[0] });
  }
  for (const k of imgs) if (!used.has(k)) slots.push({ image: k, label: cfg[k].label.split(' (')[0] });
  return slots.sort((a, b) => Object.keys(cfg).indexOf(a.image ?? a.video!) - Object.keys(cfg).indexOf(b.image ?? b.video!));
}

type Props = {
  cur: Seg;
  edits: Record<string, Values>;
  wide: Values;
  setInputs: (b: ClipBlock, e: Values) => void;
  ai: AiInputs | undefined;
  assets: AssetRef[];
  onAsset: (key: string, asset: string | null) => void;
  /** screen recordings / screenshots for the mock-up (cut into clips first) */
  onFiles: (files: File[]) => void;
};

export function StockTab({ cur, edits, wide, setInputs, ai, assets, onAsset, onFiles }: Props) {
  const b = cur.b, cfg = cur.scene.config ?? {};
  const own = edits[b.key] ?? {}, inputs = { ...own, ...sharedOf(b.sceneId, wide) };
  const base = autoValues(b.sceneId, b.auto), values: Values = { ...base, ...inputs };
  const g = groupOf(cur.scene), mockGroup = g === 'flow-mockup' || g === 'end-mockup';
  const screens = Object.entries(cfg).filter(([, f]) => isScreen(f));
  // a Mock Up template with a phone screen (or a step: its recording plays in the phone)
  const mock = mockGroup && (b.kind === 'step' || screens.length > 0);
  const skip = (_k: string, f: Field) => mock && (isScreen(f) || (b.kind === 'step' && f.type === 'video'));
  const slots = slotsOf(cfg, skip);
  /** set some fields at once (a value equal to the automatic one is not an edit) */
  const set = (patch: Values) => {
    const e = { ...inputs };
    for (const [k, v] of Object.entries(patch)) { if (v === base[k]) delete e[k]; else e[k] = v; }
    setInputs(b, e);
  };
  const recFile = useRef<HTMLInputElement>(null);
  const clipAssets = assets.filter(a => a.kind === 'clip'), imgAssets = assets.filter(a => a.kind === 'image');

  return (
    <>
      {(slots.length > 0 || b.kind === 'clip' || !mock) && <div className="dp-sec">
        <div className="dp-lab">Hình / video</div>
        {b.kind === 'clip' && (
          <AssetRow label="Đoạn video" value={b.asset ?? null} empty="Chưa chọn — khung trống"
            options={[['Đoạn clip', clipAssets]]} onChange={a => onAsset(b.key, a)} />
        )}
        {!slots.length && b.kind !== 'clip' && <div className="hint" style={{ margin: 0 }}>Template này không có hình / video.</div>}
        {slots.map(s => (
          <MediaSlot key={(s.image ?? '') + '|' + (s.video ?? '')} slot={s} cfg={cfg} values={values} base={base} ai={ai} set={set} />
        ))}
        {Object.values(cfg).some(f => f.type === 'image' && f.shared) &&
          <div className="hint" style={{ margin: 0 }}>Logo dùng chung cả clip — đổi ở đây thì mọi scene đổi theo.</div>}
      </div>}

      {mock && (
        <div className="dp-sec ms-mock">
          <div className="dp-lab">Màn hình app · Mock up</div>
          <div className="hint" style={{ margin: 0 }}>Video quay màn hình hoặc ảnh chụp màn hình app, hiện trong khung điện thoại.</div>
          {b.kind === 'step' && (
            <AssetRow label="Màn hình" value={b.asset ?? null} empty="Màn hình mẫu"
              options={[['Đoạn quay màn hình', clipAssets], ['Ảnh chụp màn hình', imgAssets]]} onChange={a => onAsset(b.key, a)} />
          )}
          <div className="ms-row">
            <button className="btn sec sm" onClick={() => recFile.current?.click()}>⬆ Tải video / ảnh màn hình</button>
            <span className="hint" style={{ margin: 0 }}>video sẽ được tách thành từng bước</span>
          </div>
          <input ref={recFile} type="file" accept="video/*,image/*" multiple hidden
            onChange={e => { if (e.target.files?.length) onFiles([...e.target.files]); e.target.value = ''; }} />
          {screens.length > 0 && (
            <TemplateInputs sceneId={b.sceneId} auto={b.auto} edits={inputs} onChange={e => setInputs(b, e)} ai={ai}
              only={isScreen} title="Màn hình & vùng làm nổi" />
          )}
        </div>
      )}
    </>
  );
}

/** a cut clip / screenshot of the user's files for the block */
function AssetRow({ label, value, empty, options, onChange }: { label: string; value: string | null; empty: string; options: [string, AssetRef[]][]; onChange: (a: string | null) => void }) {
  return (
    <label className="ms-asset">
      <span>{label}</span>
      <select className="sel tpl" value={value ?? ''} onChange={e => onChange(e.target.value || null)}>
        <option value="">{empty}</option>
        {options.map(([name, list]) => list.length ? <optgroup key={name} label={name}>{list.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}</optgroup> : null)}
      </select>
    </label>
  );
}

/** one picture and / or video of the template, compact */
function MediaSlot({ slot, cfg, values, base, ai, set }: { slot: Slot; cfg: Record<string, Field>; values: Values; base: Values; ai: AiInputs | undefined; set: (p: Values) => void }) {
  const file = useRef<HTMLInputElement>(null), [over, setOver] = useState(false);
  const img = slot.image ? values[slot.image] ?? '' : '', vid = slot.video ? values[slot.video] ?? '' : '';
  const showVideo = !!vid;   // a video wins over the picture in the templates
  const takes = [slot.image && 'image/*', slot.video && 'video/*'].filter(Boolean).join(',');
  const put = (url: string, isVideo: boolean) => {
    if (isVideo && slot.video) set({ [slot.video]: url });
    else if (!isVideo && slot.image) set({ [slot.image]: url, ...(slot.video ? { [slot.video]: '' } : {}) });
  };
  const fromFile = (f: File | undefined) => { if (f) put(URL.createObjectURL(f), f.type.startsWith('video/')); };
  const isDefault = (!slot.image || img === (base[slot.image] ?? '')) && (!slot.video || vid === (base[slot.video] ?? ''));
  const reset = () => set({ ...(slot.image ? { [slot.image]: base[slot.image] ?? '' } : {}), ...(slot.video ? { [slot.video]: base[slot.video] ?? '' } : {}) });
  const clear = () => set({ ...(slot.image ? { [slot.image]: '' } : {}), ...(slot.video ? { [slot.video]: '' } : {}) });
  const isAi = !!ai && ((!!slot.image && slot.image in ai.values && ai.values[slot.image] === img && !!img) || (!!slot.video && slot.video in ai.values && ai.values[slot.video] === vid && !!vid));
  const what = slot.image && slot.video ? 'ảnh hoặc video' : slot.video ? 'video' : 'ảnh';
  const title = [slot.image && cfg[slot.image].label, slot.video && cfg[slot.video].label].filter(Boolean).join(' · ');
  return (
    <div className={'ms' + (over ? ' over' : '')} title={title}
      onDragOver={e => { const t = e.dataTransfer.types; if (!t.includes('Files') && !(slot.image && t.includes(IMAGE_MIME))) return; e.preventDefault(); e.stopPropagation(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={e => {
        e.preventDefault(); e.stopPropagation(); setOver(false);
        const url = e.dataTransfer.getData(IMAGE_MIME);
        if (url && slot.image) put(url, false); else fromFile([...e.dataTransfer.files].find(f => (slot.image && f.type.startsWith('image/')) || (slot.video && f.type.startsWith('video/'))));
      }}>
      <button className="ms-pv" onClick={() => file.current?.click()} title={`Tải ${what} khác`} aria-label={`Tải ${what} cho ${slot.label}`}>
        {showVideo ? <><video src={vid} muted playsInline preload="metadata" /><i className="ms-vid">▶</i></>
          : img ? <img src={img} alt="" /> : <span>+</span>}
      </button>
      <div className="ms-i">
        <div className="ms-h"><b>{slot.label}</b>{isAi && <span className="sc-ai"><b>AI</b></span>}{showVideo && <em className="ms-tag">video</em>}</div>
        <div className="ms-acts">
          <Act onClick={() => file.current?.click()}>⬆ Tải lên</Act>
          {slot.image && <LibraryPick label="Library" selected={img} onPick={u => put(u, false)} />}
          {!isDefault && <Act onClick={reset} title="Về hình / video mặc định của template">↺</Act>}
          {(img || vid) && <Act onClick={clear} title="Bỏ hình / video">✕</Act>}
        </div>
      </div>
      <input ref={file} type="file" accept={takes} hidden onChange={e => { fromFile(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
}

const Act = ({ onClick, title, children }: { onClick: () => void; title?: string; children: ReactNode }) =>
  <button className="lnk" onClick={onClick} title={title}>{children}</button>;

/** the user's files and the Library, folded until opened — dragged onto a slot above (or the timeline) to use them */
export function StockStore({ assetPanel, onLibrary }: { assetPanel: ReactNode; onLibrary: (url: string, name: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="dp-sec ms-store">
      <button className={'grp-head' + (open ? ' open' : '')} onClick={() => setOpen(o => !o)} aria-expanded={open}>
        <i>▸</i><span>File đã tải · Library</span>
      </button>
      {open
        ? <>
            <div className="ms-guide">💡 Kéo một hình bên dưới thả vào ô hình / video ở trên để thay — hoặc kéo xuống timeline để thêm scene mới.</div>
            {assetPanel}
            <LibraryPanel onAdd={onLibrary} />
          </>
        : <div className="hint" style={{ margin: 0 }}>Hình đã tải lên và hình có sẵn — mở ra rồi kéo hình vào ô ở trên để thay.</div>}
    </div>
  );
}
