/** Author: Codex | Modified: 2026-11-28 13:08:00 +08:00 | Preview and save independent motion selections per time window. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {Link} from "react-router-dom";
import {motionPlanInputs,scheduledTemplates} from "./motionPlanInputs";
import { Player, type PlayerRef } from "@remotion/player";
import { api, type MotionLibraryChoice, type MotionPlanDraft, type MotionPlanResponse } from "../api";
import type { TemplateMeta } from "../types";
import { MotionPlanPreview, type MotionOption, type MotionSlot } from "../../../remotion/src/components/MotionPlanPreview";

/** Format a position relative to the scene start, in seconds. */
function displayTime(frame: number, fps: number) {
  return `${(frame / fps).toFixed(2)} 秒`;
}

/** Compare the exact versions saved in two drafts, including a cleared replacement. */
function sameTemplate(a?: MotionLibraryChoice, b?: MotionLibraryChoice) {
  return a?.templateId === b?.templateId && a?.templateVersion === b?.templateVersion;
}

/** Play the live arrangement and retain unsaved choices when switching preview modes. */
export function SceneMotionPlan({projectId, sceneId, locked, data, visible, templates, replacement, onOpenLibrary, onSaved, onDraftDirty}: {projectId:string; sceneId:string; locked:boolean; data:MotionPlanResponse; visible:boolean; templates:TemplateMeta[]; replacement?:{slotId:string; template:MotionLibraryChoice}; onOpenLibrary:(slotId:string)=>void; onSaved:(draft:MotionPlanDraft)=>void; onDraftDirty:(dirty:boolean)=>void}) {
  const {plan} = data;
  const player = useRef<PlayerRef>(null);
  const [saved, setSaved] = useState(data.draft);
  const [choices, setChoices] = useState(data.draft.choices);
  const [libraryChoices, setLibraryChoices] = useState(data.draft.libraryChoices ?? {});
  const appliedReplacement = useRef<typeof replacement>(undefined);
  const [activeId, setActiveId] = useState(plan.slots[0].id);
  const [at, setAt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const active = plan.slots.find(slot => slot.id === activeId) ?? plan.slots[0];
  const dirty = plan.slots.some(slot => choices[slot.id] !== saved.choices[slot.id] || !sameTemplate(libraryChoices[slot.id],saved.libraryChoices?.[slot.id]));
  const draft = useMemo(()=>({...saved,choices,libraryChoices}),[saved,choices,libraryChoices]);
  const slotTemplates = useMemo(()=>scheduledTemplates(draft,templates),[draft,templates]);
  const inputProps = useMemo(()=>motionPlanInputs(projectId,data,draft,slotTemplates),[projectId,data,draft,slotTemplates]);

  useEffect(()=>onDraftDirty(dirty||saving),[onDraftDirty,dirty,saving]);

  useEffect(()=>{
    if(!dirty&&!saving&&data.draft.revision>saved.revision){
      setSaved(data.draft);
      setChoices(data.draft.choices);
      setLibraryChoices(data.draft.libraryChoices??{});
    }
  },[data.draft,saved.revision,dirty,saving]);

  useEffect(() => {
    const instance = player.current;
    if (!instance) return;
    /** Keep the independent timeline synchronized for clicking and scrubbing. */
    const onFrame = ({detail}: {detail:{frame:number}}) => setAt(detail.frame);
    instance.addEventListener("frameupdate", onFrame);
    return () => instance.removeEventListener("frameupdate", onFrame);
  }, []);

  useEffect(() => {
    if (!visible) player.current?.pause();
  }, [visible]);

  /** Preview this time window without modifying another motion slot or the source track. */
  const focusSlot = useCallback((slot: MotionSlot, showEntry=false) => {
    setActiveId(slot.id);
    player.current?.pause();
    const frame = showEntry ? slot.startFrame : Math.min(slot.endFrame - 1, slot.cueFrames[0] + 9);
    player.current?.seekTo(frame);
    setAt(frame);
  }, []);

  useEffect(() => {
    if (!replacement || replacement === appliedReplacement.current || locked) return;
    const slot = plan.slots.find(item=>item.id === replacement.slotId);
    if (!slot) return;
    appliedReplacement.current = replacement;
    setLibraryChoices(current=>({...current,[slot.id]:replacement.template}));
    setError("");
    setMessage("");
    focusSlot(slot,true);
  }, [replacement, locked, plan.slots, focusSlot]);

  /** Apply one option to its own slot ID and preview that slot without affecting any other choice. */
  const choose = (slot: MotionSlot, option: MotionOption) => {
    if (locked || saving) return;
    const next = {...choices};
    if (option.id === slot.variants[0].id) delete next[slot.id];
    else next[slot.id] = option.id;
    setChoices(next);
    setLibraryChoices(current=>Object.fromEntries(Object.entries(current).filter(([id])=>id!==slot.id)));
    setMessage("");
    setError("");
    focusSlot(slot);
  };

  /** Save draft choices together; formal scene review continues independently. */
  const save = async () => {
    if (!dirty || saving || locked) return;
    const payload: MotionPlanDraft = {...saved, choices, libraryChoices};
    setSaving(true);
    setError("");
    try {
      const updated = await api.saveMotionPlan(projectId, sceneId, payload);
      setSaved(updated);
      onSaved(updated);
      setMessage("已保存编排草稿；重新打开会保留这次选择。");
    } catch (e) { setError(e instanceof Error ? e.message : "保存失败"); }
    finally { setSaving(false); }
  };

  return <div hidden={!visible}>
  <section className="mt-3" aria-labelledby="motion-plan-heading">
    <h4 id="motion-plan-heading" className="font-semibold">整段口播实时预览</h4>
    <p className="mt-1 text-xs text-ms-muted">时间戳编排草稿 v{plan.planRevision} · 换动效即可试听试看</p>
    <p className="mb-3 mt-1 text-sm">{displayTime(plan.durationFrames,plan.fps)} · 原声连续播放。进入讲解后，人物小窗固定，只切换讲解图形。</p>
    <div className="mx-auto max-w-[600px] overflow-hidden rounded-lg bg-black">
      <Player ref={player} component={MotionPlanPreview} inputProps={inputProps} compositionWidth={1440} compositionHeight={1080}
        durationInFrames={plan.durationFrames} fps={plan.fps} controls style={{width:"100%",aspectRatio:"4 / 3"}}/>
    </div>
    <div className="mt-4 space-y-2" aria-label="口播和动效时间轴">
      <div className="flex justify-between text-xs text-ms-muted"><span>时间轴 · 分镜内</span><span>{displayTime(at,plan.fps)} / {displayTime(plan.durationFrames,plan.fps)}</span></div>
      <div className="rounded bg-ms-border px-2 py-1 text-xs">真人 / 原声 · 覆盖整段</div>
      <div className="relative h-9 rounded bg-ms-border/50">
        {plan.slots.map((slot,i) => <button key={slot.id} type="button" aria-label={`动效段 ${i+1}：${slot.anchor}`} aria-pressed={active.id === slot.id} title={slot.anchor}
          onClick={() => focusSlot(slot, Boolean(libraryChoices[slot.id]))} className={`absolute inset-y-0 truncate rounded px-2 text-left text-xs ${active.id===slot.id?"bg-ms-accent text-black":"bg-ms-accent/25 hover:bg-ms-accent/50"}`}
          style={{left:`${slot.startFrame/plan.durationFrames*100}%`,width:`${(slot.endFrame-slot.startFrame)/plan.durationFrames*100}%`}}>{i+1} · {slotTemplates[slot.id]?.name ?? libraryChoices[slot.id]?.templateId ?? slot.variants.find(item=>item.id===(choices[slot.id] ?? slot.variants[0].id))?.title}</button>)}
        <span className="pointer-events-none absolute inset-y-0 w-px bg-white" style={{left:`${at/plan.durationFrames*100}%`}} aria-hidden="true"/>
      </div>
    </div>
    <div className="mt-4 space-y-3" aria-label="各时间段独立选动效">
      {plan.slots.map((slot, slotIndex) => <section key={slot.id} className={`rounded-lg border p-3 ${active.id === slot.id ? "border-ms-accent/60" : "border-ms-border"}`} aria-label={`第 ${slotIndex+1} 段：${slot.anchor}`}>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs text-ms-muted">第 {slotIndex+1} 段 · {displayTime(slot.startFrame,plan.fps)} – {displayTime(slot.endFrame,plan.fps)}</p>
            <h4 className="font-semibold">{slot.anchor}</h4>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="text-xs text-ms-accent" onClick={() => focusSlot(slot, Boolean(libraryChoices[slot.id]))}>定位到这段 ↗</button>
            <button type="button" className="rounded border border-ms-border px-2 py-1 text-xs disabled:opacity-40" disabled={locked||saving} onClick={()=>onOpenLibrary(slot.id)}>从全库替换这段</button>
            {dirty||saving ? <span className="text-xs text-ms-muted">保存后可调整位置</span> : <Link className="text-xs text-ms-accent" to={`/editor/${projectId}?scene=${encodeURIComponent(sceneId)}&slot=${encodeURIComponent(slot.id)}`}>调整本段位置 ↗</Link>}
          </div>
        </div>
        {libraryChoices[slot.id] && <div className="mb-2 rounded-lg border border-ms-accent bg-ms-accent/10 p-3 text-sm">
          <span className="font-semibold">当前替换：{slotTemplates[slot.id]?.name ?? libraryChoices[slot.id].templateId}</span>
          <p className="mt-1 text-xs text-ms-muted">{inputProps.adaptedClips?.[slot.id] ? "播放本段已适配的项目画面。" : slotTemplates[slot.id] ? "动效库样片 · 只试放画面，保留原口播；正式制作按本段内容适配。" : "库里的这个版本现已不可预览，请重新选一个动效。"}</p>
        </div>}
        <div className="grid gap-2 sm:grid-cols-2">
          {slot.variants.map((option,index) => {
            const chosen = !libraryChoices[slot.id] && (choices[slot.id] ?? slot.variants[0].id) === option.id;
            return <article key={option.id} className={`flex flex-col rounded-lg border p-3 ${chosen ? "border-ms-accent bg-ms-accent/10" : "border-ms-border"}`}>
              <div className="flex flex-wrap items-start justify-between gap-1"><h5 className="text-sm font-semibold">{option.title}</h5><span className="text-xs text-ms-muted">{index===0?"Codex 推荐":"替换方案"}</span></div>
              <p className="mb-2 mt-1 grow text-xs text-ms-muted">{option.description}</p>
              <button type="button" className="self-start rounded bg-ms-border px-3 py-1.5 text-sm disabled:opacity-50" aria-label={chosen?`已生效：${option.title}`:`第 ${slotIndex+1} 段换成${option.title}`} disabled={chosen||saving||locked} onClick={() => choose(slot,option)}>{chosen?"当前方案":"选用于这段"}</button>
            </article>;
          })}
        </div>
      </section>)}
    </div>
    <p className="mt-3 text-xs text-ms-muted">{plan.timingNote}</p>
    {locked && <p className="mt-2 text-xs text-ms-muted">分镜已锁定，撤销确认后可以更换方案。</p>}
    <div className="mt-3 flex items-center gap-3">
      <button type="button" className="rounded-lg bg-ms-accent px-3 py-1.5 text-sm text-black disabled:opacity-40" disabled={!dirty||saving||locked} onClick={save}>{saving?"保存中…":"保存编排草稿"}</button>
      <span className="text-xs text-ms-muted" role="status">{dirty?"预览中的更改尚未保存。":message}</span>
    </div>
    {error && <p role="alert" className="mt-2 text-sm text-red-400">{error}</p>}
  </section>
  </div>;
}
