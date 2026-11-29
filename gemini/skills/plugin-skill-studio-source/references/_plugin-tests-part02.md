# Plugin files: plugin-skill-studio — `tests/` (part 2 of 2)

Source: `plugins/plugin-skill-studio`. Files outside the `skills/*` folders, embedded as text.

## File: `tests/test_git_safety.py`

```python
"""Regression contract for the installed destructive-Git safety hook."""

from __future__ import annotations

import importlib.util
import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / "skills" / "studio-git" / "modes" / "safety" / "scripts"
HOOK = SCRIPTS / "block-dangerous-git.sh"
CLASSIFIER = SCRIPTS / "classify_git_command.py"

spec = importlib.util.spec_from_file_location("git_safety_classifier", CLASSIFIER)
classifier = importlib.util.module_from_spec(spec)
assert spec.loader is not None
spec.loader.exec_module(classifier)

class GitSafetyClassifierTests(unittest.TestCase):
    def test_equivalent_destructive_forms_require_review(self):
        commands = [
            "git clean --force -d",
            "git -C repo --no-pager clean -df",
            "git branch --delete --force old-topic",
            "git branch -df old-topic",
            "git checkout -- .",
            "git checkout --pathspec-from-file=paths.txt",
            "git restore --worktree :/",
            "git restore --pathspec-from-file=paths.txt",
            "git --git-dir=.git reset HEAD --hard",
            "git push origin +main:main",
            "git push origin main --force-with-lease",
            "git push origin --delete obsolete",
            "git -c alias.nuke='reset --hard' nuke",
            "git -c alias.first=second -c alias.second='clean -f' first",
            "git -c core.pager='git clean -f' log",
            "git unknown-user-alias",
            "git status && git clean -f",
            "git status\ngit clean --for -d",
            "env LC_ALL=C git -C repo push -f origin main",
            "env GIT_PAGER='git clean -f' git log",
            "GIT_PAGER='git clean -f' git log",
            "bash -c 'git branch -D old-topic'",
            "/usr/lib/git-core/git-clean --force -d",
            "git submodule foreach 'git clean -f'",
        ]
        for command in commands:
            with self.subTest(command=command):
                decision, reason = classifier.classify_command(command)
                self.assertEqual(decision, classifier.REVIEW)
                self.assertTrue(reason)

    def test_ordinary_commands_remain_allowed(self):
        commands = [
            "git status",
            "git -C repo --no-pager diff --cached",
            "git push origin feature",
            "git branch --delete merged-topic",
            "git checkout feature",
            "git restore --staged README.md",
            "git -c color.ui=false log -1",
            "git -c core.filemode=false status",
            "git -c alias.st=status st",
            "git status && git diff",
            "echo 'git clean -f'",
        ]
        for command in commands:
            with self.subTest(command=command):
                decision, reason = classifier.classify_command(command)
                self.assertEqual(decision, classifier.ALLOW)
                self.assertIsNone(reason)

    def test_payload_validation_rejects_unsafe_state(self):
        malformed = [
            "",
            "not-json",
            "[]",
            "{}",
            '{"tool_input":null}',
            '{"tool_input":{}}',
            '{"tool_input":{"command":17}}',
            '{"tool_input":{"command":""}}',
        ]
        for payload in malformed:
            with self.subTest(payload=payload):
                with self.assertRaises(classifier.ClassificationError):
                    classifier.command_from_hook_payload(payload)

    def test_dynamic_or_unparsed_commands_require_review(self):
        commands = [
            "git clean \"$FLAGS\"",
            "$(printf git) clean -f",
            "eval 'git clean -f'",
            "if git clean -f; then echo removed; fi",
            "git status 'unterminated",
        ]
        for command in commands:
            with self.subTest(command=command):
                self.assertEqual(classifier.classify_command(command)[0], classifier.REVIEW)

class InstalledGitSafetyHookTests(unittest.TestCase):
    @staticmethod
    def invoke(payload: object) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            ["bash", str(HOOK)],
            input=json.dumps(payload),
            capture_output=True,
            text=True,
            encoding="utf-8",
            check=False,
        )

    def test_hook_blocks_destructive_and_malformed_payloads(self):
        destructive = self.invoke({"tool_input": {"command": "git clean --force -d"}})
        self.assertEqual(destructive.returncode, 2)
        self.assertIn("BLOCKED", destructive.stderr)

        malformed = subprocess.run(
            ["bash", str(HOOK)],
            input="not-json",
            capture_output=True,
            text=True,
            encoding="utf-8",
            check=False,
        )
        self.assertEqual(malformed.returncode, 2)
        self.assertIn("BLOCKED", malformed.stderr)

    def test_hook_allows_safe_git_command(self):
        safe = self.invoke({"tool_input": {"command": "git status"}})
        self.assertEqual(safe.returncode, 0)

    def test_missing_classifier_blocks(self):
        with tempfile.TemporaryDirectory() as directory:
            isolated_hook = Path(directory) / HOOK.name
            shutil.copyfile(HOOK, isolated_hook)
            result = subprocess.run(
                ["bash", str(isolated_hook)],
                input=json.dumps({"tool_input": {"command": "git status"}}),
                capture_output=True,
                text=True,
                encoding="utf-8",
                check=False,
            )
        self.assertEqual(result.returncode, 2)
        self.assertIn("missing or unreadable", result.stderr)

if __name__ == "__main__":
    unittest.main()
```

