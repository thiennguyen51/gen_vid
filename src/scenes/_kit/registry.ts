/* Every folder src/scenes/<id>/index.ts is a scene (folders starting with "_" are not), and so is every folder of
   src/scenes_extra/<id>/ — the templates brought in from the extra pack once reviewed (the pack itself: scenes_extra_review). */
import type { RegisteredScene, SceneDef, SceneKind } from './types';
import { leaveDraw } from './leave';

// each scene types its own values ({ chip: string, … }); the registry only passes them through
const mods = import.meta.glob<{ default: SceneDef<any> }>(['../*/index.ts', '../../scenes_extra/*/index.ts'], { eager: true });

export const SCENES: RegisteredScene[] = Object.entries(mods)
  .map(([path, m]) => ({ ...m.default, draw: leaveDraw(m.default), id: path.split('/').at(-2)!, dir: path.includes('/scenes_extra/') ? 'scenes_extra' : 'scenes' }) as RegisteredScene)   // + its exit (leave)
  .filter(s => !s.id.startsWith('_'))
  .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));

export const sceneById = (id: string) => SCENES.find(s => s.id === id);
/** the tag shown after a template's name: Beta (waiting for review) / New (from the extra pack) / none */
export const tagOf = (s: { beta?: boolean; isNew?: boolean }) => s.beta ? 'Beta' : s.isNew ? 'New' : '';
export const scenesOfKind = (kind: SceneKind) => SCENES.filter(s => s.kind === kind);
