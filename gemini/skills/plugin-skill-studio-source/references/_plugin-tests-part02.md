# Plugin files: plugin-skill-studio — `tests/` (part 2 of 2)

Source: `plugins/plugin-skill-studio`. Files outside the `skills/*` folders, embedded as text.

## File: `tests/test_capture_inventory_versions.py`

```python
import base64
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import call, patch
from urllib.error import HTTPError, URLError

script = Path(__file__).resolve().parents[1] / "tools" / "capture-inventory-versions.py"
spec = importlib.util.spec_from_file_location("studio_capture_inventory_versions", script)
collector = importlib.util.module_from_spec(spec)
with patch.object(sys, "path", [str(script.parent), *sys.path]):
    spec.loader.exec_module(collector)

class CaptureInventoryVersionsTest(unittest.TestCase):
    def test_git_head_prefers_a_verified_git_ref(self):
        remote = "https://github.com/openai/plugins.git"
        revision = "a" * 40
        with patch.object(collector.subprocess, "check_output", return_value=(revision + "\tHEAD\n").encode()) as git, \
             patch.object(collector.PUBLIC_HTTP, "open") as rest:
            self.assertEqual(collector.git_head(remote), revision)
        self.assertEqual(git.call_args.args[0][-3:], ["--exit-code", remote, "HEAD"])
        rest.assert_not_called()

    def test_git_head_uses_one_public_sha_request_for_a_transient_failure(self):
        remote = "https://github.com/WinRecoveryProject/PluginMarketplace.git"
        revision = "c" * 40
        for failure in (subprocess.TimeoutExpired("git", 30),
                        subprocess.CalledProcessError(128, "git", stderr=b"fatal: connection was reset"),
                        subprocess.CalledProcessError(128, "git", stderr=b"Could not connect to server"),
                        subprocess.CalledProcessError(128, "git", stderr=b"requested URL returned error: 503")):
            with self.subTest(failure=failure), \
                 patch.object(collector.subprocess, "check_output", side_effect=failure), \
                 patch.object(collector.PUBLIC_HTTP, "open", return_value=io.BytesIO(revision.encode())) as rest:
                self.assertEqual(collector.git_head(remote), revision)
            request = rest.call_args.args[0]
            self.assertEqual(request.full_url, "https://api.github.com/repos/WinRecoveryProject/PluginMarketplace/commits/HEAD")
            self.assertEqual(request.get_header("Accept"), "application/vnd.github.sha")
            self.assertIsNone(request.get_header("Authorization"))
            self.assertEqual(rest.call_args.kwargs, {"timeout": 8})
            self.assertEqual(rest.call_count, 1)

    def test_git_head_rejects_invalid_or_unavailable_evidence(self):
        remote = "https://github.com/openai/plugins.git"
        inaccessible = subprocess.CalledProcessError(128, "git", stderr=b"fatal: Authentication failed")
        for output in (inaccessible, ("a" * 40 + "\trefs/tags/wrong\n").encode(), b""):
            with self.subTest(output=output), patch.object(collector.PUBLIC_HTTP, "open") as rest, \
                 patch.object(collector.subprocess, "check_output", side_effect=[output]):
                with self.assertRaises((subprocess.CalledProcessError, ValueError)):
                    collector.git_head(remote)
            rest.assert_not_called()
        for payload in (b"", b"a" * 39, b"a" * 41, b"a" * 40 + b"\n", b"not-a-sha"):
            with self.subTest(payload=payload), \
                 patch.object(collector.PUBLIC_HTTP, "open", return_value=io.BytesIO(payload)), \
                 patch.object(collector.subprocess, "check_output", side_effect=subprocess.TimeoutExpired("git", 30)):
                with self.assertRaises(ValueError):
                    collector.git_head(remote)

    def test_public_manifest_retries_the_same_revision_after_a_transient_failure(self):
        url = "https://raw.githubusercontent.com/openai/plugins/" + "a" * 40 + "/plugins/github/plugin.json"
        expected = b'{"name":"github","version":"0.1.12"}'
        for failure in (TimeoutError(), ConnectionResetError(), URLError(TimeoutError()),
                        collector.IncompleteRead(b""), HTTPError(url, 503, "unavailable", {}, io.BytesIO())):
            with self.subTest(failure=failure), \
                 patch.object(collector.PUBLIC_HTTP, "open", side_effect=[failure, io.BytesIO(expected)]) as get, \
                 patch.object(collector.time, "sleep") as wait:
                self.assertEqual(collector.public_manifest_bytes(url), expected)
                self.assertEqual(get.call_args_list, [call(url, timeout=12), call(url, timeout=5)])
                wait.assert_called_once_with(0.5)

    def test_public_manifest_leaves_permanent_or_repeated_failures_unverified(self):
        url = "https://raw.githubusercontent.com/openai/plugins/" + "a" * 40 + "/plugins/sharepoint/plugin.json"
        for initial, expected_calls in ((HTTPError(url, 404, "missing", {}, None), 1),
                                        (HTTPError(url, 429, "rate limited", {}, None), 1),
                                        (URLError("TLS verification failed"), 1),
                                        (TimeoutError(), 2)):
            with self.subTest(initial=initial), \
                 patch.object(collector.PUBLIC_HTTP, "open", side_effect=initial) as get, \
                 patch.object(collector.time, "sleep"):
                with self.assertRaises(type(initial)):
                    collector.public_manifest_bytes(url)
                self.assertEqual(get.call_count, expected_calls)

    def test_public_contents_fallback_checks_the_same_blob_after_raw_retries(self):
        ref = "a" * 40
        path = "plugins/sharepoint/.codex-plugin/plugin.json"
        raw_url = f"https://raw.githubusercontent.com/openai/plugins/{ref}/{path}"
        api_url = f"https://api.github.com/repos/openai/plugins/contents/{path}?ref={ref}"
        raw = b'{"name":"sharepoint","version":"0.1.7"}'
        digest = hashlib.sha1(f"blob {len(raw)}\0".encode() + raw).hexdigest()
        result = {"type": "file", "path": path, "encoding": "base64", "size": len(raw),
                  "content": base64.encodebytes(raw).decode(), "sha": digest}
        unavailable = HTTPError(raw_url, 503, "unavailable", {}, io.BytesIO())
        with patch.object(collector.PUBLIC_HTTP, "open", side_effect=[
                 TimeoutError(), unavailable, io.BytesIO(json.dumps(result).encode())]) as get, \
             patch.object(collector.time, "sleep"):
            self.assertEqual(collector.remote_manifest_bytes("openai", "plugins", ref, path), raw)
        self.assertEqual(get.call_args_list[:2], [call(raw_url, timeout=12), call(raw_url, timeout=5)])
        request = get.call_args.args[0]
        self.assertEqual(request.full_url, api_url)
        self.assertIsNone(request.get_header("Authorization"))

    def test_public_contents_fallback_does_not_accept_unverified_evidence(self):
        ref = "a" * 40
        path = "plugins/sharepoint/.codex-plugin/plugin.json"
        raw = b"{}"
        valid = {"type": "file", "path": path, "encoding": "base64", "size": len(raw),
                 "content": base64.encodebytes(raw).decode(),
                 "sha": hashlib.sha1(f"blob {len(raw)}\0".encode() + raw).hexdigest()}
        for overrides in ({"path": "wrong.json"}, {"sha": "0" * 40}, {"size": 7},
                          {"type": "symlink"}, {"content": "!"}):
            with self.subTest(overrides=overrides), \
                 patch.object(collector, "public_manifest_bytes", side_effect=TimeoutError()), \
                 patch.object(collector.PUBLIC_HTTP, "open", return_value=io.BytesIO(
                     json.dumps({**valid, **overrides}).encode())):
                with self.assertRaises(ValueError):
                    collector.remote_manifest_bytes("openai", "plugins", ref, path)

    def test_public_contents_fallback_does_not_retry_permission_or_tls_errors(self):
        url = "https://raw.githubusercontent.com/openai/plugins/" + "a" * 40 + "/plugin.json"
        for failure in (HTTPError(url, 403, "forbidden", {}, None), HTTPError(url, 404, "missing", {}, None),
                        HTTPError(url, 429, "rate limited", {}, None), URLError("TLS verification failed")):
            with self.subTest(failure=failure), patch.object(collector.PUBLIC_HTTP, "open", side_effect=failure) as get:
                with self.assertRaises(type(failure)):
                    collector.remote_manifest_bytes("openai", "plugins", "a" * 40, "plugin.json")
                self.assertEqual(get.call_count, 1)

    def test_publications_respect_pinned_git_revision(self):
        origin = "https://github.com/example/marketplace.git"
        vendor = "https://github.com/example/plugin.git"
        marketplace_revision, default, pin = "a" * 40, "b" * 40, "c" * 40
        default_source = {"source": "git-subdir", "url": vendor, "path": "plugins/example"}
        cases = [
            ({"sha": pin}, pin, "2.0.0"),
            ({"sha": "  " + pin.upper() + " ", "ref": "release/another"}, pin, "2.0.0"),
            ({"sha": "  ", "ref": "  "}, default, "1.0.0"),
            ({}, default, "1.0.0"),
            ({"sha": pin[:12]}, None, None),
            ({"sha": 7}, None, None),
            ({"ref": "release/another"}, None, None),
            ({"sha": pin, "ref": []}, None, None),
        ]
        for selectors, expected_revision, version in cases:
            with self.subTest(selectors=selectors):
                manifest = {"name": "market", "plugins": [
                    {"name": "example", "source": {**default_source, **selectors}},
                ]}

                def read_manifest(owner, repo, revision, path):
                    self.assertEqual((owner, repo), ("example", "plugin"))
                    self.assertEqual(revision, expected_revision)
                    return json.dumps({"name": "example", "version": version}).encode()

                with patch.object(collector, "command", side_effect=[origin.encode(), json.dumps(manifest).encode()]), \
                     patch.object(collector, "git_head", side_effect=lambda url: marketplace_revision if url == origin else default), \
                     patch.object(collector, "remote_manifest_bytes", side_effect=read_manifest) as read:
                    result = collector.capture_publications(Path("market"))
                self.assertEqual(result["expected"], ["example@market"])
                if expected_revision is None:
                    self.assertEqual(result["entries"], [])
                    read.assert_not_called()
                else:
                    self.assertEqual(result["entries"][0]["version"], version)
                    self.assertEqual(result["entries"][0]["source"]["revision"], expected_revision)

    def test_publications_read_valid_git_root_and_subdirectory_sources(self):
        origin = "https://github.com/example/marketplace.git"
        vendor = "https://github.com/example/plugin.git"
        default, pin = "b" * 40, "c" * 40
        cases = [
            ({"source": "url"}, "", default),
            ({"source": "url", "path": None, "sha": pin, "ref": "release/v2"}, "", pin),
            ({"source": "url", "path": " ./plugins/example "}, "plugins/example/", default),
            ({"source": "git-subdir", "path": "./plugins/example", "sha": pin}, "plugins/example/", pin),
            ({"source": "git-subdir", "path": "."}, "", default),
        ]
        for source, prefix, revision in cases:
            with self.subTest(source=source):
                manifest_path = prefix + ".codex-plugin/plugin.json"
                marketplace = {"name": "market", "plugins": [
                    {"name": "example", "source": {"url": vendor, **source}},
                ]}

                def manifest(_owner, _repository, _revision, path):
                    if path == manifest_path:
                        return b'{"name":"example","version":"2.1.0"}'
                    raise HTTPError("fixture", 404, "missing", {}, None)

                with patch.object(collector, "command", side_effect=[origin.encode(), json.dumps(marketplace).encode()]), \
                     patch.object(collector, "git_head", side_effect=lambda url: "a" * 40 if url == origin else default), \
                     patch.object(collector, "remote_manifest_bytes", side_effect=manifest) as read:
                    result = collector.capture_publications(Path("market"))
                self.assertEqual(read.call_args_list, [call("example", "plugin", revision, manifest_path),
                                                       call("example", "plugin", revision, prefix + "plugin.json")])
                self.assertEqual(result, {"expected": ["example@market"], "entries": [
                    {"id": "example@market", "version": "2.1.0",
                     "source": {"url": vendor, "revision": revision, "path": manifest_path}},
                ]})

    def test_publications_leave_invalid_root_source_selectors_unverified(self):
        origin = "https://github.com/example/marketplace.git"
        vendor = "https://github.com/example/plugin.git"
        cases = [
            {"source": "url", "path": path}
            for path in ("", ".", "./", "../plugin", "/plugin", "plugins/../example", 1, [])
        ] + [
            {"source": "url", "ref": "release/v2"},
            {"source": "git-subdir"},
            {"source": "git-subdir", "path": "../plugin"},
            {"source": "github"},
        ]
        for source in cases:
            with self.subTest(source=source):
                marketplace = {"name": "market", "plugins": [
                    {"name": "example", "source": {"url": vendor, **source}},
                ]}
                with patch.object(collector, "command", side_effect=[origin.encode(), json.dumps(marketplace).encode()]), \
                     patch.object(collector, "git_head", return_value="a" * 40), \
                     patch.object(collector, "remote_manifest_bytes") as read:
                    result = collector.capture_publications(Path("market"))
                self.assertEqual(result, {"expected": ["example@market"], "entries": []})
                read.assert_not_called()

    def test_relative_marketplace_sources_read_exact_origin_revision(self):
        origin = "https://github.com/example/marketplace.git"
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)

            def git(*args):
                return subprocess.check_output(
                    ["git", "-C", str(root), "-c", "user.name=Studio fixture",
                     "-c", "user.email=studio@example.invalid", "-c", "commit.gpgsign=false",
                     "-c", "core.hooksPath=.disabled-fixture-hooks", *args],
                    stderr=subprocess.PIPE,
                ).decode().strip()

            def write(path, data):
                file = root / path
                file.parent.mkdir(parents=True, exist_ok=True)
                file.write_text(json.dumps(data), encoding="utf-8")

            git("-c", "init.templateDir=", "init", "--quiet")
            git("remote", "add", "origin", origin)
            catalog = ".agents/plugins/marketplace.json"
            manifest = "plugins/example/.codex-plugin/plugin.json"
            write(catalog, {"name": "market", "plugins": [
                {"name": "example", "source": "./plugins/example"},
                {"name": "root-plugin", "source": "./"},
                {"name": "missing", "source": "./plugins/missing"},
            ]})
            write(manifest, {"name": "example", "version": "2.1.0"})
            write("plugin.json", {"name": "root-plugin", "version": "1.0.0"})
            git("add", "--all")
            git("commit", "--quiet", "-m", "Publish fixture manifests")
            published = git("rev-parse", "HEAD")
            write(manifest, {"name": "example", "version": "9.0.0"})
            git("commit", "--quiet", "-am", "Change the local fixture")
            git("replace", published, git("rev-parse", "HEAD"))
            write(manifest, {"name": "example", "version": "99.0.0"})
            write(catalog, {"name": "tampered-working-tree", "plugins": []})

            with patch.object(collector, "git_head", return_value=published) as resolve, \
                 patch.object(collector, "remote_manifest_bytes") as remote:
                result = collector.capture_publications(root)
            resolve.assert_called_once_with(origin)
            remote.assert_not_called()
            self.assertEqual(result, {
                "expected": ["example@market", "root-plugin@market", "missing@market"],
                "entries": [
                    {"id": "example@market", "version": "2.1.0",
                     "source": {"url": origin, "revision": published, "path": manifest}},
                    {"id": "root-plugin@market", "version": "1.0.0",
                     "source": {"url": origin, "revision": published, "path": "plugin.json"}},
                ],
            })

    def test_invalid_relative_marketplace_sources_do_not_read_plugin_objects(self):
        origin = "https://github.com/example/marketplace.git"
        paths = ("", "plugins/example", "../plugins/example", "./../plugins/example",
                 "./plugins/../example", "././plugins/example", "/plugins/example",
                 "C:/plugins/example", r"./plugins\example", ".//plugins/example",
                 "./plugins/example ", "https://github.com/example/plugin")
        catalog = {"name": "market", "plugins": [
            {"name": f"example-{n}", "source": path} for n, path in enumerate(paths)
        ]}
        with patch.object(collector, "command", side_effect=[origin.encode(), json.dumps(catalog).encode()]) as git, \
             patch.object(collector, "git_head", return_value="a" * 40), \
             patch.object(collector, "remote_manifest_bytes") as remote:
            result = collector.capture_publications(Path("market"))
        self.assertEqual(result, {"expected": [f"example-{n}@market" for n in range(len(paths))], "entries": []})
        self.assertEqual(git.call_count, 2)
        remote.assert_not_called()

    def test_truncated_remote_head_preserves_available_and_pinned_publications(self):
        origin = "https://github.com/example/marketplace.git"
        unreliable = "https://github.com/example/unstable.git"
        reliable = "https://github.com/example/available.git"
        pinned_revision = "c" * 40
        manifest = {"name": "market", "plugins": [
            {"name": "unstable", "source": {
                "source": "git-subdir", "url": unreliable, "path": "plugins/unstable"}},
            {"name": "pinned", "source": {
                "source": "git-subdir", "url": unreliable, "path": "plugins/pinned", "sha": pinned_revision}},
            {"name": "available", "source": {
                "source": "git-subdir", "url": reliable, "path": "plugins/available"}},
        ]}

        def read_head(url):
            if url == unreliable:
                raise collector.IncompleteRead(b"")
            return "a" * 40 if url == origin else "b" * 40

        def read_manifest(owner, repo, revision, path):
            name = path.split("/")[1]
            self.assertIn(name, ("pinned", "available"))
            self.assertEqual(revision, pinned_revision if name == "pinned" else "b" * 40)
            return json.dumps({"name": name, "version": "1.0.0"}).encode()

        with patch.object(collector, "command", side_effect=[origin.encode(), json.dumps(manifest).encode()]), \
             patch.object(collector, "git_head", side_effect=read_head), \
             patch.object(collector, "remote_manifest_bytes", side_effect=read_manifest):
            result = collector.capture_publications(Path("market"))
        self.assertEqual(result["expected"], ["unstable@market", "pinned@market", "available@market"])
        self.assertEqual([row["id"] for row in result["entries"]], ["pinned@market", "available@market"])

    def test_unreadable_pin_does_not_fall_back_to_default_head(self):
        origin = "https://github.com/example/marketplace.git"
        vendor = "https://github.com/example/plugin.git"
        pin = "c" * 40
        manifest = {"name": "market", "plugins": [{"name": "example", "source": {
            "source": "git-subdir", "url": vendor, "path": "plugins/example", "sha": pin,
        }}]}
        with patch.object(collector, "command", side_effect=[origin.encode(), json.dumps(manifest).encode()]), \
             patch.object(collector, "git_head", side_effect=lambda url: "a" * 40 if url == origin else "b" * 40), \
             patch.object(collector, "remote_manifest_bytes", side_effect=HTTPError("fixture", 404, "missing", {}, None)) as read:
            result = collector.capture_publications(Path("market"))
        self.assertEqual(result, {"expected": ["example@market"], "entries": []})
        self.assertTrue(read.call_args_list)
        self.assertTrue(all(item.args[2] == pin for item in read.call_args_list))

    def test_scoped_installation_rejects_out_of_scope_or_incomplete_results(self):
        namespace = "winrecoveryproject-digital"
        for response in ({"installed":[{"pluginId":"one@other", "version":"1.0.0"}]},
                         {"installed":[], "marketplaceLoadErrors":["missing"]},
                         {"installed":[{"pluginId":"one@created-by-me-remote", "version":"1.0.0"}]}):
            with self.subTest(response=response), patch.object(collector, "command", return_value=json.dumps(response).encode()):
                self.assertIsNone(collector.capture_marketplace_installations("codex", namespace, 30))

    def test_configured_fallback_keeps_each_verified_ordinary_scope(self):
        published = {"expected": ["studio@winrecoveryproject-digital"]}
        listed = {"marketplaces": [
            {"name": name} for name in ("openai-bundled", "openai-curated", "ordinary-fails",
                                         "winrecoveryproject-digital", "openai-curated-remote",
                                         "workspace-directory", "created-by-me-remote", "--unsafe")
        ]}

        def run(_exe, *args, timeout, check_marketplace):
            self.assertEqual(timeout, 30)
            self.assertTrue(check_marketplace)
            if args == ("plugin", "marketplace", "list", "--json"):
                return json.dumps(listed).encode()
            self.assertEqual(args[:3], ("plugin", "list", "--marketplace"))
            self.assertEqual(args[4:], ("--json",))
            name = args[3]
            if name == "ordinary-fails":
                raise subprocess.TimeoutExpired(args, 30)
            self.assertIn(name, {"openai-bundled", "openai-curated", "winrecoveryproject-digital"})
            rows = [] if name == "openai-curated" else [{"pluginId": "studio@" + name}]
            return json.dumps({"installed": rows}).encode()

        with patch.object(collector, "command", side_effect=run) as command:
            snapshots = collector.capture_configured_installations("codex", published, 30)
        self.assertEqual(command.call_count, 5)
        self.assertEqual([row["namespace"] for row in snapshots],
                         ["openai-bundled", "openai-curated", "winrecoveryproject-digital"])
        self.assertEqual(snapshots[1]["data"], {"installed": []})

    def test_registry_failure_keeps_published_scope_probe(self):
        published = {"expected": ["studio@winrecoveryproject-digital"]}
        with patch.object(collector, "command", side_effect=[subprocess.TimeoutExpired("codex", 30),
                                                            b'{"installed":[]}']) as command:
            snapshots = collector.capture_configured_installations("codex", published, 30)
        self.assertEqual(command.call_count, 2)
        self.assertEqual([row["namespace"] for row in snapshots], ["winrecoveryproject-digital"])

    def test_targeted_vendor_installations_require_stable_native_account(self):
        namespace = "openai-curated-remote"
        plugin = "github@" + namespace
        vendor = {"installed": [{"pluginId": plugin, "version": "1.2.3", "enabled": True, "installed": True}],
                  "available": [{"pluginId": plugin, "version": "1.2.3"}]}
        active = {"account": {"planType": "plus"}, "workspaceRouting": {"chatgptAccountId": "personal"}}
        for after, expected in ((active, vendor),
                                ({**active, "workspaceRouting": {"chatgptAccountId": "different"}}, None),
                                ({**active, "account": {"planType": "business"}}, None)):
            with self.subTest(after=after):
                responses = [{}, active, {"marketplaces": [{"name": "created-by-me-remote", "plugins": []}]}, after]
                process = SimpleNamespace(stdin=io.BytesIO(), stdout=io.BytesIO(b"".join([
                    json.dumps({"id": key, "result": data}).encode() + b"\n"
                    for key, data in enumerate(responses)
                ])), poll=lambda: 0, wait=lambda **_kwargs: 0)
                with patch.object(collector.subprocess, "Popen", return_value=process):
                    fingerprint, native, result = collector.capture_native(
                        "codex", Path("workspace"), "personal", {plugin}, lambda _send: vendor)
                self.assertEqual(result, expected)
                if expected:
                    self.assertTrue(fingerprint)
                    self.assertEqual(native["marketplaces"][-1],
                        {"name": namespace, "targeted": True, "plugins": [{
                            "id": plugin, "localVersion": "1.2.3", "installed": True, "enabled": True,
                        }]})
                else:
                    self.assertIsNone(fingerprint)
                    self.assertEqual(native["marketplaces"], [])

    def test_component_inventory_is_kept_only_under_the_same_native_account_scope(self):
        active = {"account": {"planType": "plus"}, "workspaceRouting": {"chatgptAccountId": "personal"}}
        scope_change = {**active, "workspaceRouting": {"chatgptAccountId": "different"}}
        components = {"apps": {"status": "OBSERVED", "issue": None, "items": []}}
        for after in (active, scope_change):
            with self.subTest(after=after):
                responses = [{}, active, {"marketplaces": []}, after]
                process = SimpleNamespace(stdin=io.BytesIO(), stdout=io.BytesIO(b"".join([
                    json.dumps({"id": key, "result": data}).encode() + b"\n"
                    for key, data in enumerate(responses)
                ])), poll=lambda: 0, wait=lambda **_kwargs: 0)
                with patch.object(collector.subprocess, "Popen", return_value=process), \
                     patch.object(collector, "capture_components", return_value=components):
                    fingerprint, native, _ = collector.capture_native(
                        "codex", Path("marketplace"), "personal", set(), component_cwd=Path("workspace"))
                if after is active:
                    self.assertTrue(fingerprint)
                    self.assertEqual(native["components"], components)
                else:
                    self.assertIsNone(fingerprint)
                    self.assertNotIn("components", native)

    def test_provider_success_retains_installations_outside_declared_pairs_during_cli_failure(self):
        namespace = "openai-curated-remote"
        owned = "one@winrecoveryproject-digital"
        mapped, extra = ("one@" + namespace, "unknown@" + namespace)
        data = {"installed": [
            {"pluginId": mapped, "version": "2.0.0", "enabled": True},
            {"pluginId": extra, "version": None, "enabled": False},
        ], "available": [{"pluginId": mapped, "version": "2.1.0"}]}

        def command(_codex, *args, **_kwargs):
            if args == ("plugin", "list", "--marketplace", namespace, "--available", "--json"):
                return json.dumps(data).encode()
            raise subprocess.TimeoutExpired(args, 30)

        native = {"marketplaces": [{"name": "created-by-me-remote", "plugins": []}], "marketplaceLoadErrors": []}
        with tempfile.TemporaryDirectory() as path:
            root = Path(path)
            mappings = root / "counterparts.json"
            mappings.write_text(json.dumps([{"publishedId": owned, "catalogId": mapped}]), encoding="utf8")
            args = SimpleNamespace(codex=root, marketplace=root, account="personal", host="Acer",
                                   counterparts=mappings, previous=None)
            with patch.object(collector, "command", side_effect=command), \
                 patch.object(collector, "capture_native", return_value=("a" * 64, native, None)), \
                 patch.object(collector, "capture_publications", return_value={"expected":[owned],"entries":[]}):
                captured = collector.capture(args)
        self.assertEqual(captured["inventory"]["cliFailure"], "TIMEOUT")
        scoped, = [row for row in captured["inventory"]["current"] if row["kind"] == "scoped-cli"]
        self.assertEqual(scoped["namespace"], namespace)
        self.assertEqual([(row["pluginId"], row["version"], row["enabled"]) for row in scoped["data"]["installed"]],
                         [(mapped, "2.0.0", True), (extra, None, False)])
        self.assertEqual(captured["catalogs"][0]["data"]["installed"], [{"pluginId": mapped, "version": "2.0.0"}])

    def test_non_plugin_commands_keep_default_budget(self):
        result = subprocess.CompletedProcess(["git", "status"], 0, stdout=b"clean")
        with patch.object(collector, "bounded_run", return_value=result) as run:
            self.assertEqual(collector.command("git", "status"), b"clean")
        self.assertEqual(run.call_args.kwargs["timeout"], 30)
        self.assertEqual(run.call_args.kwargs["stderr"], subprocess.DEVNULL)
        self.assertEqual(run.call_args.kwargs["stdout_limit"], collector.COMMAND_OUTPUT_LIMIT)

    def test_command_output_budget_terminates_and_reaps_child(self):
        real_popen = collector.subprocess.Popen
        for descriptor, stderr, label in ((1, subprocess.DEVNULL, "stdout"),
                                          (2, subprocess.PIPE, "stderr")):
            children = []

            def start(*args, **kwargs):
                child = real_popen(*args, **kwargs)
                children.append(child)
                return child

            program = f"import os\nwhile True: os.write({descriptor}, b'x' * 1024)"
            with self.subTest(label=label), patch.object(collector.subprocess, "Popen", side_effect=start):
                with self.assertRaisesRegex(collector.OutputLimitExceeded, f"Command {label} exceeds byte limit"):
                    collector.bounded_run(
                        [sys.executable, "-c", program], env=collector.ENV, stderr=stderr, timeout=5,
                        stdout_limit=1024, stderr_limit=1024,
                    )
            self.assertEqual(len(children), 1)
            self.assertIsNotNone(children[0].returncode)

    def test_native_output_limit_precedes_parsing_and_bounds_queue(self):
        class OversizedProcess:
            def __init__(self):
                self.stdin = io.BytesIO()
                self.stdout = io.BytesIO(b'{' + b'x' * 64 + b'}\n')
                self.returncode = None
                self.terminated = False
                self.reaped = False

            def poll(self):
                return self.returncode

            def terminate(self):
                self.terminated = True
                self.returncode = -15

            def kill(self):
                self.returncode = -9

            def wait(self, **_kwargs):
                self.reaped = True
                return self.returncode

        process = OversizedProcess()
        real_queue = collector.queue.Queue
        with patch.object(collector, "NATIVE_RPC_LINE_LIMIT", 32), \
             patch.object(collector.queue, "Queue", wraps=real_queue) as queues, \
             patch.object(collector.json, "loads", wraps=collector.json.loads) as loads, \
             patch.object(collector.subprocess, "Popen", return_value=process):
            fingerprint, native, vendor = collector.capture_native(
                "codex", Path("workspace"), "personal", set())
        self.assertIsNone(fingerprint)
        self.assertIsNone(vendor)
        self.assertEqual(native, {"marketplaces": [],
                                 "marketplaceLoadErrors": ["Active native catalog unavailable"]})
        loads.assert_not_called()
        queues.assert_called_once_with(maxsize=collector.NATIVE_RPC_QUEUE_LIMIT)
        self.assertTrue(process.terminated)
        self.assertTrue(process.reaped)

    def test_invalid_vendor_catalog_preserves_current_and_published_evidence(self):
        vendor = "one@openai-curated-remote"
        fingerprint = "a" * 64
        native = {"marketplaces": [{"name": "workspace-directory", "plugins": []}], "marketplaceLoadErrors": []}
        publications = {"expected": ["one@winrecoveryproject-digital"], "entries": []}
        with tempfile.TemporaryDirectory() as directory_path:
            root = Path(directory_path)
            mappings = root / "mappings.json"
            mappings.write_text(json.dumps([{"publishedId": publications["expected"][0], "catalogId": vendor}]),
                                encoding="utf-8")
            args = SimpleNamespace(codex=root, marketplace=root, account="business",
                                   host="Acer", counterparts=mappings, previous=None)

            for payload in (None, [], {"installed": [], "available": None},
                            {"installed": [], "available": [None]},
                            {"installed": [], "available": [{"pluginId": vendor, "version": []}]}):
                with self.subTest(payload=payload):
                    def command(*cmd, **_kwargs):
                        reply = payload if "--marketplace" in cmd else {"installed": []}
                        return json.dumps(reply).encode()

                    with patch.object(collector, "command", side_effect=command), \
                         patch.object(collector, "capture_native", return_value=(fingerprint, native, None)), \
                         patch.object(collector, "capture_publications", return_value=publications):
                        capture = collector.capture(args)

                    self.assertEqual(capture["catalogs"], [{"namespace": "openai-curated-remote", "exitCode": 2}])
                    self.assertEqual(capture["inventory"]["current"][0]["data"], {"installed": []})
                    self.assertEqual(capture["inventory"]["current"][1]["data"], native)
                    self.assertEqual(capture["published"], publications)

    def test_optional_cli_failure_preserves_independent_evidence(self):
        owned = "one@winrecoveryproject-digital"
        native = "dev-business@workspace-directory"
        other = "dev-personal@created-by-me-remote"
        vendor = "one@openai-curated-remote"
        fingerprint = "a" * 64
        directory = {"marketplaces": [{"name": "workspace-directory", "plugins": [
            {"id": native, "installed": True, "localVersion": "1.2.1", "version": "1.2.1"}
        ]}], "marketplaceLoadErrors": []}
        publications = {"expected": [owned], "entries": [{"id": owned, "version": "1.2.1"}]}
        history = {"installed": [{"pluginId": row, "version": "1.2.0", "enabled": True, "installed": True}
                                 for row in (owned, native, other)]}
        available = {"installed": [], "available": [{"pluginId": vendor, "version": "1.2.2"}]}
        successful = {"installed": [{"pluginId": owned, "version": "1.2.1", "enabled": True, "installed": True}]}

        with tempfile.TemporaryDirectory() as directory_path:
            root = Path(directory_path)
            previous = root / "previous.json"
            previous.write_text(json.dumps(history), encoding="utf-8")
            mappings = root / "mappings.json"
            mappings_payload = [{"publishedId": owned, "catalogId": native},
                                {"publishedId": owned, "catalogId": vendor, "searchTerm": "Known vendor name"}]
            mappings.write_text(json.dumps(mappings_payload), encoding="utf-8")
            args = SimpleNamespace(codex=root, marketplace=root, account="business",
                                   host="Acer", counterparts=mappings, previous=previous)
            good = json.dumps(successful).encode()
            warning = b"Warning: failed to list remote marketplace plugins: provider details"
            for account, budget, response, full_warning, vendor_warning, reason in (
                ("business", 110, subprocess.TimeoutExpired("codex", 110), b"", b"", "TIMEOUT"),
                ("business", 110, subprocess.CalledProcessError(1, "codex"), b"", b"", "FAILED"),
                ("business", 110, b'{"installed":{}}', b"", b"", "FAILED"),
                ("business", 110, b'{"installed":[{}]}', b"", b"", "FAILED"),
                ("business", 110, b'{"installed":[],"marketplaceLoadErrors":["incomplete"]}', b"", b"", "FAILED"),
                ("business", 110, good, warning, b"", "FAILED"),
                ("business", 110, good, b"", warning, None),
                ("business", 110, good, b"Unrelated diagnostic", b"", None),
                ("personal", 75, good, b"", b"", None),
                ("personal", 75, subprocess.TimeoutExpired("codex", 75), b"", b"", "TIMEOUT"),
                ("personal", 75, good, b"", warning, None),
            ):
                args.account = account
                active_directory = directory if account == "business" else {
                    "marketplaces": [{"name": "created-by-me-remote", "plugins": []}], "marketplaceLoadErrors": [],
                }
                with self.subTest(account=account, reason=reason, warning=full_warning or vendor_warning):
                    def run(cmd, *, timeout, stderr, **_kwargs):
                        self.assertEqual(stderr, subprocess.PIPE)
                        ordinary_budget = 110 if account == "business" else 30
                        if cmd[1:] == ["plugin", "marketplace", "list", "--json"]:
                            self.assertEqual(timeout, ordinary_budget)
                            return subprocess.CompletedProcess(cmd, 0, b'{"marketplaces":[]}', b"")
                        if "--marketplace" in cmd:
                            if cmd[cmd.index("--marketplace") + 1] == "winrecoveryproject-digital":
                                self.assertEqual(timeout, ordinary_budget)
                                self.assertNotIn("--available", cmd)
                                return subprocess.CompletedProcess(cmd, 0, good, b"")
                            self.assertEqual(timeout, budget)
                            return subprocess.CompletedProcess(cmd, 0, json.dumps(available).encode(), vendor_warning)
                        self.assertEqual(timeout, budget)
                        if isinstance(response, Exception):
                            raise response
                        return subprocess.CompletedProcess(cmd, 0, response, full_warning)

                    with patch.object(collector, "bounded_run", side_effect=run) as run_mock, \
                         patch.object(collector, "capture_native", return_value=(fingerprint, active_directory, None)) as capture_native, \
                         patch.object(collector, "capture_publications", return_value=publications):
                        capture = collector.capture(args)

                    self.assertEqual(run_mock.call_count, 4 if reason else 2)
                    self.assertEqual(capture_native.call_args.args[:4], (root, root, account, {native, vendor}))
                    self.assertTrue(callable(capture_native.call_args.args[4]))
                    self.assertEqual(capture["scope"]["workspaceFingerprint"], fingerprint)
                    self.assertEqual(capture["published"], publications)
                    if vendor_warning:
                        self.assertEqual(capture["catalogs"], [{"namespace": "openai-curated-remote", "exitCode": 2}])
                        send = object()
                        with patch.object(collector, "capture_vendor_details") as details:
                            capture_native.call_args.args[4](send)
                        details.assert_called_once_with(send, mappings_payload)
                        self.assertEqual(capture["counterparts"], [
                            {"publishedId": owned, "catalogId": native}, {"publishedId": owned, "catalogId": vendor},
                        ])
                    else:
                        self.assertEqual(capture["catalogs"][0]["data"], available)
                    inventory = capture["inventory"]
                    self.assertEqual(inventory["current"][-1]["data"], active_directory)
                    self.assertEqual(inventory["historical"][0]["data"], {"installed": history["installed"][:1]})
                    if reason:
                        self.assertEqual(inventory["cliFailure"], reason)
                        self.assertEqual([row["kind"] for row in inventory["current"]], ["scoped-cli", "scoped-cli", "catalog"])
                        self.assertEqual(inventory["current"][0]["namespace"], "winrecoveryproject-digital")
                        self.assertEqual(inventory["current"][0]["data"], successful)
                    else:
                        self.assertNotIn("cliFailure", inventory)
                        self.assertEqual(inventory["current"][0]["data"], successful)

if __name__ == "__main__":
    unittest.main()
```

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