## File: `tests/test_native_component_inventory.py`

```python
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
from native_component_inventory import capture_components

class ComponentInventoryTests(unittest.TestCase):
    cwd = str(Path.cwd())
    owner = "example@marketplace"

    def responses(self):
        return {
            "plugin/list": [{"marketplaces": [{"name": "openai-curated-remote"}],
                             "marketplaceLoadErrors": []}],
            "app/list": [
                {"data": [{"id": "app_one", "name": "Shared Name", "isEnabled": True,
                           "isAccessible": True, "logoUrl": "private-example"}], "nextCursor": "page-two"},
                {"data": [{"id": "app_two", "name": "Shared Name", "isEnabled": False,
                           "isAccessible": False}], "nextCursor": None},
            ],
            "skills/list": [{"data": [{"cwd": self.cwd, "errors": [], "skills": [
                {"name": "same-skill", "path": "one/SKILL.md", "scope": "repo",
                 "enabled": True, "pluginId": self.owner, "description": "private-example"},
                {"name": "same-skill", "path": "two/SKILL.md", "scope": "user",
                 "enabled": False, "pluginId": None},
            ]}]}],
            "mcpServerStatus/list": [{"data": [
                {"name": "local", "pluginId": self.owner, "authStatus": "unsupported",
                 "runtimeStatus": None, "tools": {"example": {"_meta": "private-example"}}, "toolsError": None},
                {"name": "remote", "pluginId": None, "authStatus": "notLoggedIn",
                 "runtimeStatus": "authenticationRequired", "tools": {}, "toolsError": "private-example"},
            ], "nextCursor": None}],
        }

    def run_capture(self, responses):
        calls = []

        def send(method, request_id, params, *, timeout):
            self.assertGreater(timeout, 0)
            self.assertLessEqual(timeout, 75 if params.get("forceRefetch") else 25)
            calls.append((method, request_id, dict(params)))
            response = responses[method].pop(0)
            if isinstance(response, Exception):
                raise response
            return response

        return capture_components(send, self.cwd), calls

    def test_observes_exact_identities_without_unneeded_raw_fields(self):
        result, calls = self.run_capture(self.responses())
        self.assertEqual((calls[0][0], calls[0][2]), ("plugin/list", {"cwds": [self.cwd]}))
        self.assertEqual((calls[1][0], calls[1][2]), ("skills/list", {"cwds": [self.cwd], "forceReload": True}))
        self.assertEqual([call[2].get("cursor") for call in calls[3:]], [None, "page-two"])
        self.assertEqual([call[2]["forceRefetch"] for call in calls[3:]], [True, False])
        self.assertEqual(calls[2][2], {"detail": "toolsAndAuthOnly", "limit": 100})
        self.assertEqual(len({call[1] for call in calls}), 5)
        self.assertTrue(all(group["status"] == "OBSERVED" and len(group["items"]) == 2
                            for group in result.values()))
        self.assertEqual([row["id"] for row in result["apps"]["items"]], ["app_one", "app_two"])
        self.assertIs(result["skills"]["items"][1]["enabled"], False)
        self.assertIsNone(result["mcpServers"]["items"][0]["runtimeStatus"])
        self.assertTrue(result["mcpServers"]["items"][1]["toolDiscoveryFailed"])
        self.assertNotIn("private-example", str(result))

    def test_keeps_positive_evidence_when_the_next_page_fails(self):
        responses = self.responses()
        responses["app/list"][1] = TimeoutError("private-example")
        result, _ = self.run_capture(responses)
        self.assertEqual(result["apps"]["status"], "INCOMPLETE")
        self.assertEqual(result["apps"]["issue"], "NATIVE_TIMEOUT")
        self.assertEqual([row["id"] for row in result["apps"]["items"]], ["app_one"])
        self.assertEqual(result["mcpServers"]["status"], "OBSERVED")
        self.assertNotIn("private-example", str(result))

    def test_incomplete_catalog_keeps_skill_evidence_and_other_components(self):
        cases = [
            ({"marketplaces": [], "marketplaceLoadErrors": []}, "CURATED_MARKETPLACE_MISSING"),
            ({"marketplaces": [{"name": "openai-curated-remote"}],
              "marketplaceLoadErrors": ["private-example"]}, "MARKETPLACE_LOAD_ERRORS"),
            ({"marketplaces": {}}, "NATIVE_REQUEST_OR_RESPONSE_FAILED"),
            (TimeoutError("private-example"), "NATIVE_TIMEOUT"),
        ]
        for catalog_response, issue in cases:
            with self.subTest(issue=issue):
                responses = self.responses()
                responses["plugin/list"] = [catalog_response]
                result, _ = self.run_capture(responses)
                skills = result["skills"]
                self.assertEqual(skills["status"], "INCOMPLETE")
                self.assertEqual(skills["issue"], "SKILL_CATALOG_INCOMPLETE")
                self.assertEqual(skills["catalog"]["status"], "INCOMPLETE")
                self.assertEqual(skills["catalog"]["issue"], issue)
                self.assertEqual(len(skills["items"]), 2)
                self.assertEqual(result["apps"]["status"], "OBSERVED")
                self.assertEqual(result["mcpServers"]["status"], "OBSERVED")
                self.assertNotIn("private-example", str(result))

    def test_wrong_skill_workspace_and_cursor_loop_are_incomplete(self):
        responses = self.responses()
        responses["app/list"][1]["nextCursor"] = "page-two"
        responses["skills/list"][0]["data"][0]["cwd"] = str(Path(self.cwd) / "different")
        result, _ = self.run_capture(responses)
        self.assertEqual(result["apps"]["issue"], "REPEATED_CURSOR")
        self.assertEqual(result["skills"]["status"], "INCOMPLETE")
        self.assertEqual(result["skills"]["items"], [])

if __name__ == "__main__":
    unittest.main()
```

