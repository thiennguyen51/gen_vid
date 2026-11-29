/* Step 2 of the studio, "Chi tiết" (left panel): the selected scene and the clip, in 4 tabs —
   Template: the clip's colour set, the selected scene's speed and exit (one compact block), then the templates of the frame
             (exactly its size — no square one) in 3 sections Cover / In Flow / Ending, each split into sub-groups
             (_kit/groups.ts), as thumbnails (TemplateThumb — click: play its animation + swap the selected scene's template
             when in the same section, even of another kind · "+" / drag / double-click: add). Selecting a scene folds the
             other sections and scrolls its tile into view ·
   Text: the text fields of the selected scene · Stock: its asset and pictures, uploads, Library ·
   Music: the audio track (volume, speed of the selected item), upload.
   Header: back to the need form · footer: on to Render. Edits apply at once (no draft). */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SCENES, sceneById } from '../scenes/_kit/registry';
import { GROUPS, SECTIONS, groupOf, sectionLabel, sectionOf, type SectionId } from '../scenes/_kit/groups';
import { type Field, type RegisteredScene, type SceneGroup, type SceneKind, type Values } from '../scenes/_kit/types';
import { THEMES } from '../scenes/_banner/layout';
import { AUDIO_SPEED, VOLUME, clampAudioSpeed, clampVolume } from '../lib/exportVideo';
import { TemplateInputs, editedFields, type AiInputs } from './TemplateInputs';
import { LibraryPanel } from './LibraryPanel';
import { GroupHead } from './Collapse';
import { TemplateThumb } from './TemplateThumb';
import { FRAMES, SPEED, clampSpeed, sameSize, sharedOf, type AssetRef, type AudioClip, type ClipBlock, type FrameId } from './ClipBuilder';
import type { Seg } from './clipStage';
import './flow.css';

export type DetailTab = 'template' | 'text' | 'stock' | 'music';
const TABS: [DetailTab, string][] = [['template', 'Template'], ['text', 'Text'], ['stock', 'Stock'], ['music', 'Music']];

/** the templates listed in a frame, per section and sub-group (empty sub-groups / sections left out): exactly the
    frame's size — a square template is not offered in Ngang / Dọc (a square block already on the timeline still plays,
    and its own template is listed anyway, as in TemplateSelect: its "đang dùng" tile) */
function sectionsIn(frame: FrameId, usingId: string | null) {
  const byGroup = new Map<SceneGroup, RegisteredScene[]>();
  for (const sc of SCENES) {
    const g = groupOf(sc);
    if (g && (sameSize(sc, frame) || sc.id === usingId)) byGroup.set(g, [...byGroup.get(g) ?? [], sc]);
  }
  return SECTIONS.map(sec => {
    const groups = sec.groups.flatMap(id => byGroup.get(id)?.length ? [{ id, list: byGroup.get(id)! }] : []);
    return { ...sec, groups, count: groups.reduce((n, g) => n + g.list.length, 0) };
  }).filter(sec => sec.count > 0);
}

/** a click on a tile waits this long before swapping the selected scene's template: a double-click (add) cancels it */
const SWAP_DELAY = 280;

const fmt = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const AiTag = () => <span className="sc-ai"><b>AI</b></span>;
/** the tabs' fields: Text = words / options of the scene, Stock = its pictures and clips (+ their tap boxes); `data` in neither */
const TEXT_TYPES: Field['type'][] = ['text', 'choice', 'shots', 'number', 'color'];
const STOCK_TYPES: Field['type'][] = ['image', 'images', 'video', 'box', 'boxes'];

