/* Step 2 of the studio, "Chi tiết" (left panel): the selected scene and the clip, in 4 tabs —
   Template: the clip's colour set, the templates of the frame in 3 groups (click: swap the selected scene's template when
             same kind, else preview · drag / double-click: add), then the selected scene's speed and exit ·
   Text: the text fields of the selected scene · Stock: its asset and pictures, uploads, Library ·
   Music: the audio track (volume, speed of the selected item), upload.
   Header: back to the need form · footer: on to Render. Edits apply at once (no draft). */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { sceneById, scenesOfKind } from '../scenes/_kit/registry';
import { CanvasStage, Fit, useClock, useSceneResources } from '../scenes/_kit/stage';
import { defaultValues, durationOf, type Field, type RegisteredScene, type SceneKind, type Values } from '../scenes/_kit/types';
import { THEMES } from '../scenes/_banner/layout';
import { AUDIO_SPEED, VOLUME, clampAudioSpeed, clampVolume } from '../lib/exportVideo';
import { TemplateInputs, editedFields, type AiInputs } from './TemplateInputs';
import { LibraryPanel } from './LibraryPanel';
import { GroupHead } from './Collapse';
import { FRAMES, SPEED, TEMPLATE_MIME, clampSpeed, fitsFrame, sharedOf, type AssetRef, type AudioClip, type ClipBlock, type FrameId } from './ClipBuilder';
import type { Seg } from './clipStage';
import './flow.css';

export type DetailTab = 'template' | 'text' | 'stock' | 'music';
const TABS: [DetailTab, string][] = [['template', 'Template'], ['text', 'Text'], ['stock', 'Stock'], ['music', 'Music']];

/** groups of the Template tab (In Flow: every scene between the cover and the end) */
export const GROUPS: { id: 'cover' | 'flow' | 'end'; label: string; kinds: SceneKind[] }[] = [
  { id: 'cover', label: 'Cover', kinds: ['cover'] }, { id: 'flow', label: 'In Flow', kinds: ['content', 'step', 'clip'] }, { id: 'end', label: 'Ending', kinds: ['end'] },
];
const groupOf = (k: SceneKind) => GROUPS.find(g => g.kinds.includes(k))!;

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

/** preview under the template list: the template played in a loop with its own sample inputs (+ the clip's logo / colour set) */
function TemplateBox({ scene, kind, wide, onAdd, onClose }: { scene: RegisteredScene; kind: SceneKind; wide: Values; onAdd: () => void; onClose: () => void }) {
  const values = { ...defaultValues(scene.config), ...sharedOf(scene.id, wide) }, key = JSON.stringify(values);
  const stable = useRef({ key, values }); if (stable.current.key !== key) stable.current = { key, values };
  const v = stable.current.values, res = useSceneResources(scene, v), dur = durationOf(scene, v);
  const { t, playing, setPlaying } = useClock(dur, true);
  useEffect(() => setPlaying(true), []);   // one box per template (keyed): its resources are loaded for that template only
  return (
    <div className="cb-tbox">
      <div className={'cb-tbox-pv' + (scene.height > scene.width ? ' doc' : '')} draggable onClick={() => setPlaying(!playing)} title="Bấm để phát / dừng · kéo vào timeline để thêm đúng chỗ"
        onDragStart={e => { e.dataTransfer.setData(TEMPLATE_MIME, `${kind}|${scene.id}`); e.dataTransfer.effectAllowed = 'copy'; }}>
        <Fit w={scene.width} h={scene.height}>
          <CanvasStage scene={scene} t={t} values={v} images={res.images} videos={res.videos} ready={res.ready} />
        </Fit>
      </div>
      <div className="cb-tbox-i">
        <b>{scene.title}{scene.isNew && <em className="tag-new">New</em>}<button className="lnk asset-x" onClick={onClose} title="Đóng xem trước">✕</button></b>
        <span>{dur.toFixed(1)}s</span>
      </div>
      <button className="btn pri sm" onClick={onAdd}>+ Thêm vào timeline</button>
    </div>
  );
}

