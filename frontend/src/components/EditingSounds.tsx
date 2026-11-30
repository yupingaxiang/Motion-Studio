/** Author: Codex | Created: 2026-11-25 21:01:27 +08:00 | Preview the shared editing sound collection. */
import {SOUND_EFFECTS,soundPath} from "../../../remotion/src/motion/soundEffects";

/** List the built-in short sounds without changing the project asset registry. */
export function EditingSounds(){return <section aria-labelledby="editing-sounds" style={{marginTop:32}}><div className="page-heading"><div><h2 id="editing-sounds">剪辑音效</h2><p>Kenney Interface Sounds · CC0 · 只在需要提示变化时使用。</p></div></div><div className="asset-grid">{SOUND_EFFECTS.map(sound=><article className="asset-card" key={sound.id}><div className="asset-info"><h3>{sound.name}</h3><p>{sound.use}</p><audio controls preload="none" aria-label={`${sound.name}试听`} src={`/template-assets/${soundPath(sound.file)}`} style={{width:"100%"}}/></div></article>)}</div></section>;}
