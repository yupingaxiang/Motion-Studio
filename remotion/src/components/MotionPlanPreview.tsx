/** Author: Codex | Modified: 2026-11-28 13:04:50 +08:00 | Share per-slot layout with the editor and formal renderer. */
import { AbsoluteFill, Audio, Freeze, Sequence, OffthreadVideo, Video, getRemotionEnvironment, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { phase } from "../motion/engine";
import {SOUND_EFFECTS,soundPath,type SoundCue} from "../motion/soundEffects";

export type MotionVariantId = "ticket" | "milestones" | "live-flow" | "before-after";
export type MotionOption = { id: MotionVariantId; title: string; description: string };
export type MotionSlot = { id: string; startFrame: number; endFrame: number; anchor: string; cueFrames: number[]; variants: MotionOption[] };
export type SlotLayout = {x:number; y:number; scale:number};
export type MotionClip = {source:string; durationFrames:number};
export const DEFAULT_SLOT_LAYOUT: SlotLayout = {x:0, y:0, scale:1};
export type MotionPlanPreviewProps = {
  source: string;
  sourceStartFrame: number;
  durationFrames: number;
  slots: MotionSlot[];
  choices: Record<string, MotionVariantId>;
  slotLayouts?: Record<string, SlotLayout>;
  soundCues?: SoundCue[];
  adaptedClips?: Record<string, MotionClip>;
  librarySamples?: Record<string, MotionClip>;
};

const PAPER = "#f8f3e8";
const INK = "#26261f";
const SOFT = "#777269";
const RULE = "#a39b89";
const ACCENT = "#bb4629";
const GREEN = "#3c6551";
const mix = (x: number, y: number, unit: number) => x + (y - x) * unit;

/** Draw one metaphor per option; all motion resolves from the same absolute speech cues. */
function BeatGraphic({ time, cues, variant }: {time:number; cues:number[]; variant:MotionVariantId}) {
  const [first, second = first + .8, third = second + .7] = cues;
  const isDelivery = variant === "ticket" || variant === "milestones";
  const p1 = phase(time, first, .62, 1, "out");
  const p2 = phase(time, second - .11, .39);
  const p3 = phase(time, third - .07, .66);
  const focus = isDelivery ? phase(time, second - .25, 1.08) : phase(time, second - .19, .85);
  const title = isDelivery ? "需求怎样走到上线？" : "把 AI 接进真实业务";
  const kicker = isDelivery ? "01 / 交付路径" : "02 / 业务闭环";
  const markerX = 212 + 325 * p2 + 350 * p3;
  return <svg width="1440" height="1080" viewBox="0 0 1440 1080" style={{display:"block",fontFamily:'"Microsoft YaHei", "Noto Sans CJK SC", sans-serif'}} aria-hidden="true">
    <path d="M102 153H1338 M102 915H984" stroke={RULE} strokeWidth="2"/>
    <text x="104" y="121" fontSize="25" fill={ACCENT} fontWeight="700" letterSpacing="3">{kicker}</text>
    <text x="100" y="271" fontSize="75" fill={INK} fontWeight="700">{title}</text>
    <g transform={`translate(${-53 * focus} ${-27 * focus}) scale(${1 + .055 * focus})`}>
      {variant === "ticket" ? <>
        <text x="120" y="388" fill={SOFT} fontSize="25">现场线索</text>
        {[0,1,2].map((index) => <rect key={index} width="66" height="25" rx="5" fill={ACCENT} opacity={.75 * (1-p1)}
          x={mix(133 + index * 59, 242, p1)} y={mix(482 + index * 56, 546, p1)} transform={`rotate(${(index-1)*10*(1-p1)} 180 540)`}/>)}
        <path d="M162 622H1070 M816 477V685H1134V477" fill="none" stroke={RULE} strokeWidth="3" strokeDasharray="9 10"/>
        <path d="M892 682h244v-80h126" fill="none" stroke={GREEN} strokeWidth="6" strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1-p3}/>
        <g transform={`translate(${mix(190,431,p2) + 430*p3} ${438 + 17*(1-p1) + 42*p3})`} opacity={p1}>
          <rect width="265" height="186" rx="6" fill="#fff6df" stroke={ACCENT} strokeWidth="5"/>
          <path d="M20 66H245 M20 124H245" stroke="#d8ad97" strokeWidth="2"/>
          <text x="21" y="47" fill={ACCENT} fontSize="32" fontWeight="700">交付工单</text>
          <text x="21" y="105" fill={INK} fontSize="26">{p2>.2 ? "✓ 已定义验收" : "问题记录"}</text>
          <text x="21" y="158" fill={GREEN} fontSize="23" opacity={p3}>✓ 已进入流程</text>
        </g>
        <text x="436" y="722" fill={SOFT} fontSize="25">可验收需求</text>
        <text x="816" y="738" fill={GREEN} fontSize="25" fontWeight="700" opacity={p3}>现有业务流程</text>
      </> : variant === "live-flow" ? <>
        <defs><clipPath id="motion-receipt-feed"><rect x="160" y="415" width="698" height="406"/></clipPath></defs>
        <g clipPath="url(#motion-receipt-feed)">
          <g transform={`translate(0 ${-282+208*p1+74*p2})`}>
            <path d="M210 416H793V731L768 711L743 731L718 711L693 731L668 711L643 731L618 711L593 731L568 711L543 731L518 711L493 731L468 711L443 731L418 711L393 731L368 711L343 731L318 711L293 731L268 711L243 731L210 711Z" fill="#fffbf0" stroke={RULE} strokeWidth="3"/>
            <text x="242" y="473" fill={INK} fontSize="39" fontWeight="700">业务处理回执</text>
            <path d="M242 495H720 M242 708H720" stroke={RULE} strokeWidth="2" strokeDasharray="6 7"/>
            {[{label:"收到业务请求", state:p1},{label:"AI 完成处理", state:phase(time,second-.26,.43)},{label:"结果回到业务", state:p2}].map(({label,state},index)=><g key={label} transform={`translate(242 ${541+index*62})`} opacity={.32+.68*state}>
              <path d="M1 1l10 10 20-25" fill="none" stroke={GREEN} strokeWidth="6" strokeLinecap="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1-state}/>
              <text x="52" y="10" fill={INK} fontSize="28">{label}</text>
            </g>)}
          </g>
        </g>
        <path d="M170 414H833" stroke={INK} strokeWidth="11" strokeLinecap="round"/>
        <text x="177" y="384" fill={SOFT} fontSize="24">已有业务系统</text>
        <g transform={`translate(${1014+22*(1-p2)} 557) rotate(-10) scale(${.86+.14*p2})`} opacity={p2}>
          <circle r="73" fill="none" stroke={GREEN} strokeWidth="5"/>
          <circle r="62" fill="none" stroke={GREEN} strokeWidth="2"/>
          <text dominantBaseline="central" textAnchor="middle" fill={GREEN} fontSize="32" fontWeight="700">已跑通</text>
        </g>
      </> : variant === "before-after" ? <>
        <rect x="123" y="438" width="330" height="197" fill="none" stroke={RULE} strokeWidth="3" strokeDasharray="10 11"/>
        <rect x="773" y="438" width="364" height="197" fill={p2>.65 ? "#e2eadd" : "none"} stroke={GREEN} strokeWidth="3"/>
        <text x="159" y="511" fill={INK} fontSize="40">单独演示</text>
        <text x="809" y="511" fill={GREEN} fontSize="40" fontWeight="700">业务系统</text>
        <path d="M453 563H579V538H773" fill="none" stroke={RULE} strokeWidth="4" strokeDasharray="9 10"/>
        <path d="M453 563H579V538H773" pathLength={1} fill="none" stroke={ACCENT} strokeWidth="6" strokeDasharray={1} strokeDashoffset={1-p2}/>
        <circle cx={502+272*p2} cy={mix(563,538,p2)} r="16" fill={ACCENT} opacity={p1}/>
        <text x="810" y="584" fill={GREEN} fontSize="27" opacity={p2}>接通 · 有输入也有结果</text>
      </> : <>
        <path d="M212 562H1005" stroke={RULE} strokeWidth="4"/>
        <path d={`M212 562H${markerX}`} stroke={ACCENT} strokeWidth="5" opacity={p1}/>
        {["现场","需求","上线"].map((label,index)=>{
          const x=[212,537,887][index];
          const hit = [p1,p2,p3][index];
          return <g key={label} transform={`translate(${x} 562)`}>
            <circle r="30" fill={PAPER} stroke={hit>.25?ACCENT:RULE} strokeWidth="4"/>
            <circle r={18*hit} fill={ACCENT}/>
            <text y="95" textAnchor="middle" fill={INK} fontSize="36" fontWeight={hit>.25?700:400}>{label}</text>
          </g>;
        })}
        <circle cx={markerX} cy={522 - 8*Math.sin(Math.PI*p2)} r="11" fill={ACCENT} opacity={p1}/>
      </>}
    </g>
    <text x="102" y="955" fill={SOFT} fontSize="21" letterSpacing="2">{isDelivery ? "FDE / 同一件事情，走到交付" : "FDE / 做完以后，业务能继续用"}</text>
  </svg>;
}