## File: `tests/test_native_vendor_evidence.py`

```python
"""Native vendor evidence keeps scopes exact and records positive observations only."""

from queue import Empty
import subprocess
import unittest
from unittest.mock import Mock, call, patch

from tools import native_vendor_evidence as evidence

VENUE = "openai-curated-remote"
DROPBOX = "app-69b31dc2110c8191b8b47dc98fe5a052@" + VENUE
DRIVE = "google-drive@" + VENUE
BACKEND = "plugin_69b31dc2110c8191b8b47dc98fe5a052"

def pair(slug, catalog_id, **options):
    return {"publishedId": slug + "@winrecoveryproject-digital", "catalogId": catalog_id, **options}

def search_row(catalog_id=DROPBOX, backend_id=BACKEND, venue=VENUE, marketplace_path=None, **summary):
    return {"marketplaceName": venue, "marketplacePath": marketplace_path,
            "plugin": {"id": catalog_id, "remotePluginId": backend_id, **summary}}

def search(*rows):
    return {"data": list(rows), "nextCursor": None}

def detail(catalog_id=DROPBOX, backend_id=BACKEND, venue=VENUE, **summary):
    return {"plugin": {"marketplaceName": venue,
                       "summary": {"id": catalog_id, "remotePluginId": backend_id, **summary}}}

class NativeVendorEvidenceTest(unittest.TestCase):
    def test_reads_exact_backend_detail_and_preserves_both_versions(self):
        sender = Mock(side_effect=[
            search(search_row(DRIVE), search_row(DROPBOX), search_row(venue="workspace-directory")),
            detail(installed=True, enabled=False, localVersion="6.0.0", availability="AVAILABLE", version="6.1.0"),
        ])
        result = evidence.capture_vendor_details(sender, [
            pair("dropbox", DROPBOX, searchTerm="Dropbox"), pair("dropbox-copy", DROPBOX),
            pair("local", "local@openai-bundled"),
        ])
        self.assertEqual(result, {
            "installed": [{"pluginId": DROPBOX, "version": "6.0.0", "installed": True, "enabled": False}],
            "available": [{"pluginId": DROPBOX, "version": "6.1.0"}],
        })
        self.assertEqual(sender.call_args_list, [
            call("plugin/search", 21, {"searchTerm": "Dropbox", "scope": "global", "limit": 12}),
            call("plugin/read", 22, {"pluginName": BACKEND, "remoteMarketplaceName": VENUE}),
        ])

    def test_rejects_missing_ambiguous_and_invalid_backend_matches(self):
        invalid_ids = ("https://example.test", "../other", "plugin/other", "plugin name", "nonasciiå", "a" * 136)
        invalid_rows = [search(search_row(backend_id=value)) for value in invalid_ids]
        for payload in (search(), search(search_row(), search_row()), *invalid_rows,
                        search(search_row(venue="workspace-directory")), {"data": {}}):
            with self.subTest(payload=payload):
                sender = Mock(return_value=payload)
                self.assertEqual(evidence.capture_vendor_details(sender, [pair("dropbox", DROPBOX)]),
                                 {"installed": [], "available": []})
                sender.assert_called_once()

    def test_verifies_detail_venue_and_both_identities_before_accepting_versions(self):
        record = {"installed": True, "enabled": True, "localVersion": "6.0.0",
                  "availability": "AVAILABLE", "version": "6.1.0"}
        for mismatch in ({"catalog_id": DRIVE}, {"backend_id": "plugin_other"},
                         {"venue": "workspace-directory"}):
            with self.subTest(mismatch=mismatch):
                sender = Mock(side_effect=[search(search_row(availability="AVAILABLE", version="6.1.0")),
                                           detail(**record, **mismatch)])
                self.assertEqual(evidence.capture_vendor_details(sender, [pair("dropbox", DROPBOX)]),
                                 {"installed": [], "available": []})

    def test_requires_installed_flag_local_version_and_positive_availability(self):
        for record, expected in (
            ({"installed": False, "localVersion": "6.0.0", "version": "6.1.0", "availability": "AVAILABLE"},
             {"installed": [], "available": [{"pluginId": DROPBOX, "version": "6.1.0"}]}),
            ({"installed": True, "localVersion": None, "version": "6.1.0", "availability": "UNAVAILABLE"},
             {"installed": [], "available": []}),
            ({"installed": True, "localVersion": "6.0.0", "enabled": 0, "version": "6.1.0"},
             {"installed": [{"pluginId": DROPBOX, "version": "6.0.0", "installed": True, "enabled": None}],
              "available": []}),
        ):
            with self.subTest(record=record):
                sender = Mock(side_effect=[search(search_row(availability="AVAILABLE", version="9.0.0")),
                                           detail(**record)])
                self.assertEqual(evidence.capture_vendor_details(sender, [pair("dropbox", DROPBOX)]), expected)

    def test_failed_detail_preserves_only_advertised_evidence_and_later_targets(self):
        sender = Mock(side_effect=[
            search(search_row(availability="AVAILABLE", version="6.1.0", installed=True,
                              enabled=True, localVersion="6.0.0")),
            subprocess.TimeoutExpired("test native read", 3),
            search(search_row(DRIVE)),
            detail(DRIVE, installed=True, enabled=True, localVersion="0.1.26",
                   version="0.1.27", availability="AVAILABLE"),
        ])
        result = evidence.capture_vendor_details(sender, [pair("dropbox", DROPBOX), pair("google-drive", DRIVE)])
        self.assertEqual(result, {"installed": [
            {"pluginId": DRIVE, "version": "0.1.26", "installed": True, "enabled": True}
        ], "available": [{"pluginId": DROPBOX, "version": "6.1.0"},
                         {"pluginId": DRIVE, "version": "0.1.27"}]})
        self.assertEqual(sender.call_args_list[2],
                         call("plugin/search", 23, {"searchTerm": "google drive", "scope": "global", "limit": 12}))

    def test_failed_detail_requires_explicit_remote_positive_search_evidence(self):
        missing_path = search_row(availability="AVAILABLE", version="6.1.0")
        missing_path.pop("marketplacePath")
        for row in (missing_path,
                    search_row(marketplace_path="C:/local/catalog", availability="AVAILABLE", version="6.1.0"),
                    search_row(availability="UNAVAILABLE", version="6.1.0"),
                    search_row(availability="AVAILABLE", version="/invalid"),
                    search_row(version="6.1.0")):
            with self.subTest(row=row):
                sender = Mock(side_effect=[search(row), KeyError("result")])
                self.assertEqual(evidence.capture_vendor_details(sender, [pair("dropbox", DROPBOX)]),
                                 {"installed": [], "available": []})

    def test_accepts_nonprefixed_server_ids_for_exact_remote_evidence(self):
        for backend_id in ("ab12" * 10, "Opaque_App-1~Beta"):
            with self.subTest(backend_id=backend_id):
                sender = Mock(side_effect=[
                    search(search_row(backend_id=backend_id, availability="AVAILABLE", version="6.1.0")),
                    Empty(),
                ])
                self.assertEqual(evidence.capture_vendor_details(sender, [pair("dropbox", DROPBOX)]),
                                 {"installed": [], "available": [{"pluginId": DROPBOX, "version": "6.1.0"}]})
                self.assertEqual(sender.call_args,
                                 call("plugin/read", 22, {"pluginName": backend_id, "remoteMarketplaceName": VENUE}))

    def test_native_read_failure_preserves_exact_remote_release(self):
        for failure in (Empty(), KeyError("result")):
            with self.subTest(failure=type(failure).__name__):
                sender = Mock(side_effect=[search(search_row(availability="AVAILABLE", version="6.1.0")), failure])
                self.assertEqual(evidence.capture_vendor_details(sender, [pair("dropbox", DROPBOX)]),
                                 {"installed": [], "available": [{"pluginId": DROPBOX, "version": "6.1.0"}]})

    def test_deadline_prevents_next_request_and_preserves_observed_remote_release(self):
        sender = Mock(return_value=search(search_row(availability="AVAILABLE", version="6.1.0")))
        with patch.object(evidence.time, "monotonic", side_effect=[0.0, 0.1, 2.0, 2.1]):
            result = evidence.capture_vendor_details(sender, [pair("dropbox", DROPBOX), pair("google-drive", DRIVE)],
                                                     timeout_seconds=1)
        self.assertEqual(result, {"installed": [], "available": [{"pluginId": DROPBOX, "version": "6.1.0"}]})
        sender.assert_called_once()
```

