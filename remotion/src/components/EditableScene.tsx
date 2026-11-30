/** Author: Codex | Modified: 2026-11-25 22:53:05 +08:00 | Shared real-time and export composition, including keyword opening. */
import React from "react";
import {AbsoluteFill,Audio,Sequence,Img,staticFile,useCurrentFrame,useVideoConfig} from "remotion";
import {SOUND_EFFECTS,soundPath,type SoundCue} from "../motion/soundEffects";
import {elementMotionCss,type ElementAnimation,type SceneDepth,type FocusCue} from "./elementMotionMath.mjs";
import {sampleSceneCamera,worldTransform,type SceneCameraCue} from '../motion/worldCamera';
import {SceneBackgroundLayer} from "./SceneBackground";
import {PresenterEnter,PresenterReturn} from "./PresenterTransition";
import {TextReveal} from "./TextReveal";
import {FlowExpand} from "./FlowExpand";
import {ConceptCompare} from "./ConceptCompare";
import {DataTrend} from "./DataTrend";
import {NumberCounter,MediaFlash,CounterFlashIntro} from "./CounterFlash";
import {StickerExplainer} from "./StickerExplainer";
import {FredHighlight,FredStack,FredRetype,FredFocus} from "./FredTemplates";
import {SkillMatrix,PromptLesson,KnowledgeLookup} from "./KnowledgeLessons";
import {KeywordOpening} from "./KeywordOpening";
import {ScreenshotFocus} from "./ScreenshotFocus";
import {AssetShowcase} from "./AssetShowcase";
import {FilmReel} from "./FilmReel";
export const EDITABLE_TEMPLATES:Record<string,React.ComponentType<any>>={"PRESENTER-IN":PresenterEnter,"PRESENTER-OUT":PresenterReturn,"TEXT-001":TextReveal,"FLOW-001":FlowExpand,"COMP-001":ConceptCompare,"DATA-001":DataTrend,"NUMBER-001":NumberCounter,"MEDIA-001":MediaFlash,"INTRO-001":CounterFlashIntro,"STICKER-001":StickerExplainer,"FRED-V087":FredHighlight,"FRED-STACK":FredStack,"FRED-RETYPE":FredRetype,"FRED-FOCUS":FredFocus};
Object.assign(EDITABLE_TEMPLATES,{"SKILL-MATRIX":SkillMatrix,"PROMPT-LESSON":PromptLesson,"KNOWLEDGE-LOOKUP":KnowledgeLookup,"KEYWORD-OPEN":KeywordOpening,"SCREENSHOT-FOCUS":ScreenshotFocus,"ASSET-SHOWCASE":AssetShowcase,"FILM-REEL":FilmReel});
export const TRANSPARENT_TEMPLATES=["TEXT-001","FLOW-001","COMP-001","DATA-001","NUMBER-001","STICKER-001","SKILL-MATRIX","PROMPT-LESSON","KNOWLEDGE-LOOKUP"];
export interface SceneLayout{x:number;y:number;scale:number;transparent:boolean}
export type EditableSceneProps = {templateId:string;content:Record<string,any>;layout:SceneLayout;startMs:number;endMs:number;elements?:Record<string,{x:number;y:number}>;sceneDurationMs?:number;animations?:Record<string,ElementAnimation>;depth?:SceneDepth;focusCues?:FocusCue[];worldCamera?:SceneCameraCue[];soundCues?:SoundCue[]}
/** Apply one deterministic visual override; the same component is used by Player and scene preview rendering. */
export const EditableScene:React.FC<EditableSceneProps>=({templateId,content,layout,startMs,endMs,elements={},sceneDurationMs,animations={},depth={},focusCues=[],worldCamera=[],soundCues=[]})=>{const frame=useCurrentFrame();const {fps,width,height}=useVideoConfig();const Component=EDITABLE_TEMPLATES[templateId];if(!Component)return <AbsoluteFill style={{color:"#8554e8",background:"white",justifyContent:"center",alignItems:"center"}}>当前模板没有可用的编辑组件</AbsoluteFill>;const isPresenter=templateId.startsWith("PRESENTER-");const camera=!isPresenter&&worldCamera.length?worldTransform(sampleSceneCamera(frame/fps,worldCamera,width,height),width,height):undefined;const transparent=layout.transparent&&TRANSPARENT_TEMPLATES.includes(templateId);const unit=templateId.startsWith("FRED-")?1.5:1;const elementCss=elementMotionCss(elements,animations,frame/30*1000,unit,isPresenter?["presenter"]:[],depth,focusCues);const start=isPresenter?0:Math.round(startMs*.03);const end=Math.max(start+1,(isPresenter?Math.ceil((sceneDurationMs??endMs)*.03):Math.round(endMs*.03)));return <SceneBackgroundLayer src={content.backgroundImageUrl??(content.backgroundImage?staticFile(content.backgroundImage):undefined)}><style>{elementCss}</style><style>{`.motion-transparent>div{background:transparent!important}.motion-transparent.sticker>div>svg:first-child{display:none}`}</style><Sequence from={start} durationInFrames={end-start}><AbsoluteFill style={{transform:camera,transformOrigin:"0 0"}}><div style={{position:"absolute",inset:0,transform:isPresenter?undefined:`translate(${layout.x}px,${layout.y}px) scale(${layout.scale})`,transformOrigin:"center center"}}><div className={transparent?`motion-transparent ${templateId==="STICKER-001"?"sticker":""}`:undefined} style={{position:"absolute",inset:0}}><Component {...content} {...(templateId.startsWith("PRESENTER-")?{presenterOffset:elements.presenter}:{})}/></div></div></AbsoluteFill></Sequence>{soundCues.map((cue,index)=>{const sound=SOUND_EFFECTS.find(item=>item.id===cue.soundId);return sound&&<Sequence key={index} from={Math.min(Math.ceil((sceneDurationMs??endMs)/1000*fps)-1,Math.round(cue.atMs/1000*fps))} layout="none"><Audio src={staticFile(soundPath(sound.file))} volume={cue.volume}/></Sequence>})}</SceneBackgroundLayer>};

