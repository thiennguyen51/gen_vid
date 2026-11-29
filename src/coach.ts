/* "Bước tiếp theo": what the user should do next on the clip, worked out from its state (no AI, no key needed) and
   said in the Ask AI chat (+ the bubble under its button while the chat is closed — AskAI.tsx).
   ClipBuilder computes the tips on every change (`coachTips`, by priority: an empty timeline, a block of another frame,
   a clip block without its clip, unused clips, sample text / pictures left, the colour set, ready to export) and
   publishes them; the store says the top one once the user has stopped for a moment (SETTLE): a new top tip is posted
   as the active message, the one before turns into a short "✓ …" line when it is done (dropped when it is only
   superseded). "Chỉ cho tôi" opens the place (ClipBuilder's handler: tab, block) and outlines the one place to act (an
   element marked data-coach="…": the timeline for a drag, a button with a ring closing in on it); "Bỏ qua" hides that tip for this clip; the user can switch the tips off (kept in this browser). */
import { useSyncExternalStore } from 'react';
import type { Field, RegisteredScene, SceneKind, Values } from './scenes/_kit/types';
import { TEMP_TITLE } from './components/TemplatePreview';
import { topics as libraryTopics } from 'virtual:library';

export type CoachTab = 'preset' | 'template' | 'asset' | 'library';
export type Tip = {
  /** the same while the same thing is missing (per block: "<rule>:<block key>") */
  id: string;
  /** **…** marks names as written on screen; {play}: the play button's icon (as drawn on it) */
  text: string;
  /** said once it is done (none: the message just goes) */
  done?: string;
  /** the data-coach name of the one place "Chỉ cho tôi" outlines: where to act */
  target?: string;
  /** the place is a button to press: a ring closes in on it as well */
  press?: boolean;
  /** what "Chỉ cho tôi" opens first (library: the Library tab filtered by topic / search) */
  show?: { tab?: CoachTab; select?: string; library?: { topic?: string; q?: string } };
  /** nothing to do but wait (a recording being split): no buttons */
  wait?: boolean;
  /** steps of one task (starting the clip: pick a preset → "Dùng"): one replacing another is not "done" */
  group?: string;
  /** the message's heading (default "Bước tiếp theo"; nothing done yet: "Bắt đầu ngay") */
  title?: string;
};

/* ---------- the tips, from the clip's state ---------- */
export type CoachBlock = { key: string; label: string; kind: SceneKind; scene: RegisteredScene; values: Values; asset: string | null; fits: boolean };
export type CoachState = {
  frameLabel: string;
  blocks: CoachBlock[];
  /** clip assets of the Asset tab (cut from recordings) and how many pictures there are */
  clips: { id: string; label: string }[];
  images: number;
  /** a recording being read / split (its name), else null */
  working: string | null;
  /** the clip-wide fields the user chose */
  shared: Values;
  /** this very clip has been exported · played in the preview */
  exported: boolean;
  previewed: boolean;
  /** the user has chosen the clip's frame (ngang / dọc / vuông) — or the clip has blocks already */
  framePicked: boolean;
  /** the block selected on the timeline (its Inspector open) */
  selected: string | null;
  /** the Resources tab open, the preset / template being previewed there (its title) */
  tab: CoachTab;
  preset: string | null;
  template: string | null;
  total: number;
};

const START_TITLE = 'Bắt đầu ngay';
/** picture fields standing in for a video field: not sample pictures once the video is set */
const VIDEO_FALLBACK = new Set(['footage', 'still', 'art', 'bg', 'endBg', 'image']);
const short = (label: string) => label.split(' (')[0];
const list = (names: string[], max = 3) => names.slice(0, max).join(', ') + (names.length > max ? '…' : '');

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
/** the Library topic the clip's own text names (its first word group, e.g. "Bảo hiểm", "Nạp tiền"), if any */
function topicOf(blocks: CoachBlock[]) {
  const said = fold(blocks.flatMap(b => Object.entries(b.scene.config ?? {}).filter(([k, f]) => f.type === 'text' && b.values[k] !== f.default).map(([k]) => b.values[k])).join(' '));
  return libraryTopics.find(t => said.includes(fold(t).split(' & ')[0]));
}
/** fields of a block still showing the template's sample text / placeholder pictures (their labels; pictures marked) */
export type SampleField = { key: string; label: string; image: boolean; f: Field };
export function sampleFields(b: CoachBlock): SampleField[] {
  const cfg = b.scene.config ?? {}, out: SampleField[] = [];
  const hasVideo = Object.entries(cfg).some(([k, f]) => f.type === 'video' && b.values[k]);
  for (const [k, f] of Object.entries(cfg)) {
    if (f.shared) continue;
    const v = b.values[k] ?? '';
    if (f.type === 'text') {
      if (!v || /^\d+(\.\d+)?$/.test(v) || /^Bước \d+$/.test(v)) continue;
      if (v === f.default || v === TEMP_TITLE) out.push({ key: k, label: short(f.label), image: false, f });
    } else if (f.type === 'image' || f.type === 'images' || f.type === 'shots') {
      if (hasVideo && VIDEO_FALLBACK.has(k)) continue;
      if (v.includes('/placeholder/')) out.push({ key: k, label: short(f.label), image: true, f });
    }
  }
  return out;
}

