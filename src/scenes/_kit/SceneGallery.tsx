import { SCENES, tagOf } from './registry';
import { DomStage, Fit } from './stage';
import { defaultValues, posterOf } from './types';
import './scenes.css';

export function SceneGallery() {
  return (
    <div className="sc-page">
      <div className="sc-head">
        <h2>Scenes</h2>
        <p className="hint">Mỗi scene = 1 thư mục trong <code>src/scenes/</code> (hoặc <code>src/scenes_extra/</code> — template extra đã duyệt): bản React (<code>Scene.tsx</code>) làm mẫu, bản canvas (<code>canvas.ts</code>) port theo. Tạo mới: <code>yarn scene:new &lt;id&gt; "Tên scene"</code>.</p>
      </div>
      {!SCENES.length && <div className="hint">Chưa có scene nào.</div>}
      <div className="sc-grid">
        {SCENES.map(s => (
          <a key={s.id} className="sc-card" href={`#/scenes/${s.id}`}>
            <Fit w={s.width} h={s.height}><DomStage scene={s} t={posterOf(s, defaultValues(s.config))} values={defaultValues(s.config)} /></Fit>
            <div className="sc-card-b">
              <b>{s.title}{tagOf(s) && <em className={s.beta ? 'tag-new tag-beta' : 'tag-new'}>{tagOf(s)}</em>}</b>
              <span className={'sc-tag' + (s.draw ? ' ok' : '')}>{s.draw ? 'Đã port canvas' : 'Chưa port'}</span>
            </div>
            <code>{s.id}</code>
          </a>
        ))}
      </div>
    </div>
  );
}
