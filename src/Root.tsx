import { useEffect, useState } from 'react';
import App from './App';
import { SceneGallery } from './scenes/_kit/SceneGallery';
import { SceneViewer } from './scenes/_kit/SceneViewer';
import { sceneById } from './scenes/_kit/registry';

function useHash() {
  const [h, setH] = useState(location.hash);
  useEffect(() => { const f = () => setH(location.hash); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return h;
}

/* #/            → asset (tách video, hình, audio) + dựng clip
   #/scenes      → danh sách scene
   #/scenes/<id> → so bản React / canvas của 1 scene */
export default function Root() {
  const m = useHash().match(/^#\/scenes(?:\/([\w-]+))?/);
  const scene = m?.[1] ? sceneById(m[1]) : undefined;
  return (
    <>
      <nav className="topnav">
        <a href="#/" className={!m ? 'on' : ''}>Studio</a>
        <a href="#/scenes" className={m ? 'on' : ''}>Scenes</a>
      </nav>
      {!m ? <App /> : scene ? <SceneViewer key={scene.id} scene={scene} /> : m[1] ? <div className="sc-page notice">Không có scene "{m[1]}".</div> : <SceneGallery />}
    </>
  );
}
