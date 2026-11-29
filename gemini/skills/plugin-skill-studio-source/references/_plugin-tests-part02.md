# Plugin files: plugin-skill-studio — `tests/` (part 2 of 2)

Source: `plugins/plugin-skill-studio`. Files outside the `skills/*` folders, embedded as text.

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
