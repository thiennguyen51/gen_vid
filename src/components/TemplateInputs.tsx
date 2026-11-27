/* The inputs a block of the clip (cover / step / end) feeds into its template, editable.
   Value of each field = what the user changed (`edits`) > what the split page passes in (`auto`) > the template's own
   default. Only the fields the chosen template declares are shown; edits of other fields are kept (template switch). */
import { ConfigPanel } from '../scenes/_kit/ConfigPanel';
import { sceneById } from '../scenes/_kit/registry';
import { defaultValues, type Values } from '../scenes/_kit/types';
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

export function TemplateInputs({ sceneId, auto, edits, onChange }: { sceneId: string; auto: Values; edits: Values; onChange: (e: Values) => void }) {
  const cfg = sceneById(sceneId)?.config ?? {};
  if (!Object.keys(cfg).length) return <div className="tplin"><div className="hint" style={{ margin: 0 }}>Template này không có input.</div></div>;
  const base = autoValues(sceneId, auto), values = { ...base };
  for (const k of Object.keys(values)) if (k in edits) values[k] = edits[k];
  const set = (k: string, v: string) => {
    const e = { ...edits };
    if (v === base[k]) delete e[k]; else e[k] = v;   // back to the automatic value → not an edit any more
    onChange(e);
  };
  return (
    <ConfigPanel className="tplin" title="Input của template" resetLabel="Về giá trị tự động"
      config={cfg} values={values} defaults={base} edited={editedFields(sceneId, auto, edits)}
      onChange={set} onReset={() => onChange(Object.fromEntries(Object.entries(edits).filter(([k]) => !(k in base))))} />
  );
}
