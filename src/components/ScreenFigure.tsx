import type { Unit } from '../types';
import { boxStyle } from './HighlightEditor';

type Props = { unit: Unit; caption: string; onEdit?: () => void; onRemove?: () => void };

/** Freeze-frame thumbnail of one screen + its highlight (dashed = found by the tool, solid = drawn by the user). */
export function ScreenFigure({ unit: u, caption, onEdit, onRemove }: Props) {
  return (
    <figure>
      <div className="fr">
        {u.thumbURL ? <img src={u.thumbURL} alt="" /> : <div className="ph" />}
        {u.hl && <i className={'box' + (u.hlUser ? '' : ' ai')} style={boxStyle(u.hl)} />}
        {onEdit && <button className="zbtn" onClick={onEdit}>{u.hl ? '✎ Chỉnh' : '+ Thêm'}</button>}
        {onRemove && <button className="xbtn" onClick={onRemove} title="Bỏ màn hình này khỏi clip">✕</button>}
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