## File: `tests/test_package.py`

```python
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
```

## File: `tests/test_sdd_artifacts.py`

```python
"""Security regressions for private, link-safe SDD artifacts."""
from __future__ import annotations

import os
from pathlib import Path
import subprocess
import stat
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / "skills" / "studio-execute" / "modes" / "subagent" / "scripts"
WORKSPACE = SCRIPTS / "sdd-workspace"
TASK_BRIEF = SCRIPTS / "task-brief"
REVIEW_PACKAGE = SCRIPTS / "review-package"
ARTIFACT = SCRIPTS / "sdd-artifact"

class SddArtifactTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix="studio-sdd-")
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        self.repo = self.root / "repo"
        self.repo.mkdir()
        self.host_temp = self.root / "host-temp"
        self.host_temp.mkdir()
        self.environment = os.environ.copy()
        self.environment.update({
            "TMPDIR": str(self.host_temp),
            "TMP": str(self.host_temp),
            "TEMP": str(self.host_temp),
        })
        self.git("init", "-q")
        self.git("config", "user.name", "DevSuite Tests")
        self.git("config", "user.email", "studio@example.invalid")
        self.plan = self.repo / "plan.md"
        self.plan.write_text(
            "# Plan\n\n## Task 1\nFirst requirement.\n\n## Task 2\nSecond requirement.\n",
            encoding="utf-8",
        )

    def git(self, *arguments: str) -> str:
        result = subprocess.run(
            ["git", *arguments], cwd=self.repo, check=True, capture_output=True, text=True
        )
        return result.stdout.strip()

    def run_script(self, script: Path, *arguments: object) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            ["bash", str(script), *(str(value) for value in arguments)],
            cwd=self.repo,
            env=self.environment,
            capture_output=True,
            text=True,
        )

    def workspace(self) -> Path:
        result = self.run_script(WORKSPACE, self.plan)
        self.assertEqual(result.returncode, 0, result.stderr)
        return Path(result.stdout.strip())

    def commit_range(self) -> tuple[str, str]:
        self.git("add", "plan.md")
        self.git("commit", "-q", "-m", "base")
        base = self.git("rev-parse", "HEAD")
        (self.repo / "change.txt").write_text("reviewed change\n", encoding="utf-8")
        self.git("add", "change.txt")
        self.git("commit", "-q", "-m", "change")
        return base, self.git("rev-parse", "HEAD")

    def test_workspace_is_stable_private_and_repository_scoped(self):
        first = self.workspace()
        second = self.workspace()
        self.assertEqual(first, second)
        self.assertTrue(first.is_dir())
        self.assertEqual(os.path.commonpath((first, self.host_temp)), str(self.host_temp))
        self.assertNotEqual(os.path.commonpath((first, self.repo)), str(self.repo))
        self.assertFalse((self.repo / ".skillquiver").exists())
        if os.name == "posix":
            self.assertEqual(stat.S_IMODE(first.stat().st_mode) & 0o077, 0)

    def test_repository_local_temporary_root_is_rejected(self):
        unsafe_temp = self.repo / "attacker-temp"
        unsafe_temp.mkdir()
        environment = self.environment.copy()
        environment.update({
            "TMPDIR": str(unsafe_temp),
            "TMP": str(unsafe_temp),
            "TEMP": str(unsafe_temp),
        })
        result = subprocess.run(
            [sys.executable, str(ARTIFACT), "workspace", str(self.repo.resolve()), "plan-abc"],
            env=environment,
            capture_output=True,
            text=True,
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("must be outside the repository", result.stderr)

    @unittest.skipIf(os.name == "nt", "Windows reparse coverage uses a junction below")
    def test_repository_symlink_cannot_alias_the_temporary_root(self):
        outside_temp = self.root / "outside-temp"
        outside_temp.mkdir()
        unsafe_alias = self.repo / "attacker-temp"
        unsafe_alias.symlink_to(outside_temp, target_is_directory=True)
        environment = self.environment.copy()
        environment["TMPDIR"] = str(unsafe_alias)
        result = subprocess.run(
            [sys.executable, str(ARTIFACT), "workspace", str(self.repo.resolve()), "plan-abc"],
            env=environment,
            capture_output=True,
            text=True,
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("must be outside the repository", result.stderr)

    @unittest.skipIf(os.name == "nt", "Windows reparse coverage uses a junction below")
    def test_linked_repository_parent_is_rejected_without_touching_target(self):
        target = self.root / "outside"
        target.mkdir()
        marker = target / "marker.txt"
        marker.write_text("unchanged\n", encoding="utf-8")
        (self.repo / ".skillquiver").symlink_to(target, target_is_directory=True)
        result = self.run_script(WORKSPACE, self.plan)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(marker.read_text(encoding="utf-8"), "unchanged\n")
        self.assertFalse((target / "sdd").exists())

    @unittest.skipIf(os.name == "nt", "Windows reparse coverage uses a junction below")
    def test_linked_legacy_gitignore_is_rejected_without_truncation(self):
        legacy = self.repo / ".skillquiver" / "sdd"
        legacy.mkdir(parents=True)
        target = self.root / "outside-gitignore"
        target.write_text("keep me\n", encoding="utf-8")
        (legacy / ".gitignore").symlink_to(target)
        result = self.run_script(WORKSPACE, self.plan)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(target.read_text(encoding="utf-8"), "keep me\n")

    @unittest.skipIf(os.name == "nt", "Windows reparse coverage uses a junction below")
    def test_linked_task_leaf_and_explicit_output_are_rejected(self):
        workspace = self.workspace()
        target = self.root / "outside-brief"
        target.write_text("keep me\n", encoding="utf-8")
        linked_default = workspace / "task-1-brief.md"
        linked_default.symlink_to(target)
        default_result = self.run_script(TASK_BRIEF, self.plan, 1)
        self.assertNotEqual(default_result.returncode, 0)
        self.assertEqual(target.read_text(encoding="utf-8"), "keep me\n")

        linked_default.unlink()
        explicit = self.root / "explicit-brief.md"
        explicit.symlink_to(target)
        explicit_result = self.run_script(TASK_BRIEF, self.plan, 1, explicit)
        self.assertNotEqual(explicit_result.returncode, 0)
        self.assertEqual(target.read_text(encoding="utf-8"), "keep me\n")

        outside_directory = self.root / "outside-directory"
        outside_directory.mkdir()
        linked_parent = self.root / "linked-parent"
        linked_parent.symlink_to(outside_directory, target_is_directory=True)
        parent_result = self.run_script(
            TASK_BRIEF, self.plan, 1, linked_parent / "brief.md"
        )
        self.assertNotEqual(parent_result.returncode, 0)
        self.assertFalse((outside_directory / "brief.md").exists())

    def test_non_numeric_task_number_cannot_change_the_output_path(self):
        result = self.run_script(TASK_BRIEF, self.plan, "../outside")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("TASK_NUMBER must contain only decimal digits", result.stderr)
        self.assertFalse(list(self.host_temp.rglob("task-*")))

    @unittest.skipIf(os.name == "nt", "Windows reparse coverage uses a junction below")
    def test_linked_review_leaf_is_rejected_without_truncation(self):
        base, head = self.commit_range()
        workspace = self.workspace()
        target = self.root / "outside-review"
        target.write_text("keep me\n", encoding="utf-8")
        output = workspace / f"review-{base[:7]}..{head[:7]}.diff"
        output.symlink_to(target)
        result = self.run_script(REVIEW_PACKAGE, self.plan, base, head)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(target.read_text(encoding="utf-8"), "keep me\n")

    def test_legitimate_brief_and_review_outputs_remain_available(self):
        brief_result = self.run_script(TASK_BRIEF, self.plan, 2)
        self.assertEqual(brief_result.returncode, 0, brief_result.stderr)
        brief = self.workspace() / "task-2-brief.md"
        self.assertEqual(brief.read_text(encoding="utf-8"), "## Task 2\nSecond requirement.\n")

        base, head = self.commit_range()
        review_result = self.run_script(REVIEW_PACKAGE, self.plan, base, head)
        self.assertEqual(review_result.returncode, 0, review_result.stderr)
        review = self.workspace() / f"review-{base[:7]}..{head[:7]}.diff"
        content = review.read_text(encoding="utf-8")
        self.assertIn(f"# Review package: {base}..{head}", content)
        self.assertIn("change.txt", content)
        self.assertIn("reviewed change", content)

    @unittest.skipUnless(os.name == "nt", "Windows-only junction regression")
    def test_windows_repository_junction_is_rejected(self):
        target = self.root / "outside-junction"
        target.mkdir()
        junction = self.repo / ".skillquiver"
        created = subprocess.run(
            ["cmd", "/c", "mklink", "/J", str(junction), str(target)],
            capture_output=True,
            text=True,
        )
        if created.returncode:
            self.skipTest(f"junction creation unavailable: {created.stderr or created.stdout}")
        result = subprocess.run(
            [sys.executable, str(ARTIFACT), "workspace", str(self.repo.resolve()), "plan-abc"],
            env=self.environment,
            capture_output=True,
            text=True,
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(list(target.iterdir()), [])

if __name__ == "__main__":
    unittest.main()
```