type Props = {
  frame: FrameId;
  /** the selected scene (null: none) */
  cur: Seg | null;
  edits: Record<string, Values>;
  /** clip-wide values */
  wide: Values;
  setInputs: (b: ClipBlock, e: Values) => void;
  onTemplate: (key: string, sceneId: string) => void;
  onAdd: (kind: SceneKind, sceneId: string, index?: number) => void;
  onRemove: (key: string) => void;
  onDeselect: () => void;
  onSpeed: (key: string, speed: number) => void;
  onTransition: (key: string, on: boolean) => void;
  assets: AssetRef[];
  onAsset: (key: string, asset: string | null) => void;
  assetPanel: ReactNode;
  onLibrary: (url: string, name: string) => void;
  audio: AudioClip[];
  audioAssets: AssetRef[];
  curAud: AudioClip | null;
  selectAudio: (key: string | null) => void;
  onAudioAdd: (asset: string, start?: number) => void;
  onAudioFiles: (files: FileList) => void;
  onAudioRemove: (key: string) => void;
  onAudioVolume: (key: string, volume: number) => void;
  onAudioSpeed: (key: string, speed: number) => void;
  /** clip length (audio past it is cut) */
  total: number;
  aiOf: (key: string) => (AiInputs & { sceneId: string }) | undefined;
  /** the colour set the AI chose (tagged AI while still in use) */
  aiTheme: string | null;
  theme: string;
  onTheme: (id: string) => void;
  tab: DetailTab;
  onTab: (t: DetailTab) => void;
  onBack: () => void;
  onApply: () => void;
};

