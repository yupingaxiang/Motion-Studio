"""Author: Codex | Created: 2026-11-28 12:37:10 +08:00 | Verify library choices stay bound to one timing window."""
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from backend.app.models import Approvals, Scene, SceneApproval, Storyboard, atomic_write_json
from backend.app.services import motion_plans as plans, projects as proj


class MotionLibraryTest(unittest.TestCase):
    """Check library identity and the handoff without modifying a real project's choices."""

    def test_persist_exact_template_version_for_only_one_slot(self):
        """Overwrite only the chosen slot and reject unknown slots, stale drafts and library versions."""
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            template = SimpleNamespace(templateId="FLOW-001", version="1.1.0", previewMp4="preview.mp4")
            preview = root / "motions" / template.templateId / template.previewMp4
            preview.parent.mkdir(parents=True)
            preview.write_bytes(b"fixture clip path")
            with patch.object(proj, "projects_root", return_value=root / "projects"), patch.object(plans.lib, "load_all_templates", return_value=[template]), patch.object(plans.lib, "motions_dir", return_value=root / "motions"):
                proj.write_storyboard(Storyboard(projectId="p", scenes=[Scene(sceneId="S02", narration="first then second", visualIntent="two beats", startMs=0, endMs=3000)]))
                revision = proj.read_storyboard("p").projectRevision
                before = Approvals(projectId="p", approvals=[SceneApproval(sceneId="S02", selectedTemplateId="TEXT-001", selectedTemplateVersion="1.1.0", approvalStatus="SELECTED")])
                proj._save_approvals(before)
                options = [plans.Variant(id=name, title=name, description="fixture") for name in ("ticket", "milestones")]
                slots = [plans.MotionSlot(id=key, startFrame=start, endFrame=start + 15, cueFrames=[start], anchor=key, variants=options) for key, start in [("one", 15), ("two", 45)]]
                plan = plans.MotionPlan(planRevision=1, storyboardRevision=revision, sourcePath="assets/source.mp4", sourceStartFrame=0, durationFrames=90, fps=30, timingNote="test", slots=slots)
                atomic_write_json(proj.project_dir("p") / "motion-plans" / "S02.json", plan)
                _, draft = plans.read_plan("p", "S02")
                choice = plans.LibraryChoice(templateId="FLOW-001", templateVersion="1.1.0")
                with self.assertRaisesRegex(ValueError, "时间段"):
                    plans.save_choices("p", "S02", draft.model_copy(update={"libraryChoices": {"other": choice}}))
                with self.assertRaisesRegex(ValueError, "已更新"):
                    plans.save_choices("p", "S02", draft.model_copy(update={"libraryChoices": {"one": choice.model_copy(update={"templateVersion": "0.1.0"})}}))
                edit = draft.model_copy(update={"choices": {"two": "milestones"}, "libraryChoices": {"one": choice}})
                saved = plans.save_choices("p", "S02", edit)
                self.assertEqual(plans.read_plan("p", "S02")[1], saved)
                with self.assertRaisesRegex(ValueError, "草稿版本"):
                    plans.save_choices("p", "S02", edit)
                handoff = proj.review_brief("p")["motionPlans"]["S02"]["draft"]
                self.assertEqual(handoff["libraryChoices"], {"one": choice.model_dump()})
                self.assertEqual(handoff["choices"], {"two": "milestones"})
                self.assertEqual(proj.read_approvals_safe("p").approvals, before.approvals)


if __name__ == "__main__":
    unittest.main()
