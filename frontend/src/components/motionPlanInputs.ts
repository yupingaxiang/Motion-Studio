/** Author: Codex | Created: 2026-11-28 13:04:50 +08:00 | Resolve identical motion sources in the review and position editor. */
import {mediaUrl, type MotionPlanDraft, type MotionPlanResponse} from "../api";
import type {TemplateMeta} from "../types";
import type {MotionPlanPreviewProps} from "../../../remotion/src/components/MotionPlanPreview";

/** Resolve the exact template version for each scheduled selection. */
export function scheduledTemplates(draft: MotionPlanDraft, templates: TemplateMeta[]) {
  return Object.fromEntries(Object.entries(draft.libraryChoices??{}).map(([id,choice])=>[
    id,templates.find(t=>t.templateId===choice.templateId && t.version===choice.templateVersion && t.status==="APPROVED" && t.previewExists),
  ]));
}

/** Use adapted project clips first and offer a muted sample until a selected template has been adapted. */
export function motionPlanInputs(projectId: string, response: MotionPlanResponse, draft: MotionPlanDraft, templates: Record<string,TemplateMeta|undefined>): MotionPlanPreviewProps {
  const projectMedia=(path:string)=>mediaUrl(`projects/${encodeURIComponent(projectId)}/${path.split("/").map(encodeURIComponent).join("/")}`);
  const {plan}=response;
  return {
    source:projectMedia(plan.sourcePath), sourceStartFrame:plan.sourceStartFrame, durationFrames:plan.durationFrames,
    slots:plan.slots, choices:draft.choices, slotLayouts:draft.slotLayouts, soundCues:draft.soundCues,
    librarySamples:Object.fromEntries(Object.entries(templates).flatMap(([id,t])=>t?.previewMp4?[[id,{source:mediaUrl(t.previewMp4.replace(/\\/g,"/")),durationFrames:t.durationFrames}]]:[])),
    adaptedClips:Object.fromEntries(Object.entries(response.adaptedClips??{}).flatMap(([id,clip])=>{
      const choice=draft.libraryChoices?.[id];
      return choice?.templateId===clip.templateId && choice.templateVersion===clip.templateVersion ? [[id,{source:projectMedia(clip.sourcePath),durationFrames:clip.durationFrames}]]:[];
    })),
  };
}
