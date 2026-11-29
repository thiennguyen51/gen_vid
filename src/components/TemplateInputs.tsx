/* The inputs a block of the clip (cover / step / end) feeds into its template, editable.
   Value of each field = what the user changed (`edits`) > what the split page passes in (`auto`) > the template's own
   default. Only the fields the chosen template declares are shown; edits of other fields are kept (template switch).
   Shown in 3 tabs (tabOf): Overall (the block's own settings — speed… — + colour set, badge) · Text (the template's
   texts) · Stock (pictures, videos and what defines the clip of the block). */
import { useEffect, useState, type ReactNode } from 'react';
import { ConfigPanel } from '../scenes/_kit/ConfigPanel';
import { sceneById } from '../scenes/_kit/registry';
import { defaultValues, type Field, type Values } from '../scenes/_kit/types';
import '../scenes/_kit/scenes.css';

/** template defaults, then the split page's inputs (fields the template declares) */
export function autoValues(sceneId: string, auto: Values): Values {
  const v = defaultValues(sceneById(sceneId)?.config);
  for (const k of Object.keys(v)) if (k in auto) v[k] = auto[k];
  return v;
}
/** fields of this template the user changed */
export function editedFields(sceneId: string, auto: Values, edits: Values) {
  const base = autoValues(sceneId, auto);
  return new Set(Object.keys(edits).filter(k => k in base && edits[k] !== base[k]));
}

/* ---------- the Inspector's tabs ---------- */
export type InputTab = 'overall' | 'text' | 'stock';
const TABS: { id: InputTab; label: string }[] = [{ id: 'overall', label: 'Overall' }, { id: 'text', label: 'Text' }, { id: 'stock', label: 'Stock' }];
/** the tab of a field: the clip-wide ones (colour set, badge, logo) and colours → Overall; texts → Text; pictures, videos,
    scenes, highlight areas, the clip's screens and cut → Stock; the selections (choice) → Text; a number by what its label
    is about (text size → Text, darkening the background, a position on the picture → Stock) */
export function tabOf(f: Field): InputTab {
  if (f.shared || f.type === 'color') return 'overall';
  if (f.type === 'text') return /giây trong video/i.test(f.label) ? 'stock' : 'text';   // the cut of the clip (start / end) defines the clip
  if (f.type === 'choice') return 'text';   // every selection of the template (not the colour set: clip-wide, above)
  if (f.type === 'number') return /nền|ảnh|hình|video|clip|thông báo|vị trí/i.test(f.label) ? 'stock' : 'text';
  return 'stock';
}
/** open the tab of a field (the coach's "Chỉ cho tôi" pointing at it) */
export const showInputField = (name: string) => window.dispatchEvent(new CustomEvent<string>(FIELD_EVENT, { detail: name }));
const FIELD_EVENT = 'momo:input-field';
let lastTab: InputTab = 'text';   // kept from block to block

/** overall: the block's own settings (speed, transition…), at the top of the Overall tab */
export function TemplateInputs({ sceneId, auto, edits, onChange, overall }: { sceneId: string; auto: Values; edits: Values; onChange: (e: Values) => void; overall?: ReactNode }) {
  const cfg = sceneById(sceneId)?.config ?? {};
  const [tab0, setTab0] = useState<InputTab>(lastTab);
  const setTab = (t: InputTab) => { lastTab = t; setTab0(t); };
  useEffect(() => {
    const on = (e: Event) => { const f = cfg[(e as CustomEvent<string>).detail]; if (f) setTab(tabOf(f)); };
    window.addEventListener(FIELD_EVENT, on); return () => window.removeEventListener(FIELD_EVENT, on);
  }, [cfg]);
  const base = autoValues(sceneId, auto), values = { ...base };
  for (const k of Object.keys(values)) if (k in edits) values[k] = edits[k];
  const set = (k: string, v: string) => {
    const e = { ...edits };
    if (v === base[k]) delete e[k]; else e[k] = v;   // back to the automatic value → not an edit any more
    onChange(e);
  };
  const edited = editedFields(sceneId, auto, edits);
  const fields = Object.entries(cfg), count = (t: InputTab) => fields.filter(([, f]) => tabOf(f) === t).length,
    usable = (t: InputTab) => count(t) > 0 || (t === 'overall' && !!overall);
  const tab = usable(tab0) ? tab0 : TABS.find(t => usable(t.id))?.id ?? 'overall';   // this template has nothing in the chosen tab: the first that has
  const tabs = (
    <div className="st-tabs" role="tablist">
      {TABS.map(t => { const n = count(t.id), ed = fields.some(([k, f]) => tabOf(f) === t.id && edited.has(k)); return (
        <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} disabled={!usable(t.id)} data-coach={`insp-tab-${t.id}`}
          onClick={() => setTab(t.id)} title={usable(t.id) ? `${n} ô của template${ed ? ' · có ô đã sửa' : ''}` : 'Template này không có ô nào ở đây'}>
          {t.label}{ed && <i className="insp-tab-ed" />}
        </button>
      ); })}
    </div>
  );
  // the tabs right under the Inspector's header, like the resource panel's; the reset of the template's inputs on the tab's first line
  return (
    <>
      {tabs}
      <div className="st-panel-b" data-coach="insp-inputs">
        {!fields.length && !overall ? <div className="hint" style={{ margin: 0 }}>Template này không có input.</div> :
          <ConfigPanel className="tplin" title="" resetLabel="Về giá trị tự động"
            config={cfg} values={values} defaults={base} edited={edited} head={tab === 'overall' && overall} only={(_, f) => tabOf(f) === tab}
            onChange={set} onReset={() => onChange(Object.fromEntries(Object.entries(edits).filter(([k]) => !(k in base))))} />}
      </div>
    </>
  );
}
