"""Author: Codex | Created: 2026-11-28 13:33:00 +08:00 | Verify timed edits reach the reviewed movie."""

import argparse
import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from pydantic import RootModel

from backend.app.models import Scene, Storyboard, atomic_write_json
from backend.app.models.scene_edits import SceneSoundCue
from backend.app.services import motion_plans as plans, projects as proj
from scripts import motion_studio as cli


class MotionPlanHandoffTest(unittest.TestCase):
    """Use an isolated project so checking handoff cannot change production drafts."""

    def setUp(self):
        """Create two narration windows and a matching authored plan."""
        temp = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.object(proj, "projects_root", return_value=Path(temp) / "projects"))
        self.project = "p"
        self.scene = "S02"
        proj.write_storyboard(Storyboard(projectId=self.project, scenes=[Scene(
            sceneId=self.scene, narration="first then second", visualIntent="two beats", startMs=0, endMs=3000,
        )]))
        revision = proj.read_storyboard(self.project).projectRevision
        options = [plans.Variant(id=name, title=name, description="test") for name in ("ticket", "milestones")]
        slots = [plans.MotionSlot(id=name, startFrame=start, endFrame=end, anchor=name, cueFrames=cues, variants=options)
                 for name, start, end, cues in [("first", 9, 42, [9, 19, 30]), ("second", 48, 82, [48, 59, 71])]]
        self.plan = plans.MotionPlan(planRevision=1, storyboardRevision=revision, sourcePath="assets/source.mp4",
                                     sourceStartFrame=3, durationFrames=90, fps=30, timingNote="test", slots=slots)
        self.root = proj.project_dir(self.project)
        atomic_write_json(self.root / "motion-plans" / f"{self.scene}.json", self.plan)
        self.source = self.root / self.plan.sourcePath
        self.source.parent.mkdir(parents=True, exist_ok=True)
        self.source.write_bytes(b"fixture source path; actual media in the integration test")

    def save_layout(self):
        """Set independent selections, an offset on the second slot and a sound cue."""
        _, draft = plans.read_plan(self.project, self.scene)
        return plans.save_choices(self.project, self.scene, draft.model_copy(update={
            "choices": {"first": "milestones"},
            "slotLayouts": {"second": plans.SlotLayout(x=80, y=-30, scale=.8)},
            "soundCues": [SceneSoundCue(soundId="click", atMs=1100, volume=.18)],
        }))

    def test_stale_preview_cannot_approve_edited_layout(self):
        """Check persistence, draft conflicts, approval and the editing lock across revisions."""
        _, original = plans.read_plan(self.project, self.scene)
        old_identity = plans.render_identity(self.project, self.plan, original, {})
        saved = self.save_layout()
        self.assertEqual(plans.read_plan(self.project, self.scene)[1], saved)
        self.assertEqual(saved.choices, {"first": "milestones"})
        self.assertEqual(saved.slotLayouts, {"second": plans.SlotLayout(x=80, y=-30, scale=.8)})
        self.assertEqual(saved.soundCues[0].atMs, 1100)
        with self.assertRaisesRegex(ValueError, "草稿版本"):
            plans.save_choices(self.project, self.scene, original)
        with self.assertRaisesRegex(ValueError, "口播时间轴"):
            proj.mark_no_motion(self.project, self.scene)
        new_identity = plans.render_identity(self.project, self.plan, saved, {})
        self.assertNotEqual(new_identity, old_identity)
        folder = proj.previews_dir(self.project)
        folder.mkdir(parents=True, exist_ok=True)
        entries = []
        for name, identity in [("old", old_identity), ("new", new_identity)]:
            (folder / f"{name}.mp4").write_bytes(b"fixture manifest asset")
            entries.append({"sceneId": self.scene, "storyboardRevision": self.plan.storyboardRevision,
                            "mp4": f"{name}.mp4", "cacheKey": name, "motionPlanKey": identity})
        atomic_write_json(folder / "manifest.json", RootModel[list[dict]](entries))
        with self.assertRaisesRegex(ValueError, "正式预览不能确认"):
            proj.approve_scene(self.project, self.scene, "old")
        approved = proj.approve_scene(self.project, self.scene, "new").approvals[0]
        self.assertTrue(approved.locked)
        self.assertEqual(approved.approvedPreviewKey, "new")
        with self.assertRaises(PermissionError):
            plans.save_choices(self.project, self.scene, saved)
        proj.request_reselect(self.project, self.scene)
        with self.assertRaisesRegex(ValueError, "正式预览不能确认"):
            proj.approve_scene(self.project, self.scene, "new")

    def test_library_override_needs_matching_adaptation(self):
        """Refuse the selected template's sample and a project clip for another version."""
        self.save_layout()
        choice = plans.LibraryChoice(templateId="FLOW-001", templateVersion="1.1.0")
        _, draft = plans.read_plan(self.project, self.scene)
        selected = draft.model_copy(update={"libraryChoices": {"second": choice}})
        atomic_write_json(self.root / "motion-plan-choices" / f"{self.scene}.json", selected)
        clip = plans.AdaptedClip(templateId=choice.templateId, templateVersion="1.0.0",
                                 sourcePath=self.plan.sourcePath, durationFrames=34)
        index = plans.PlanAdaptations(planRevision=self.plan.planRevision, storyboardRevision=self.plan.storyboardRevision,
                                      slots={"second": clip})
        index_path = self.root / "motion-plan-adaptations" / f"{self.scene}.json"
        atomic_write_json(index_path, index)
        self.assertEqual(plans.resolve_adaptations(self.project, self.scene, self.plan, selected), {})
        self.assertEqual(cli.cmd_render_scene_preview(argparse.Namespace(project=self.project, scene=self.scene, force=False)), 2)
        self.assertEqual(plans.rendered_plan_entries(self.project, self.scene), [])
        clip = clip.model_copy(update={"templateVersion": choice.templateVersion})
        atomic_write_json(index_path, index.model_copy(update={"slots": {"second": clip}}))
        self.assertEqual(plans.resolve_adaptations(self.project, self.scene, self.plan, selected), {"second": clip})

    @unittest.skipUnless(os.getenv("MOTION_PLAN_RENDER_TEST") == "1", "requires local Remotion Chromium and FFmpeg")
    def test_real_preview_is_reused_by_produce(self):
        """Render both arranged slots over moving footage with audio; assemble the resulting approved MP4."""
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=size=480x360:rate=30",
                        "-f", "lavfi", "-i", "sine=frequency=330:sample_rate=48000", "-t", "3.3", "-c:v", "libx264",
                        "-pix_fmt", "yuv420p", "-c:a", "aac", str(self.source)], check=True)
        saved = self.save_layout()
        args = argparse.Namespace(project=self.project, scene=self.scene, force=False)
        self.assertEqual(cli.cmd_render_scene_preview(args), 0)
        [preview] = plans.rendered_plan_entries(self.project, self.scene)
        self.assertEqual(preview["motionPlanKey"], plans.render_identity(self.project, self.plan, saved, {}))
        proj.approve_scene(self.project, self.scene, preview["cacheKey"])
        self.assertEqual(cli.cmd_produce(argparse.Namespace(project=self.project)), 0)
        output = proj.output_dir(self.project) / f"{self.project}_final.mp4"
        raw = subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-of", "json", str(output)])
        streams = json.loads(raw)["streams"]
        video = next(s for s in streams if s["codec_type"] == "video")
        self.assertEqual((video["width"], video["height"], video["r_frame_rate"], video["nb_frames"]), (1440, 1080, "30/1", "90"))
        self.assertTrue(any(s["codec_type"] == "audio" for s in streams))
        self.assertIn(preview["mp4"], (output.parent / "concat.txt").read_text(encoding="utf-8"))
