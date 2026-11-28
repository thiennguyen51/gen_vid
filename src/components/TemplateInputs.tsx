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

/** a block a preset of "Ask AI" made: what the AI wrote in it, the fields the user locked (they stay when the
    preset changes or the AI runs again), the field being rewritten */
export type AiInputs = { values: Values; locked: string[]; busy: string | null; onLock: (field: string) => void; onRewrite: (field: string) => void };

export function TemplateInputs({ sceneId, auto, edits, onChange, ai }: { sceneId: string; auto: Values; edits: Values; onChange: (e: Values) => void; ai?: AiInputs }) {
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
      config={cfg} values={values} defaults={base}
      // what the AI wrote is not "đã sửa": it is tagged AI until the user changes it
      edited={new Set([...editedFields(sceneId, auto, edits)].filter(k => !ai || ai.values[k] !== values[k]))}
      extra={!ai ? undefined : (k, f) => !(k in ai.values) || f.shared || !['text', 'choice', 'image'].includes(f.type) ? null : (
        <span className="sc-ai">
          {ai.values[k] === values[k] && <b>AI</b>}
          {ai.locked.includes(k) && <b className="lock">KHOÁ</b>}
          {f.type === 'text' && <button className="lnk" disabled={!!ai.busy || ai.locked.includes(k)} onClick={() => ai.onRewrite(k)} title="AI viết một phương án khác cho ô này">{ai.busy === k ? 'Đang viết…' : '✦ Viết lại'}</button>}
          <button className="lnk" onClick={() => ai.onLock(k)} title="Khoá: giữ nguyên ô này khi đổi preset hoặc AI dựng lại">{ai.locked.includes(k) ? 'Mở khoá' : 'Khoá'}</button>
        </span>
      )}
      onChange={set} onReset={() => onChange(Object.fromEntries(Object.entries(edits).filter(([k]) => !(k in base))))} />
  );
}
