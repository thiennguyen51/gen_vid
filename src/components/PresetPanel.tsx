/* Tab "Preset" of the Resources panel, laid out like the Template tab: the presets (src/presets.ts) by group, names to
   click; the picked one plays in the box under the list (PresetBox in ClipBuilder.tsx — its whole timeline, block after
   block, in the clip's colour set), with "Dùng" (puts it on the timeline in place of what is there — asks first when
   the timeline has blocks; switches the frame) and "Nối thêm" (appends its blocks: same frame only, before the
   timeline's end block, without its cover / end when the timeline has one). Both go through
   window.studio.loadTimeline, as Ask AI does, with a copy of the preset's blocks: a preset is read-only, using it
   clones it onto the timeline to work on. */
import { useState } from 'react';
import type { Studio } from '../automation';
import { PRESETS, cloneBlocks, type Preset } from '../presets';
import { sceneById } from '../scenes/_kit/registry';
import { defaultValues, durationOf, type Values } from '../scenes/_kit/types';
import { LEAVE_KEY } from '../scenes/_kit/leave';
import type { RegisteredScene } from '../scenes/_kit/types';
import { FRAMES, clipWideValues, sharedOf, type FrameId } from './ClipBuilder';
import { GroupHead, useCollapsed } from './Collapse';

const studio = () => (window as unknown as { studio: Studio }).studio;
export const KIND_VI: Record<string, string> = { cover: 'Cover', clip: 'Clip', step: 'Bước', content: 'Cảnh', end: 'End' };

/** the preset list: groups (open at first) of names; the picked one is marked */
export function PresetList({ frame, selected, onPick }: { frame: FrameId; selected: string | null; onPick: (id: string) => void }) {
  const groupOpen = useCollapsed(true), groups = new Map<string, Preset[]>();
  for (const p of PRESETS) groups.set(p.group, [...(groups.get(p.group) ?? []), p]);
  return (
    <>
      <div className="hint" style={{ margin: 0 }}>Bộ timeline dựng sẵn theo loại nội dung · bấm để xem thử cả timeline ở dưới · preset là tài nguyên của trang, dùng là sao chép ra timeline để làm tiếp</div>
      {[...groups].map(([g, list]) => (
        <div key={g} className="cb-tgroup">
          <GroupHead label={g} count={list.length} open={groupOpen.isOpen(g)} onToggle={() => groupOpen.toggle(g)} />
          {groupOpen.isOpen(g) && <div className="cb-tnames">{list.map(p => (
            <button key={p.id} className={selected === p.id ? 'on' : ''} title={`${p.title}${p.description ? ' — ' + p.description : ''}`} onClick={() => onPick(p.id)}>
              <span className="nm">{p.title}</span>{p.frame !== frame && <em className="pre-frame">{FRAMES[p.frame].label}</em>}
            </button>
          ))}</div>}
        </div>
      ))}
    </>
  );
}

/** a preset's blocks as they will play: the template, its values (sample inputs + the preset's text, the clip-wide
    ones of the clip / the preset's first block, its exit when switched on), length at its speed */
export type PresetRow = { scene: RegisteredScene; values: Values; natural: number; speed: number; dur: number; start: number };
export function presetRows(p: Preset, shared: Values): PresetRow[] {
  const given = p.blocks.flatMap(b => {
    const scene = sceneById(b.template); if (!scene) return [];
    const cfg = scene.config ?? {}, inputs: Values = { ...b.inputs };
    if (b.title != null) { const k = 'title' in cfg ? 'title' : 'headline' in cfg ? 'headline' : null; if (k) inputs[k] = b.title; }
    if (b.title2 != null && 'headline2' in cfg) inputs.headline2 = b.title2;
    if (b.label != null && 'label' in cfg) inputs.label = b.label;
    return [{ b, scene, inputs }];
  });
  const wide = clipWideValues(given.map(g => ({ sceneId: g.scene.id, inputs: g.inputs })), shared);
  let start = 0;
  return given.map(({ b, scene, inputs }) => {
    const values = { ...defaultValues(scene.config), ...Object.fromEntries(Object.entries(inputs).filter(([k]) => k in (scene.config ?? {}))), ...sharedOf(scene.id, wide) };
    if (b.transition && scene.leave) values[LEAVE_KEY] = '1';
    const natural = durationOf(scene, values), speed = b.speed ?? 1, dur = natural / speed;
    const row = { scene, values, natural, speed, dur, start };
    start += dur;
    return row;
  });
}

/** "Dùng" / "Nối thêm": the preset copied onto the timeline (count: blocks on it now — asked before replacing them) */
export function usePresetApply(count: number) {
  const [busy, setBusy] = useState(''), [msg, setMsg] = useState<{ id: string; text: string; error?: boolean } | null>(null);
  async function apply(p: Preset, mode: 'replace' | 'append') {
    if (mode === 'replace' && count && !confirm(`Thay ${count} block đang có trên timeline bằng preset "${p.title}"?`)) return;
    setBusy(p.id); setMsg(null);
    try {
      const has = new Set(mode === 'append' ? studio().getTimeline().blocks.map(b => b.kind) : []);
      const blocks = cloneBlocks(p).filter(b => { const k = b.kind ?? sceneById(b.template)?.kind; return !((k === 'cover' || k === 'end') && has.has(k)); });
      const r = await studio().loadTimeline(p.frame, blocks, [], mode);
      setMsg({ id: p.id, text: `${mode === 'append' ? 'Đã sao chép thêm' : 'Đã sao chép thành timeline'} ${r.blocks.length} block — sửa chữ, thả clip / hình vào từng block ở Inspector (preset giữ nguyên).` });
    } catch (e) {
      setMsg({ id: p.id, text: String((e as Error).message ?? e), error: true });
    } finally { setBusy(''); }
  }
  return { apply, busy, msg };
}
