/* Visual style of a clip ("Phong cách hình" of the form): which Library groups (folders of public/library) its pictures
   may come from, so one clip never mixes a flat illustration with 3D renders or photos. The ONE place to edit it:
     style          Library groups it may use
     3D             3D, Photography
     Illustration   Illustration
     Photography    Photography        (asymmetric on purpose: a 3D clip may take photos, a photo clip no 3D)
   + ANY_STYLE (BU Icon, the service icons) with every style. The user's own pictures are always allowed.
   No style chosen: the model picks one (`visual_style` of its answer, from `visual_styles`); when it names none valid,
   the first Library picture outside ANY_STYLE fixes the style for the rest of the clip — the style whose first group is
   the picture's (aiPlan findPicture). A preset built without the AI keeps its templates' sample pictures (no style). The Library panels (Stock tab, "Chọn từ Library…") show the allowed groups first-hand. */
import { createContext, useContext } from 'react';

export type VisualStyle = '3d' | 'illus' | 'photo';
export const STYLES: { id: VisualStyle; label: string; groups: string[] }[] = [
  { id: '3d', label: '3D', groups: ['3D', 'Photography'] },
  { id: 'illus', label: 'Illustration', groups: ['Illustration'] },
  { id: 'photo', label: 'Photography', groups: ['Photography'] },
];
/** Library groups every style may use */
export const ANY_STYLE = ['BU Icon'];

export const styleLabel = (s: VisualStyle | null | undefined) => STYLES.find(x => x.id === s)?.label ?? 'Tự động';
/** a picture of this Library group fits the style (no style: any) */
export const styleAllows = (s: VisualStyle | null | undefined, group: string) =>
  !s || ANY_STYLE.includes(group) || !!STYLES.find(x => x.id === s)?.groups.includes(group);
/** the style a Library picture of this group fixes in Tự động (null: none — a service icon, an unknown folder) */
export const styleOfGroup = (group: string): VisualStyle | null =>
  ANY_STYLE.includes(group) ? null : STYLES.find(x => x.groups[0] === group)?.id ?? null;

/** the clip's style for the Library panels (style null: no filter) · by: who set it — the user, the model, the first
    Library picture (null: none) */
export type ClipStyle = { style: VisualStyle | null; by: 'user' | 'ai' | 'first' | null };
export const StyleContext = createContext<ClipStyle>({ style: null, by: null });
export const useClipStyle = () => useContext(StyleContext);
