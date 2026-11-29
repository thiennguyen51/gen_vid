/* The Library (Stock tab of the detail panel): the pictures of public/library (virtual:library, one folder = one group), ready
   to use — drag one onto an image input of the Stock tab (main visual, icon, logo…) or onto the video track (a step
   block, as an image asset), double-click to add a step block. Groups collapse / expand (all open while searching or
   filtering). The topic dropdown filters by MoMo service (public/library/tags.json). In the studio, only the groups the
   clip's visual style allows are listed (src/lib/visualStyle.ts) — "Hiện tất cả" shows the others too, marked (using one
   is the user's choice). */
import { useState } from 'react';
import { styleAllows, styleLabel, useClipStyle } from '../lib/visualStyle';
import items, { topics } from 'virtual:library';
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
  const [q, setQ] = useState(''), [topic, setTopic] = useState(''), groupOpen = useCollapsed(!!onPick);
  const { style } = useClipStyle(), [all, setAll] = useState(false);
  const fits = (it: (typeof items)[number]) => styleAllows(style, it.group), hidden = items.filter(it => !fits(it)).length;
  const shown = all ? items : items.filter(fits);
  const key = q.trim().toLowerCase(), groups = new Map<string, typeof items>(), count = new Map<string, number>();
  const found = key ? shown.filter(it => `${it.group} ${it.file} ${libraryName(it.file)} ${it.tags.join(' ')}`.toLowerCase().includes(key)) : shown;
  for (const it of found) for (const t of it.tags) count.set(t, (count.get(t) ?? 0) + 1);
  const open = (g: string) => !!key || !!topic || groupOpen.isOpen(g);
  for (const it of found) {
    if (topic && !it.tags.includes(topic)) continue;
    const g = it.group || 'Khác';
    groups.set(g, [...(groups.get(g) ?? []), it]);
  }
  if (!items.length) return <div className="hint" style={{ margin: 0 }}>Chưa có hình nào trong thư mục <code>public/library</code>.</div>;
  return (
    <div className="lib">
      <input type="search" placeholder={`Tìm trong ${items.length} hình…`} value={q} onChange={e => setQ(e.target.value)} />
      <select className="lib-topic" value={topic} onChange={e => setTopic(e.target.value)} title="Lọc theo chủ đề (dịch vụ MoMo)">
        <option value="">Mọi chủ đề ({found.length})</option>
        {topics.filter(t => items.some(it => it.tags.includes(t))).map(t => (
          <option key={t} value={t} disabled={!count.get(t) && topic !== t}>{t} ({count.get(t) ?? 0})</option>
        ))}
      </select>
      {style && hidden > 0 && (
        <label className="lib-all" title="Các nhóm hình khác phong cách hình của video bị ẩn — dùng vẫn được, nhưng clip sẽ không đồng bộ">
          <input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)} />
          <span>Hiện tất cả <em>(đang lọc theo phong cách {styleLabel(style)} · ẩn {hidden} hình)</em></span>
        </label>
      )}
      <div className="hint" style={{ margin: 0 }}>{onPick ? 'Bấm một hình để chọn' : 'Kéo vào ô hình (main visual, icon, logo…) hoặc vào track Video · bấm đúp để thêm block bước'}</div>
      {!groups.size && <div className="hint" style={{ margin: 0 }}>Không có hình nào khớp{key && ` "${q}"`}{topic && ` chủ đề ${topic}`}.</div>}
      {[...groups].map(([g, list]) => (
        <div key={g} className="lib-grp">
          <GroupHead label={g} count={list.length} open={open(g)} onToggle={() => groupOpen.toggle(g)} />
          {!styleAllows(style, list[0].group) && <div className="lib-off">khác phong cách hình của video</div>}
          {open(g) && <div className="lib-grid">
            {list.map(it => {
              const name = libraryName(it.file);
              return (
                <div key={it.url} className={'lib-it' + (selected === it.url ? ' on' : '')} draggable={!onPick}
                  title={`${it.file}${it.tags.length ? ` · ${it.tags.join(', ')}` : ''}${fits(it) ? '' : ' · khác phong cách hình của video'} — ${onPick ? 'bấm để chọn' : 'kéo vào ô hình hoặc track Video, bấm đúp để thêm'}`}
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