export function DetailPanel(p: Props) {
  const { cur, frame, wide } = p, F = FRAMES[frame];
  // the AI's values count only while its template is in use (a template swap is an edit)
  const ai0 = cur ? p.aiOf(cur.b.key) : undefined, ai = cur && ai0?.sceneId === cur.b.sceneId ? ai0 : undefined;
  /** the thumbnail playing its animation ("<kind>|<id>"; one at a time) */
  const [playing, setPlaying] = useState<string | null>(null);
  useEffect(() => { if (p.tab !== 'template') setPlaying(null); }, [p.tab]);
  /** open sections: selecting a scene opens its section and folds the others (its swap candidates) —
      adjusted during render, so the commit below already has the final layout to scroll in */
  const [open, setOpen] = useState<Set<string>>(() => new Set(['cover']));
  const curSection: SectionId | null = cur ? sectionOf(cur.scene) : null, curKey = cur?.b.key ?? null;
  const [openFor, setOpenFor] = useState<string | null>(null);
  if (curKey !== openFor) { setOpenFor(curKey); if (curSection) setOpen(new Set([curSection])); }
  const toggle = (g: string) => setOpen(s => { const n = new Set(s); if (n.has(g)) n.delete(g); else n.add(g); return n; });
  const audioFile = useRef<HTMLInputElement>(null);
  /** the Template tab's scrolling list: a newly selected scene's tile scrolls into view, with the headings above it when
      they fit (section header, else its sub-group's heading, else the tile alone — a tall Dọc tile) */
  const tplBody = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const body = tplBody.current, el = body?.querySelector<HTMLElement>('.tt.tt-use');
    if (!body || !el) return;
    const v = body.getBoundingClientRect(), r = el.getBoundingClientRect(), pad = 8;
    const top = [el.closest('.cb-tgroup'), el.closest('.tt-sub')]
      .map(x => x?.getBoundingClientRect().top).find(t => t != null && r.bottom - t + 2 * pad <= v.height) ?? r.top;
    if (top < v.top + pad) body.scrollTop += top - v.top - pad;
    else if (r.bottom > v.bottom - pad) body.scrollTop += Math.min(r.bottom - v.bottom + pad, top - v.top - pad);
  }, [curKey, p.tab]);

  /** click on a thumbnail: same section as the selected scene (Cover / In Flow / Ending — the kind may differ: App makes
      the block that kind) → plays, and its template becomes this one (by mouse: after SWAP_DELAY, unless a double-click —
      add — follows); else play / stop it (clicking the playing one stops it) */
  const swapTimer = useRef(0);
  useEffect(() => () => window.clearTimeout(swapTimer.current), []);
  const pickTemplate = (kind: SceneKind, id: string, pointer: boolean) => {
    const key = kind + '|' + id;
    window.clearTimeout(swapTimer.current);
    if (cur && curSection && sectionOf(sceneById(id)) === curSection && cur.b.sceneId !== id) {
      const bk = cur.b.key;
      setPlaying(key);
      if (pointer) swapTimer.current = window.setTimeout(() => live.current.p.onTemplate(bk, id), SWAP_DELAY);
      else p.onTemplate(bk, id);
    } else setPlaying(k => k === key ? null : key);
  };
  const addTemplate = (kind: SceneKind, id: string) => { window.clearTimeout(swapTimer.current); p.onAdd(kind, id); setPlaying(kind + '|' + id); };
  // the tiles are memoized: stable callbacks that call the latest handlers, a clip-wide value set that changes only with its content
  const live = useRef({ p, pickTemplate, addTemplate }); live.current = { p, pickTemplate, addTemplate };
  const onPick = useCallback((k: SceneKind, id: string, pointer: boolean) => live.current.pickTemplate(k, id, pointer), []);
  const onAddTpl = useCallback((k: SceneKind, id: string) => live.current.addTemplate(k, id), []);
  const onStop = useCallback((k: SceneKind, id: string) => setPlaying(x => x === k + '|' + id ? null : x), []);
  const wideKey = JSON.stringify(wide);
  const wideM = useMemo(() => wide, [wideKey]);   // eslint-disable-line react-hooks/exhaustive-deps
  const usingId = cur?.b.sceneId ?? null;
  const sections = useMemo(() => sectionsIn(frame, usingId), [frame, usingId]);
  const noScene = (what: string) => <div className="dp-empty hint">Chọn một scene trên timeline để {what}.</div>;
  const nEdited = cur ? editedFields(cur.b.sceneId, cur.b.auto, p.edits[cur.b.key] ?? {}).size : 0;
  const inputs = cur ? { ...p.edits[cur.b.key], ...sharedOf(cur.b.sceneId, wide) } : {};

  return (
    <div className="dp">
      <div className="st-panel-h dp-head">
        <button className="lnk dp-back" onClick={p.onBack}>← Sửa nhu cầu</button>
        {cur && (
          <span className="cb-acts">
            <b className="dp-cur" title={cur.scene.title}>{cur.b.label}</b>
            <button className="lnk" onClick={() => p.onRemove(cur.b.key)}>Bỏ scene</button>
            <button className="lnk" onClick={p.onDeselect} title="Bỏ chọn scene" aria-label="Bỏ chọn scene">✕</button>
          </span>
        )}
      </div>
      <div className="st-tabs">
        {TABS.map(([id, label]) => (
          <button key={id} className={p.tab === id ? 'on' : ''} onClick={() => p.onTab(id)}>
            {label}{id === 'music' && p.audio.length ? <em>{p.audio.length}</em> : null}
          </button>
        ))}
      </div>

      {p.tab === 'template' && (
        <div ref={tplBody} className="st-panel-b dp-body">
          <div className="dp-sec">
            <div className="dp-lab">Bộ màu cả clip{p.aiTheme && p.aiTheme === p.theme && <AiTag />}</div>
            <div className="dp-themes">
              {Object.entries(THEMES).map(([id, t]) => (
                <button key={id} className={p.theme === id ? 'on' : ''} title={t.label} aria-label={t.label} aria-pressed={p.theme === id}
                  style={{ background: `linear-gradient(135deg,${t.chip} 50%,${t.bg} 50%)` }} onClick={() => p.onTheme(id)} />
              ))}
            </div>
          </div>
          {cur && (
            <div className="dp-sec dp-scene">
              <div className="dp-scene-h">
                <span className="dp-lab">Scene đang chọn · {cur.b.label}</span>
                <span className="hint">
                  {cur.scene.title} · {cur.dur.toFixed(1)}s{cur.speed !== 1 ? ` (gốc ${cur.natural.toFixed(1)}s)` : ''}{nEdited ? ` · ${nEdited} ô đã sửa` : ''}
                </span>
              </div>
              <div className="dp-scene-row">
              <label className="cb-asset cb-speedrow">
                <span>Tốc độ</span>
                <input type="range" min={Math.log2(SPEED.min)} max={Math.log2(SPEED.max)} step={.01} value={Math.log2(cur.speed)}
                  onChange={e => p.onSpeed(cur.b.key, clampSpeed(2 ** Number(e.target.value)))} />
                <b>×{cur.speed}</b>
                {cur.speed !== 1 && <button className="lnk" onClick={() => p.onSpeed(cur.b.key, 1)}>×1</button>}
              </label>
              {cur.scene.leave && (
                <label className="cb-asset cb-check">
                  <span>Chuyển cảnh</span>
                  <input type="checkbox" checked={!!cur.b.transition} onChange={e => p.onTransition(cur.b.key, e.target.checked)} />
                  <em>{cur.scene.leave === 'text' ? 'chữ rời đi rồi tối dần ở cuối' : 'tối dần ở cuối'}</em>
                </label>
              )}
              </div>
            </div>
          )}
          <div className="hint" style={{ margin: 0 }}>
            Bấm hình: xem hiệu ứng{cur && curSection ? ` + đổi template của "${cur.b.label}" (cùng phần ${sectionLabel(curSection)})` : ''} · nút + / kéo vào timeline / bấm đúp: thêm scene · khung {F.label}
          </div>
          {sections.map(sec => {
            const isOpen = open.has(sec.id), swap = !!cur && curSection === sec.id;
            return (
              <div key={sec.id} className="cb-tgroup">
                <GroupHead label={sec.label} count={sec.count} open={isOpen} onToggle={() => toggle(sec.id)} />
                {isOpen && sec.groups.map(g => (
                  <div key={g.id} className="tt-sub">
                    <div className="tt-sub-h" title={GROUPS[g.id].about}>{GROUPS[g.id].label}<em>{g.list.length}</em></div>
                    <div className="tt-grid">{g.list.map(sc => {
                      const k = sc.kind!, using = cur?.b.sceneId === sc.id, key = k + '|' + sc.id;
                      return (
                        <TemplateThumb key={key} scene={sc} kind={k} wide={wideM} playing={playing === key}
                          using={using} ai={using && ai?.sceneId === sc.id} swap={swap} other={!!cur && !swap}
                          onPick={onPick} onAdd={onAddTpl} onStop={onStop} />
                      );
                    })}</div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {p.tab === 'text' && (
        <div className="st-panel-b dp-body">
          {cur
            ? <TemplateInputs sceneId={cur.b.sceneId} auto={cur.b.auto} edits={inputs} onChange={e => p.setInputs(cur.b, e)}
                ai={ai} only={f => !f.shared && TEXT_TYPES.includes(f.type)} title="Chữ" />
            : noScene('sửa chữ')}
        </div>
      )}

      {p.tab === 'stock' && (
        <div className="st-panel-b dp-body">
          {cur
            ? <div className="dp-sec">
                {(cur.b.kind === 'step' || cur.b.kind === 'clip') && (
                  <label className="cb-asset">
                    <span>Asset</span>
                    <select className="sel tpl" value={cur.b.asset ?? ''} onChange={e => p.onAsset(cur.b.key, e.target.value || null)}>
                      <option value="">{cur.b.kind === 'clip' ? 'Không dùng asset (placeholder)' : 'Không dùng asset (chỉ chữ)'}</option>
                      {(cur.b.kind === 'clip' ? ['clip'] as const : ['clip', 'image'] as const).map(k => {
                        const list = p.assets.filter(a => a.kind === k);
                        return list.length ? <optgroup key={k} label={k === 'clip' ? 'Đoạn clip' : 'Hình ảnh'}>{list.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}</optgroup> : null;
                      })}
                    </select>
                  </label>
                )}
                <TemplateInputs sceneId={cur.b.sceneId} auto={cur.b.auto} edits={inputs} onChange={e => p.setInputs(cur.b, e)}
                  ai={ai} only={f => STOCK_TYPES.includes(f.type)} title="Hình / clip" />
                {Object.values(cur.scene.config ?? {}).some(f => f.type === 'image' && f.shared) &&
                  <div className="hint" style={{ margin: 0 }}>Logo dùng chung cả clip — đổi ở đây thì mọi scene đổi theo.</div>}
              </div>
            : noScene('đổi hình / clip')}
          <div className="dp-sec">
            <div className="dp-lab">Tải lên</div>
            {p.assetPanel}
          </div>
          <div className="dp-sec">
            <div className="dp-lab">Library</div>
            <LibraryPanel onAdd={p.onLibrary} />
          </div>
        </div>
      )}

      {p.tab === 'music' && (
        <div className="st-panel-b dp-body">
          <div className="dp-sec">
            <div className="dp-lab">Nhạc trên timeline</div>
            {!p.audio.length && <div className="hint" style={{ margin: 0 }}>Chưa có nhạc — tải file bên dưới, hoặc kéo audio vào track Audio.</div>}
            <div className="dp-auds">
              {p.audio.map(a => (
                <button key={a.key} className={'dp-aud' + (a.key === p.curAud?.key ? ' on' : '')} onClick={() => p.selectAudio(a.key === p.curAud?.key ? null : a.key)}>
                  <span>{a.volume === 0 ? '🔇' : '♪'} {a.label}</span>
                  <em>{fmt(a.start)} · {fmt(a.dur)}</em>
                </button>
              ))}
            </div>
          </div>
          {p.curAud && (() => { const a = p.curAud; return (
            <div className="dp-sec">
              <div className="dp-lab">♪ {a.label}<button className="lnk" onClick={() => p.onAudioRemove(a.key)}>Bỏ khỏi timeline</button></div>
              <div className="hint" style={{ margin: 0 }}>Bắt đầu {fmt(a.start)} · dài {fmt(a.dur)}{a.start + a.dur > p.total ? ' · bị cắt ở cuối clip' : ''}</div>
              <label className="cb-asset cb-speedrow">
                <span>Âm lượng</span>
                <input type="range" min={VOLUME.min} max={VOLUME.max} step={.05} value={a.volume}
                  onChange={e => p.onAudioVolume(a.key, clampVolume(+e.target.value))} />
                <b>{Math.round(a.volume * 100)}%</b>
                {a.volume !== 1 && <button className="lnk" onClick={() => p.onAudioVolume(a.key, 1)}>100%</button>}
              </label>
              <label className="cb-asset cb-speedrow">
                <span>Tốc độ</span>
                <input type="range" min={Math.log2(AUDIO_SPEED.min)} max={Math.log2(AUDIO_SPEED.max)} step={.01} value={Math.log2(a.speed)}
                  onChange={e => p.onAudioSpeed(a.key, clampAudioSpeed(2 ** Number(e.target.value)))} />
                <b>×{a.speed}</b>
                {a.speed !== 1 && <button className="lnk" onClick={() => p.onAudioSpeed(a.key, 1)}>×1</button>}
              </label>
              <div className="hint" style={{ margin: 0 }}>Âm lượng: 0% = tắt tiếng · 100% = như file gốc · tối đa 200%. Tốc độ ×0,5 – ×2, giữ nguyên cao độ.</div>
            </div>
          ); })()}
          {p.audioAssets.length > 0 && (
            <div className="dp-sec">
              <div className="dp-lab">Nhạc đã tải</div>
              <div className="dp-auds">
                {p.audioAssets.map(a => (
                  <button key={a.id} className="dp-aud" onClick={() => p.onAudioAdd(a.id)} title="Đặt sau nhạc cuối trên track">
                    <span>♪ {a.label}</span><em>+ Thêm</em>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="dp-sec">
            <button className="btn sec sm" onClick={() => audioFile.current?.click()}>⬆ Tải nhạc</button>
            <span className="hint" style={{ margin: 0 }}>.mp3 .m4a .wav — thêm vào track Audio, áp cho cả clip</span>
            <input ref={audioFile} type="file" accept="audio/*" multiple hidden
              onChange={e => { if (e.target.files?.length) p.onAudioFiles(e.target.files); e.target.value = ''; }} />
          </div>
        </div>
      )}

      <div className="dp-foot">
        <button className="btn pri" onClick={p.onApply}>Áp dụng →</button>
      </div>
    </div>
  );
}
