/** Author: Codex | Created: 2026-11-25 22:44:29 +08:00 | Set camera moves directly from the scene preview. */
import {useState} from 'react';
import type {SceneCameraCue} from '../../../remotion/src/motion/worldCamera';

/** Create a timed move towards the selected element or back to the full frame. */
export function SceneCameraControls({moves,startMs,endMs,playheadMs,selectedLabel,getSelectedPoint,onChange,onSeek}:{moves:SceneCameraCue[];startMs:number;endMs:number;playheadMs:number;selectedLabel?:string;getSelectedPoint:()=>{x:number;y:number}|undefined;onChange:(moves:SceneCameraCue[])=>void;onSeek:(ms:number)=>void}) {
  const [zoom,setZoom]=useState(1.2);
  const [seconds,setSeconds]=useState(.8);
  const [motion,setMotion]=useState<SceneCameraCue['motion']>('straight');
  const [message,setMessage]=useState('');
  const start=Math.max(startMs,Math.round(playheadMs));
  const end=start+Math.round(seconds*1000);
  const valid=Number.isFinite(end)&&end-start>=200&&end<=endMs&&moves.length<24&&!moves.some(m=>start<m.endMs&&end>m.startMs);
  /** Use the current element position so nobody has to enter camera coordinates. */
  const add=(overview:boolean)=>{
    const point=overview?{x:720,y:540}:getSelectedPoint();
    if(!point){setMessage('请先在预览中选中一个可见元素。');return;}
    if(!valid)return;
    onChange([...moves,{target:overview?'全景':(selectedLabel||'选中元素').slice(0,120),startMs:start,endMs:end,...point,zoom:overview?1:zoom,motion}].sort((a,b)=>a.startMs-b.startMs));
    setMessage('已加入镜头。播放预览，确认后保存。');
  };
  return <details aria-label="镜头移动"><summary>镜头移动{moves.length?`（${moves.length} 段）`:''}</summary><p>把播放头放到起点，点选画面里的素材，再添加镜头。运镜只影响动效画面。</p>
    <label className="editor-field"><span>移动方式</span><select value={motion} onChange={e=>setMotion(e.target.value==='arc'?'arc':'straight')}><option value="straight">平滑移镜</option><option value="arc">弧线移镜</option></select></label>
    <label className="editor-field"><span>时长（秒）</span><input type="number" min={.2} step={.1} value={seconds} onChange={e=>setSeconds(Number(e.target.value))}/></label>
    <label className="editor-field"><span>目标画面倍率</span><select value={zoom} onChange={e=>setZoom(Number(e.target.value))}><option value={1}>原比例</option><option value={1.2}>轻推近 · 1.2×</option><option value={1.5}>推近 · 1.5×</option><option value={.8}>拉远 · 0.8×</option></select></label>
    <button type="button" disabled={!valid||!selectedLabel} onClick={()=>add(false)}>移向选中素材</button>{' '}
    <button type="button" disabled={!valid} onClick={()=>add(true)}>回到全景</button>
    {!valid&&<p>请换一个播放位置，镜头不能重叠，也不能超出动效区间。</p>}
    {message&&<p role="status">{message}</p>}
    <ol>{moves.map(move=><li key={move.startMs}><button type="button" onClick={()=>onSeek(move.startMs)}>{(move.startMs/1000).toFixed(2)} 秒 · {move.target} · {move.zoom}×</button>{' '}<button type="button" aria-label={`移除 ${move.target} 镜头`} onClick={()=>onChange(moves.filter(m=>m!==move))}>移除</button></li>)}</ol>
  </details>;
}
