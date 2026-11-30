/** Author: Codex | Modified: 2026-11-25 22:59:52 +08:00 | Add and adjust sound cues on the scene timeline. */
import {useRef,useState,type DragEvent} from 'react';
import {SOUND_EFFECTS,soundPath,type SoundCue} from '../../../remotion/src/motion/soundEffects';

type Props={cues:SoundCue[];playheadMs:number;durationMs:number;disabled:boolean;onChange:(cues:SoundCue[])=>void;onSeek:(ms:number)=>void};

/** Place, move and remove library sounds without replacing the narration track. */
export function SceneSoundControls({cues,playheadMs,durationMs,disabled,onChange,onSeek}:Props){
  const [soundId,setSoundId]=useState<SoundCue['soundId']>('click');
  const dragging=useRef<{soundId:SoundCue['soundId']}|{index:number}|null>(null);
  const [dropAt,setDropAt]=useState<number|null>(null);
  const sound=SOUND_EFFECTS.find(s=>s.id===soundId)!;
  const atMs=Math.max(0,Math.min(durationMs-1,Math.round(playheadMs)));
  /** Update a single cue while retaining the selected sound and volume by default. */
  const update=(index:number,change:Partial<SoundCue>)=>onChange(cues.map((cue,i)=>i===index?{...cue,...change}:cue));
  /** Convert a horizontal drop to scene time, clamped to a valid video frame. */
  const timeAt=(e:DragEvent<HTMLDivElement>)=>{
    const rect=e.currentTarget.getBoundingClientRect();
    const frame=Math.round(((e.clientX-rect.left)/Math.max(1,rect.width))*durationMs*.03);
    return Math.min(durationMs-1,Math.round(Math.min(Math.ceil(durationMs*.03)-1,Math.max(0,frame))/.03));
  };
  /** Track an internal library or cue drag; external drops are ignored. */
  const startDrag=(e:DragEvent<HTMLButtonElement>,source:NonNullable<typeof dragging.current>)=>{
    if(disabled||durationMs<=0||('soundId' in source&&cues.length>=32)){e.preventDefault();return;}
    dragging.current=source;
    e.dataTransfer.effectAllowed='index' in source?'move':'copy';
    e.dataTransfer.setData('application/x-motion-sound','cue');
  };
  /** Clear the drop preview whether the drag succeeds or is cancelled. */
  const clearDrag=()=>{dragging.current=null;setDropAt(null);};
  /** Commit the dropped cue to the draft and seek the video to its new start. */
  const drop=(e:DragEvent<HTMLDivElement>)=>{
    const source=dragging.current;
    if(!source||disabled)return;
    e.preventDefault();
    const atMs=timeAt(e);
    if('index' in source)update(source.index,{atMs});
    else if(cues.length<32)onChange([...cues,{soundId:source.soundId,atMs,volume:.25}]);
    clearDrag();
    onSeek(atMs);
  };
  return <section className="editor-reference" aria-label="分镜音效">
    <h3>分镜音效</h3><p>{disabled?'此分镜当前不可编辑。':'把音效拖到下方音效轨。拖动已有标记可以调整落点。'}</p>
    <div className="sound-lane" data-dropping={dropAt!==null} aria-label="音效轨"
      onDragOver={e=>{const source=dragging.current;if(!source||disabled)return;e.preventDefault();e.dataTransfer.dropEffect='index' in source?'move':'copy';setDropAt(timeAt(e));}}
      onDragLeave={e=>{if(!(e.relatedTarget instanceof Node)||!e.currentTarget.contains(e.relatedTarget))setDropAt(null);}}
      onDrop={drop}>
      <span className="sound-lane-playhead" style={{left:`${100*atMs/Math.max(1,durationMs)}%`}}/>
      {cues.map((cue,index)=><button type="button" key={index} className="sound-lane-marker" style={{left:`${100*cue.atMs/Math.max(1,durationMs)}%`}} draggable={!disabled} onDragStart={e=>startDrag(e,{index})} onDragEnd={clearDrag} onClick={()=>onSeek(cue.atMs)} title={`${SOUND_EFFECTS.find(s=>s.id===cue.soundId)?.name} · ${(cue.atMs/1000).toFixed(2)} 秒`} aria-label={`音效 ${index+1}，${(cue.atMs/1000).toFixed(2)} 秒`}>♪</button>)}
      {dropAt!==null&&<span className="sound-lane-drop" style={{left:`${100*dropAt/Math.max(1,durationMs)}%`}}><span>{(dropAt/1000).toFixed(2)} 秒</span></span>}
    </div>
    <div className="sound-lane-ticks"><span>0.00 秒</span><span>{(durationMs/1000).toFixed(2)} 秒</span></div>
    <div className="sound-library-chips" aria-label="可拖动音效">{SOUND_EFFECTS.map(item=><button type="button" key={item.id} disabled={disabled} aria-pressed={soundId===item.id} draggable={!disabled&&cues.length<32} onDragStart={e=>startDrag(e,{soundId:item.id})} onDragEnd={clearDrag} onClick={()=>setSoundId(item.id)}>♪ {item.name}</button>)}</div>
    <fieldset disabled={disabled} style={{border:0,padding:0,minWidth:0}}>
      <audio key={soundId} controls preload="none" aria-label="试听所选音效" src={`/template-assets/${soundPath(sound.file)}`}/>
      <button type="button" disabled={cues.length>=32||durationMs<=0} onClick={()=>onChange([...cues,{soundId,atMs,volume:.25}])}>添加到 {(atMs/1000).toFixed(2)} 秒</button>
    </fieldset>
    {cues.length>0&&<ol>{cues.map((cue,i)=><li key={i} style={{marginTop:10}}>
      <button type="button" onClick={()=>onSeek(cue.atMs)}>定位 {(cue.atMs/1000).toFixed(2)} 秒 · {SOUND_EFFECTS.find(s=>s.id===cue.soundId)?.name}</button>
      <fieldset disabled={disabled} style={{display:'flex',gap:12,border:0,padding:0}}>
        <label className="editor-field"><span>时间（秒）</span><input type="number" min={0} max={(durationMs-1)/1000} step=".001" value={cue.atMs/1000} onChange={e=>{if(Number.isFinite(e.target.valueAsNumber))update(i,{atMs:Math.min(durationMs-1,Math.max(0,Math.round(e.target.valueAsNumber*1000)))})}}/></label>
        <label className="editor-field"><span>音量（%）</span><input type="number" min={0} max={100} value={Math.round(cue.volume*100)} onChange={e=>{if(Number.isFinite(e.target.valueAsNumber))update(i,{volume:Math.min(1,Math.max(0,e.target.valueAsNumber/100))})}}/></label>
        <button type="button" onClick={()=>onChange(cues.filter((_,index)=>index!==i))}>移除</button>
      </fieldset>
    </li>)}</ol>}
  </section>;
}
