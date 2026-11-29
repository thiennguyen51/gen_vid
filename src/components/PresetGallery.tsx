/* Step 1, centre: the presets ("đường dây") — the scenarios of src/lib/scenarios.ts as cards, so the user sees what each
   purpose can make and picks one. No purpose yet: every group, each with its heading; a purpose: its group (a 6 s clip of
   another group: the bumper too — the only preset of a 6 s clip).
   A card: name, blurb, the chain of scenes (each beat as a still poster of its first template in the main frame — Ngang
   before any frame is chosen; a preset with nothing there: its own first frame —, optional beats faded, repeats marked),
   an approximate length. Disabled with the reason (presetIssue: a chosen frame it has no template for — "Chỉ có khung
   Ngang" / "Thiếu khung Dọc" —, the 6 s rules). Click: preset mode with it (pickPreset, App). In AI mode the
   cards stay, a note says the AI picks one of them. "▶ Preview mẫu": the chain playing with sample inputs (PresetPreview).
   Before a way to build is chosen ("Cách dựng"): only a quiet empty state. */
import { memo, useCallback, useState } from 'react';
import { sceneById } from '../scenes/_kit/registry';
import { defaultValues, durationOf } from '../scenes/_kit/types';
import { beatTemplates } from '../lib/aiPlan';
import { BUMPER_MAX, PURPOSES, SCENARIOS, purposeLabel, scenarioById, type Beat, type Scenario } from '../lib/scenarios';
import { FRAMES, FRAME_ORDER, type FrameId } from './ClipBuilder';
import { framesOf, galleryFrame, presetIssue, type Need } from './NeedForm';
import { PresetPreview } from './PresetPreview';
import { ScenePoster } from './TemplateThumb';
import './flow.css';

/** how many scenes a repeated beat is counted as in the approximate length (a how-to: 3 steps) */
const STEPS_GUESS = 3;
const countOf = (b: Beat) => b.repeat === 'steps' ? STEPS_GUESS : b.repeat ? 2 : 1;
/** the scenario's own length (s): its beats that are not optional, at their first template's own pace (null: the frame
    cannot play it) */
function lengthOf(sc: Scenario, frame: FrameId) {
  let t = 0;
  for (const b of sc.beats) {
    if (b.optional) continue;
    const s = sceneById(beatTemplates(b.templates, frame)[0] ?? '');
    if (!s) return null;
    t += durationOf(s, defaultValues(s.config)) * countOf(b);
  }
  return Math.round(t);
}
const repeatMark = (b: Beat) => b.repeat === 'steps' ? 'mỗi bước' : b.repeat ? `×${b.repeat}` : '';

/** one beat of a card's chain: its poster, its name */
function BeatCell({ beat, frame }: { beat: Beat; frame: FrameId }) {
  const sc = sceneById(beatTemplates(beat.templates, frame)[0] ?? ''), F = FRAMES[frame], rep = repeatMark(beat);
  return (
    <span className={'pg-sc' + (beat.optional ? ' opt' : '') + (sc ? '' : ' none')} title={(sc ? sc.title : `Chưa có template khung ${F.label}`) + (rep ? ` · ${beat.repeat === 'steps' ? 'một cảnh mỗi bước' : `1–${beat.repeat} cảnh`}` : '')}>
      <span className="pg-pic">
        {sc ? <ScenePoster key={sc.id} scene={sc} /> : <span className="pg-nopic" style={{ aspectRatio: `${F.w} / ${F.h}` }}>chưa có</span>}
        {rep && <em className="pg-rep">{rep}</em>}
      </span>
      <span className="pg-name"><span>{beat.name}</span>{beat.optional && <em className="pg-opt">tuỳ chọn</em>}</span>
    </span>
  );
}

