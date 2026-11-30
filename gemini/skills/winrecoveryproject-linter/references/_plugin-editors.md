# Plugin files: winrecoveryproject-linter — `editors/`

Source: `plugins/winrecoveryproject-linter`. Files outside the `skills/*` folders, embedded as text.

## File: `editors/claude/overlay/.claude-plugin/plugin.json`

```json
{
  "name": "winrecoveryproject-linter",
  "version": "0.1.7",
  "description": "Run local lint checks with explicit language coverage and findings.",
  "author": {
    "name": "Zilvereyes",
    "url": "https://github.com/WinRecoveryProject"
  },
  "repository": "https://github.com/WinRecoveryProject/WinRecoveryProjectLinter",
  "license": "MIT",
  "commands": [
    "./commands/wrp-lint.md"
  ]
}
```

## File: `editors/claude/overlay/README.md`

### WinRecoveryProjectLinter for Claude

~~~text
/plugin install winrecoveryproject-linter --marketplace WinRecoveryProject/PluginMarketplace
~~~

Use the `lint-project` skill or the plugin's `wrp-lint` command to scan a local project. The packaged launcher requires Node.js 24 or newer.

```text
node ./scripts/wrp-lint.mjs scan "<project-root>" --types lua,xml,toc --format json
```

Scans report language coverage, findings and missing tools. Use the `setup-linters` skill or the launcher's `setup` command when you want to prepare the pinned tools. See the upstream repository for supported languages and runtime requirements.

[Privacy policy](PRIVACY.md) · [Terms](TERMS.md)

## File: `editors/claude/overlay/commands/wrp-lint.md`

---
description: Scan selected project file types and report lint coverage and findings.
---

Use the lint-project skill on the requested project. Use Node.js 24 or newer. Open the plugin's own `scripts/wrp-lint.mjs` using the absolute plugin directory, and run `doctor` followed by `scan` with the same selected file types and the project directory as an explicit argument. Report incomplete checks separately from findings. Install pinned tools only when the user has asked for setup.

## File: `editors/claude/package.py`

