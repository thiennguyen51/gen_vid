/* Every folder src/scenes/<id>/index.ts is a scene (folders starting with "_" are not). */
import type { RegisteredScene, SceneDef, SceneKind } from './types';
import { leaveDraw } from './leave';

// each scene types its own values ({ chip: string, … }); the registry only passes them through
const mods = import.meta.glob<{ default: SceneDef<any> }>('../*/index.ts', { eager: true });

export const SCENES: RegisteredScene[] = Object.entries(mods)
  .map(([path, m]) => ({ ...m.default, draw: leaveDraw(m.default), id: path.split('/')[1] }) as RegisteredScene)   // + its exit (leave)
  .filter(s => !s.id.startsWith('_'))
  .sort((a, b) => a.id.localeCompare(b.id, undefined, { numeric: true }));

export const sceneById = (id: string) => SCENES.find(s => s.id === id);
export const scenesOfKind = (kind: SceneKind) => SCENES.filter(s => s.kind === kind);
