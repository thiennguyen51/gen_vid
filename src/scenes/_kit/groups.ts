/* How the studio's Template tab lists the templates: 3 sections (Cover / In Flow / Ending), each split into sub-groups.
   A scene says its sub-group in its index.ts (`group`); one without falls back to the default of its kind.
   Clicking a template swaps the selected scene's template when both are in the same section (the kind may differ). */
import type { SceneDef, SceneGroup, SceneKind } from './types';

export type { SceneGroup };
export type SectionId = 'cover' | 'flow' | 'end';

/** sections, in order, with their sub-groups in order */
export const SECTIONS: { id: SectionId; label: string; groups: SceneGroup[] }[] = [
  { id: 'cover', label: 'Cover', groups: ['cover-text', 'cover-default', 'cover-other'] },
  { id: 'flow', label: 'In Flow', groups: ['flow-raw', 'flow-default', 'flow-mockup'] },
  { id: 'end', label: 'Ending', groups: ['end-animation', 'end-cta', 'end-mockup'] },
];

/** label (shown as is) and what the sub-group is for (tooltip) */
export const GROUPS: Record<SceneGroup, { label: string; about: string; section: SectionId }> = {
  'cover-text': { label: 'Only Text', about: 'chỉ có chữ', section: 'cover' },
  'cover-default': { label: 'Default', about: 'chữ + ảnh', section: 'cover' },
  'cover-other': { label: 'Other', about: 'loại đặc biệt', section: 'cover' },
  'flow-raw': { label: 'Raw Source', about: 'source chiếu nguyên khung (không đặt trong mockup)', section: 'flow' },
  'flow-default': { label: 'Default', about: 'cảnh nội dung', section: 'flow' },
  'flow-mockup': { label: 'Mock Up', about: 'source đặt trong khung điện thoại / UI', section: 'flow' },
  'end-animation': { label: 'Animation', about: 'logo / hiệu ứng kết', section: 'end' },
  'end-cta': { label: 'CTA', about: 'kêu gọi hành động', section: 'end' },
  'end-mockup': { label: 'Mock up UI', about: 'kết bằng giao diện app', section: 'end' },
};

/** sub-group of a scene that does not say one */
export const GROUP_OF_KIND: Record<SceneKind, SceneGroup> = {
  cover: 'cover-default', content: 'flow-default', step: 'flow-mockup', clip: 'flow-raw', end: 'end-animation',
};

const warned = new Set<string>();
/** the scene's sub-group (none: a scene without kind — not a template, even if it says a `group`). A `group` outside the
    section of the scene's kind is ignored (the default of its kind is used, with a warning in dev): the swap follows the
    section and copies the kind, so a wrong `group` would turn e.g. an End block into a Cover */
export const groupOf = (s: Pick<SceneDef, 'kind' | 'group'> & { id?: string } | undefined): SceneGroup | null => {
  if (!s?.kind) return null;
  const dflt = GROUP_OF_KIND[s.kind];
  if (!s.group || s.group === dflt) return dflt;
  if (GROUPS[s.group]?.section === GROUPS[dflt].section) return s.group;
  const tag = `${s.id ?? '?'}|${s.group}`;
  if (import.meta.env?.DEV && !warned.has(tag)) {
    warned.add(tag);
    console.warn(`scene ${s.id ?? '?'}: group '${s.group}' is not in the section of kind '${s.kind}' — listed under '${dflt}'`);
  }
  return dflt;
};
/** the scene's section: Cover / In Flow / Ending (none: not a template) */
export const sectionOf = (s: Pick<SceneDef, 'kind' | 'group'> | undefined): SectionId | null => {
  const g = groupOf(s);
  return g ? GROUPS[g].section : null;
};
export const sectionLabel = (id: SectionId) => SECTIONS.find(s => s.id === id)!.label;
