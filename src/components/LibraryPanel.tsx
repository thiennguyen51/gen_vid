/* Tab "Library" of the Resources panel: the pictures of public/library (virtual:library, one folder = one group), ready
   to use — drag one onto an image input of the Inspector (main visual, icon, logo…) or onto the video track (a step
   block, as an image asset), double-click to add a step block. Groups collapse / expand (all open while searching). */
import { useState } from 'react';
import items from 'virtual:library';
import { IMAGE_MIME } from '../scenes/_kit/ConfigPanel';
import { ASSET_MIME } from './ClipBuilder';
import { GroupHead, useCollapsed } from './Collapse';

/** asset id of a library picture (App turns it into an image asset when it is used on the timeline) */
export const LIB_ID = 'lib:';
/** "3D_04_data-nha-mang.png" → "data nha mang" */
export const libraryName = (file: string) => (file.replace(/\.[^.]+$/, '').split('_').pop() ?? file).replace(/-/g, ' ');
const ext = (file: string) => file.split('.').pop()?.toLowerCase() ?? '';

/** onAdd: the Library tab (drag / double-click adds) · onPick: choosing a picture for an input (click picks; groups open,
    `selected` marked) */
export function LibraryPanel({ onAdd, onPick, selected }: { onAdd?: (url: string, name: string) => void; onPick?: (url: string) => void; selected?: string }) {
  const [q, setQ] = useState(''), groupOpen = useCollapsed(!!onPick);
  const key = q.trim().toLowerCase(), groups = new Map<string, typeof items>();
  for (const it of items) {
    if (key && !`${it.group} ${it.file} ${libraryName(it.file)}`.toLowerCase().includes(key)) continue;
    const g = it.group || 'Khác';
    groups.set(g, [...(groups.get(g) ?? []), it]);
  }
  if (!items.length) return <div className="hint" style={{ margin: 0 }}>Chưa có hình nào trong thư mục <code>public/library</code>.</div>;
  return (
    <div className="lib">
      <input type="search" placeholder={`Tìm trong ${items.length} hình…`} value={q} onChange={e => setQ(e.target.value)} />
      <div className="hint" style={{ margin: 0 }}>{onPick ? 'Bấm một hình để chọn' : 'Kéo vào ô hình ở Inspector (main visual, icon, logo…) hoặc vào track Video · bấm đúp để thêm block bước'}</div>
      {!groups.size && <div className="hint" style={{ margin: 0 }}>Không có hình nào khớp "{q}".</div>}
      {[...groups].map(([g, list]) => (
        <div key={g} className="lib-grp">
          <GroupHead label={g} count={list.length} open={!!key || groupOpen.isOpen(g)} onToggle={() => groupOpen.toggle(g)} />
          {(!!key || groupOpen.isOpen(g)) && <div className="lib-grid">
            {list.map(it => {
              const name = libraryName(it.file);
              return (
                <div key={it.url} className={'lib-it' + (selected === it.url ? ' on' : '')} draggable={!onPick}
                  title={onPick ? `${it.file} — bấm để chọn` : `${it.file} — kéo vào ô hình hoặc track Video, bấm đúp để thêm`}
                  onDragStart={e => { e.dataTransfer.setData(IMAGE_MIME, it.url); e.dataTransfer.setData(ASSET_MIME, `image|${LIB_ID}${it.url}`); e.dataTransfer.effectAllowed = 'copy'; }}
                  onClick={onPick && (() => onPick(it.url))} onDoubleClick={onAdd && (() => onAdd(it.url, name))}>
                  <img src={it.url} alt="" loading="lazy" draggable={false} />
                  <span>{name}</span>
                  {ext(it.file) === 'svg' && <em>svg</em>}
                </div>
              );
            })}
          </div>}
        </div>
      ))}
    </div>
  );
}
