# Author: Codex | Created: 2026-11-28 12:12:21 +08:00 | Versioned design feedback, separate from video approval.
"""Read Codex's proposal and persist reviewer feedback against the reviewed version."""

from __future__ import annotations

import re
from threading import RLock
from typing import Literal

from pydantic import BaseModel, Field

from ..models import atomic_write_json, now_iso, read_json_model
from . import projects as proj

_LOCK = RLock()
Decision = Literal["NEEDS_CHANGES", "DESIGN_APPROVED"]


class CreativeBrief(BaseModel):
    """Authored proposal summary, visual and timing notes for one storyboard revision."""

    storyboardRevision: int
    version: str = Field(pattern=r"^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$")
    title: str
    pitch: str
    layers: list[dict[str, str]]
    anchors: list[dict[str, str]]
    timingNote: str
    visualFile: str = Field(pattern=r"^[\w-]+\.svg$")


class DesignReviewChange(BaseModel):
    """User decision and optimistic revision of the review form they were shown."""

    storyboardRevision: int
    designVersion: str
    revision: int = Field(ge=0)
    status: Decision
    notes: str = Field(max_length=4000)


class DesignReview(BaseModel):
    """Review state for one proposal version; never locks or approves video."""

    storyboardRevision: int
    designVersion: str
    revision: int = 0
    status: Literal["PENDING", "NEEDS_CHANGES", "DESIGN_APPROVED"] = "PENDING"
    notes: str = ""
    updatedAt: str = ""


def _review_path(root, scene_id: str, brief: CreativeBrief):
    """Use a separate file per storyboard and proposal version to preserve earlier feedback."""
    return root / "creative-brief-reviews" / scene_id / f"{brief.storyboardRevision}-v{brief.version}.json"


def read_design_review(project_id: str, scene_id: str) -> tuple[CreativeBrief, DesignReview]:
    """Return the current authored brief and matching feedback; reject stale storyboard designs."""
    if project_id not in proj.list_projects() or not re.fullmatch(r"[\w-]+", scene_id):
        raise FileNotFoundError("项目或分镜不存在")
    root = proj.project_dir(project_id)
    brief = read_json_model(root / "creative-briefs" / f"{scene_id}.json", CreativeBrief)
    storyboard = proj.read_storyboard(project_id)
    if not any(scene.sceneId == scene_id for scene in storyboard.scenes):
        raise FileNotFoundError("分镜不存在")
    if brief.storyboardRevision != storyboard.projectRevision:
        raise ValueError("分镜已更新，等 Codex 提交对应的设计新版本。")
    path = _review_path(root, scene_id, brief)
    review = read_json_model(path, DesignReview) if path.is_file() else DesignReview(
        storyboardRevision=brief.storyboardRevision, designVersion=brief.version,
    )
    if (review.storyboardRevision, review.designVersion) != (brief.storyboardRevision, brief.version):
        raise ValueError("设计意见版本不匹配，请刷新。")
    return brief, review


def save_design_review(project_id: str, scene_id: str, change: DesignReviewChange) -> DesignReview:
    """Write scoped feedback atomically, refusing empty revision requests or outdated forms."""
    with _LOCK:
        brief, current = read_design_review(project_id, scene_id)
        if (change.storyboardRevision, change.designVersion, change.revision) != (
            current.storyboardRevision, current.designVersion, current.revision,
        ):
            raise ValueError("设计或意见已更新，请刷新后提交。")
        notes = change.notes.strip()
        if change.status == "NEEDS_CHANGES" and not notes:
            raise ValueError("请先写下要修改的内容。")
        saved = DesignReview(storyboardRevision=brief.storyboardRevision, designVersion=brief.version,
                             revision=current.revision+1, status=change.status, notes=notes, updatedAt=now_iso())
        atomic_write_json(_review_path(proj.project_dir(project_id), scene_id, brief), saved)
        return saved