export function coachTips(s: CoachState): Tip[] {
  const tips: Tip[] = [];
  if (s.working) tips.push({ id: 'working', text: `Đang tách video **${s.working}** thành các đoạn — chờ chút.`, wait: true, target: 'tab-asset' });
  if (!s.blocks.length) {   // starting: the frame, a preset (or a template), then put it on the timeline
    if (!s.framePicked && !s.preset && !s.template)
      tips.push({ id: 'start-frame', title: START_TITLE, text: 'Chọn khung màn hình cho clip ở thanh trên cùng: **Ngang 16:9** (YouTube, màn hình), **Dọc 9:16** (story, TikTok) hoặc **Vuông 1:1** (bài đăng).',
        done: 'Đã chọn khung màn hình', target: 'frame' });
    else if (s.tab === 'preset' && s.preset)
      tips.push({ id: 'start-use', group: 'start', text: `Đang xem thử **${s.preset}** ở dưới danh sách. Ưng thì bấm **Dùng** để sao chép bộ này lên timeline — hoặc bấm tên bộ khác để xem.`,
        done: 'Đã đưa preset lên timeline', target: 'preset-use', press: true });
    else if (s.tab === 'template' && s.template)
      tips.push({ id: 'start-add', group: 'start', text: `Đang xem trước **${s.template}**. Kéo template xuống **timeline** (hoặc bấm **+ Thêm vào timeline**) để bắt đầu clip.`,
        done: 'Đã thêm block đầu tiên', target: 'timeline' });
    else
      tips.push({ id: 'start', group: 'start', text: 'Timeline đang trống. Mở tab **Preset** và bấm tên một bộ dựng sẵn để xem thử — hoặc chọn từng template ở tab **Template**.',
        show: { tab: 'preset' }, target: 'preset-list' });
    return tips;
  }
  // a change in the Inspector: first the block to click on the timeline, once it is selected the Inspector (same tip)
  const open = (b: CoachBlock, inInspector: Omit<Tip, 'id'>, first: string): Omit<Tip, 'id'> => s.selected === b.key ? inInspector
    : { ...inInspector, text: `${first} Bấm block **${b.label}** trên timeline để mở nó ở Inspector.`, target: `block:${b.key}` };
  for (const b of s.blocks) if (!b.fits)
    tips.push({ id: `frame:${b.key}`, done: `Đã sửa ${b.label}`, ...open(b,
      { text: `Đổi **Template** của **${b.label}** ở Inspector sang một template khung ${s.frameLabel}, hoặc bấm **Bỏ block**.`, target: 'insp-template' },
      `**${b.label}** không hợp khung ${s.frameLabel} nên bị bỏ qua khi phát và xuất.`) });
  const ok = s.blocks.filter(b => b.fits);
  const used = new Set(ok.map(b => b.asset));
  const free = s.clips.filter(c => !used.has(c.id));
  for (const b of ok) {
    if (b.asset || (b.kind !== 'clip' && b.kind !== 'step')) continue;
    if (b.kind === 'step' && sampleFields(b).length === 0 && !free.length) continue;   // a text-only step, nothing to put in
    const what = b.kind === 'clip' ? 'đoạn video' : 'video / hình màn hình';
    tips.push(free.length
      ? { id: `asset:${b.key}`, text: `**${b.label}** chưa có ${what}. Kéo **${free[0].label.split(' · ')[0]}** từ tab **Asset** thả lên block **${b.label}** trên timeline.`,
          done: `${b.label} đã có ${what}`, show: { tab: 'asset' }, target: 'timeline' }
      : { id: `asset:${b.key}`, text: `**${b.label}** chưa có ${what}. Thả video quay màn hình (hoặc hình) vào tab **Asset** — video sẽ được tách thành từng đoạn để kéo vào block.`,
          done: `${b.label} đã có ${what}`, show: { tab: 'asset' }, target: 'asset-drop' });
  }
  if (free.length) tips.push({ id: 'unused', text: `Còn ${free.length} đoạn clip chưa dùng (${list(free.map(c => c.label.split(' · ')[0]))}). Kéo từng đoạn xuống **timeline**, hoặc bấm **+ Thêm tất cả** trong tab **Asset**.`,
    done: 'Đã dùng hết các đoạn clip', show: { tab: 'asset' }, target: 'timeline' });
  // the Inspector, one field at a time: sample text / pictures (block after block), the colour set, the service badge
  const topic = topicOf(ok);
  for (const b of ok) {
    const fs = sampleFields(b), names = list(fs.map(x => x.label));
    for (const x of fs) {
      const lim = x.f.type === 'text' && (x.f.maxChars || x.f.maxLines)
        ? ` (tối đa ${[x.f.maxChars && `${x.f.maxChars} ký tự mỗi dòng`, x.f.maxLines && `${x.f.maxLines} dòng`].filter(Boolean).join(', ')})` : '';
      const was = x.f.type === 'text' ? (b.values[x.key] ?? '').split('\n')[0] : '';
      tips.push({ id: `sample:${b.key}:${x.key}`, done: `Đã sửa ${x.label} của ${b.label}`, ...open(b, x.image
        // a sample picture: "Chỉ cho tôi" also opens the Library, filtered by the topic the clip's text names
        ? { text: `Đổi hình ô **${x.label}** của **${b.label}**: kéo một hình từ tab **Library**${topic ? ` (lọc sẵn chủ đề **${topic}**)` : ''} hoặc từ Asset thả vào ô này.`,
            target: `field:${x.key}`, show: { library: { topic: topic ?? '' } } }
        : { text: `Sửa ô **${x.label}** của **${b.label}** trong Inspector: thay chữ mẫu "${was.length > 30 ? was.slice(0, 30) + '…' : was}" bằng nội dung thật${lim}.`, target: `field:${x.key}` },
        `**${b.label}** còn ${fs.length} ô mẫu: ${names}.`) });
    }
  }
  const themedAll = ok.filter(b => b.scene.config?.theme?.shared);
  const themed = themedAll.find(b => b.key === s.selected) ?? themedAll[0];   // the selected block if it has the colour set
  if (themed && !('theme' in s.shared))
    tips.push({ id: 'theme', done: 'Đã chọn bộ màu', ...open(themed,
      { text: `Chọn **bộ màu** ở mục **Bộ màu (chip + nền)** trong Inspector: bấm thử từng bộ, preview đổi ngay, mọi block của clip đổi theo. Giữ màu mặc định thì bấm Bỏ qua.`, target: 'field:theme' },
      `Chọn **bộ màu** cho cả clip.`) });
  // the service badge / logo beside the momo logo (clip-wide), still the sample picture
  const badgeOf = (b: CoachBlock) => Object.entries(b.scene.config ?? {}).find(([k, f]) => f.shared && f.type === 'image' && (k === 'badge' || k === 'logo') && (b.values[k] ?? '').includes('/placeholder/'))?.[0];
  const badged = ok.filter(b => badgeOf(b)), withBadge = badged.find(b => b.key === s.selected) ?? badged[0];
  if (withBadge) {
    const k = badgeOf(withBadge)!, label = short(withBadge.scene.config![k].label);
    tips.push({ id: 'badge', done: 'Đã sửa huy hiệu', ...open(withBadge,
      { text: `Thả huy hiệu dịch vụ của bạn vào ô **${label}** (cạnh logo momo, dùng chung cả clip) — kéo từ Asset hoặc Library. Không cần huy hiệu thì xoá trống ô.`, target: `field:${k}` },
      `Thay **huy hiệu dịch vụ** cạnh logo momo (đang là hình mẫu).`) });
  }
  // last, and said only when nothing else is left (the store drops it otherwise — skipped tips count as done)
  if (!s.working && !s.exported && ok.length)
    tips.push({ id: 'export', done: 'Đã xuất video', press: true, ...(s.previewed
      ? { text: `Ưng rồi thì bấm **🎬 Xuất video** để tải file MP4 (giữ tab mở trong lúc xuất).`, target: 'export' }
      : { text: `Clip đã đủ nội dung (${ok.length} block · ${s.total.toFixed(1)}s). Bấm nút phát {play} dưới preview để xem lại cả clip một lượt trước khi xuất.`, target: 'play' }) });
  return tips;
}

