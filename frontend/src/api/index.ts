/** Author: Codex | Modified: 2026-11-28 13:04:50 +08:00 | APIs for scene assets, motion plans and design review. */
/** API 客户端：封装所有后端调用。 */

import type {
  Catalog,
  TemplateMeta,
  StyleSpec,
  Storyboard,
  Recommendations,
  Approvals,
  ProjectStatus,
  AssetRecord,
} from "../types";

import type { MotionSlot, MotionVariantId, SlotLayout } from "../../../remotion/src/components/MotionPlanPreview";

import type {SoundCue} from "../../../remotion/src/motion/soundEffects";

export type MotionLibraryChoice = {templateId:string; templateVersion:string};
export type MotionPlanDraft = {planRevision:number; storyboardRevision:number; revision:number; choices:Record<string,MotionVariantId>; libraryChoices?:Record<string,MotionLibraryChoice>; slotLayouts?:Record<string,SlotLayout>; soundCues?:SoundCue[]};
export type MotionPlanResponse = {plan:{planRevision:number; storyboardRevision:number; sourcePath:string; sourceStartFrame:number; durationFrames:number; fps:number; timingNote:string; slots:MotionSlot[]}; draft:MotionPlanDraft; adaptedClips?:Record<string,MotionLibraryChoice & {sourcePath:string;durationFrames:number}>; renderKey?:string};
export type CreativeBrief = {storyboardRevision:number; version:string; title:string; pitch:string; layers:{label:string;text:string}[]; anchors:{time:string;word:string;action:string}[]; timingNote:string; visualFile:string};
export type DesignDecision = "NEEDS_CHANGES" | "DESIGN_APPROVED";
export type DesignReview = {storyboardRevision:number; designVersion:string; revision:number; status:"PENDING" | DesignDecision; notes:string; updatedAt:string};
export type DesignReviewResponse = {brief:CreativeBrief; review:DesignReview};
const BASE = "";

/** Address one scene plan without assuming all storyboard scenes have one. */
function motionPlanUrl(projectId: string, sceneId: string) {
  return `${BASE}/api/projects/${encodeURIComponent(projectId)}/scenes/${encodeURIComponent(sceneId)}/motion-plan`;
}

/** Address feedback for a particular scene proposal. */
function designReviewUrl(projectId: string, sceneId: string) {
  return `${BASE}/api/projects/${encodeURIComponent(projectId)}/scenes/${encodeURIComponent(sceneId)}/design-review`;
}

/** Read a review response and expose a human-readable failure, including version conflicts. */
async function designJson<T>(res: Response): Promise<T> {
  if (res.ok) return res.json();
  const body = await res.json().catch(() => null);
  throw new Error(typeof body?.detail === "string" ? body.detail : "设计评审操作失败，请刷新后重试。");
}

async function json<T>(resOrPromise: Response | Promise<Response>): Promise<T> {
  const res = await resOrPromise;
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`${res.status}: ${txt}`);
  }
  return res.json();
}