export function DetailPanel(p: Props) {
  const { cur, frame, wide } = p, F = FRAMES[frame];
  // the AI's values count only while its template is in use (a template swap is an edit)
  const ai0 = cur ? p.aiOf(cur.b.key) : undefined, ai = cur && ai0?.sceneId === cur.b.sceneId ? ai0 : undefined;
  /** template picked for preview (another kind than the selected scene's, or no scene selected) */
  const [tpl, setTpl] = useState<{ kind: SceneKind; id: string } | null>(null);
  const tplScene = tpl && fitsFrame(sceneById(tpl.id), frame) ? sceneById(tpl.id)! : null;
  /** open groups: the selected scene's group opens by itself */
  const [open, setOpen] = useState<Set<string>>(() => new Set(['cover']));
  const curGroup = cur ? groupOf(cur.b.kind).id : null;
  useEffect(() => { if (curGroup) setOpen(s => s.has(curGroup) ? s : new Set(s).add(curGroup)); }, [curGroup, cur?.b.key]);
  const toggle = (g: string) => setOpen(s => { const n = new Set(s); if (n.has(g)) n.delete(g); else n.add(g); return n; });
  const audioFile = useRef<HTMLInputElement>(null);

  const pickTemplate = (kind: SceneKind, id: string) => {
    if (cur && cur.b.kind === kind) { if (cur.b.sceneId !== id) p.onTemplate(cur.b.key, id); setTpl(null); }
    else setTpl(t => t?.id === id ? null : { kind, id });
  };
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
        <>
          <div className="st-panel-b dp-body">
            <div className="dp-sec">
              <div className="dp-lab">Bộ màu cả clip{p.aiTheme && p.aiTheme === p.theme && <AiTag />}</div>
              <div className="dp-themes">
                {Object.entries(THEMES).map(([id, t]) => (
                  <button key={id} className={p.theme === id ? 'on' : ''} title={t.label} aria-label={t.label} aria-pressed={p.theme === id}
                    style={{ background: `linear-gradient(135deg,${t.chip} 50%,${t.bg} 50%)` }} onClick={() => p.onTheme(id)} />
                ))}
              </div>
            </div>
            <div className="hint" style={{ margin: 0 }}>
              {cur ? `Bấm template cùng loại để đổi template của "${cur.b.label}"` : 'Bấm để xem trước'} · kéo vào timeline (hoặc bấm đúp) để thêm · khung {F.label}
            </div>
            {GROUPS.map(g => {
              const list = g.kinds.flatMap(k => scenesOfKind(k).filter(sc => fitsFrame(sc, frame)).map(sc => ({ k, sc })));
              if (!list.length) return null;
              const isOpen = open.has(g.id);
              return (
                <div key={g.id} className="cb-tgroup">
                  <GroupHead label={g.label} count={list.length} open={isOpen} onToggle={() => toggle(g.id)} />
                  {isOpen && <div className="cb-tnames">{list.map(({ k, sc }) => {
                    const using = cur?.b.sceneId === sc.id, swap = !!cur && cur.b.kind === k;
                    return (
                      <button key={k + '|' + sc.id} className={(using ? 'on' : '') + (tplScene?.id === sc.id ? ' pv' : '') + (cur && !swap ? ' other' : '')} draggable
                        title={(swap && !using ? 'Bấm để đổi template của scene đang chọn · ' : '') + (sc.description?.split('. ')[0] ?? '')}
                        onClick={() => pickTemplate(k, sc.id)}
                        onDoubleClick={() => p.onAdd(k, sc.id)}
                        onDragStart={e => { e.dataTransfer.setData(TEMPLATE_MIME, `${k}|${sc.id}`); e.dataTransfer.effectAllowed = 'copy'; }}>
                        {sc.title}{sc.isNew && <em className="tag-new">New</em>}{using && ai?.sceneId === sc.id && <AiTag />}
                      </button>
                    );
                  })}</div>}
                </div>
              );
            })}
            {cur && (
              <div className="dp-sec dp-scene">
                <div className="dp-lab">Scene đang chọn · {cur.b.label}</div>
                <div className="hint" style={{ margin: 0 }}>
                  {cur.scene.title} · {cur.dur.toFixed(1)}s{cur.speed !== 1 ? ` (gốc ${cur.natural.toFixed(1)}s)` : ''}{nEdited ? ` · ${nEdited} ô đã sửa` : ''}
                </div>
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
            )}
          </div>
          {tplScene && tpl
            ? <TemplateBox key={tplScene.id} scene={tplScene} kind={tpl.kind} wide={wide} onAdd={() => p.onAdd(tpl.kind, tplScene.id)} onClose={() => setTpl(null)} />
            : null}
        </>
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