## File: `tests/workspace-skill-installer.test.mjs`

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {packageRoot} from '../src/registry.mjs';

const installer=path.join(packageRoot,'skills/studio-build/scripts/install_host_workspace_skill.py');
const sourceSkill=path.join(packageRoot,'skills/workspace-operator/SKILL.md');
const python=process.env.PYTHON??(process.platform==='win32'?'python':'python3');

function install(root){
 return spawnSync(python,['-B',installer,root],{encoding:'utf8',windowsHide:true});
}

async function fixture(t,name){
 const base=await fs.mkdtemp(path.join(os.tmpdir(),`pss-workspace-installer-${name}-`));
 t.after(()=>fs.rm(base,{recursive:true,force:true}));
 const plugin=path.join(base,'plugin'),outside=path.join(base,'outside');
 await fs.mkdir(plugin);await fs.mkdir(outside);await fs.writeFile(path.join(outside,'sentinel'),'keep');
 return {plugin,outside};
}

async function assertUntouched(outside){
 assert.deepEqual(await fs.readdir(outside),['sentinel']);
 assert.equal(await fs.readFile(path.join(outside,'sentinel'),'utf8'),'keep');
}

test('workspace Skill installer rejects a linked skills directory without external writes',async t=>{
 const {plugin,outside}=await fixture(t,'skills-link');
 await fs.symlink(outside,path.join(plugin,'skills'),process.platform==='win32'?'junction':'dir');
 const result=install(plugin);
 assert.notEqual(result.status,0,result.stdout);
 assert.match(result.stderr,/linked or reparse-point destination/);
 await assertUntouched(outside);
});

