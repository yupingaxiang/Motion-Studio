/** Author: Codex | Created: 2026-11-25 21:01:27 +08:00 | Demonstrate one camera traveling between three world-space illustrations. */
import React from "react";
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from "remotion";
import {sampleWorldCamera,worldTransform,type CameraMove} from "../motion/worldCamera";
import {SOUND_EFFECTS,soundPath} from "../motion/soundEffects";
import {phase} from "../motion/engine";

export const WORLD_CANVAS_FRAMES = 498;
const overview ={x:720,y:540,zoom:.92,roll:0};
const materials = [
  {x:280,y:458,title:"原始素材",caption:"从一组零散信息开始",color:"#9e432f"},
  {x:719,y:641,title:"找到关系",caption:"把关键信息连起来",color:"#315b50"},
  {x:1150,y:420,title:"看清重点",caption:"让结论有一个落点",color:"#394758"},
];
const moves:CameraMove[] = [
  {start:.35,end:1.45,to:{...materials[0],zoom:2.02,roll:0}},
  {start:2.16,end:3.65,to:{...materials[1],zoom:2.08,roll:0},arcY:-58,pullback:.54,bank:3.8},
  {start:4.22,end:5.82,to:{...materials[2],zoom:2.14,roll:0},arcY:39,pullback:.6,bank:-4.4},
  {start:6.62,end:7.78,to:overview,arcY:-14,bank:1.8},
];
const cues = [{t:2.61,sound:4,gain:.19},{t:4.73,sound:4,gain:.17},{t:5.81,sound:2,gain:.21},{t:6.89,sound:5,gain:.15}];

/** Keep graphics and their connection in one world; UI and audio cues stay screen-relative. */
export const WorldCanvasDemo:React.FC<{sound?:boolean}> = ({sound=true}) => {
  const frame=useCurrentFrame();const {fps,width,height}=useVideoConfig();const time=frame/fps;
  const camera=sampleWorldCamera(time,overview,moves);
  const trace=phase(time,1.24,4.9);
  return <AbsoluteFill style={{background:"#eee8dc",overflow:"hidden",color:"#27211d",fontFamily:'Inter,"Microsoft YaHei",sans-serif'}}>
    <AbsoluteFill style={{transform:worldTransform(camera,width,height),transformOrigin:"0 0"}}>
      <svg width="1440" height="1080" style={{position:"absolute",overflow:"visible"}}>
        <path d="M280 458 C420 458 480 641 719 641 S994 420 1150 420" fill="none" stroke="#9d9280" strokeWidth="2" strokeDasharray="7 9"/>
        <path d="M280 458 C420 458 480 641 719 641 S994 420 1150 420" fill="none" stroke="#74614c" pathLength="1" strokeDasharray="1" strokeDashoffset={1-trace} strokeWidth="3"/>
      </svg>
      {materials.map((item,i)=><div key={item.title} style={{position:"absolute",left:item.x-175,top:item.y-110,width:350,height:220,boxSizing:"border-box",background:"#fffaf1",border:"1px solid #c4b6a4",boxShadow:"0 13px 28px #43311d16",padding:"16px 20px"}}>
        <span style={{fontSize:12,fontWeight:800,letterSpacing:".12em",color:item.color}}>MATERIAL / 0{i+1}</span>
        <svg viewBox="0 0 310 91" width="310" height="91" style={{display:"block",margin:"5px 0 4px"}}>
          {i===0?<g fill={item.color}><rect x="55" y="24" width="63" height="48" transform="rotate(-12 87 48)"/><circle cx="153" cy="36" r="22"/><path d="M193 77l27-59 27 59z"/></g>:i===1?<g stroke={item.color} fill="#fffaf1" strokeWidth="4"><path d="M68 62L155 25L241 59L155 25L163 75" fill="none"/>{[[68,62],[155,25],[241,59],[163,75]].map(([x,y])=><circle key={x} cx={x} cy={y} r="9"/>)}</g>:<g fill="none" stroke={item.color} strokeWidth="4"><circle cx="155" cy="45" r="32"/><circle cx="155" cy="45" r="20"/><circle cx="155" cy="45" r="7" fill={item.color}/><path d="M79 45h33m86 0h33"/></g>}
        </svg>
        <div style={{fontSize:31,fontWeight:900}}>{item.title}</div><div style={{fontSize:13,marginTop:5}}>{item.caption}</div>
      </div>)}
    </AbsoluteFill>
    <div style={{position:"absolute",top:72,left:78,fontSize:21,fontWeight:750,letterSpacing:".18em"}}>MOTION STUDIO / 世界画布</div>
    {sound && cues.map(cue=><Sequence key={cue.t} from={Math.round(cue.t*fps)} layout="none"><Audio src={staticFile(soundPath(SOUND_EFFECTS[cue.sound].file))} volume={cue.gain}/></Sequence>)}
  </AbsoluteFill>;
};
