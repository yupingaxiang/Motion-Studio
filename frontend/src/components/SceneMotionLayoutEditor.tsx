/** Author: Codex | Created: 2026-11-28 13:06:10 +08:00 | Position scheduled graphics over the real narration preview. */
import {useEffect,useMemo, useRef, useState, type PointerEvent} from "react";
import {Link} from "react-router-dom";
import {Player, type PlayerRef} from "@remotion/player";
import {MotionPlanPreview, DEFAULT_SLOT_LAYOUT, type SlotLayout} from "../../../remotion/src/components/MotionPlanPreview";
import {api, type MotionPlanResponse} from "../api";
import type {Scene, TemplateMeta} from "../types";
import {SceneSoundControls} from "./SceneSoundControls";
import {motionPlanInputs, scheduledTemplates} from "./motionPlanInputs";

type Drag = {pointerId:number; startX:number; startY:number; unit:number; slotId:string; base:SlotLayout};

/** Keep offsets inside the underlying film canvas rather than the responsive player box. */
function limit(value:number, min:number, max:number) {
  return Math.min(max,Math.max(min,value));
}

/** Edit the layout of each chosen effect; timing, presenter and other slots stay stable. */
export function SceneMotionLayoutEditor({projectId, sceneId, scenes, selectScene, data, templates, initialSlot, locked}: {
  projectId:string; sceneId:string; scenes:Scene[]; selectScene:(id:string)=>void;
  data:MotionPlanResponse; templates:TemplateMeta[]; initialSlot:string|null; locked:boolean;
}) {
  const {plan}=data;
  const [saved,setSaved]=useState(data.draft);
  const [layouts,setLayouts]=useState(data.draft.slotLayouts??{});
  const [soundCues,setSoundCues]=useState(data.draft.soundCues??[]);
  const [frame,setFrame]=useState(0);
  const [slotId,setSlotId]=useState(plan.slots.find(slot=>slot.id===initialSlot)?.id??plan.slots[0].id);
  const [saving,setSaving]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const player=useRef<PlayerRef>(null);
  const drag=useRef<Drag|null>(null);
  const current=plan.slots.find(slot=>slot.id===slotId)??plan.slots[0];
  const layout=layouts[current.id]??DEFAULT_SLOT_LAYOUT;
  const titleBySlot=useMemo(()=>scheduledTemplates(data.draft,templates),[data.draft,templates]);
  const inputProps=useMemo(()=>motionPlanInputs(projectId,data,{...data.draft,slotLayouts:layouts,soundCues},titleBySlot),[projectId,data,layouts,soundCues,titleBySlot]);
  const dirty=plan.slots.some(({id})=>{
    const before=saved.slotLayouts?.[id]??DEFAULT_SLOT_LAYOUT, after=layouts[id]??DEFAULT_SLOT_LAYOUT;
    return before.x!==after.x||before.y!==after.y||before.scale!==after.scale;
  }) || JSON.stringify(soundCues)!==JSON.stringify(saved.soundCues??[]);

  useEffect(()=>{
    const instance=player.current;
    if(!instance)return;
    /** Read the shared playhead so cue placement uses actual scene time. */
    const onFrame=({detail}: {detail:{frame:number}})=>setFrame(detail.frame);
    setFrame(instance.getCurrentFrame());
    instance.addEventListener("frameupdate",onFrame);
    return()=>instance.removeEventListener("frameupdate",onFrame);
  },[]);

  useEffect(()=>{
    /** Warn before unloading edits that have not been saved. */
    const warn=(e:BeforeUnloadEvent)=>{if(dirty)e.preventDefault();};
    window.addEventListener("beforeunload",warn);
    return()=>window.removeEventListener("beforeunload",warn);
  },[dirty]);

  /** Locate a slot after its first cue and the initial presenter entrance are visible. */
  const cueFrame=(slot:typeof current)=>Math.min(slot.endFrame-1,Math.max(slot.startFrame+12,slot.cueFrames[0]+18));

  /** Jump or play from the current slot without writing any timing changes. */
  const locate=(slot:typeof current)=>{
    setSlotId(slot.id);
    player.current?.pause();
    player.current?.seekTo(cueFrame(slot));
  };

  /** Commit safe composition units for dragging and numeric controls. */
  const change=(id:string, next:Partial<SlotLayout>)=>{
    setMessage("");
    setLayouts(previous=>{
      const before=previous[id]??DEFAULT_SLOT_LAYOUT;
      return {...previous,[id]:{
        x:limit(next.x??before.x,-720,720),
        y:limit(next.y??before.y,-540,540),
        scale:limit(next.scale??before.scale,.4,1.5),
      }};
    });
  };

  /** Grab the visible slot layer and convert screen travel to canvas units. */
  const startDrag=(event:PointerEvent<HTMLDivElement>)=>{
    if(locked||saving||event.button!==0||!event.isPrimary)return;
    const element=event.target as Element;
    const id=element.closest<HTMLElement>("[data-motion-slot]")?.dataset.motionSlot;
    if(!id||!plan.slots.some(slot=>slot.id===id))return;
    event.preventDefault();
    player.current?.pause();
    setSlotId(id);
    drag.current={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,unit:1440/event.currentTarget.getBoundingClientRect().width,slotId:id,base:layouts[id]??DEFAULT_SLOT_LAYOUT};
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  /** Move only the captured slot and preserve the original audio and presenter layer. */
  const moveDrag=(event:PointerEvent<HTMLDivElement>)=>{
    const active=drag.current;
    if(!active||active.pointerId!==event.pointerId)return;
    change(active.slotId,{x:Math.round(active.base.x+(event.clientX-active.startX)*active.unit),y:Math.round(active.base.y+(event.clientY-active.startY)*active.unit)});
  };

  /** Release capture, restoring the original placement if the pointer session was canceled. */
  const stopDrag=(event:PointerEvent<HTMLDivElement>, canceled=false)=>{
    const active=drag.current;
    if(!active||active.pointerId!==event.pointerId)return;
    drag.current=null;
    if(canceled)change(active.slotId,active.base);
    if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);
  };

  /** Save only placement against the same draft that supplied the choices. */
  const save=async()=>{
    if(!dirty||saving||locked)return;
    setSaving(true);
    setError("");
    try{
      const next=await api.saveMotionPlan(projectId,sceneId,{...saved,slotLayouts:layouts,soundCues});
      setSaved(next);
      setLayouts(next.slotLayouts??{});
      setSoundCues(next.soundCues??[]);
      setMessage("已保存。审核页的实时编排会使用这些位置；已有正式视频需重新渲染。");
    }catch(e){setError(e instanceof Error?e.message:"保存失败");}
    finally{setSaving(false);}
  };

  return <div className="scene-editor">
    <header className="editor-header">
      <div><div className="page-eyebrow">SCENE EDITOR / {projectId}</div><h1>分镜编辑<span> / {sceneId}</span></h1></div>
      <div>
        {dirty&&<button type="button" disabled={saving} onClick={()=>{setLayouts(saved.slotLayouts??{});setSoundCues(saved.soundCues??[]);setMessage("");setError("");}}>放弃修改</button>}
        <Link to={`/review/${projectId}?scene=${encodeURIComponent(sceneId)}`} onClick={e=>{if(saving||(dirty&&!window.confirm("位置修改尚未保存，仍要返回审核吗？")))e.preventDefault();}}>返回审核</Link>
        <button type="button" className="editor-save" disabled={!dirty||locked||saving} onClick={save}>{saving?"保存中…":"保存分段编辑"}</button>
      </div>
    </header>
    {error&&<div role="alert" className="asset-notice">{error}</div>}
    {message&&<div role="status" className="editor-status">{message}</div>}
    <div className="editor-workspace">
      <aside className="editor-scenes">{scenes.map(scene=><button type="button" key={scene.sceneId} className={scene.sceneId===sceneId?"active":""} disabled={saving} onClick={()=>{
        if(scene.sceneId!==sceneId&&(!dirty||window.confirm("位置修改尚未保存，仍要切换分镜吗？")))selectScene(scene.sceneId);
      }}><strong>{scene.sceneId}</strong><small>{((scene.endMs-scene.startMs)/1000).toFixed(1)} 秒</small><p>{scene.narration}</p></button>)}</aside>
      <section className="editor-center">
        <div className="editor-canvas-toolbar"><span>按段摆放动效 · 4:3</span><span>{locked?"已确认 · 只读":"拖动讲解画面调整位置"}</span></div>
        <div className="editor-preview bg-black" aria-label="可拖动的分段动效预览" onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={e=>stopDrag(e)} onPointerCancel={e=>stopDrag(e,true)} onLostPointerCapture={e=>stopDrag(e,true)}
          style={{touchAction:"none",userSelect:"none"}}>
          <style>{`[data-motion-slot]{cursor:${locked||saving?"default":"grab"}}`}</style>
          <Player ref={player} component={MotionPlanPreview} inputProps={inputProps} durationInFrames={plan.durationFrames} initialFrame={cueFrame(current)} compositionWidth={1440} compositionHeight={1080} fps={plan.fps} controls clickToPlay={false} style={{width:"100%",height:"100%"}}/>
        </div>
        <div className="editor-timeline">
          <div>按口播时间段定位<span>{(plan.durationFrames/plan.fps).toFixed(2)} 秒</span></div>
          <div className="mt-2 flex flex-wrap gap-2">{plan.slots.map((slot,index)=><button type="button" key={slot.id} aria-pressed={slot.id===slotId} onClick={()=>locate(slot)} className={`rounded-lg border px-3 py-2 text-sm ${slot.id===slotId?"border-ms-accent text-ms-accent":"border-ms-border"}`}>第 {index+1} 段 · {slot.anchor}</button>)}</div>
        </div>
        <SceneSoundControls cues={soundCues} playheadMs={frame/plan.fps*1000} durationMs={Math.round(plan.durationFrames/plan.fps*1000)} disabled={locked||saving}
          onChange={value=>{setSoundCues(value);setMessage("");}} onSeek={ms=>{player.current?.pause();player.current?.seekTo(Math.min(plan.durationFrames-1,Math.round(ms/1000*plan.fps)));}}/>
        <div className="editor-narration"><h3>本段口播</h3><p>{scenes.find(scene=>scene.sceneId===sceneId)?.narration}</p></div>
      </section>
      <aside className="editor-inspector">
        <fieldset disabled={locked||saving}>
          <h3>动效位置</h3>
          <p>{titleBySlot[current.id]?.name??data.draft.libraryChoices?.[current.id]?.templateId??current.variants.find(option=>option.id===(data.draft.choices[current.id]??current.variants[0].id))?.title} · {(current.startFrame/plan.fps).toFixed(2)}–{(current.endFrame/plan.fps).toFixed(2)} 秒</p>
          <p>位置和缩放只应用到当前段；人物和原声保持连续。</p>
          {([['x','水平位置',720],['y','垂直位置',540]] as const).map(([axis,label,max])=><label key={axis} className="editor-field"><span>{label}</span><input type="number" min={-max} max={max} step={5} aria-label={label} value={layout[axis]} onChange={e=>change(current.id,{[axis]:e.target.valueAsNumber||0})}/></label>)}
          <label className="editor-field"><span>动效缩放 · {Math.round(layout.scale*100)}%</span><input type="range" min={40} max={150} step={1} aria-label="动效缩放" value={Math.round(layout.scale*100)} onChange={e=>change(current.id,{scale:e.target.valueAsNumber/100})}/></label>
          <button type="button" className="quiet-button" onClick={()=>change(current.id,DEFAULT_SLOT_LAYOUT)}>恢复本段默认位置</button>
        </fieldset>
      </aside>
    </div>
  </div>;
}
