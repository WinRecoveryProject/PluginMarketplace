import importlib.util
import os
from pathlib import Path
import stat
import tempfile
import unittest
from unittest.mock import patch


SCRIPT = Path(__file__).resolve().parents[1] / "tools" / "package.py"
SPEC = importlib.util.spec_from_file_location("studio_package", SCRIPT)
packager = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(packager)


class PackageSafetyTests(unittest.TestCase):
    def test_external_links_are_rejected_before_output_creation(self):
        for directory in (False, True):
            with self.subTest(directory=directory), tempfile.TemporaryDirectory() as temporary:
                base = Path(temporary)
                candidate = base / "candidate"
                source = candidate / "skills"
                source.mkdir(parents=True)
                outside = base / ("outside" if directory else "outside.txt")
                if directory:
                    outside.mkdir()
                    (outside / "secret.txt").write_text("host-only", encoding="utf-8")
                else:
                    outside.write_text("host-only", encoding="utf-8")
                link = source / "innocent"
                try:
                    link.symlink_to(outside, target_is_directory=directory)
                except OSError as exc:
                    self.skipTest(f"symbolic links unavailable: {exc}")
                output = base / "release"
                with patch.object(packager, "ROOT", candidate):
                    with self.assertRaisesRegex(ValueError, "links or reparse points"):
                        packager.build(output)
                self.assertFalse(output.exists())

    def test_regular_members_keep_bytes_modes_and_ignore_rules(self):
        with tempfile.TemporaryDirectory() as temporary:
            base = Path(temporary)
            candidate = base / "candidate"
            script = candidate / "scripts" / "run.sh"
            script.parent.mkdir(parents=True)
            script.write_bytes(b"#!/bin/sh\nexit 0\n")
            script.chmod(0o751)
            cache = candidate / "scripts" / "__pycache__"
            cache.mkdir()
            (cache / "generated.pyc").write_bytes(b"ignored")
            stage = base / "stage"

            packager._stage_candidate(candidate, stage, ["scripts"])

            self.assertEqual((stage / "scripts" / "run.sh").read_bytes(), script.read_bytes())
            self.assertFalse((stage / "scripts" / "__pycache__").exists())
            if os.name != "nt":
                self.assertEqual(stat.S_IMODE((stage / "scripts" / "run.sh").stat().st_mode), 0o751)


if __name__ == "__main__":
    unittest.main()
