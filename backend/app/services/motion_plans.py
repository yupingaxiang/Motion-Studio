# Author: Codex | Created: 2026-11-28 11:48:43 +08:00 | Modified: 2026-11-28 13:04:00 +08:00 | Versioned slot choices from Codex and the motion library.
"""Keep Codex plans and workbench choices separate from formal scene approvals."""

from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path
from threading import RLock
from typing import Literal

from pydantic import BaseModel, Field, model_validator

from ..models import ApprovalStatus, SceneApproval, atomic_write_json, now_iso, read_json_model
from ..models.scene_edits import SceneSoundCue
from . import projects as proj
from . import library as lib


_Variant = Literal["ticket", "milestones", "live-flow", "before-after"]
_LOCK = RLock()


class Variant(BaseModel):
    """One pre-authored presentation option for an existing time window."""

    id: _Variant
    title: str
    description: str


class MotionSlot(BaseModel):
    """Fixed frame interval; picking an option never changes the audio timing."""

    id: str
    startFrame: int = Field(ge=0)
    endFrame: int = Field(gt=0)
    anchor: str
    cueFrames: list[int]
    variants: list[Variant] = Field(min_length=2)

    @model_validator(mode="after")
    def validate_window(self) -> MotionSlot:
        """Reject overlapping or unordered cue points and ambiguous option IDs."""
        if self.startFrame >= self.endFrame or not self.cueFrames or any(
            not self.startFrame <= frame < self.endFrame for frame in self.cueFrames
        ) or self.cueFrames != sorted(set(self.cueFrames)):
            raise ValueError("动效落点超出区间或顺序有误")
        if len({item.id for item in self.variants}) != len(self.variants):
            raise ValueError("同一动效区间的选项不可重复")
        return self


class MotionPlan(BaseModel):
    """Codex's read-only storyboard draft; the original presenter is the base layer."""

    planRevision: int = Field(ge=1)
    storyboardRevision: int = Field(ge=1)
    sourcePath: str
    sourceStartFrame: int = Field(ge=0)
    durationFrames: int = Field(gt=0)
    fps: Literal[30]
    timingNote: str
    slots: list[MotionSlot] = Field(min_length=1)

    @model_validator(mode="after")
    def validate_slots(self) -> MotionPlan:
        """Check readable media paths and a single, non-overlapping motion track."""
        parts = self.sourcePath.split("/")
        if parts[0] != "assets" or len(parts) < 2 or any(not p or p in (".", "..") or "\\" in p for p in parts):
            raise ValueError("口播素材必须位于项目素材夹")
        last = 0
        identifiers = set()
        for slot in self.slots:
            if slot.id in identifiers or slot.startFrame < last or slot.endFrame > self.durationFrames:
                raise ValueError("动效区间重复、重叠或超出分镜")
            last = slot.endFrame
            identifiers.add(slot.id)
        return self


class LibraryChoice(BaseModel):
    """Reference a library template at the version the reviewer saw."""

    templateId: str = Field(pattern=r"^[\w-]+$", max_length=100)
    templateVersion: str = Field(min_length=1, max_length=50)


class SlotLayout(BaseModel):
    """Graphic translation and size in the underlying 1440 × 1080 canvas."""

    x: float = Field(default=0, ge=-720, le=720)
    y: float = Field(default=0, ge=-540, le=540)
    scale: float = Field(default=1, ge=0.4, le=1.5)


class AdaptedClip(LibraryChoice):
    """A project clip adapted from an exact library version for this slot."""

    sourcePath: str
    durationFrames: int = Field(gt=0)


class PlanAdaptations(BaseModel):
    """Codex-authored project assets scoped to an authored plan revision."""

    planRevision: int
    storyboardRevision: int
    slots: dict[str, AdaptedClip]


class PlanChoices(BaseModel):
    """Choices saved against the plan and draft versions seen by the reviewer."""

    planRevision: int = Field(ge=1)
    storyboardRevision: int = Field(ge=1)
    revision: int = Field(ge=0)
    choices: dict[str, _Variant]
    libraryChoices: dict[str, LibraryChoice] = Field(default_factory=dict)
    slotLayouts: dict[str, SlotLayout] = Field(default_factory=dict)
    soundCues: list[SceneSoundCue] = Field(default_factory=list, max_length=32)