type CardProps = { sc: Scenario; frame: FrameId; on: boolean; issue: string; busy: boolean; onPick: (id: string) => void; onPreview: (id: string) => void };
/** a card: the part that picks it (a button) + its footer (length, notes, "Preview mẫu" — shown when the frame can play it) */
const Card = memo(function Card({ sc, frame, on, issue, busy, onPick, onPreview }: CardProps) {
  // an optional beat the frame has no template for is never used: not shown
  const beats = sc.beats.filter(b => !b.optional || beatTemplates(b.templates, frame).length), len = lengthOf(sc, frame);
  return (
    <div className={'pg-card ' + frame + (on ? ' on' : '') + (issue ? ' off' : '')}>
     <button type="button" className="pg-card-b" disabled={!!issue || busy} aria-pressed={on} onClick={() => onPick(sc.id)}>
      <span className="pg-card-h">
        <b>{sc.name}</b>
        {on && <em className="pg-tick">✓ Đã chọn</em>}
        {issue && <em className="pg-why">{issue}</em>}
      </span>
      <span className="pg-blurb">{sc.blurb}</span>
      <span className="pg-chain">
        {beats.map(b => <BeatCell key={b.id} beat={b} frame={frame} />)}
      </span>
     </button>
      <div className="pg-foot">
        <span className="pg-tags">
          {len != null && <span className="pg-tag" title={`Độ dài gốc của các cảnh${beats.some(b => b.repeat === 'steps') ? ` (tính ${STEPS_GUESS} bước)` : ''} — khi dựng, clip co giãn theo Duration`}>⏱ ≈ {len}s</span>}
          {sc.needsVideo && <span className="pg-tag">cần video quay màn hình</span>}
          {sc.noEnd && <span className="pg-tag">không logo cuối</span>}
        </span>
        {len != null && <button type="button" className="pg-pv" disabled={busy} onClick={e => { e.stopPropagation(); onPreview(sc.id); }}
          title="Xem chuỗi cảnh chạy thử với chữ, hình mẫu">▶ Preview mẫu</button>}
      </div>
    </div>
  );
});

type Props = { need: Need; busy: boolean; onPick: (id: string) => void };

export function PresetGallery({ need, busy, onPick }: Props) {
  const frame = galleryFrame(need.frames);
  /** the frame a card shows: the main one, else the scenario's own first */
  const frameOf = (sc: Scenario) => framesOf(sc).includes(frame) ? frame : framesOf(sc)[0] ?? frame;
  const frameNames = need.frames.length ? FRAME_ORDER.filter(f => need.frames.includes(f)).map(f => FRAMES[f].label.split(' ')[0]).join(' · ') : FRAMES[frame].label;
  const short = need.duration > 0 && need.duration <= BUMPER_MAX;
  const groups = need.purpose ? PURPOSES.filter(p => p.id === need.purpose) : PURPOSES;
  // a 6 s clip of a group without the bumper: it is shown too (the only preset of a 6 s clip)
  const bumper = need.purpose && need.purpose !== 'ads' && need.purpose !== 'guide' && short ? scenarioById('bumper') : undefined;
  const chosen = need.mode === 'preset' ? scenarioById(need.preset) : undefined;
  /** the preset whose sample is playing (one player at a time) */
  const [preview, setPreview] = useState<string | null>(null), shown = preview ? scenarioById(preview) : undefined;
  const closePreview = useCallback(() => setPreview(null), []);
  const card = (sc: Scenario) => (
    <Card key={sc.id} sc={sc} frame={frameOf(sc)} on={!!chosen && chosen.id === sc.id} issue={presetIssue(sc, need.frames, need.duration)} busy={busy} onPick={onPick} onPreview={setPreview} />
  );
  const note = need.mode === 'ai'
    ? short ? 'Clip 6s: AI dùng Bumper 6s.' : need.purpose ? 'AI sẽ chọn 1 đường dây phù hợp trong nhóm này.' : 'AI sẽ chọn 1 đường dây trong nhóm Mục đích bạn chọn.'
    : chosen ? `Đã chọn “${chosen.name}”.` : 'Bấm một thẻ để chọn đường dây.';
  if (!need.mode) return (
    <div className="pg-empty">
      <b>Điền nhu cầu bên trái</b>
      <span>Chọn Cách dựng để xem các đường dây preset ở đây</span>
    </div>
  );
  return (
    <div className={'pg ' + frame}>
      <div className="pg-head">
        <h2 data-nf="preset">Các đường dây preset{need.purpose && <em>{purposeLabel(need.purpose)}</em>}</h2>
        <span className="pg-frame" title="Preset phải có template cho mọi khung đã chọn · thẻ hiện template của khung chính (Ngang → Vuông → Dọc)">Khung {frameNames}</span>
      </div>
      <p className={'pg-note' + (need.mode === 'ai' ? ' ai' : '')}>{note}</p>
      {groups.map(g => {
        const list = SCENARIOS.filter(sc => sc.purposes.includes(g.id));
        return (
          <section key={g.id} className="pg-grp" aria-label={g.label}>
            {!need.purpose && <h3>{g.label}<span>{list.length} đường dây</span></h3>}
            <div className="pg-grid">{list.map(card)}</div>
          </section>
        );
      })}
      {bumper && (
        <section className="pg-grp" aria-label="Clip 6s">
          <h3>Clip 6s<span>dùng đường dây Bumper</span></h3>
          <div className="pg-grid">{card(bumper)}</div>
        </section>
      )}
      {shown && !busy && <PresetPreview sc={shown} frame={frameOf(shown)} issue={presetIssue(shown, need.frames, need.duration)} onUse={() => onPick(shown.id)} onClose={closePreview} />}
    </div>
  );
}
