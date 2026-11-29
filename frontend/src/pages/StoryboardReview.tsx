/** Author: Codex | Modified: 2026-11-28 13:29:00 +08:00 | Review scenes, assign library motions, and link to the project asset folder. */
﻿import { lazy, Suspense, useEffect, useState, useCallback, useRef } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import { api, mediaUrl, type MotionLibraryChoice, type MotionPlanDraft, type MotionPlanResponse } from "../api";
import type {
  Storyboard,
  Recommendations,
  Approvals,
  SceneApproval,
  Candidate,
  TemplateMeta,
} from "../types";
import { NarrationAlignmentPanel } from "../components/NarrationAlignmentPanel";
import { SceneCreativeBrief } from "../components/SceneCreativeBrief";
import { VideoPlayer } from "../components/VideoPlayer";

const SceneMotionPlan = lazy(() => import("../components/SceneMotionPlan").then(module => ({default: module.SceneMotionPlan})));
const INITIAL_LIBRARY_COUNT = 4;

type PreviewMode = "live" | "render";

type PreviewVersion={cacheKey:string;sceneId:string;templateId:string;templateVersion:string;storyboardRevision:number;recommendationRevision?:number;previewSelectionKey?:string;motionPlanKey?:string;mp4:string;createdAt:string};

/** Review previews and persist separate select and approve actions. */
export function StoryboardReview() {
  const { projectId } = useParams<{ projectId: string }>();
  const [query] = useSearchParams();
  const [storyboard, setStoryboard] = useState<Storyboard | null>(null);
  const [previews,setPreviews]=useState<PreviewVersion[]>([]);
  const [history,setHistory]=useState<{key:string; cacheKey:string} | null>(null);
  const [previewChoice,setPreviewChoice]=useState<{key:string; mode:PreviewMode} | null>(null);
  const [planResult,setPlanResult]=useState<{key:string; data:MotionPlanResponse | null; error?:string} | null>(null);
  const [draftStatus,setDraftStatus]=useState<{key:string; dirty:boolean}|null>(null);
  const [planReload,setPlanReload]=useState(0);
  const [playable,setPlayable]=useState("");
  const actualVideo=useRef<HTMLVideoElement>(null);
  const [library, setLibrary] = useState<TemplateMeta[]>([]);
  const [showAllLibrary, setShowAllLibrary] = useState(false);
  const [libraryTarget,setLibraryTarget] = useState<{key:string;slotId:string}|null>(null);
  const [libraryReplacement,setLibraryReplacement] = useState<{key:string;slotId:string;template:MotionLibraryChoice}|null>(null);
  const librarySection=useRef<HTMLElement>(null);
  const previewSection=useRef<HTMLElement>(null);
  const [recs, setRecs] = useState<Recommendations | null>(null);
  const [approvals, setApprovals] = useState<Approvals | null>(null);
  const [loading, setLoading] = useState(true);
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>("");

  const load = useCallback(async () => {
    if (!projectId) return;
    try {
      const [sb, rc, ap, templates, previewData] = await Promise.all([
        api.getStoryboard(projectId),
        api.getRecommendations(projectId),
        api.getApprovals(projectId),
        api.getTemplates(),
        api.getPreviews(projectId),
      ]);
      setStoryboard(sb);
      const files=new Set<string>(previewData.previews.filter((file:{sizeBytes:number})=>file.sizeBytes>0).map((file:{file:string})=>file.file));
      setPreviews((previewData.manifest??[]).filter((item:PreviewVersion)=>files.has(item.mp4)).reverse());
      setLibrary(templates.templates);
      const available = new Set(templates.templates.map(t => t.templateId));
      setRecs({...rc, scenes:rc.scenes.map(r=>({...r,candidates:r.candidates.filter(c=>available.has(c.templateId))}))});
      setApprovals(ap);
      setError("");

    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  const currentScene = storyboard?.scenes.find((s) => s.sceneId === query.get("scene")) ?? storyboard?.scenes[0];
  const sceneId = currentScene?.sceneId;
  const storyboardRevision = storyboard?.projectRevision;
  const sceneKey = `${projectId}:${sceneId}:${storyboardRevision}`;
  const markDraftDirty=useCallback((dirty:boolean)=>setDraftStatus({key:sceneKey,dirty}),[sceneKey]);
  const hasUnsaved=draftStatus?.key===sceneKey&&draftStatus.dirty;
  useEffect(() => {
    if (!projectId || !sceneId) return;
    const request = new AbortController();
    api.getMotionPlan(projectId, sceneId, request.signal).then(data => {
      if (!request.signal.aborted) setPlanResult({key:sceneKey, data:data?.plan.storyboardRevision === storyboardRevision ? data : null});
    }).catch(() => {
      if (!request.signal.aborted) setPlanResult({key:sceneKey, data:null, error:"实时编排暂不可用，刷新页面后重试。"});
    });
    return () => request.abort();
  }, [projectId,sceneId,sceneKey,storyboardRevision,planReload]);

  if (loading) return <div className="p-8 text-ms-muted">加载中...</div>;
  if (error && !storyboard) return <div className="p-8 text-red-400">错误: {error}</div>;
  if (!storyboard) return <div className="p-8 text-ms-muted">无 storyboard</div>;

  const scenes = storyboard.scenes;
  const sceneRec = recs?.scenes.find((r) => r.sceneId === currentScene?.sceneId);
  const sceneApproval = approvals?.approvals.find((a) => a.sceneId === currentScene?.sceneId);

  const playableLibrary = library.filter(t => t.status === "APPROVED" && t.previewMp4 && t.previewExists);
  const shownLibrary = showAllLibrary ? playableLibrary : playableLibrary.slice(0, INITIAL_LIBRARY_COUNT);
  const recommended = sceneRec?.candidates ?? [];
  const manual = sceneApproval?.libraryCandidate;
  const visibleCandidates = manual && !recommended.some(c=>c.templateId===manual.templateId && c.templateVersion===manual.templateVersion) ? [...recommended,manual] : recommended;

  const historyVersions=previews.filter(item=>item.sceneId===currentScene?.sceneId);
  const canReview=sceneApproval?.approvalStatus==="SELECTED"||sceneApproval?.approvalStatus==="APPROVED";
  const planState=planResult?.key===sceneKey?planResult:null;
  const motionPlan=planState?.data;
  const latest=planState && !planState.error ? historyVersions.find(item=>
    (item.previewSelectionKey??"")===(sceneApproval?.previewSelectionKey??"") && item.storyboardRevision===storyboard.projectRevision &&
    (motionPlan ? Boolean(motionPlan.renderKey && item.motionPlanKey===motionPlan.renderKey) : canReview && !item.motionPlanKey &&
      (item.recommendationRevision??sceneApproval?.basedOnRecommendationRevision)===sceneApproval?.basedOnRecommendationRevision &&
      item.templateId===sceneApproval?.selectedTemplateId && item.templateVersion===sceneApproval?.selectedTemplateVersion)) : undefined;
  const targetIndex=libraryTarget?.key===sceneKey?motionPlan?.plan.slots.findIndex(slot=>slot.id===libraryTarget.slotId)??-1:-1;
  const targetSlot=targetIndex>=0?motionPlan?.plan.slots[targetIndex]:undefined;
  const previewMode=motionPlan?(previewChoice?.key===sceneKey?previewChoice.mode:"live"):"render";
  const currentRender=sceneApproval?.locked ? historyVersions.find(item=>item.cacheKey===sceneApproval.approvedPreviewKey) : latest;
  const historyOptions=historyVersions.filter(item=>item.cacheKey!==currentRender?.cacheKey);
  const historical=history?.key===sceneKey?historyOptions.find(item=>item.cacheKey===history.cacheKey):undefined;
  const activePreview=historical??currentRender;
  const ready=previewMode==="render"&&!hasUnsaved&&!historical&&(Boolean(motionPlan)||sceneApproval?.approvalStatus==="SELECTED")&&!!activePreview&&activePreview.cacheKey===latest?.cacheKey&&activePreview.cacheKey===playable;

  /** A saved edit invalidates the current render until the plan's new identity has been read. */
  const refreshMotionDraft=(draft:MotionPlanDraft)=>{
    if(motionPlan)setPlanResult({key:sceneKey,data:{...motionPlan,draft,renderKey:undefined}});
    setPlanReload(value=>value+1);
  };

  /** Refresh file metadata and the current plan identity after Codex submits a render. */
  const refreshRenders=()=>{
    void load();
    setPlanReload(value=>value+1);
  };

  /** Open the existing motion library with an explicit destination for a replacement. */
  const openLibrary=(slotId:string)=>{
    setLibraryTarget({key:sceneKey,slotId});
    librarySection.current?.scrollIntoView({block:"start"});
    librarySection.current?.focus({preventScroll:true});
  };

  /** Apply a choice to the intended timed slot; scenes without a plan keep whole-scene selection. */
  const chooseLibraryTemplate=(template:TemplateMeta)=>{
    const choice={templateId:template.templateId,templateVersion:template.version};
    if (sceneApproval?.locked || !planState || planState.error) return;
    if (motionPlan){
      if(!targetSlot)return;
      librarySection.current?.querySelectorAll("video").forEach(video=>video.pause());
      setLibraryReplacement({key:sceneKey,slotId:targetSlot.id,template:choice});
      setPreviewChoice({key:sceneKey,mode:"live"});
      previewSection.current?.scrollIntoView({block:"start"});
      previewSection.current?.focus({preventScroll:true});
    } else {
      void doSelect(choice);
    }
  };

  /** Add the viewed render version and scene-relative time to the video feedback draft. */
  const markRenderTime=()=>{
    if(!sceneId||!actualVideo.current||!activePreview)return;
    const tag=`[${actualVideo.current.currentTime.toFixed(2)} 秒 · ${activePreview.cacheKey}] `;
    setNotesDraft(drafts=>({...drafts,[sceneId]:`${drafts[sceneId]??sceneApproval?.modificationNotes??""}\n${tag}`.trimStart()}));
  };

  /** Persist the choice for the active scene; it stays pending approval. */
  const doSelect = async (c: Pick<Candidate, "templateId" | "templateVersion">) => {
    if (!projectId || !currentScene || !recs) return;
    try {
      const ap = await api.select({
        projectId,
        sceneId: currentScene.sceneId,
        templateId: c.templateId,
        templateVersion: c.templateVersion,
        basedOnRecommendationRevision: recs.recommendationRevision,
      });
      setApprovals(ap);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const doApprove = async () => {
    if (!projectId || !currentScene || !ready || !activePreview) return;
    try {
      const ap = await api.approve(projectId, currentScene.sceneId, activePreview.cacheKey);
      setApprovals(ap);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const doRevoke = async () => {
    if (!projectId || !currentScene) return;
    try {
      const ap = await api.revoke(projectId, currentScene.sceneId);
      setApprovals(ap);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const doReselect = async () => {
    if (!projectId || !currentScene) return;
    const notes = notesDraft[currentScene.sceneId] ?? sceneApproval?.modificationNotes ?? "";
    try {
      const ap = await api.reselect(projectId, currentScene.sceneId, notes);
      setApprovals(ap);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const doNoMotion = async () => {
    if (!projectId || !currentScene) return;
    try {
      const ap = await api.noMotion(projectId, currentScene.sceneId);
      setApprovals(ap);
    } catch (e: any) {
      setError(e.message);
    }
  };

  const saveNotes = async () => {
    if (!projectId || !currentScene) return;
    const notes = notesDraft[currentScene.sceneId] ?? "";
    try {
      const ap = await api.setNotes(projectId, currentScene.sceneId, notes);
      setApprovals(ap);
    } catch (e: any) {
      setError(e.message);
    }
  };

  // Count current storyboard scenes, including those without an approval record.
  const currentApprovals = scenes.map(scene => approvals?.approvals.find(a=>a.sceneId===scene.sceneId));
  const stats = {
    total: scenes.length,
    approved: currentApprovals.filter(a=>a?.approvalStatus==="APPROVED" && a.locked).length,
    noMotion: currentApprovals.filter(a=>a?.approvalStatus==="NO_MOTION" && a.locked).length,
    selected: currentApprovals.filter(a=>a?.approvalStatus==="SELECTED").length,
    pending: currentApprovals.filter(a=>!a || a.approvalStatus==="PENDING").length,
    reselect: currentApprovals.filter(a=>a?.approvalStatus==="RECOMMEND_AGAIN").length,
  };
  const allConfirmed = stats.approved + stats.noMotion === stats.total && stats.total > 0;

  return (
    <div className="flex flex-col h-full">
      {/* 顶部栏 */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-ms-border bg-ms-panel">
        <div className="flex items-center gap-4">
          <Link to="/projects" className="text-ms-muted hover:text-white text-sm">← 返回</Link>
          <h1 className="text-lg font-semibold">{projectId}</h1>
          <Link className="text-xs text-ms-accent" to={`/editor/${projectId}${sceneId?`?scene=${encodeURIComponent(sceneId)}`:""}`}>分镜编辑 ↗</Link>
          <Link className="text-xs text-ms-accent" to={`/outputs/${projectId}`}>成片审看 ↗</Link>
          <span className="text-xs text-ms-muted">SB rev {storyboard.projectRevision}</span>
          {recs && <span className="text-xs text-ms-muted">REC rev {recs.recommendationRevision}</span>}
        </div>
        <div className="flex items-center gap-4 text-sm">
          <Badge label="已确认" value={stats.approved} color="green" />
          <Badge label="无需动效" value={stats.noMotion} color="gray" />
          <Badge label="已选中" value={stats.selected} color="blue" />
          <Badge label="待处理" value={stats.pending} color="yellow" />
          <Badge label="重选" value={stats.reselect} color="red" />
          {allConfirmed && <span className="text-green-400 text-xs px-2 py-1 rounded bg-green-500/20">✓ 已确认，回到 AI 继续制作</span>}
        </div>
      </div>

      {error && (
        <div className="px-6 py-2 bg-red-500/10 text-red-400 text-sm flex justify-between">
          <span>{error}</span>
          <button onClick={() => setError("")}>×</button>
        </div>
      )}

      <div className="review-handoff-hint">选择与确认会即时保存；填写意见后请点击“保存意见”。审核完成后，回到 Codex 或其他 AI 对话说“读取审核结果，继续制作”。</div>
      {/* 三栏布局 */}
      <div className="flex flex-1 overflow-hidden">
        {/* 左栏：分镜列表 */}
        <div className="w-72 shrink-0 border-r border-ms-border overflow-y-auto bg-ms-panel/30">
          <div className="px-3 py-2 text-xs text-ms-muted uppercase border-b border-ms-border">分镜列表 ({scenes.length})</div>
          {scenes.map((scene) => {
            const ap = approvals?.approvals.find((a) => a.sceneId === scene.sceneId);
            const status = ap?.approvalStatus ?? "PENDING";
            const sceneQuery = new URLSearchParams(query);
            sceneQuery.set("scene", scene.sceneId);
            return (
              <Link
                key={scene.sceneId}
                to={{ search: `?${sceneQuery}` }}
                aria-current={currentScene?.sceneId === scene.sceneId ? "true" : undefined}
                className={`block px-3 py-3 border-b border-ms-border/50 cursor-pointer transition-colors ${
                  currentScene?.sceneId === scene.sceneId ? "bg-ms-accent/10 border-l-2 border-l-ms-accent" : "hover:bg-ms-border/30"
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-semibold">{scene.sceneId}</span>
                  <StatusBadge status={status} />
                </div>
                <div className="text-xs text-ms-muted mb-1">
                  {(scene.startMs / 1000).toFixed(1)}s - {(scene.endMs / 1000).toFixed(1)}s
                </div>
                <div className="text-xs text-gray-300 line-clamp-2">{scene.narration}</div>
                {ap?.selectedTemplateId && !(scene.sceneId===sceneId&&motionPlan) && (
                  <div className="text-xs text-ms-accent mt-1">→ {ap.selectedTemplateId}</div>
                )}
              </Link>
            );
          })}
        </div>

        {/* 中栏：候选动效 */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="mb-4">
            <h2 className="text-lg font-semibold">{currentScene?.sceneId} 分镜审核</h2>
            <p className="text-sm text-ms-muted mt-1">
              <span className="text-gray-300">口播：</span>{currentScene?.narration}
            </p>
            <p className="text-xs text-ms-muted mt-1">
              <span className="text-gray-400">视觉意图：</span>{currentScene?.visualIntent}
            </p>
          </div>

          {projectId && currentScene && <NarrationAlignmentPanel key={projectId} projectId={projectId} sceneId={currentScene.sceneId} revision={storyboard.projectRevision}/>}
          {projectId && currentScene && <section ref={previewSection} tabIndex={-1} className="mb-4 rounded-xl border border-ms-border bg-ms-panel p-4" aria-label="分镜预览">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">分镜预览</h3>
              {motionPlan&&<div className="flex gap-1 rounded-lg border border-ms-border p-1" aria-label="预览方式">
                {([['live','实时编排'],['render','正式渲染']] as const).map(([mode,label])=><button key={mode} type="button" aria-pressed={previewMode===mode}
                  onClick={()=>setPreviewChoice({key:sceneKey,mode})}
                  className={`rounded-md px-3 py-1 text-sm ${previewMode===mode?'bg-ms-accent/20 text-ms-accent':'text-ms-muted hover:text-white'}`}>{label}</button>)}
              </div>}
            </div>
            {planState?.error&&<p role="alert" className="mt-2 text-xs text-ms-muted">{planState.error}</p>}
            {motionPlan&&<Suspense fallback={previewMode==='live'?<p className="mt-2 text-sm text-ms-muted">正在加载实时预览…</p>:null}>
              <SceneMotionPlan key={`${sceneKey}:${motionPlan.plan.planRevision}`} projectId={projectId} sceneId={currentScene.sceneId} locked={!!sceneApproval?.locked} data={motionPlan} visible={previewMode==='live'} templates={library} replacement={libraryReplacement?.key===sceneKey?libraryReplacement:undefined} onOpenLibrary={openLibrary} onSaved={refreshMotionDraft} onDraftDirty={markDraftDirty}/>
            </Suspense>}
            {previewMode==='render'&&<div className="mt-3" aria-label="正式渲染预览">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-ms-muted">{hasUnsaved?"实时编排还有未保存的更改，请先回去保存。":"看 Codex 提交的 MP4，确认通过后锁定分镜。"}</p>
                <button type="button" onClick={refreshRenders} className="shrink-0 text-xs text-ms-accent">刷新渲染结果</button>
              </div>
              {activePreview?<>
                <video ref={actualVideo} key={activePreview.cacheKey} controls preload="metadata" className="mx-auto mt-2 w-full max-w-[600px] rounded-lg bg-black" src={mediaUrl(`projects/${projectId}/previews/${activePreview.mp4}`)} onLoadedData={()=>setPlayable(activePreview.cacheKey)} onError={()=>setPlayable("")}/>
                {historical&&<p className="mt-1 text-xs text-ms-muted">当前查看历史版本，仅供对照，不能确认分镜。</p>}
                <button type="button" onClick={markRenderTime} className="mt-2 text-xs text-ms-accent">把播放时间和版本填入视频修改意见</button>
              </>:<p className="mt-3 text-sm">当前分镜还没有正式渲染。确定方案后，回 Codex 继续制作，提交后在这里刷新。</p>}
              {historyOptions.length>0&&<details key={sceneKey} className="mt-3 border-t border-ms-border pt-2 text-sm">
                <summary className="cursor-pointer text-ms-muted">历史渲染（仅供对照）</summary>
                <label className="mt-2 flex flex-wrap items-center gap-2 text-xs">查看版本
                  <select className="rounded border border-ms-border bg-ms-panel px-2 py-1" value={historical?.cacheKey??""} onChange={e=>setHistory({key:sceneKey,cacheKey:e.target.value})}>
                    <option value="">回到当前版本</option>{historyOptions.map(item=><option key={item.cacheKey} value={item.cacheKey}>{item.createdAt||item.cacheKey} · {item.cacheKey.slice(0,8)}</option>)}
                  </select>
                </label>
              </details>}
            </div>}
          </section>}
          {projectId && currentScene && <SceneCreativeBrief key={sceneKey} projectId={projectId} sceneId={currentScene.sceneId} storyboardRevision={storyboard.projectRevision}/>}
          {planState && !motionPlan && !planState.error && <>
            <h3 className="mb-3 font-semibold">推荐动效</h3>
            {visibleCandidates.length === 0 && (
              <div className="text-center py-12 text-ms-muted">
                <p>该分镜暂无候选推荐。</p>
                <p className="text-xs mt-2">Codex 需通过 Skill 调用 <code className="text-ms-accent">publish-recommendations</code> 写入候选。</p>
              </div>
            )}

            <div className="candidate-matrix">
              {visibleCandidates.map((c, idx) => {
                const isSelected = canReview && sceneApproval?.selectedTemplateId === c.templateId && sceneApproval.selectedTemplateVersion === c.templateVersion;
                const isApproved = sceneApproval?.approvalStatus === "APPROVED" && isSelected;
                const mp4Url = mediaUrl(c.previewPath);
                const posterUrl = c.posterPath ? mediaUrl(c.posterPath) : "";
                return (
                  <div
                    key={`${c.templateId}-${idx}`}
                    className={`bg-ms-panel border rounded-xl overflow-hidden video-card ${
                      isSelected ? "border-ms-accent border-2" : "border-ms-border"
                    }`}
                  >
                    <div className="candidate-card-layout">
                      {/* 视频预览 */}
                      <div className="candidate-card-preview bg-black">
                        <VideoPlayer src={mp4Url} poster={posterUrl} />
                      </div>
                      {/* 信息 */}
                      <div className="flex-1 p-4">
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <div className="font-semibold text-base">{c.templateId}</div>
                            <div className="text-xs text-ms-muted">v{c.templateVersion} · 兼容性: {c.compatibility}</div>
                          </div>
                          {isSelected && (
                            <span className="text-xs px-2 py-1 rounded bg-ms-accent/20 text-ms-accent">
                              {isApproved ? "已确认" : "已选中"}
                            </span>
                          )}
                        </div>
                        <div className="text-sm text-gray-300 mb-2">{c.recommendationReason}</div>
                        <div className="flex flex-wrap gap-1 mb-3">
                          {c.requiredAssets.map((a) => (
                            <span key={a} className="text-xs px-1.5 py-0.5 rounded bg-ms-border text-ms-muted">{a}</span>
                          ))}
                        </div>
                        <div className="text-xs text-ms-muted">
                          {c === manual ? "手动选择" : `推荐得分 ${(c.score * 100).toFixed(0)}`}
                        </div>
                        {/* 选择按钮 */}
                        <div className="mt-3 flex gap-2">
                          <button
                            onClick={() => doSelect(c)}
                            disabled={sceneApproval?.locked}
                            className={`text-sm px-4 py-1.5 rounded-lg transition-colors ${
                              isSelected
                                ? "bg-ms-accent text-black"
                                : "bg-ms-border text-gray-300 hover:bg-ms-accent/30"
                            } disabled:opacity-40 disabled:cursor-not-allowed`}
                          >
                            {isSelected ? "✓ 已选中" : "选择"}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>}

          <section ref={librarySection} tabIndex={-1} className="mt-6 border-t border-ms-border pt-4" aria-labelledby="review-library-heading">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 id="review-library-heading" className="font-semibold">从全库选动效</h3>
                <p className="mt-1 text-xs text-ms-muted">共 {playableLibrary.length} 个视频，可播放预览后选用。</p>
              </div>
              {playableLibrary.length > INITIAL_LIBRARY_COUNT && (
                <button type="button" aria-expanded={showAllLibrary} aria-controls="review-library-cards" className="rounded-lg bg-ms-border px-3 py-1.5 text-xs hover:bg-ms-accent/30" onClick={() => setShowAllLibrary(!showAllLibrary)}>
                  {showAllLibrary ? "收起其余模板" : `显示全部 ${playableLibrary.length} 个`}
                </button>
              )}
            </div>
            {motionPlan && <div className="mb-3 rounded-lg border border-ms-border p-3 text-sm">
              <label className="flex flex-wrap items-center gap-2">替换口播段
                <select className="min-w-0 max-w-full rounded border border-ms-border bg-ms-panel px-2 py-1" value={targetSlot?.id??""} disabled={!!sceneApproval?.locked}
                  onChange={e=>setLibraryTarget({key:sceneKey,slotId:e.target.value})}>
                  <option value="">选择要替换的口播段</option>
                  {motionPlan.plan.slots.map((slot,index)=><option key={slot.id} value={slot.id}>第 {index+1} 段 · {slot.anchor}</option>)}
                </select>
              </label>
              <p className="mt-1 text-xs text-ms-muted">{targetSlot ? `当前只替换第 ${targetIndex+1} 段；选用后返回预览，满意再保存草稿。` : "先指定时间段，再选库里的动效。两段可以各选各的。"}</p>
            </div>}
            <div id="review-library-cards" className="candidate-matrix">
              {shownLibrary.map(t => {
                const isSelected = !motionPlan && canReview && sceneApproval?.selectedTemplateId === t.templateId && sceneApproval.selectedTemplateVersion === t.version;
                return (
                  <article key={`${t.templateId}:${t.version}`} className={`bg-ms-panel border overflow-hidden video-card ${isSelected ? "border-ms-accent border-2" : "border-ms-border"}`}>
                    <div className="candidate-card-preview bg-black">
                      <video
                        aria-label={`${t.name}预览`}
                        controls
                        playsInline
                        preload="none"
                        className="h-full w-full object-contain"
                        src={mediaUrl((t.previewMp4 ?? "").replace(/\\/g, "/"))}
                        poster={t.posterJpg ? mediaUrl(`library/motions/${t.templateId}/${t.posterJpg}`) : undefined}
                      />
                    </div>
                    <div className="p-4">
                      <h4 className="font-semibold">{t.name}</h4>
                      <p className="mt-1 text-xs text-ms-muted">{t.templateId} · v{t.version}</p>
                      <button
                        type="button"
                        aria-label={motionPlan && targetSlot ? `用到第 ${targetIndex+1} 段：${t.name}` : isSelected ? `${t.name}已选用` : `选用${t.name}`}
                        disabled={!currentScene || !planState || !!planState.error || sceneApproval?.locked || isSelected || (motionPlan ? !targetSlot : !recs)}
                        onClick={() => chooseLibraryTemplate(t)}
                        className={`mt-3 rounded-lg px-4 py-1.5 text-sm transition-colors disabled:cursor-not-allowed ${isSelected ? "bg-ms-accent text-black" : "bg-ms-border text-gray-300 hover:bg-ms-accent/30 disabled:opacity-40"}`}
                      >
                        {motionPlan ? (targetSlot ? `用到第 ${targetIndex+1} 段` : "先指定时间段") : isSelected ? (sceneApproval?.approvalStatus === "APPROVED" ? "✓ 已确认" : "✓ 已选用") : "选用"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
            {playableLibrary.length === 0 && <p className="py-4 text-sm text-ms-muted">全库暂无可播放的预览。</p>}
          </section>
        </div>

        {/* 右栏：审核面板 */}
        <div className="w-80 shrink-0 border-l border-ms-border overflow-y-auto bg-ms-panel/30 p-4">
          <h3 className="font-semibold mb-3">审核面板</h3>
          {currentScene && (
            <>
            <ApprovalPanel
              sceneId={currentScene.sceneId}
              approval={sceneApproval}
              recRev={recs?.recommendationRevision ?? 0}
              previewReady={ready}
              hasCurrentRender={!!currentRender}
              timed={Boolean(motionPlan)}
              onApprove={doApprove}
              onRevoke={doRevoke}
              onReselect={doReselect}
              onNoMotion={doNoMotion}
              onSaveNotes={saveNotes}
              notesDraft={notesDraft}
              setNotesDraft={setNotesDraft}
            />
            {projectId && (
              <Link to={`/assets?project=${encodeURIComponent(projectId)}`} className="mt-4 flex items-center justify-between border-t border-ms-border pt-3 text-sm font-medium text-ms-accent hover:underline">
                素材文件夹 <span aria-hidden="true">↗</span>
              </Link>
            )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Render scene review information. */
function ApprovalPanel({
  sceneId,
  approval,
  recRev,
  previewReady,
  hasCurrentRender,
  timed,
  onApprove,
  onRevoke,
  onReselect,
  onNoMotion,
  onSaveNotes,
  notesDraft,
  setNotesDraft,
}: {
  sceneId: string;
  approval?: SceneApproval;
  recRev: number;
  previewReady: boolean;
  hasCurrentRender: boolean;
  timed: boolean;
  onApprove: () => void;
  onRevoke: () => void;
  onReselect: () => void;
  onNoMotion: () => void;
  onSaveNotes: () => void;
  notesDraft: Record<string, string>;
  setNotesDraft: (v: Record<string, string>) => void;
}) {
  const status = approval?.approvalStatus ?? "PENDING";
  const selected = approval?.selectedTemplateId ?? "";
  const locked = approval?.locked ?? false;

  return (
    <div className="space-y-4">
      {/* 当前状态 */}
      <div className="bg-ms-panel border border-ms-border rounded-lg p-3">
        <div className="text-xs text-ms-muted mb-1">当前状态</div>
        <StatusBadge status={status} large />
        {timed && <p className="mt-2 text-xs text-ms-muted">按口播时间分段编排</p>}
        {selected && !timed && (
          <div className="mt-2 text-sm">
            <div className="text-xs text-ms-muted">选中模板</div>
            <div className="text-ms-accent">{selected}</div>
            <div className="text-xs text-ms-muted">v{approval?.selectedTemplateVersion}</div>
          </div>
        )}
        {locked && <div className="mt-2 text-xs text-yellow-400">⚠ 已锁定（确认后不可静默替换）</div>}
      </div>

      {/* 操作按钮 */}
      <div className="space-y-2">
        <div className="text-xs text-ms-muted">定方案 → Codex 渲染 → 确认分镜</div>
        {(selected||timed)&&!locked&&<p className="text-xs text-ms-muted">{previewReady?"请看完当前的正式渲染再确认。":hasCurrentRender?"打开正式渲染，播放当前版本后即可确认。":"已选动效，等待 Codex 提交正式渲染。"}</p>}
        <button
          onClick={onApprove}
          disabled={(!selected&&!timed) || !previewReady || locked}
          className="w-full text-sm px-3 py-2 rounded-lg bg-green-600 text-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-green-500"
        >
          {locked ? "✓ 已确认" : "确认此分镜（锁定）"}
        </button>
        <button
          onClick={onRevoke}
          disabled={!locked}
          className="w-full text-sm px-3 py-2 rounded-lg bg-ms-border text-gray-300 disabled:opacity-40 hover:bg-ms-border/70"
        >
          撤销确认
        </button>
        {!timed && <button
          onClick={onNoMotion}
          disabled={locked && status === "NO_MOTION"}
          className="w-full text-sm px-3 py-2 rounded-lg bg-ms-border text-gray-300 disabled:opacity-40 hover:bg-ms-border/70"
        >
          无需动效
        </button>}
        <button
          onClick={onReselect}
          className="w-full text-sm px-3 py-2 rounded-lg bg-ms-accent2/20 text-ms-accent2 hover:bg-ms-accent2/30"
        >
          要求重新推荐
        </button>
      </div>

      {/* 修改意见 */}
      <div>
        <div className="text-xs text-ms-muted mb-2">视频修改意见</div>
        <textarea
          value={notesDraft[sceneId] ?? approval?.modificationNotes ?? ""}
          onChange={(e) => setNotesDraft({ ...notesDraft, [sceneId]: e.target.value })}
          placeholder="输入对该分镜的修改意见..."
          className="w-full text-sm bg-ms-panel border border-ms-border rounded-lg p-2 h-24 resize-none focus:border-ms-accent outline-none"
        />
        <button
          onClick={onSaveNotes}
          className="mt-1 text-xs px-3 py-1 rounded bg-ms-border text-gray-300 hover:bg-ms-accent/30"
        >
          保存意见
        </button>
      </div>

      {/* 元信息 */}
      {approval && (
        <div className="text-xs text-ms-muted border-t border-ms-border pt-3">
          <div>basedOn rev: {approval.basedOnRecommendationRevision}</div>
          {approval.approvedAt && <div>确认时间: {new Date(approval.approvedAt).toLocaleString("zh-CN")}</div>}
        </div>
      )}
    </div>
  );
}

/** Render scene review information. */
function StatusBadge({ status, large }: { status: string; large?: boolean }) {
  const map: Record<string, { color: string; label: string }> = {
    PENDING: { color: "bg-yellow-500/20 text-yellow-400", label: "待处理" },
    SELECTED: { color: "bg-blue-500/20 text-blue-400", label: "已选动效 · 待确认" },
    APPROVED: { color: "bg-green-500/20 text-green-400", label: "已确认" },
    RECOMMEND_AGAIN: { color: "bg-red-500/20 text-red-400", label: "重选" },
    NO_MOTION: { color: "bg-gray-500/20 text-gray-400", label: "无动效" },
  };
  const m = map[status] ?? map.PENDING;
  return (
    <span className={`${large ? "text-sm px-3 py-1" : "text-xs px-1.5 py-0.5"} rounded ${m.color}`}>
      {m.label}
    </span>
  );
}

/** Render scene review information. */
function Badge({ label, value, color }: { label: string; value: number; color: string }) {
  const colors: Record<string, string> = {
    green: "text-green-400",
    blue: "text-blue-400",
    yellow: "text-yellow-400",
    red: "text-red-400",
    gray: "text-gray-400",
  };
  return (
    <span className="text-xs">
      <span className="text-ms-muted">{label} </span>
      <span className={`font-semibold ${colors[color]}`}>{value}</span>
    </span>
  );
}