def _paths(project_id: str, scene_id: str):
    """Resolve the two sidecars inside an existing project and a safe scene ID."""
    if project_id not in proj.list_projects() or not re.fullmatch(r"[\w-]+", scene_id):
        raise FileNotFoundError("项目或分镜不存在")
    root = proj.project_dir(project_id)
    return root / "motion-plans" / f"{scene_id}.json", root / "motion-plan-choices" / f"{scene_id}.json"


def read_plan(project_id: str, scene_id: str) -> tuple[MotionPlan, PlanChoices]:
    """Read a current Codex plan with its matching saved choices, if any."""
    plan_path, choices_path = _paths(project_id, scene_id)
    plan = read_json_model(plan_path, MotionPlan)
    sb = proj.read_storyboard(project_id)
    scene = next((item for item in sb.scenes if item.sceneId == scene_id), None)
    if not scene or plan.storyboardRevision != sb.projectRevision:
        raise ValueError("口播分镜已更新，请让 Codex 重新编排")
    if abs(plan.durationFrames * 1000 / plan.fps - (scene.endMs - scene.startMs)) >= 1000 / plan.fps:
        raise ValueError("动效方案长度与口播分镜不一致")
    choices = read_json_model(choices_path, PlanChoices) if choices_path.exists() else None
    if not choices or (choices.planRevision, choices.storyboardRevision) != (plan.planRevision, plan.storyboardRevision):
        choices = PlanChoices(planRevision=plan.planRevision, storyboardRevision=plan.storyboardRevision, revision=0, choices={})
    return plan, choices


def save_choices(project_id: str, scene_id: str, draft: PlanChoices) -> PlanChoices:
    """Persist fixed-window choices from the library or authored variants, without approving video."""
    with _LOCK:
        _, path = _paths(project_id, scene_id)
        plan, current = read_plan(project_id, scene_id)
        if any(a.sceneId == scene_id and a.locked for a in proj.read_approvals_safe(project_id).approvals):
            raise PermissionError("分镜已确认，请先撤销确认再修改")
        if (draft.planRevision, draft.storyboardRevision, draft.revision) != (current.planRevision, current.storyboardRevision, current.revision):
            raise ValueError("编排或草稿版本已变化，请刷新后再修改")
        allowed = {slot.id: {item.id for item in slot.variants} for slot in plan.slots}
        if any(cue.atMs >= plan.durationFrames * 1000 / plan.fps for cue in draft.soundCues):
            raise ValueError("音效时间点必须在当前分镜内")
        if not draft.slotLayouts.keys() <= allowed.keys():
            raise ValueError("动效位置必须属于当前口播的时间段")
        if any(choice not in allowed.get(key, ()) for key, choice in draft.choices.items()):
            raise ValueError("动效选项与口播时间窗不匹配")
        if draft.libraryChoices:
            available = {item.templateId: item for item in lib.load_all_templates()}
            for slot_id, choice in draft.libraryChoices.items():
                if slot_id not in allowed:
                    raise ValueError("动效库模板必须绑定到当前口播的具体时间段")
                template = available.get(choice.templateId)
                if not template or template.version != choice.templateVersion or not template.previewMp4 or not (lib.motions_dir() / choice.templateId / template.previewMp4).is_file():
                    raise ValueError(f"动效库中的 {choice.templateId} 或对应样片已更新，请刷新后重新选用")
        saved = draft.model_copy(update={"revision": draft.revision + 1})
        atomic_write_json(path, saved)
        return saved


def has_plan(project_id: str, scene_id: str) -> bool:
    """Check for an authored plan without masking an invalid or stale document."""
    return bool(re.fullmatch(r"[\w-]+", scene_id) and
                (proj.project_dir(project_id) / "motion-plans" / f"{scene_id}.json").is_file())


def motion_asset(project_id: str, relative: str) -> Path:
    """Resolve an existing video strictly inside the project's assets folder."""
    parts = relative.split("/")
    root = proj.assets_dir_project(project_id).resolve()
    if parts[0] != "assets" or len(parts) < 2 or any(not p or p in (".", "..") or "\\" in p or ":" in p for p in parts):
        raise ValueError("编排视频必须位于项目素材文件夹")
    source = root.joinpath(*parts[1:]).resolve()
    if not source.is_relative_to(root) or not source.is_file() or source.suffix.lower() not in (".mp4", ".mov", ".webm", ".mkv"):
        raise ValueError(f"编排视频不可用：{relative}")
    return source


