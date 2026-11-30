/** Author: Codex | Created: 2026-11-28 11:29:20 +08:00 | Modified: 2026-11-28 12:16:00 +08:00 | Review each version of a scene design. */
import { useEffect, useId, useState } from "react";
import { api, mediaUrl, type DesignDecision, type DesignReviewResponse } from "../api";

const STATUS = {PENDING:"待评审", NEEDS_CHANGES:"待修改", DESIGN_APPROVED:"设计已通过"};

/** Show the current storyboard's design and persist feedback for the version on screen. */
export function SceneCreativeBrief({projectId, sceneId, storyboardRevision}: {projectId:string; sceneId:string; storyboardRevision:number}) {
  const [data, setData] = useState<DesignReviewResponse | null>(null);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const notesId = useId();

  useEffect(() => {
    const request = new AbortController();
    api.getDesignReview(projectId, sceneId, request.signal)
      .then(result => {
        if (request.signal.aborted || !result) return;
        if (result.brief.storyboardRevision !== storyboardRevision) throw new Error("分镜已更新，请刷新后查看设计提案。");
        setData(result);
        setNotes(result.review.notes);
      })
      .catch((e: Error) => { if (!request.signal.aborted) setError(e.message); });
    return () => request.abort();
  }, [projectId, sceneId, storyboardRevision]);

  /** Save design feedback only; the formal preview must still be reviewed separately. */
  const submit = async (status: DesignDecision) => {
    if (!data || saving || (status === "NEEDS_CHANGES" && !notes.trim())) return;
    const {review} = data;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const saved = await api.saveDesignReview(projectId, sceneId, {storyboardRevision, designVersion:review.designVersion, revision:review.revision, status, notes});
      setData({...data, review:saved});
      setNotes(saved.notes);
      setMessage(status === "NEEDS_CHANGES" ? "修改意见已保存。" : "已通过此版设计。正式渲染后仍需确认视频。");
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存失败，请重试。");
    } finally { setSaving(false); }
  };

  if (!data) return error ? <p role="alert" className="mb-4 text-sm text-red-400">{error}</p> : null;
  const {brief, review} = data;
  const visual = mediaUrl(`projects/${encodeURIComponent(projectId)}/creative-briefs/${brief.visualFile}`);
  return <section className="mb-5 overflow-hidden rounded-xl border border-ms-border bg-ms-panel p-4" aria-label="分镜设计提案">
    <p className="text-xs text-ms-muted">设计提案 v{brief.version} · {STATUS[review.status]}</p>
    <h3 className="mt-1 text-lg font-semibold">{brief.title}</h3>
    <p className="mb-3 mt-1 text-sm">{brief.pitch}</p>
    <a href={visual} target="_blank" rel="noreferrer" className="block" aria-label="打开大图查看结构提案">
      <img className="w-full rounded-lg" src={visual} alt={`${brief.title}：设计提案图`}/>
    </a>
    <p className="mt-2 text-xs text-ms-muted">{brief.timingNote} · 点图可放大</p>
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer font-semibold">五层设计与口播落点</summary>
      <dl className="mt-2 space-y-2">{brief.layers.map(layer=><div key={layer.label} className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-2"><dt className="font-semibold">{layer.label}</dt><dd>{layer.text}</dd></div>)}</dl>
      <ul className="mt-3 space-y-1 text-xs text-ms-muted">{brief.anchors.map(anchor=><li key={`${anchor.time}:${anchor.word}`}>{anchor.time} · {anchor.word}：{anchor.action}</li>)}</ul>
    </details>
    <div className="mt-4 border-t border-ms-border pt-3">
      <label htmlFor={notesId} className="text-sm font-semibold">本版设计修改意见</label>
      <p id={`${notesId}-help`} className="mb-2 mt-1 text-xs text-ms-muted">这里评审构图、配色、动作和口播落点；通过后，Codex 可以按此版制作。</p>
      <textarea id={notesId} aria-describedby={`${notesId}-help`} value={notes} onChange={e=>{setNotes(e.target.value);setMessage("");}} maxLength={4000} disabled={saving} rows={3}
        className="w-full rounded-lg border border-ms-border bg-transparent p-2 text-sm outline-none focus:border-ms-accent"
        placeholder="例如：运动 · 说到“上线”时再让工单进入流程；人物保持原大小。"/>
      <div className="mt-2 flex flex-wrap gap-2">
        <button type="button" disabled={saving || !notes.trim() || (review.status === "NEEDS_CHANGES" && notes.trim() === review.notes)} onClick={()=>submit("NEEDS_CHANGES")} className="rounded-lg bg-ms-accent px-3 py-1.5 text-sm text-black disabled:opacity-40">提交修改意见</button>
        <button type="button" disabled={saving || (review.status === "DESIGN_APPROVED" && notes.trim() === review.notes)} onClick={()=>submit("DESIGN_APPROVED")} className="rounded-lg border border-ms-border px-3 py-1.5 text-sm disabled:opacity-40">通过此版设计</button>
      </div>
      {message && <p role="status" className="mt-2 text-sm text-ms-muted">{message}</p>}
      {review.status === "NEEDS_CHANGES" && <p className="mt-2 text-xs text-ms-muted">回到 Codex，说「读取 {sceneId} 的设计意见并修改」。</p>}
      {error && <p role="alert" className="mt-2 text-sm text-red-400">{error}</p>}
    </div>
  </section>;
}