/* ---------- the store: what the chat / bubble say ---------- */
export type CoachEntry = { key: number; tip: Tip; state: 'active' | 'done'; at: number };
export type CoachSnapshot = { log: CoachEntry[]; active: CoachEntry | null; left: number; off: boolean };

const OFF_KEY = 'momo.coach.off', SETTLE = 1000, EXPORT = 'export';   // ms without a change before the top tip is said
/** tips switched off for now (no bubble, dot or toggle; next_steps still gets them) — false to bring them back */
export const COACH_DISABLED = true;
const readOff = () => { if (COACH_DISABLED) return true; try { return localStorage.getItem(OFF_KEY) === '1'; } catch { return false; } };
let raw: Tip[] = [], tips: Tip[] = [], log: CoachEntry[] = [], seq = 0, timer = 0, off = readOff();
const skipped = new Set<string>(), subs = new Set<() => void>();
let snap: CoachSnapshot = { log, active: null, left: 0, off };
const emit = () => { snap = { log, active: log.find(e => e.state === 'active') ?? null, left: tips.length, off }; subs.forEach(f => f()); };

/** the top tip, said: a new one posted, the one before marked done or dropped */
function settle() {
  const top = tips[0] ?? null, act = log.find(e => e.state === 'active');
  if (act && top && act.tip.id === top.id) { if (act.tip.text !== top.text) log = log.map(e => e === act ? { ...e, tip: top } : e); return emit(); }
  const step = !!top?.group && top.group === act?.tip.group;   // the next step of the same task: not done yet
  if (act) log = tips.some(t => t.id === act.tip.id) || skipped.has(act.tip.id) || !act.tip.done || step
    ? log.filter(e => e !== act) : log.map(e => e === act ? { ...e, state: 'done' } : e);
  if (top) log = [...log, { key: ++seq, tip: top, state: 'active', at: Date.now() }];
  log = log.slice(-30);
  emit();
}
/** the tips not skipped; "export" only when it is the last one */
const left = () => { const t = raw.filter(x => !skipped.has(x.id)); return t.some(x => x.id !== EXPORT) ? t.filter(x => x.id !== EXPORT) : t; };
export function publishTips(all: Tip[]) {
  raw = all; tips = left();
  const act = log.find(e => e.state === 'active');
  clearTimeout(timer);
  if (act && tips[0]?.id === act.tip.id) settle();   // the same tip, its text refreshed at once
  else timer = window.setTimeout(settle, SETTLE);
}
/** what is left to do, by priority (skipped ones out) — for the AI's next_steps tool (automation.ts) */
export const currentTips = () => tips;
/** a new clip (timeline replaced): the tips skipped for the old one count again */
export function resetSkips() { skipped.clear(); }
export function skipTip(id: string) { skipped.add(id); tips = left(); clearTimeout(timer); settle(); }
export function setCoachOff(v: boolean) { if (COACH_DISABLED) return; off = v; try { localStorage.setItem(OFF_KEY, v ? '1' : '0'); } catch { /* private window */ } emit(); }
export const useCoach = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => snap);

