/* Tab "Preset" of the Resources panel: ready-made timelines by kind of content (src/presets.ts), grouped. Each card shows
   its frame, its blocks in order (coloured by kind, length on the timeline) and two actions: "Dùng" puts it on the
   timeline in place of what is there (asks first when the timeline has blocks; switches the frame), "Nối thêm" appends
   its blocks (same frame only; before the timeline's end block; without its cover / end when the timeline has one).
   Both go through window.studio.loadTimeline, as Ask AI does, with a copy of the preset's blocks: a preset is
   read-only, using it clones it onto the timeline to work on. */
import { useState } from 'react';
import type { Studio } from '../automation';
import { PRESETS, cloneBlocks, type Preset } from '../presets';
import { sceneById } from '../scenes/_kit/registry';
import { defaultValues, durationOf } from '../scenes/_kit/types';
import { FRAMES, type FrameId } from './ClipBuilder';
import { GroupHead, useCollapsed } from './Collapse';

const KIND_VI: Record<string, string> = { cover: 'Cover', clip: 'Clip', step: 'Bước', content: 'Cảnh', end: 'End' };
const studio = () => (window as unknown as { studio: Studio }).studio;
/** length of a block on the timeline (the template's default, at its speed) */
const lengthOf = (b: Preset['blocks'][number]) => { const s = sceneById(b.template); return s ? durationOf(s, defaultValues(s.config)) / (b.speed ?? 1) : 0; };

export function PresetPanel({ frame, count }: { frame: FrameId; count: number }) {
  const groupOpen = useCollapsed(true), [busy, setBusy] = useState(''), [msg, setMsg] = useState<{ id: string; text: string; error?: boolean } | null>(null);
  const groups = new Map<string, Preset[]>();
  for (const p of PRESETS) groups.set(p.group, [...(groups.get(p.group) ?? []), p]);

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

  return (
    <div className="pre">
      <div className="hint" style={{ margin: 0 }}>Bộ timeline dựng sẵn theo loại nội dung (tài nguyên của trang, không sửa): chữ mẫu + hình placeholder. <b>Dùng</b> sao chép preset thành timeline để làm tiếp, <b>Nối thêm</b> sao chép vào cuối timeline — sửa gì cũng chỉ sửa timeline, preset giữ nguyên.</div>
      {[...groups].map(([g, list]) => (
        <div key={g} className="pre-grp">
          <GroupHead label={g} count={list.length} open={groupOpen.isOpen(g)} onToggle={() => groupOpen.toggle(g)} />
          {groupOpen.isOpen(g) && list.map(p => {
            const total = p.blocks.reduce((t, b) => t + lengthOf(b), 0), other = p.frame !== frame;
            return (
              <div key={p.id} className="pre-card">
                <div className="pre-h"><b>{p.title}</b><em>{FRAMES[p.frame].label}</em><span>{p.blocks.length} block · ~{Math.round(total)}s</span></div>
                <p>{p.description}</p>
                <div className="pre-seq">
                  {p.blocks.map((b, i) => {
                    const sc = sceneById(b.template), kind = b.kind ?? sc?.kind ?? 'content';
                    return <i key={i} className={`k-${kind}`} style={{ flexGrow: Math.max(1, lengthOf(b)) }} title={`${KIND_VI[kind] ?? kind}: ${sc?.title ?? b.template}${b.title ? ` — "${b.title.replace(/\n/g, ' ')}"` : ''}`}>{KIND_VI[kind] ?? kind}</i>;
                  })}
                </div>
                <div className="pre-act">
                  <button className="btn pri sm" disabled={!!busy} onClick={() => apply(p, 'replace')} title={`Sao chép preset thành timeline (thay timeline hiện có)${other ? `, đổi khung clip sang ${FRAMES[p.frame].label}` : ''}`}>{busy === p.id ? 'Đang đặt…' : 'Dùng'}</button>
                  <button className="btn sec sm" disabled={!!busy || other} onClick={() => apply(p, 'append')} title={other ? `Preset khung ${FRAMES[p.frame].label} — chỉ nối thêm vào clip cùng khung` : 'Sao chép các block của preset vào cuối timeline (trước block end)'}>Nối thêm</button>
                  {other && <span className="hint" style={{ margin: 0 }}>khung khác clip hiện tại</span>}
                </div>
                {msg?.id === p.id && <div className={'hint pre-msg' + (msg.error ? ' err' : '')}>{msg.text}</div>}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