/** Place each graphic using its own layout while one unmuted presenter source carries the whole speech. */
export const MotionPlanPreview: React.FC<MotionPlanPreviewProps> = ({source,sourceStartFrame,durationFrames,slots,choices,slotLayouts={},soundCues=[],adaptedClips={},librarySamples={}}) => {
  const frame = useCurrentFrame();
  const {fps,width,height} = useVideoConfig();
  const time = frame/fps;
  // Hold the previous graphic on its resolved state until the next topic takes over.
  // The viewer keeps the same reference point while the voice bridges the two beats.
  const slotIndex = slots.findIndex((item, index) => frame >= item.startFrame && (!slots[index+1] || frame < slots[index+1].startFrame));
  const slot = slots[slotIndex];
  const variant = slot && (choices[slot.id] ?? slot.variants[0].id);
  const graphicTime = slot ? Math.min(time, (slot.endFrame - 1) / fps) : time;
  const pip = slots.length ? phase(time, slots[0].startFrame / fps, .62) : 0;
  const src = source && (/^(\/|https?:)/.test(source) ? source : staticFile(source));
  const rendering = getRemotionEnvironment().isRendering;
  const clip = slot ? adaptedClips[slot.id] ?? (!rendering ? librarySamples[slot.id] : undefined) : undefined;
  const layout = slot ? slotLayouts[slot.id] ?? DEFAULT_SLOT_LAYOUT : DEFAULT_SLOT_LAYOUT;
  const Footage = rendering ? OffthreadVideo : Video;
  return <AbsoluteFill style={{background:slot && !clip ? PAPER : INK,overflow:"hidden"}}>
    {slot && <AbsoluteFill data-motion-slot={slot.id} style={{transform:`translate(${layout.x}px, ${layout.y}px) scale(${layout.scale})`}}>
      {clip ? <Sequence key={slot.id} from={slot.startFrame} durationInFrames={(slots[slotIndex+1]?.startFrame??durationFrames)-slot.startFrame}>
        <Freeze frame={slot.endFrame-slot.startFrame-1} active={frame>=slot.endFrame}>
          <div style={{position:"absolute",left:"4%",top:"5%",width:"68%",height:"90%",display:"flex",alignItems:"center"}}>
            <Footage src={/^(\/|https?:)/.test(clip.source) ? clip.source : staticFile(clip.source)} muted
              playbackRate={Math.max(.25,Math.min(2,clip.durationFrames/(slot.endFrame-slot.startFrame)))} style={{width:"100%",height:"100%",objectFit:"contain"}}/>
          </div>
        </Freeze>
      </Sequence> : variant && <BeatGraphic time={graphicTime} cues={slot.cueFrames.map(cue=>cue/fps)} variant={variant}/>}
    </AbsoluteFill>}
    {src && <div data-motion-presenter style={{position:"absolute",left:mix(0,1052,pip),top:mix(0,738,pip),width:mix(width,336,pip),height:mix(height,252,pip),overflow:"hidden",borderRadius:mix(0,18,pip)}}>
      <Footage src={src} trimBefore={sourceStartFrame} style={{width:"100%",height:"100%",objectFit:"cover"}}/>
    </div>}
    {soundCues.map((cue,index)=>{
      const sound=SOUND_EFFECTS.find(item=>item.id===cue.soundId);
      return sound&&<Sequence key={index} from={Math.min(durationFrames-1,Math.round(cue.atMs/1000*fps))} layout="none">
        <Audio src={rendering?staticFile(soundPath(sound.file)):`/template-assets/${soundPath(sound.file)}`} volume={cue.volume}/>
      </Sequence>;
    })}
  </AbsoluteFill>;
};