def resolve_adaptations(project_id: str, scene_id: str, plan: MotionPlan, draft: PlanChoices) -> dict[str, AdaptedClip]:
    """Return only usable clips matching the slot's current library choice and authored revision."""
    path = proj.project_dir(project_id) / "motion-plan-adaptations" / f"{scene_id}.json"
    if not draft.libraryChoices or not path.is_file():
        return {}
    adapted = read_json_model(path, PlanAdaptations)
    if (adapted.planRevision, adapted.storyboardRevision) != (plan.planRevision, plan.storyboardRevision):
        return {}
    usable = {}
    for slot_id, choice in draft.libraryChoices.items():
        clip = adapted.slots.get(slot_id)
        if not clip or (clip.templateId, clip.templateVersion) != (choice.templateId, choice.templateVersion):
            continue
        try:
            motion_asset(project_id, clip.sourcePath)
        except ValueError:
            continue
        usable[slot_id] = clip
    return usable


def render_identity(project_id: str, plan: MotionPlan, draft: PlanChoices, clips: dict[str, AdaptedClip]) -> str:
    """Version the whole composition, including layouts and the actual source files, for preview approval."""
    def asset_stamp(relative: str) -> tuple[int, int] | None:
        """Detect replaced source bytes without hashing large videos in every review request."""
        try:
            stat = motion_asset(project_id, relative).stat()
        except (ValueError, OSError):
            return None
        return stat.st_size, stat.st_mtime_ns

    identity = {
        "plan": plan.model_dump(),
        "draft": draft.model_dump(),
        "source": asset_stamp(plan.sourcePath),
        "clips": {slot_id: [clip.model_dump(), asset_stamp(clip.sourcePath)] for slot_id, clip in clips.items()},
    }
    return hashlib.sha256(json.dumps(identity, sort_keys=True, ensure_ascii=False).encode("utf-8")).hexdigest()[:20]


def rendered_plan_entries(project_id: str, scene_id: str) -> list[dict]:
    """List formal timed renders, newest first, with safely scoped output files."""
    folder = proj.previews_dir(project_id)
    manifest = folder / "manifest.json"
    if not manifest.is_file():
        return []
    entries = json.loads(manifest.read_text(encoding="utf-8-sig"))
    result = []
    for entry in reversed(entries):
        if entry.get("sceneId") != scene_id or not entry.get("motionPlanKey"):
            continue
        filename = entry.get("mp4")
        if isinstance(filename, str) and filename.lower().endswith(".mp4") and Path(filename).name == filename:
            video = folder / filename
            if video.is_file() and video.stat().st_size:
                result.append(entry)
    return result


def approve_plan_preview(project_id: str, scene_id: str, preview_key: str | None):
    """Lock the reviewed MP4 for the current draft without requiring an unrelated whole-scene template."""
    with _LOCK:
        approvals = proj.read_approvals_safe(project_id)
        approval = next((item for item in approvals.approvals if item.sceneId == scene_id), None)
        if approval and approval.locked:
            if approval.approvalStatus == ApprovalStatus.APPROVED.value and preview_key == approval.approvedPreviewKey:
                return approvals
            raise ValueError("分镜已锁定，请先撤销确认")
        plan, draft = read_plan(project_id, scene_id)
        clips = resolve_adaptations(project_id, scene_id, plan, draft)
        key = render_identity(project_id, plan, draft, clips)
        selection = approval.previewSelectionKey if approval else ""
        latest = next((entry for entry in rendered_plan_entries(project_id, scene_id)
                       if entry.get("motionPlanKey") == key and entry.get("storyboardRevision") == plan.storyboardRevision
                       and entry.get("previewSelectionKey", "") == selection), None)
        if not preview_key or not latest or latest.get("cacheKey") != preview_key:
            raise ValueError("编排已变化，当前正式预览不能确认，请提交对应的新版本。")
        if approval is None:
            approval = SceneApproval(sceneId=scene_id)
            approvals.approvals.append(approval)
        approval.approvalStatus = ApprovalStatus.APPROVED.value
        approval.approvedPreviewKey = preview_key
        approval.approvedAt = now_iso()
        approval.locked = True
        return proj._save_approvals(approvals)
