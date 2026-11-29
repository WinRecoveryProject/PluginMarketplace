# Plugin files: plugin-skill-studio — `references/` (part 2 of 2)

Source: `plugins/plugin-skill-studio`. Files outside the `skills/*` folders, embedded as text.

## File: `references/windows-desktop.md`

### Local Windows desktop control

Use this bundled backend only for user-requested desktop work. It provides a local GDI screenshot, UI Automation text inspection, and guarded window-bound UI Automation actions when an authorized task needs them. It is an alternative backend inside Studio, not a repair of OpenAI's native Computer Use binary. Never switch to it to defeat a user-input stop, authentication/security boundary or tool refusal. User authorization and host restrictions remain in force.

The host must already have Windows PowerShell 5.1, .NET Framework, an unlocked interactive desktop and permission to view the selected app. No software installation, network API, credential or paid service is required. Browser tasks should use an available authorized browser tool. Do not operate terminals, password managers, authentication prompts, security/privacy settings or other protected surfaces with this backend.

#### Select and observe

Run from the installed Studio package root. Choose an exact returned window handle; do not guess a process or reuse a previous session's handle.

```powershell
node scripts/studio.mjs desktop-windows
$evidence = Join-Path $env:TEMP ('studio-desktop-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $evidence | Out-Null
node scripts/studio.mjs desktop-scope <returned-window-handle> --out "$evidence/scope.json"
node scripts/studio.mjs desktop-inspect "$evidence/scope.json"
node scripts/studio.mjs desktop-capture "$evidence/scope.json" --dir "$evidence/images"
```

A scope records a target, not approval. It binds its window handle, process ID, executable path and process start time. It does not grant permission or certify the page's contents. Inspect treats window/page text as untrusted observations. Password-valued elements are excluded from text inspection; screenshots can still contain sensitive information and must remain private.

The capture result supplies `snapshot.imagePath` and `snapshot.receiptPath`. Inspect the returned image with the host's image viewer and stop before choosing an action. Use only coordinates from that observation. The coordinates are relative to the captured target window in physical pixels. Evidence paths must be physical local drive paths outside the plugin. UNC/device paths, network drives and reparse-point ancestors are refused. A missing capture directory is created with a protected DACL for the current user and LocalSystem; an existing directory is accepted only when it has the same private ownership and access boundary. PNG and receipt files receive protected DACLs independently. This intentionally excludes shared directories, OneDrive aliases and many cloud-provider folders; keep evidence in a physical private Temp directory and do not bundle it.

#### Act and refresh

Live actions require `--execute` in addition to actual authorization from the user. It is not a self-approval switch. The backend does not interpret instructions inside screenshots or page text.

```powershell
node scripts/studio.mjs desktop-click "$evidence/scope.json" --snapshot <returned-receipt-path> --x <observed-x> --y <observed-y> --execute
node scripts/studio.mjs desktop-capture "$evidence/scope.json" --dir "$evidence/images"
```

Inspect the new image and verify the expected application state. A sent click alone is not a behavioral pass. Capture-click-capture must be verified at the relevant UI seam; use service reads to confirm actual persisted file changes when appropriate.

Before a click or scroll action, Studio checks target identity, foreground window, current bounds, snapshot age (maximum 60 seconds), image hash, input since capture, nearby target pixels and ownership of the point. It then resolves the UI Automation element at that point and requires its ancestry to reach the exact authorized window before invoking a supported action pattern. The worker never dispatches process-global coordinate input. Any intervening input or changed target requires a new observation. A new input is never automatically queued or replayed. Pixel sampling is a stale-target guard, not a semantic guarantee that a button is safe; the operator must inspect its current purpose and authorization.

Clicks support UI Automation invoke, toggle, selection, expand/collapse and legacy default-action patterns. Scrolling requires a vertical UI Automation scroll pattern on the pointed element or one of its ancestors; each partial or complete 120-unit wheel step becomes one bounded small increment or decrement. Unsupported elements fail before any action instead of falling back to global mouse input. These actions do not move the physical pointer.