```python
"""Build the Claude Code plugin package of WinRecoveryProjectLinter from this source tree.

The package is the engine (bin/wrp-lint.mjs ships as scripts/wrp-lint.mjs, the Claude plugin script
directory), its sources, adapters, configuration, licenses and skills, plus the Claude-only files in
editors/claude/overlay. The plugin version always equals package.json. The zip is deterministic.

Usage: python -I -B editors/claude/package.py --out <destination>.zip
"""
from __future__ import annotations

import argparse
import hashlib
import json
import zipfile
from pathlib import Path

EDITOR = Path(__file__).resolve().parent
ROOT = EDITOR.parents[1]
OVERLAY = EDITOR / "overlay"
FIXED_TIME = (1980, 1, 1, 0, 0, 0)

# Source members copied as they are.
TOP_FILES = ("LICENSE", "PRIVACY.md", "TERMS.md", "THIRD-PARTY-NOTICES.md", "npm-shrinkwrap.json", "package-lock.json")
TREES = ("adapters", "config", "licenses", "skills", "src")
EXCLUDED = {"config/native-package.json"}
EXTRA = ("assets/logo.png",)
CLI = ("bin/wrp-lint.mjs", "scripts/wrp-lint.mjs")

# The Claude package runs the CLI from scripts/; every reference must move with it.
CLI_REWRITES = {
    "npm-shrinkwrap.json": ('"wrp-lint": "bin/wrp-lint.mjs"', '"wrp-lint": "scripts/wrp-lint.mjs"', 1),
    "package-lock.json": ('"wrp-lint": "bin/wrp-lint.mjs"', '"wrp-lint": "scripts/wrp-lint.mjs"', 1),
    "skills/lint-project/SKILL.md": ('"<plugin-directory>/bin/wrp-lint.mjs"', '"<plugin-directory>/scripts/wrp-lint.mjs"', 2),
    "skills/setup-linters/SKILL.md": ('"<plugin-directory>/bin/wrp-lint.mjs"', '"<plugin-directory>/scripts/wrp-lint.mjs"', 1),
}
PACKAGE_FILES = ["scripts", "src", "adapters", "config", "skills", "commands", ".claude-plugin", "assets", "licenses",
                 "README.md", "LICENSE", "THIRD-PARTY-NOTICES.md", "PRIVACY.md", "TERMS.md"]

def text(path: Path) -> str:
    return path.read_text(encoding="utf-8").replace("\r\n", "\n")

def members() -> dict[str, bytes]:
    out: dict[str, bytes] = {}
    for name in TOP_FILES + EXTRA:
        out[name] = (ROOT / name).read_bytes()
    for tree in TREES:
        for path in sorted((ROOT / tree).rglob("*")):
            rel = path.relative_to(ROOT).as_posix()
            if path.is_file() and rel not in EXCLUDED:
                out[rel] = path.read_bytes()
    out[CLI[1]] = (ROOT / CLI[0]).read_bytes()
    for name, (old, new, count) in CLI_REWRITES.items():
        content = out[name].decode("utf-8")
        if content.count(old) != count:
            raise SystemExit(f"Review the Claude adaptation of {name}: expected {count} occurrence(s) of {old}")
        out[name] = content.replace(old, new).encode("utf-8")
    package = json.loads(text(ROOT / "package.json"))
    package["bin"] = {"wrp-lint": CLI[1]}
    package["scripts"] = {"check": f"node --check {CLI[1]}"}
    package["files"] = PACKAGE_FILES
    out["package.json"] = (json.dumps(package, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    for path in sorted(OVERLAY.rglob("*")):
        if path.is_file():
            out[path.relative_to(OVERLAY).as_posix()] = path.read_bytes()
    manifest = json.loads(text(OVERLAY / ".claude-plugin/plugin.json"))
    manifest["version"] = package["version"]
    out[".claude-plugin/plugin.json"] = (json.dumps(manifest, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    return out

def build(destination: Path) -> dict:
    files = members()
    destination.parent.mkdir(parents=True, exist_ok=True)
    # Stored, like the native package, so the bytes do not depend on the zlib version.
    with zipfile.ZipFile(destination, mode="x", compression=zipfile.ZIP_STORED) as archive:
        for name in sorted(files):
            info = zipfile.ZipInfo(name, date_time=FIXED_TIME)
            info.compress_type = zipfile.ZIP_STORED
            info.external_attr = (0o755 if name == CLI[1] else 0o644) << 16
            archive.writestr(info, files[name])
    return {"version": json.loads(files[".claude-plugin/plugin.json"])["version"], "files": len(files),
            "path": str(destination), "sha256": hashlib.sha256(destination.read_bytes()).hexdigest()}

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--out", type=Path, required=True)
    print(json.dumps(build(parser.parse_args().out)))
```

## File: `editors/vscode/README.md`

### WinRecoveryProjectLinter for Visual Studio Code

Run the same WinRecoveryProjectLinter 0.1.7 engine from VS Code. The VSIX bundles the engine independently of Codex.

1. Use desktop VS Code 1.90 or later and Node.js 24 or later. If VS Code cannot find Node through its host PATH, set `wrpLinter.nodePath` in User Settings to an absolute Node executable outside the project.
2. Open a trusted local workspace.
3. In the Command Palette, run **WinRecoveryProjectLinter: Scan Workspace Folder** or **WinRecoveryProjectLinter: Check Linter Availability**. In a multi-root workspace, select the folder to check.

Open **Problems** to navigate findings and the **WinRecoveryProjectLinter** Output channel to see checked file counts, missing adapters and coverage gaps. The linter scans saved files. An incomplete report can still contain findings for the families that were checked.

The scan uses the existing data-only `.wrp-lint.json` for language selection, excluded paths and the SQL dialect. The VSIX contains the runner, adapters and pinned dependency metadata. If the host has already prepared the compatible per-user linter cache, the extension uses it. Otherwise use the CLI's explicit setup command to prepare the selected adapters:

```text
node "<extension directory>/core/bin/wrp-lint.mjs" setup "<workspace folder>" --detected
```