export const api = {
  // library
  getCatalog: () => json<Catalog>(fetch(`${BASE}/api/library/catalog`)),
  getTemplates: () =>
    json<{ count: number; templates: TemplateMeta[] }>(fetch(`${BASE}/api/library/templates`)),
  getTemplate: (id: string) =>
    json<TemplateMeta>(fetch(`${BASE}/api/library/templates/${id}`)),
  getStyles: () =>
    json<{ count: number; styles: StyleSpec[] }>(fetch(`${BASE}/api/library/styles`)),
  getStyle: (id: string) => json<StyleSpec>(fetch(`${BASE}/api/library/styles/${id}`)),
  getSummary: () => json<any>(fetch(`${BASE}/api/library/summary`)),

  /** Read an authored plan; absent plans are normal on legacy scenes. */
  async getMotionPlan(projectId: string, sceneId: string, signal?: AbortSignal) {
    const res = await fetch(motionPlanUrl(projectId,sceneId), {signal, cache:"no-store"});
    return res.status === 404 ? null : json<MotionPlanResponse>(res);
  },
  /** Save replacements against the exact draft revision the user reviewed. */
  saveMotionPlan(projectId: string, sceneId: string, draft: MotionPlanDraft) {
    return json<MotionPlanDraft>(fetch(motionPlanUrl(projectId,sceneId), {method:"PUT", headers:{"Content-Type":"application/json"}, body:JSON.stringify(draft)}));
  },

  /** Load the submitted design and the feedback attached to that exact version. */
  async getDesignReview(projectId: string, sceneId: string, signal?: AbortSignal) {
    const res = await fetch(designReviewUrl(projectId, sceneId), {signal, cache:"no-store"});
    return res.status === 404 ? null : designJson<DesignReviewResponse>(res);
  },
  /** Save the user's verdict and notes with optimistic version checking. */
  async saveDesignReview(projectId: string, sceneId: string, change: Omit<DesignReview, "status" | "updatedAt"> & {status:DesignDecision}) {
    const res = await fetch(designReviewUrl(projectId, sceneId), {method:"PUT", headers:{"Content-Type":"application/json"}, body:JSON.stringify(change)});
    return designJson<DesignReview>(res);
  },

  // projects
  listProjects: () =>
    json<{ count: number; projects: ProjectStatus[] }>(fetch(`${BASE}/api/projects`)),
  getProject: (id: string) => json<ProjectStatus>(fetch(`${BASE}/api/projects/${id}`)),
  getStoryboard: (id: string) =>
    json<Storyboard>(fetch(`${BASE}/api/projects/${id}/storyboard`)),
  getRecommendations: (id: string) =>
    json<Recommendations>(fetch(`${BASE}/api/projects/${id}/recommendations`)),
  getApprovals: (id: string) =>
    json<Approvals>(fetch(`${BASE}/api/projects/${id}/approvals`)),
  getStatus: (id: string) =>
    json<ProjectStatus>(fetch(`${BASE}/api/projects/${id}/status`)),
  validate: (id: string) =>
    json<any>(fetch(`${BASE}/api/projects/${id}/validate`)),
  getPreviews: (id: string) =>
    json<any>(fetch(`${BASE}/api/projects/${id}/previews`)),

  bindAsset: (projectId: string, sceneId: string, assetId: string, scope: string, expectedRevision: number) => json<Storyboard>(fetch(`/api/projects/${encodeURIComponent(projectId)}/scenes/${encodeURIComponent(sceneId)}/asset`, {method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({assetId,scope,expectedRevision})})),

  getNarrationAlignment: (id:string) => json<import("../types").NarrationAlignment|null>(fetch(`/api/projects/${encodeURIComponent(id)}/narration-alignment`)),
  alignNarration: (id:string, assetId:string, scope:string, storyboardRevision:number) => json<import("../types").NarrationAlignment>(fetch(`/api/projects/${encodeURIComponent(id)}/narration-alignment`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({assetId,scope,storyboardRevision})})),
  getReviewBrief: (projectId:string) => json<any>(fetch(`/api/projects/${encodeURIComponent(projectId)}/review-brief`)),
  getOutputs: (projectId:string) => json<{outputs:{file:string;path:string;sizeBytes:number;notes:string}[]}>(fetch(`/api/projects/${encodeURIComponent(projectId)}/outputs`)),
  saveOutputReview: (projectId:string,file:string,notes:string) => json<any>(fetch(`/api/projects/${encodeURIComponent(projectId)}/output-review`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({file,notes})})),
  getSceneEdits: (id:string)=>json<any>(fetch(`/api/projects/${encodeURIComponent(id)}/scene-edits`)),
  saveSceneEdit: (id:string,scene:string,edit:any,expectedRevision:number)=>json<any>(fetch(`/api/projects/${encodeURIComponent(id)}/scenes/${encodeURIComponent(scene)}/edit`,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({edit,expectedRevision})})),
  // approvals
  select: (body: {
    projectId: string;
    sceneId: string;
    templateId: string;
    templateVersion: string;
    basedOnRecommendationRevision: number;
  }) =>
    json<Approvals>(
      fetch(`${BASE}/api/approvals/select`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
    ),
  approve: (projectId: string, sceneId: string, previewKey: string) =>
    json<Approvals>(
      fetch(`${BASE}/api/approvals/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, sceneId, previewKey }),
      })
    ),
  revoke: (projectId: string, sceneId: string) =>
    json<Approvals>(
      fetch(`${BASE}/api/approvals/revoke`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, sceneId }),
      })
    ),
  reselect: (projectId: string, sceneId: string, notes: string) =>
    json<Approvals>(
      fetch(`${BASE}/api/approvals/reselect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, sceneId, notes }),
      })
    ),
  noMotion: (projectId: string, sceneId: string) =>
    json<Approvals>(
      fetch(`${BASE}/api/approvals/no-motion`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, sceneId }),
      })
    ),
  setNotes: (projectId: string, sceneId: string, notes: string) =>
    json<Approvals>(
      fetch(`${BASE}/api/approvals/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, sceneId, notes }),
      })
    ),

  // assets
  listAssets: (scope: string = "library") =>
    json<{ count: number; assets: AssetRecord[] }>(
      fetch(`${BASE}/api/assets?scope=${scope}`)
    ),
  importAsset: async (file: File, scope: string, tags: string, source: string, license: string) => {
    const form = new FormData();
    form.append("file", file);
    form.append("scope", scope);
    form.append("tags", tags);
    form.append("source", source);
    form.append("license", license);
    const res = await fetch(`${BASE}/api/assets/import`, { method: "POST", body: form });
    return json<{ ok: boolean; asset: AssetRecord }>(res);
  },
  deleteAsset: (assetId: string, scope: string = "library") =>
    json<{ ok: boolean }>(fetch(`${BASE}/api/assets/${assetId}?scope=${scope}`, { method: "DELETE" })),
};

/** 把后端返回的相对路径转成可访问的媒体 URL。 */
export function mediaUrl(relPath: string): string {
  if (!relPath) return "";
  if (relPath.startsWith("http") || relPath.startsWith("/")) return relPath;
  // relPath 形如 "library/motions/TEXT-001/preview.mp4" 或 "projects/.."
  return `${BASE}/media/${relPath}`;
}