test('workspace Skill installer rejects a linked target without external writes',async t=>{
 const {plugin,outside}=await fixture(t,'target-link');
 const skills=path.join(plugin,'skills');await fs.mkdir(skills);
 await fs.symlink(outside,path.join(skills,'workspace-operator'),process.platform==='win32'?'junction':'dir');
 const result=install(plugin);
 assert.notEqual(result.status,0,result.stdout);
 assert.match(result.stderr,/linked or reparse-point destination/);
 await assertUntouched(outside);
});

test('workspace Skill installer preserves normal, idempotent, and customized targets',async t=>{
 const {plugin}=await fixture(t,'legitimate');
 const first=install(plugin);assert.equal(first.status,0,first.stderr);
 assert.equal(
  await fs.readFile(path.join(plugin,'skills/workspace-operator/SKILL.md'),'utf8'),
  await fs.readFile(sourceSkill,'utf8'),
 );
 const second=install(plugin);assert.equal(second.status,0,second.stderr);assert.match(second.stdout,/already current/);

 const customized=path.join(path.dirname(plugin),'customized');
 const customSkill=path.join(customized,'skills/workspace-operator');
 await fs.mkdir(customSkill,{recursive:true});await fs.writeFile(path.join(customSkill,'SKILL.md'),'custom\n');
 const refused=install(customized);assert.notEqual(refused.status,0,refused.stdout);assert.match(refused.stderr,/refusing to overwrite customized Skill/);
 assert.equal(await fs.readFile(path.join(customSkill,'SKILL.md'),'utf8'),'custom\n');
});
```