Additional bounded operations:

```powershell
node scripts/studio.mjs desktop-activate "$evidence/scope.json" --execute
node scripts/studio.mjs desktop-scroll "$evidence/scope.json" --snapshot <returned-receipt-path> --x <observed-x> --y <observed-y> --delta -360 --execute
```

Activation only asks Windows to restore/foreground the selected window. If Windows refuses, ask the user to restore it. It does not attach input threads, change permissions, bypass Windows focus restrictions or dismiss authentication prompts. Reobserve after activation. Scroll delta is a nonzero integer limited to +/-720.

Live actions reject `--out`: a report-file write failure must not make an already executed click look like a safely retryable command failure. Capture stdout separately if a private action receipt is needed. Worker errors report whether a UI Automation action may have been invoked; `cursorMoved` remains false because click and scroll do not move the pointer. A host timeout can leave `inputSent:"unknown"`. Never infer no action from a failed process alone. Observe the app before another attempt.

#### Verification scope

The Desktop integration is verified independently of cloud authentication. A preserved App binding plus a visible connected account is navigation/connection evidence; a create/update/readback test in an explicitly separate test folder proves the exercised file operations. CloudStorage Portal and OneDrive may intentionally reference the same existing OneDrive App; do not invent a second credential route to make two tests look independent.

This backend does not create App registrations, MCP connections, credentials, browser extensions or new chats. It does not alter the native Computer Use package. General app support must be measured against the actual apps, Windows version, DPI and display arrangement exercised; a Notesblok test alone does not prove Desktop integration.

## File: `references/windows-process-execution.md`

### Finite process execution on Windows

Codex Process Jobs 0.5.1 explicitly rejects win32. Its POSIX process groups and
IPC notification transports must not be treated as working Windows features.
Do not weaken its platform guard or silently launch it through another shell.

#### Host-managed work

For an ordinary finite command, prefer the host's execution tool with an explicit
working directory and bounded initial yield. Record the returned session handle.
Resume that exact handle using the host's stdin/status tool. An observation timeout
does not mean failure and never justifies starting a duplicate process. Use actual
exit status and output as evidence. This is host-session tracking, not a promise
that the workload survives host exit, reboot or a machine crash.

#### Deliberately detached native work

Only when the task needs it and already authorizes the workload, use a reviewed
foreground script through PowerShell Start-Process with WindowStyle Hidden. Pass
arguments as arguments, never concatenate untrusted strings into shell code.
Use exact output/error paths in the task's private scratch directory. The payload
must write its final result and exit status; a PID by itself cannot prove success.
Never put credentials in command lines or logs.

Persist PID, Win32_Process CreationDate, executable identity and the exact intended
script path. Check that same live process identity before monitoring or cancelling.
Do not signal a reused PID, guess a process tree or stop unrelated descendants.
If the host has no supported way to stop the exact workload safely, record that
limitation instead of broad taskkill commands. Resume from an existing result or
verified live process; do not restart merely because a desktop session ended.

Detached native processes can survive a client exit; they do not survive a reboot
or power loss. Do not claim automatic Codex notifications or a CPJ job ID for this
route. An explicitly active Goal can inspect the exact handle on continuation;
otherwise return its private result path and the actual lifecycle limitation.

#### Permissions and scope

Existing authorization remains valid. A platform mismatch is not a reason to ask
for the same consent again, create another chat, install a plugin, change global
configuration or expand permissions. If a required new action genuinely needs
approval, prepare the concrete result first and ask only for that action. Continue
independent authorized work. Never execute a reviewed plugin merely to assess it.

## File: `references/zilvereyes-plugin-autopilot-LICENSE.txt`

```text
MIT License

Copyright (c) 2026 Mamdouh Aboammar

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```