/* ---------- "Chỉ cho tôi" ---------- */
let opener: ((s: NonNullable<Tip['show']>) => void) | null = null;
/** ClipBuilder: how to open a tab / select a block */
export function onCoachShow(f: typeof opener) { opener = f; return () => { if (opener === f) opener = null; }; }
/** open a place of the studio (tab, block, filtered Library) — "Chỉ cho tôi", and Ask AI's show_library */
export function openPlace(s: NonNullable<Tip['show']>) { opener?.(s); }
export function showTip(tip: Tip) {
  if (tip.show) opener?.(tip.show);
  // after the tab / block has rendered: outline the place (restarting the animation) and scroll it into view; what
  // an earlier "Chỉ cho tôi" still outlines stops
  requestAnimationFrame(() => requestAnimationFrame(() => {
    for (const el of document.querySelectorAll('.coach-hl')) el.classList.remove('coach-hl');
    const el = tip.target ? document.querySelector<HTMLElement>(`[data-coach="${CSS.escape(tip.target)}"]`) : null;
    if (!el) return;
    el.scrollIntoView({ block: 'center', inline: 'nearest' });   // centred: clear of a panel's sticky header
    void el.offsetWidth; el.classList.add('coach-hl');
    setTimeout(() => el.classList.remove('coach-hl'), 4200);
    if (tip.press) ring(el);
  }));
}

/** circles closing in on a button (over the page, so no panel clips them), a few times */
function ring(el: HTMLElement) {
  document.querySelectorAll('.coach-ring').forEach(x => x.remove());
  const r = el.getBoundingClientRect(), d = Math.max(r.width, r.height) + 6;
  for (const delay of [0, .35]) {
    const o = document.createElement('div');
    o.className = 'coach-ring';
    Object.assign(o.style, { left: `${r.left + r.width / 2 - d / 2}px`, top: `${r.top + r.height / 2 - d / 2}px`, width: `${d}px`, height: `${d}px`, animationDelay: `${delay}s` });
    document.body.appendChild(o);
    setTimeout(() => o.remove(), 4200);
  }
}