Scan and Check Availability are manual and read-only. Both use local tools and avoid telemetry, cloud services, automatic setup and execution of project code. Setup may download pinned tools from the public registry when you start it yourself. External language tools such as PowerShell, Bash or Python have their own local prerequisites. See the [CLI documentation](https://github.com/WinRecoveryProject/WinRecoveryProjectLinter) for supported languages and limits.

#### Build

From the repository root, run the following command with an existing copy of Microsoft's `@vscode/vsce` 3.7.1. The packager uses the repository's native whitelist to stage the checked core files, verifies the official VSIX output and normalizes ZIP member order and timestamps.

```text
python -I -B editors/vscode/package-vsix.py --vsce "<path to @vscode/vsce/vsce>" --out "<destination>/winrecoveryproject-linter-0.1.7.vsix"
node --test editors/vscode/runner.test.cjs
```

## File: `editors/vscode/extension.cjs`

```javascript
const path = require('node:path');
const vscode = require('vscode');
const { diagnosticPath, readReport } = require('./runner.cjs');

const product = 'WinRecoveryProjectLinter';
const displayControls = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g;
const visibleText = value => String(value).replace(displayControls, character => `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`);
const appendTextLine = (output, value = '') => output.appendLine(visibleText(value));
const severities = {
  error: vscode.DiagnosticSeverity.Error,
  warning: vscode.DiagnosticSeverity.Warning,
  info: vscode.DiagnosticSeverity.Information,
  information: vscode.DiagnosticSeverity.Information,
  style: vscode.DiagnosticSeverity.Hint,
  note: vscode.DiagnosticSeverity.Information,
  hint: vscode.DiagnosticSeverity.Hint,
};

function publishFindings(collection, prior, root, report) {
  const files = new Map();
  for (const item of report.findings ?? []) {
    const file = diagnosticPath(root, item.file);
    if (!file || typeof item.message !== 'string') continue;
    const line = Number.isSafeInteger(item.line) ? Math.max(0, item.line - 1) : 0;
    const column = Number.isSafeInteger(item.column) ? Math.max(0, item.column - 1) : 0;
    const diagnostic = new vscode.Diagnostic(
      new vscode.Range(line, column, line, column + 1), item.message,
      severities[item.severity] ?? vscode.DiagnosticSeverity.Information,
    );
    diagnostic.source = product;
    diagnostic.code = item.rule;
    if (!files.has(file)) files.set(file, []);
    files.get(file).push(diagnostic);
  }
  for (const file of prior.get(root) ?? []) {
    if (!files.has(file)) collection.delete(vscode.Uri.file(file));
  }
  collection.set([...files].map(([file, items]) => [vscode.Uri.file(file), items]));
  prior.set(root, new Set(files.keys()));
}

function displayReport(output, folder, command, report) {
  appendTextLine(output);
  appendTextLine(output, folder.name + ' — ' + command);
  if (command === 'doctor') {
    appendTextLine(output, report.message ?? report.error ?? 'Adapter availability');
    for (const item of report.results ?? []) {
      appendTextLine(output, '  ' + item.type + ' — ' + (item.available ? 'available' : 'unavailable') + (item.reason ? ' — ' + item.reason : ''));
    }
    return;
  }
  appendTextLine(output, report.status + ' — ' + (report.findings?.length ?? 0) + ' findings');
  for (const row of report.coverage ?? []) {
    const checked = row.checkedFiles ?? (row.status === 'checked' ? row.files : 0);
    appendTextLine(output, '  ' + row.type + ' — ' + row.status + ', ' + checked + '/' + row.files + ' files' + (row.detail ? ' — ' + row.detail : ''));
  }
  if (report.error) appendTextLine(output, '  ' + report.error);
  if (report.remedy) appendTextLine(output, '  ' + report.remedy);
  for (const reason of report.incomplete ?? []) appendTextLine(output, '  Incomplete — ' + reason);
  for (const notice of report.notices ?? []) appendTextLine(output, '  Note — ' + notice);
}

function activate(context) {
  const output = vscode.window.createOutputChannel(product);
  const diagnostics = vscode.languages.createDiagnosticCollection('wrp-linter');
  const prior = new Map();
  let busy = false;

  async function invoke(command) {
    const projectFolders = vscode.workspace.workspaceFolders ?? [];
    const folders = projectFolders.filter(folder => folder.uri.scheme === 'file');
    if (!vscode.workspace.isTrusted || !folders.length) {
      vscode.window.showWarningMessage(product + ' requires a trusted local workspace folder.');
      return;
    }
    if (busy) {
      vscode.window.showInformationMessage(product + ' is already running.');
      return;
    }
    busy = true;
    try {
      const folder = folders.length === 1 ? folders[0] : (await vscode.window.showQuickPick(
        folders.map(value => ({ label: value.name, description: value.uri.fsPath, value })),
        { placeHolder: 'Choose a folder to check' },
      ))?.value;
      if (!folder) return;
      await vscode.window.withProgress({
        location: vscode.ProgressLocation.Notification,
        title: product,
        cancellable: true,
      }, async (_, token) => {
        const controller = new AbortController();
        const cancellation = token.onCancellationRequested(() => controller.abort());
        if (token.isCancellationRequested) controller.abort();
        try {
          const report = await readReport(command, {
            engineRoot: path.join(context.extensionPath, 'core'),
            root: folder.uri.fsPath,
            workspaceRoots: folders.map(value => value.uri.fsPath),
            configuredNode: vscode.workspace.getConfiguration('wrpLinter').get('nodePath'),
            signal: controller.signal,
          });
          if (controller.signal.aborted) return;
          if (command === 'scan') publishFindings(diagnostics, prior, folder.uri.fsPath, report);
          displayReport(output, folder, command, report);
          output.show(true);
        } catch (error) {
          if (!controller.signal.aborted) {
            const message = visibleText(error.message);
            appendTextLine(output, message);
            vscode.window.showErrorMessage(product + ' — ' + message);
          }
        } finally {
          cancellation.dispose();
        }
      });
    } finally {
      busy = false;
    }
  }

  context.subscriptions.push(output, diagnostics,
    vscode.commands.registerCommand('wrpLinter.scan', () => invoke('scan')),
    vscode.commands.registerCommand('wrpLinter.doctor', () => invoke('doctor')),
  );
}

module.exports = { activate };
```

## File: `editors/vscode/extension.test.cjs`

```javascript
const assert = require('node:assert/strict');
const path = require('node:path');
const { readFileSync } = require('node:fs');
const { test } = require('node:test');
const vm = require('node:vm');
const { diagnosticPath } = require('./runner.cjs');

const filename = path.join(__dirname, 'extension.cjs');
const source = readFileSync(filename, 'utf8');

test('manual scan and doctor respect trust and publish exact workspace diagnostics and coverage', async () => {
  const root = path.resolve('project with spaces');
  const callbacks = new Map();
  const entries = new Map();
  const output = [];
  const actions = [];
  const workspace = {
    isTrusted: false, workspaceFolders: [{ name: 'Root\n\u001b[2J', uri: { scheme: 'file', fsPath: root } }],
    getConfiguration: () => ({ get: () => '' }),
  };
  const vscode = {
    workspace,
    DiagnosticSeverity: { Error: 0, Warning: 1, Information: 2, Hint: 3 },
    Diagnostic: class Diagnostic { constructor(range, message, severity) { Object.assign(this, { range, message, severity }); } },
    Range: class Range { constructor(startLine, startColumn, endLine, endColumn) { Object.assign(this, { startLine, startColumn, endLine, endColumn }); } },
    Uri: { file: value => value },
    ProgressLocation: { Notification: 1 },
    languages: { createDiagnosticCollection: () => ({
      set: values => values.forEach(([file, diagnostics]) => entries.set(file, diagnostics)),
      delete: value => entries.delete(value),
    }) },
    commands: { registerCommand: (name, callback) => { callbacks.set(name, callback); return {}; } },
    window: {
      createOutputChannel: () => ({ appendLine: message => output.push(message), show: () => {} }),
      showWarningMessage: message => output.push(message),
      showErrorMessage: message => { throw Error(message); },
      withProgress: (_, callback) => callback(null, { onCancellationRequested: () => ({ dispose: () => {} }) }),
    },
  };
  const report = {
    status: 'INCOMPLETE',
    findings: [
      { file: 'test.lua', line: 3, column: 4, severity: 'warning', rule: 'LUA51-syntax', message: 'Finding' },
      { file: '../outside.lua', line: 1, column: 1, message: 'Ignored path' },
    ],
    coverage: [{ type: 'lua', status: 'checked', files: 1, detail: 'Checked\r\u0085\u2028' }],
    incomplete: ['Another linter is unavailable\n\u001b]8;;forged'],
    notices: ['Notice\u007f\u2029forged'],
  };
  const runner = { diagnosticPath, async readReport(command, options) {
    actions.push(command);
    assert.equal(options.root, root);
    assert.equal(options.engineRoot, path.join(path.dirname(filename), 'core'));
    if (command === 'doctor') return { message: 'Availability\u0000only', results: [{ type: 'lua', available: true, reason: 'reason\t\u009b' }] };
    return report;
  } };
  const mod = { exports: {} };
  const requireUnderTest = id => id === 'vscode' ? vscode : id === './runner.cjs' ? runner : require(id);
  vm.runInNewContext(source, { require: requireUnderTest, module: mod, AbortController }, { filename });
  mod.exports.activate({ extensionPath: path.dirname(filename), subscriptions: [] });
  const scan = callbacks.get('wrpLinter.scan');
  await scan();
  assert.equal(actions.length, 0);
  assert.match(output[0], /trusted local workspace/);
  workspace.isTrusted = true;
  await scan();
  assert.deepEqual(actions, ['scan']);
  assert.equal(entries.size, 1);
  const diagnostic = entries.get(path.join(root, 'test.lua'))[0];
  assert.equal(diagnostic.source, 'WinRecoveryProjectLinter');
  assert.equal(diagnostic.code, 'LUA51-syntax');
  assert.equal(diagnostic.severity, 1);
  assert.equal(diagnostic.range.startLine, 2);
  assert.equal(diagnostic.range.startColumn, 3);
  assert.ok(output.every(line => !/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/u.test(line)));
  assert.ok(output.join('\n').includes('Root\\u000a\\u001b[2J'));
  assert.ok(output.join('\n').includes('Checked\\u000d\\u0085\\u2028'));
  assert.ok(output.join('\n').includes('unavailable\\u000a\\u001b]8;;forged'));
  assert.ok(output.join('\n').includes('Notice\\u007f\\u2029forged'));
  assert.match(output.join('\n'), /lua — checked, 1\/1 files/);
  assert.match(output.join('\n'), /Incomplete — Another linter is unavailable/);
  await callbacks.get('wrpLinter.doctor')();
  assert.deepEqual(actions, ['scan', 'doctor']);
  assert.equal(entries.size, 1);
  assert.ok(output.join('\n').includes('Availability\\u0000only'));
  assert.ok(output.join('\n').includes('reason\\u0009\\u009b'));
  assert.match(output.join('\n'), /lua — available/);
  report.findings = [];
  await scan();
  assert.equal(entries.size, 0);
});
```

## File: `editors/vscode/package-vsix.py`

```python
"""Package the installed VS Code extension with the release's exact linter code."""

import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET
import zipfile

EDITOR = Path(__file__).resolve().parent
REPO = EDITOR.parents[1]
EXTENSION_FILES = ("README.md", "extension.cjs", "package.json", "runner.cjs")
CORE_FILES = {"package.json", "package-lock.json", "npm-shrinkwrap.json", "THIRD-PARTY-NOTICES.md", "LICENSE"}
CORE_PATHS = ("src/", "bin/", "adapters/", "config/", "licenses/")
STAMP = (1980, 1, 1, 0, 0, 0)

def native_payload():
    spec = importlib.util.spec_from_file_location("wrp_native", REPO / "scripts/package-native.py")
    native = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(native)
    names = native.profile_entries(native.read_source(REPO, native.PROFILE))
    payload = {name: native.read_source(REPO, name) for name in names}
    version, _ = native.validate_payload(payload)
    return version, {
        "core/" + name: data
        for name, data in payload.items()
        if name in CORE_FILES or name.startswith(CORE_PATHS) and name != native.PROFILE
    } | {"icon.png": payload["assets/logo.png"], "LICENSE": payload["LICENSE"]}

def build(vsce, output):
    node = shutil.which("node")
    if not node:
        raise ValueError("Node.js 24+ is required to package the extension.")
    if output.suffix.lower() != ".vsix":
        raise ValueError("The output must be a .vsix file.")
    version, stage_files = native_payload()
    stage_files.update({name: (EDITOR / name).read_bytes() for name in EXTENSION_FILES})
    manifest = json.loads(stage_files["package.json"])
    if manifest["version"] != version:
        raise ValueError("The extension and bundled linter versions must match.")
    with tempfile.TemporaryDirectory(prefix="wrp-vscode-stage-") as directory:
        stage = Path(directory) / "extension"
        for name, data in stage_files.items():
            destination = stage / name
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(data)
        raw = Path(directory) / "raw.vsix"
        subprocess.run([node, str(vsce), "package", "--no-dependencies",
                        "--no-rewrite-relative-links", "--out", str(raw)],
                       cwd=stage, stdin=subprocess.DEVNULL, check=True)
        with zipfile.ZipFile(raw) as bundle:
            names = bundle.namelist()
            required = {"extension.vsixmanifest", "[Content_Types].xml"}
            packaged_names = {"README.md": "readme.md", "LICENSE": "LICENSE.txt"}
            archive_paths = {name: "extension/" + packaged_names.get(name, name) for name in stage_files}
            expected = required | set(archive_paths.values())
            if len(names) != len(expected) or set(names) != expected or bundle.testzip():
                raise ValueError("VSIX member set or integrity differs from the checked stage.")
            for name, data in stage_files.items():
                if bundle.read(archive_paths[name]) != data:
                    raise ValueError("VSIX payload changed during packaging: " + name)
            xml = ET.fromstring(bundle.read("extension.vsixmanifest"))
            identity = xml.find(".//{*}Identity")
            if identity is None or (identity.get("Id"), identity.get("Publisher"), identity.get("Version")) != (
                    manifest["name"], manifest["publisher"], version):
                raise ValueError("VSIX identity disagrees with extension/package.json.")
            with zipfile.ZipFile(output, mode="x", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as release:
                for name in sorted(names):
                    info = zipfile.ZipInfo(name, STAMP)
                    info.create_system = 3
                    info.external_attr = 0o100644 << 16
                    release.writestr(info, bundle.read(name), compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    print(json.dumps({"version": version, "files": len(expected),
                      "path": str(output), "sha256": hashlib.sha256(output.read_bytes()).hexdigest()}))

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--vsce", type=lambda value: Path(value).resolve(strict=True), required=True,
                        help="Existing @vscode/vsce 3.7.1 CLI script. The build does not download it.")
    parser.add_argument("--out", type=lambda value: Path(value).resolve(), required=True)
    args = parser.parse_args()
    vsce_package = json.loads((args.vsce.parent / "package.json").read_bytes())
    if vsce_package.get("name") != "@vscode/vsce" or vsce_package.get("version") != "3.7.1":
        parser.error("--vsce must refer to the @vscode/vsce 3.7.1 CLI script.")
    build(args.vsce, args.out)
```

## File: `editors/vscode/package.json`

```json
{
  "name": "winrecoveryproject-linter",
  "displayName": "WinRecoveryProjectLinter",
  "publisher": "Zilvereyes",
  "version": "0.1.7",
  "description": "Local source linting with findings in Problems and explicit coverage for unavailable checks.",
  "license": "MIT",
  "icon": "icon.png",
  "repository": {
    "type": "git",
    "url": "https://github.com/WinRecoveryProject/WinRecoveryProjectLinter"
  },
  "engines": {
    "vscode": "^1.90.0"
  },
  "categories": [
    "Linters"
  ],
  "extensionKind": [
    "workspace"
  ],
  "main": "./extension.cjs",
  "capabilities": {
    "untrustedWorkspaces": {
      "supported": false,
      "description": "Runs the bundled, read-only linter in trusted local workspaces."
    },
    "virtualWorkspaces": false
  },
  "contributes": {
    "commands": [
      {
        "command": "wrpLinter.scan",
        "title": "Scan Workspace Folder",
        "category": "WinRecoveryProjectLinter"
      },
      {
        "command": "wrpLinter.doctor",
        "title": "Check Linter Availability",
        "category": "WinRecoveryProjectLinter"
      }
    ],
    "configuration": {
      "title": "WinRecoveryProjectLinter",
      "properties": {
        "wrpLinter.nodePath": {
          "type": "string",
          "scope": "machine",
          "default": "",
          "description": "Optional absolute path to a Node.js 24+ executable outside the workspace. With an empty value, the extension searches the VS Code host PATH."
        }
      }
    }
  },
  "files": [
    "README.md",
    "LICENSE",
    "extension.cjs",
    "runner.cjs",
    "icon.png",
    "core/**"
  ]
}
```

## File: `editors/vscode/runner.cjs`

```javascript
const { execFile } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { promisify } = require('node:util');

const run = promisify(execFile);
const statuses = ['CLEAN', 'FINDINGS', 'INCOMPLETE'];

function isInside(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === '' || (!path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep));
}

function diagnosticPath(root, name) {
  if (typeof name !== 'string' || !name || name.includes(':') || /\p{Cc}/u.test(name) || path.isAbsolute(name) || /^[\\/]/.test(name)) return null;
  const candidate = path.resolve(root, name.replaceAll('\\', '/'));
  return candidate !== root && isInside(root, candidate) ? candidate : null;
}

async function processEnvironment(configuredNode, roots, env = process.env) {
  const child = { ...env };
  const envKey = name => Object.keys(child).find(key => key.toUpperCase() === name) || name;
  const pathKey = envKey('PATH');
  const modulesKey = envKey('PSMODULEPATH');
  const inheritedHooks = ['NODE_OPTIONS', 'NODE_PATH', 'ELECTRON_RUN_AS_NODE', 'BASH_ENV', 'ENV'];
  for (const key of Object.keys(child)) {
    const upper = key.toUpperCase();
    if (inheritedHooks.includes(upper) || upper.startsWith('WRP_LINT_')) delete child[key];
  }
  const realRoots = await Promise.all(roots.map(async root => {
    try { return await fs.realpath(root); } catch { return path.resolve(root); }
  }));
  const outside = location => !realRoots.some(root => isInside(root, location));
  async function outsideDirectories(value) {
    const directories = new Set();
    for (const entry of (value || '').split(path.delimiter)) {
      if (!path.isAbsolute(entry)) continue;
      try {
        const physical = await fs.realpath(entry);
        if (outside(physical) && (await fs.stat(physical)).isDirectory()) directories.add(physical);
      } catch { /* Missing entries do not supply a trusted runtime. */ }
    }
    return [...directories];
  }
  const pathEntries = await outsideDirectories(child[pathKey]);
  child[pathKey] = pathEntries.join(path.delimiter);
  if (child[modulesKey]) child[modulesKey] = (await outsideDirectories(child[modulesKey])).join(path.delimiter);
  if (configuredNode && !path.isAbsolute(configuredNode)) {
    throw new Error('wrpLinter.nodePath must be an absolute path to Node.js outside the workspace.');
  }
  const executable = process.platform === 'win32' ? 'node.exe' : 'node';
  const candidates = configuredNode ? [configuredNode] : pathEntries.map(entry => path.join(entry, executable));
  for (const candidate of candidates) {
    try {
      const physical = await fs.realpath(candidate);
      if (outside(physical) && (await fs.stat(physical)).isFile()) return { node: physical, env: child };
    } catch { /* Continue with the next explicit host PATH entry. */ }
  }
  throw new Error('Node.js 24 or newer was not found outside the workspace. Configure wrpLinter.nodePath at user level or add Node.js to the host PATH.');
}

async function validateRuntimeCache(engineRoot, workspaceRoots, env) {
  const runtime = await import(pathToFileURL(path.join(engineRoot, 'src', 'runtime-cache.mjs')).href);
  return runtime.assertRuntimeCacheDisjoint(workspaceRoots, { cacheRoot: runtime.defaultCacheRoot({ env }) });
}

async function readReport(command, { engineRoot, root, workspaceRoots, configuredNode, signal }) {
  if (!['scan', 'doctor'].includes(command)) throw new Error('Unsupported linter command.');
  const { node, env } = await processEnvironment(configuredNode, workspaceRoots);
  await validateRuntimeCache(engineRoot, workspaceRoots, env);
  const options = { cwd: engineRoot, env, signal, windowsHide: true, maxBuffer: 32 * 1024 * 1024 };
  const version = (await run(node, ['--version'], options)).stdout.trim().match(/^v(\d+)\./);
  if (!version || Number(version[1]) < 24) throw new Error('WinRecoveryProjectLinter requires Node.js 24 or newer.');
  const args = [path.join(engineRoot, 'bin', 'wrp-lint.mjs'), command, root, '--format', 'json'];
  let result;
  try {
    result = { ...(await run(node, args, options)), code: 0 };
  } catch (error) {
    if (signal?.aborted || ![1, 2].includes(error.code) || !error.stdout) throw error;
    result = error;
  }
  let report;
  try { report = JSON.parse(result.stdout); } catch { throw new Error('The bundled linter produced an invalid JSON report.'); }
  if (!report || report.exitCode !== result.code || (command === 'scan' && report.status !== statuses[result.code])) {
    throw new Error('The bundled linter report disagrees with its process status.');
  }
  return report;
}

module.exports = { diagnosticPath, processEnvironment, readReport, validateRuntimeCache };
```

## File: `editors/vscode/runner.test.cjs`

```javascript
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { diagnosticPath, processEnvironment, readReport, validateRuntimeCache } = require('./runner.cjs');

const core = process.env.WRP_TEST_PACKAGED_CORE || path.resolve(__dirname, '..', '..');

test('findings resolve inside the workspace only', () => {
  const root = path.resolve(os.tmpdir(), 'test root');
  assert.equal(diagnosticPath(root, 'src/file.json'), path.join(root, 'src', 'file.json'));
  assert.equal(diagnosticPath(root, '..\\outside.json'), null);
  assert.equal(diagnosticPath(root, '/../outside.json'), null);
  assert.equal(diagnosticPath(root, 'C:/outside.json'), null);
  assert.equal(diagnosticPath(root, 'file.json:alternate'), null);
});

test('runner ignores workspace and relative PATH entries and Node startup hooks', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'wrp-vscode-path-'));
  t.after(() => fs.rmdir(root));
  const result = await processEnvironment(process.execPath, [root], {
    PATH: ['.', root, path.dirname(process.execPath)].join(path.delimiter), NODE_OPTIONS: '--require project-hook', NODE_PATH: root,
    WRP_LINT_PWSH: root, BASH_ENV: root, PSModulePath: [root, path.dirname(process.execPath)].join(path.delimiter),
  });
  assert.equal(result.node, await fs.realpath(process.execPath));
  assert.equal(result.env.PATH, await fs.realpath(path.dirname(process.execPath)));
  assert.equal(result.env.NODE_OPTIONS, undefined);
  assert.equal(result.env.NODE_PATH, undefined);
  assert.equal(result.env.WRP_LINT_PWSH, undefined);
  assert.equal(result.env.BASH_ENV, undefined);
  assert.equal(result.env.PSModulePath, await fs.realpath(path.dirname(process.execPath)));
  await assert.rejects(processEnvironment('./node', [root]), /absolute/);
});

test('runner rejects a cache overlapping any open workspace before launch', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'wrp-vscode-cache-'));
  const selected = path.join(root, 'selected');
  const cacheOwner = path.join(root, 'cache owner');
  await fs.mkdir(selected);
  await fs.mkdir(cacheOwner);
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  await assert.rejects(validateRuntimeCache(core, [selected, cacheOwner], {
    WRP_LINT_RUNTIME_CACHE: path.join(cacheOwner, 'runtime cache'),
  }), /physically disjoint/);
  assert.equal(await validateRuntimeCache(core, [selected], {
    WRP_LINT_RUNTIME_CACHE: path.join(cacheOwner, 'runtime cache'),
  }), path.join(await fs.realpath(cacheOwner), 'runtime cache'));
});

test('bundled executable produces real doctor, finding, clean and incomplete reports', async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'wrp-vscode workspace-'));
  const file = path.join(root, 'bad.json');
  const unsupported = path.join(root, 'styles.less');
  t.after(async () => {
    await fs.rm(file, { force: true });
    await fs.rm(unsupported, { force: true });
    await fs.rmdir(root);
  });
  const options = { engineRoot: core, root, workspaceRoots: [root], configuredNode: process.execPath };
  await fs.writeFile(file, '{ "broken": ] }\n');
  const doctor = await readReport('doctor', options);
  assert.equal(doctor.exitCode, 0, JSON.stringify(doctor));
  assert.ok(doctor.results.some(item => item.type === 'json' && item.available));
  const findings = await readReport('scan', options);
  assert.equal(findings.status, 'FINDINGS');
  assert.equal(findings.exitCode, 1);
  assert.equal(findings.version, '0.1.7');
  assert.ok(findings.findings.some(item => item.file === 'bad.json' && item.line === 1 && item.column > 0));
  assert.equal(diagnosticPath(root, findings.findings[0].file), file);
  await fs.writeFile(file, '{}\n');
  assert.equal((await readReport('scan', options)).status, 'CLEAN');
  await fs.writeFile(unsupported, 'p { color: red; }\n');
  const incomplete = await readReport('scan', options);
  assert.equal(incomplete.status, 'INCOMPLETE');
  assert.equal(incomplete.exitCode, 2);
  assert.ok(incomplete.incomplete.some(reason => reason.includes('SCSS') || reason.includes('less')));
});
```
