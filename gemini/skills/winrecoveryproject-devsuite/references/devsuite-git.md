# Skill: devsuite-git

- Plugin: `winrecoveryproject-devsuite` (0.10.0)
- Source: `plugins/winrecoveryproject-devsuite/skills/devsuite-git/SKILL.md`

> Use when starting feature work that needs an isolated workspace or worktree before executing a plan; integrating a finished branch (verify tests, choose merge, PR, keep or discard, clean up worktrees); resolving in-progress merge or rebase conflicts and CONFLICT markers by traced intent (even if the user just says "fix this merge"); or safeguarding a repository against force pushes, hard resets, branch deletions, cleans, destructive restores and history rewrites ("clean up git history"). Do NOT use for routine safe git status, fetch, diff or branch queries, or for routine rebasing without conflicts.

## Instructions

### Isolate, integrate and protect git work

<a id="policy"></a>
Read [the policy](_plugin-references-part02.md#file-referencespolicymd). Git writes that change shared history, delete branches or discard work need the user's explicit authorization; pushing, merging and publishing stay separate decisions.

Pick one mode, read only that mode file, and follow it.

| Mode | Use when | Read |
|---|---|---|
| <a id="mode-worktree"></a>worktree | Start isolated feature work via native tools or a git worktree fallback | [modes/worktree.md](devsuite-git.md#file-modesworktreemd) |
| <a id="mode-finish"></a>finish | Integrate a finished branch: verify tests, choose merge/PR/keep/discard, clean up worktrees | [modes/finish.md](devsuite-git.md#file-modesfinishmd) |
| <a id="mode-conflicts"></a>conflicts | Resolve merge or rebase conflicts by intent traced to primary sources | [modes/conflicts.md](devsuite-git.md#file-modesconflictsmd) |
| <a id="mode-safety"></a>safety | Guard against destructive or history-rewriting git operations with a classifier hook | [modes/safety.md](devsuite-git.md#file-modessafetymd) |

In this package, the review skill is [devsuite-review](devsuite-review.md) (request mode before merge). The guardrail scripts live in `modes/safety/scripts/` and need bash and Python 3.

The mode files and everything under `modes/safety/` are shared byte-for-byte with Plugin-Skill-Studio `studio-git`. Change them only together with Studio, and update `references/consolidation/shared-git-modes.json` in both packages.

## Bundled files

### File: `agents/openai.yaml`

```yaml
interface:
  display_name: "DevSuite · Git"
  short_description: "Worktrees, afslutning af grene, konflikter og git-sikkerhed."
  icon_small: "./assets/wrp-icon-128.png"
  icon_large: "./assets/wrp-icon-256.png"
  brand_color: "#00BDA5"
  default_prompt: "Brug $devsuite-git til denne opgave, og bevar de eksisterende forbindelser og budgettet på 0 kr."
```

### File: `assets/finishing-a-development-branch-wrp-icon-128.png`

_Binary asset, not embedded._

### File: `assets/finishing-a-development-branch-wrp-icon-256.png`

_Binary asset, not embedded._

### File: `assets/git-safety-guardrails-wrp-icon-128.png`

_Binary asset, not embedded._

### File: `assets/git-safety-guardrails-wrp-icon-256.png`

_Binary asset, not embedded._

### File: `assets/icon.png`

_Binary asset, not embedded._

### File: `assets/resolving-merge-conflicts-wrp-icon-128.png`

_Binary asset, not embedded._

### File: `assets/resolving-merge-conflicts-wrp-icon-256.png`

_Binary asset, not embedded._

### File: `assets/using-git-worktrees-wrp-icon-128.png`

_Binary asset, not embedded._

### File: `assets/using-git-worktrees-wrp-icon-256.png`

_Binary asset, not embedded._

### File: `assets/wrp-icon-128.png`

_Binary asset, not embedded._

### File: `assets/wrp-icon-256.png`

_Binary asset, not embedded._

### File: `modes/conflicts.md`

#### Conflicts mode

Follow the package policy linked from this skill's router before acting.

<a id="src-resolving-merge-conflicts-intro"></a>

<a id="src-resolving-merge-conflicts-resolving-merge-conflicts"></a>
##### Resolving Merge Conflicts

Systematically resolve in-progress Git merge and rebase conflicts by identifying the semantic intent of both branches and verifying integration integrity with automated test gates.

---

<a id="src-resolving-merge-conflicts-core-invariants"></a>
###### Core Invariants

1. **3-Way Intent Reconstruction**: Understand the common merge-base ancestor, the incoming changes (`THEIRS`), and the target branch changes (`OURS`) before altering conflicted code.
2. **Never Blindly Choose Ours or Theirs**: Inspect every conflict hunk individually; synthesize solutions that preserve the functional requirements of both branches.
3. **Zero Orphaned Conflict Markers**: Verify that all `<<<<<<<`, `=======`, and `>>>>>>>` markers are completely eliminated before staging.
4. **Non-Destructive Resolution**: Preserve adjacent unchanged code, comments, and docstrings; avoid accidental line deletions outside conflict hunks.
5. **Mandatory Post-Resolution Test Pass**: Execute the full build, typecheck, and test suite before concluding the merge (`git commit`) or rebase (`git rebase --continue`).

---

<a id="src-resolving-merge-conflicts-architecture--map-of-content-moc"></a>
###### Architecture & Map of Content (MOC)

```
[ Merge/Rebase Conflict Detected ] ──► [ Identify 3-Way Merge Base & Commits ] ──► [ Hunk-by-Hunk Semantic Synthesis ] ──► [ Build & Test Gate ]
```

| Phase | Responsibility | Verification Command |
|---|---|---|
| **Conflict Discovery** | Identify all unmerged files | `git status --porcelain | grep "^UU\|^AA\|^DU\|^UD"` |
| **Ancestor Inspection** | View base version of conflicted file | `git show :1:<file>` (Base), `:2:<file>` (Ours), `:3:<file>` (Theirs) |
| **Integration Gate** | Run compiler, linter, and unit tests | Project build / test command |

---

<a id="src-resolving-merge-conflicts-step-by-step-procedure-twi"></a>
###### Step-by-Step Procedure (TWI)

<a id="src-resolving-merge-conflicts-step-1-identify-conflicted-files-and-merge-context"></a>
###### Step 1: Identify Conflicted Files and Merge Context
- **Action**: Run `git status` to enumerate all conflicted files and inspect recent commit logs on both branches:
  ```bash
  git log --oneline -n 5 HEAD
  git log --oneline -n 5 MERGE_HEAD # or REBASE_HEAD
  ```
- **Key Point**: Determine what feature or bug fix each branch was attempting to deliver.
- **Why**: Understanding developer intent prevents resolving conflicts with syntax-valid but semantically broken hybrids.

<a id="src-resolving-merge-conflicts-step-2-resolve-conflicting-hunks-semantically"></a>
###### Step 2: Resolve Conflicting Hunks Semantically
- **Action**: Open each conflicted file, analyze the diff hunks between `HEAD` (Ours) and incoming (Theirs), and rewrite the block to satisfy both requirements.
- **Key Point**: If both branches added new imports, dependencies, or routes, combine them cleanly without duplicates.
- **Inline Checklist**:
  - [ ] All conflict markers (`<<<`, `===`, `>>>`) removed
  - [ ] Duplicate imports and exports deduplicated
  - [ ] New functionality from both branches retained

<a id="src-resolving-merge-conflicts-step-3-verify-with-build--test-suite"></a>
###### Step 3: Verify with Build & Test Suite
- **Action**: Run the repository's typechecker, linter, and test suite across the resolved working tree.
- **Key Point**: If tests fail, investigate whether resolving the conflict broke subtle runtime assumptions.
- **Why**: Many merge conflicts compile cleanly but introduce logical regressions that only tests catch.

<a id="src-resolving-merge-conflicts-step-4-stage-and-conclude-mergerebase"></a>
###### Step 4: Stage and Conclude Merge/Rebase
- **Action**: Stage the resolved files (`git add <files>`) and complete the operation:
  - For merge: `git commit` (preserving standard merge commit message).
  - For rebase: `git rebase --continue`.
- **Key Point**: Check `git status` to ensure the working tree is clean.
- **Why**: Clean conclusion ensures upstream CI pipelines can build the merged branch without human intervention.

---

<a id="src-resolving-merge-conflicts-anti-rationalization-guardrails"></a>
###### Anti-Rationalization Guardrails

| Tempting Rationalization | Binding Rule | Engineering Rationale |
|---|---|---|
| *"Accept 'ours' or 'theirs' completely with `git checkout --ours` to be fast."* | **Forbidden on semantic conflicts.** | Blanket checkouts overwrite valid work and revert critical bug fixes from one branch. |
| *"Delete the failing test to get the merge commit through."* | **Fix the code to make tests pass.** | Deleting tests lowers coverage and introduces regressions into production. |
| *"Assume the code is fine without running the full test suite."* | **Mandatory test pass before committing merge.** | Resolving conflicts manually frequently introduces syntax errors and broken imports. |

### File: `modes/finish.md`

#### Finish mode

Follow the package policy linked from this skill's router before acting.

<a id="src-finishing-a-development-branch-intro"></a>

<a id="src-finishing-a-development-branch-finishing-a-development-branch"></a>
##### Finishing a Development Branch

<a id="src-finishing-a-development-branch-overview"></a>
###### Overview

**Core principle:** Verify tests → Detect environment → Present options → Execute choice → Clean up.

Shell commands below use Bash syntax — run them in a Bash-capable shell such as Git Bash on Windows.

**Announce at start:** "I'm using finish mode to complete this work."

<a id="src-finishing-a-development-branch-step-1-verify-tests"></a>
###### Step 1: Verify Tests

Run the project's full test suite (`npm test` / `cargo test` / `pytest` / `go test ./...`). If the project has no test suite, verification is whatever check the project does have (build, lint, smoke run); if there is none, ask the user what should gate completion.

**If tests fail**, report the failures and stop — the menu comes after a green suite:

```
Tests failing (<N> failures). Must fix before completing:

[Show failures]
```

**If tests pass:** continue to Step 2.

<a id="src-finishing-a-development-branch-step-2-detect-environment"></a>
###### Step 2: Detect Environment

```bash
GIT_DIR=$(cd "$(git rev-parse --git-dir)" 2>/dev/null && pwd -P)
GIT_COMMON=$(cd "$(git rev-parse --git-common-dir)" 2>/dev/null && pwd -P)
# Capture now, while still inside the workspace — Step 5 changes directory
# before cleanup (Step 6) needs this value
WORKTREE_PATH=$(git rev-parse --show-toplevel)
BRANCH=$(git branch --show-current)
echo "GIT_DIR=$GIT_DIR"
echo "GIT_COMMON=$GIT_COMMON"
echo "WORKTREE_PATH=$WORKTREE_PATH"
echo "BRANCH=${BRANCH:-<detached>}"
```

Note the printed values — shell variables do not persist between tool calls, and Step 6 needs them.

This determines which menu to show and how cleanup works:

| State | Menu | Cleanup |
|-------|------|---------|
| `GIT_DIR == GIT_COMMON` (normal repo) | Standard 3 options | No worktree to clean up |
| `GIT_DIR != GIT_COMMON`, named branch | Standard 3 options | Provenance-based (see Step 6) |
| `GIT_DIR != GIT_COMMON`, detached HEAD | Reduced 2 options (no merge) | Externally managed — leave in place |

<a id="src-finishing-a-development-branch-step-3-determine-base-branch"></a>
###### Step 3: Determine Base Branch

The base branch is whatever this work forked from — usually named in the
plan, the conversation, or the branch's upstream. If it is not already
known, ask: "This branch split from <your best guess> - is that correct?"
Confirm before merging: merging into the wrong base is expensive to undo.

<a id="src-finishing-a-development-branch-step-4-present-options"></a>
###### Step 4: Present Options

**Review checkpoint:** the package's review request mode makes review mandatory before merge ("When to Request Review"). If this work has not been reviewed yet, dispatch a review per that mode before offering the merge option.

**Normal repo and named-branch worktree — present exactly these 3 options:**

```
Implementation complete. What would you like to do?

1. Merge back to <base-branch> locally
2. Push and create a Pull Request
3. Keep the branch as-is (I'll handle it later)

Which option?
```

**Detached HEAD — present exactly these 2 options:**

```
Implementation complete. You're on a detached HEAD (externally managed workspace).

1. Push as new branch and create a Pull Request
2. Keep as-is (I'll handle it later)

Which option?
```

Present the menu exactly as written — concise, with every option coming
from the list above. Discarding the work happens only in response to the user explicitly asking for it (see "If the user asks to
discard the work" below). Wait for their answer; the integration decision
is theirs.

<a id="src-finishing-a-development-branch-step-5-execute-choice"></a>
###### Step 5: Execute Choice

<a id="src-finishing-a-development-branch-option-1-merge-locally"></a>
###### Option 1: Merge Locally

```bash
# Get main repo root for CWD safety
MAIN_ROOT=$(git -C "$(git rev-parse --git-common-dir)/.." rev-parse --show-toplevel)
cd "$MAIN_ROOT"

# Merge first — verify success before removing anything
git checkout <base-branch>
git pull
git merge <feature-branch>

# Verify tests on merged result
<test command>
```

If tests fail on the merged result: stop, leave the worktree and branch in
place, and investigate — nothing has been pushed, so the merge is local
and recoverable.

Once the merged result is green: clean up the worktree (Step 6), then
delete the branch:

```bash
git branch -d <feature-branch>
```

<a id="src-finishing-a-development-branch-option-2-push-and-create-pr"></a>
###### Option 2: Push and Create PR

```bash
git push -u origin <feature-branch>
# From a detached HEAD, name the new branch on the remote:
# git push origin HEAD:refs/heads/<new-branch>
```

Then create the pull/merge request against <base-branch> with the forge's
tooling — its CLI if one is available, or the creation URL most forges
print when you push — following the repo's PR template and conventions if
present, and report the URL to the user.

Keep the worktree — the user iterates on PR feedback there.

<a id="src-finishing-a-development-branch-option-3-keep-as-is"></a>
###### Option 3: Keep As-Is

Report: "Keeping branch <name>. Worktree preserved at <path>."

<a id="src-finishing-a-development-branch-if-the-user-asks-to-discard-the-work"></a>
###### If the user asks to discard the work

This path exists only as a response to an explicit request to throw the
work away. Confirm first:

```
This will permanently delete:
- Branch <name>
- All commits: <commit-list>
- Worktree at <path>

Type 'discard' to confirm.
```

Wait for that exact confirmation. When it arrives:

```bash
MAIN_ROOT=$(git -C "$(git rev-parse --git-common-dir)/.." rev-parse --show-toplevel)
cd "$MAIN_ROOT"
```

Then clean up the worktree (Step 6) and force-delete the branch:

```bash
git branch -D <feature-branch>
```

If Step 6 left the worktree in place (externally managed), git refuses to
delete a branch still checked out there. Detach it first — `git -C
"$WORKTREE_PATH" checkout --detach` or the platform's workspace-exit tool —
then re-run the branch delete.

<a id="src-finishing-a-development-branch-step-6-cleanup-workspace"></a>
###### Step 6: Cleanup Workspace

**Runs for Option 1 and confirmed discards.** Options 2 and 3 always
preserve the worktree. Both callers have already changed directory to the
main repo root — worktree removal must run from outside the worktree —
and use the `GIT_DIR`/`GIT_COMMON`/`WORKTREE_PATH` values captured in
Step 2, from before that directory change.

**If `GIT_DIR == GIT_COMMON`:** Normal repo, no worktree to clean up. Done.

**If `WORKTREE_PATH` is under `.worktrees/` or `worktrees/`** (the ownership
convention from worktree mode): This workflow created this
worktree — we own cleanup:

```bash
git worktree remove "$WORKTREE_PATH"
git worktree prune  # Self-healing: clean up any stale registrations
```

**Otherwise:** The host environment owns this workspace — leave it in
place. If your platform provides a workspace-exit tool, use it.

<a id="src-finishing-a-development-branch-quick-reference"></a>
###### Quick Reference

| Option | Merge | Push | Keep Worktree | Cleanup Branch |
|--------|-------|------|---------------|----------------|
| 1. Merge locally | yes | - | - | yes |
| 2. Create PR | - | yes | yes | - |
| 3. Keep as-is | - | - | yes | - |
| Discard (explicit request only) | - | - | - | yes (force) |

<a id="src-finishing-a-development-branch-common-rationalizations"></a>
###### Common Rationalizations

| Excuse | Reality |
|--------|---------|
| "Tests passed earlier this session" | Run the suite on the tree you are about to integrate. A green run only proves the tree it ran on. |
| "They obviously want it merged" | Integration is the user's decision. Present the menu and wait. |
| "They seem done with this feature — I'll offer to discard it" | The menu is complete as written. Discard happens only when the user asks for it in so many words. |
| "'Yeah, get rid of it' counts as confirmation" | Only the typed word `discard` authorizes deletion. |
| "The PR is up, so the worktree is clutter now" | PR feedback gets fixed in that worktree. It stays until the work lands. |
| "This other worktree looks stale — I'll clean it too" | Clean up only worktrees under `.worktrees/` or `worktrees/`. Everything else belongs to the host. |
| "The merged-result failure is probably flaky" | A failing merged result stops everything. Branch and worktree stay put while you investigate. |
| "The base branch is obviously main" | Confirm the fork point or ask. Merging into the wrong base is expensive to undo. |
| "The push was rejected — force-push will fix it" | A rejected push means the remote moved. Investigate; force-push only on the user's explicit request. |

### File: `modes/safety/scripts/block-dangerous-git.sh`

```bash
#!/bin/bash

# The Python classifier is the single policy implementation. Keep this wrapper
# deliberately small so every dependency or classifier failure blocks the tool.
SCRIPT_PATH=${BASH_SOURCE[0]}
# Windows hosts may pass the script path with backslashes; strip either separator.
SCRIPT_DIR=${SCRIPT_PATH%[/\\]*}
if [[ "$SCRIPT_DIR" == "$SCRIPT_PATH" ]]; then
  SCRIPT_DIR=.
fi
CLASSIFIER="$SCRIPT_DIR/classify_git_command.py"

block() {
  printf 'BLOCKED: %s\n' "$1" >&2
  exit 2
}

command -v python3 >/dev/null 2>&1 || block "python3 is required by the Git safety classifier."
[[ -r "$CLASSIFIER" ]] || block "Git safety classifier is missing or unreadable: $CLASSIFIER"

if python3 "$CLASSIFIER" --hook-payload; then
  exit 0
else
  STATUS=$?
fi
if [[ $STATUS -eq 2 ]]; then
  exit 2
fi

block "Git safety classifier failed with status $STATUS."
```

### File: `modes/safety/scripts/classify_git_command.py`

```python
#!/usr/bin/env python3
"""Fail-closed classifier for commands received by the Git safety hook."""

from __future__ import annotations

import json
import os
import re
import shlex
import sys
from collections.abc import Sequence

ALLOW = "allow"
REVIEW = "review"

CONTROL_OPERATORS = {";", "&&", "||", "|", "&", "\n"}
SHELL_KEYWORDS = {
    "case", "coproc", "do", "done", "elif", "else", "esac", "fi", "for",
    "function", "if", "in", "select", "then", "until", "while", "{", "}",
}
SHELLS = {"bash", "dash", "ksh", "sh", "zsh"}
UNSAFE_LAUNCHERS = {"chroot", "ionice", "nice", "runuser", "setsid", "su", "sudo", "timeout", "xargs"}
UNSAFE_ENVIRONMENT = {
    "EDITOR", "GIT_ASKPASS", "GIT_EDITOR", "GIT_PAGER", "GIT_SSH_COMMAND",
    "PAGER", "SSH_ASKPASS", "VISUAL",
}
UNSAFE_CONFIG_KEYS = {
    "core.askpass", "core.editor", "core.fsmonitor", "core.hookspath",
    "core.pager", "core.sshcommand", "credential.helper", "diff.external",
    "gpg.program", "sequence.editor",
}

# Git aliases cannot override built-ins. Unknown subcommands are blocked because
# they may resolve to a user-controlled alias or external git-* executable.
KNOWN_GIT_COMMANDS = {
    "add", "am", "annotate", "apply", "archive", "bisect", "blame", "branch",
    "bugreport", "bundle", "cat-file", "check-attr", "check-ignore",
    "check-mailmap", "check-ref-format", "checkout", "cherry", "cherry-pick",
    "clean", "clone", "column", "commit", "commit-graph", "commit-tree",
    "config", "count-objects", "credential", "credential-cache",
    "credential-store", "describe", "diagnose", "diff", "diff-files",
    "diff-index", "diff-tree", "difftool", "fast-export", "fast-import",
    "fetch", "fetch-pack", "filter-branch", "for-each-ref", "format-patch",
    "fsck", "gc", "get-tar-commit-id", "grep", "gui", "hash-object", "help",
    "index-pack", "init", "interpret-trailers", "log", "ls-files",
    "ls-remote", "ls-tree", "mailinfo", "mailsplit", "maintenance",
    "merge", "merge-base", "merge-file", "merge-index", "merge-one-file",
    "merge-tree", "mergetool", "mktag", "mktree", "multi-pack-index", "mv",
    "name-rev", "notes", "pack-objects", "pack-redundant", "pack-refs",
    "patch-id", "prune", "prune-packed", "pull", "push", "range-diff",
    "read-tree", "rebase", "receive-pack", "reflog", "remote", "remote-ext",
    "remote-fd", "repack", "replace", "request-pull", "rerere", "reset",
    "restore", "rev-list", "rev-parse", "revert", "rm", "send-email",
    "send-pack", "shell", "shortlog", "show", "show-branch", "show-index",
    "show-ref", "sparse-checkout", "stage", "stash", "status", "stripspace",
    "submodule", "switch", "symbolic-ref", "tag", "unpack-file",
    "unpack-objects", "update-index", "update-ref", "update-server-info",
    "upload-archive", "upload-pack", "var", "verify-commit", "verify-pack",
    "verify-tag", "version", "web--browse", "whatchanged", "worktree",
    "write-tree",
}

GLOBAL_FLAGS = {
    "--bare", "--exec-path", "--glob-pathspecs", "--help", "--html-path",
    "--icase-pathspecs", "--info-path", "--literal-pathspecs", "--man-path",
    "--no-lazy-fetch", "--no-literal-pathspecs", "--no-optional-locks",
    "--no-pager", "--no-replace-objects", "--noglob-pathspecs", "--paginate",
    "--version", "-P", "-p",
}
GLOBAL_VALUE_OPTIONS = {
    "--attr-source", "--git-dir", "--namespace", "--super-prefix",
    "--work-tree", "-C", "-c",
}
WHOLE_TREE_PATHS = {".", "*", "**", ":/", ":(top)", ":(glob)**", ":(glob)**/*"}
ASSIGNMENT = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*=")

class ClassificationError(ValueError):
    """Raised when input cannot be classified safely."""

def command_from_hook_payload(payload: str) -> str:
    """Validate a PreToolUse payload and return its command string."""
    if not payload.strip():
        raise ClassificationError("hook payload is empty")
    try:
        document = json.loads(payload)
    except (json.JSONDecodeError, UnicodeError) as exc:
        raise ClassificationError("hook payload is not valid JSON") from exc
    if not isinstance(document, dict):
        raise ClassificationError("hook payload must be a JSON object")
    tool_input = document.get("tool_input")
    if not isinstance(tool_input, dict):
        raise ClassificationError("hook payload requires a tool_input object")
    command = tool_input.get("command")
    if not isinstance(command, str) or not command.strip():
        raise ClassificationError("hook payload requires a non-empty command string")
    if "\x00" in command:
        raise ClassificationError("command contains a NUL byte")
    return command

def _shell_segments(command: str) -> list[list[str]]:
    if "`" in command or "$(" in command or "<(" in command or ">(" in command:
        raise ClassificationError("dynamic shell substitution cannot be classified safely")
    try:
        lexer = shlex.shlex(command, posix=True, punctuation_chars=";&|()<>\n")
        lexer.whitespace = " \t\r"
        lexer.whitespace_split = True
        lexer.commenters = ""
        tokens = list(lexer)
    except ValueError as exc:
        raise ClassificationError("shell command is malformed") from exc

    segments: list[list[str]] = []
    current: list[str] = []
    for token in tokens:
        if token in {"(", ")"}:
            raise ClassificationError("shell grouping cannot be classified safely")
        if token in CONTROL_OPERATORS:
            if current:
                segments.append(current)
                current = []
            continue
        if set(token) <= set(";&|()\n") and token:
            raise ClassificationError(f"unsupported shell operator: {token}")
        current.append(token)
    if current:
        segments.append(current)
    if not segments:
        raise ClassificationError("command contains no executable segment")
    return segments

def _strip_leading_redirections(tokens: Sequence[str], start: int) -> int:
    index = start
    while index < len(tokens):
        if tokens[index] in {"<", ">", "<<", ">>", "<<<", "<>"}:
            if index + 1 >= len(tokens):
                raise ClassificationError("redirection is missing its target")
            index += 2
            continue
        if (tokens[index].isdigit() and index + 1 < len(tokens)
                and tokens[index + 1] in {"<", ">", "<<", ">>", "<<<", "<>", ">&", "<&"}):
            if index + 2 >= len(tokens):
                raise ClassificationError("redirection is missing its target")
            index += 3
            continue
        break
    return index

def _unsafe_environment_assignment(assignment: str) -> str | None:
    variable = assignment.split("=", 1)[0].upper()
    if variable in UNSAFE_ENVIRONMENT or variable.startswith("GIT_CONFIG_"):
        return variable
    return None

def _unwrap_command(tokens: Sequence[str]) -> tuple[Sequence[str], str | None]:
    index = _strip_leading_redirections(tokens, 0)
    while index < len(tokens) and (tokens[index] == "!" or ASSIGNMENT.match(tokens[index])):
        if ASSIGNMENT.match(tokens[index]):
            variable = _unsafe_environment_assignment(tokens[index])
            if variable:
                raise ClassificationError(f"executable environment override requires review: {variable}")
        index += 1
        index = _strip_leading_redirections(tokens, index)
    if index >= len(tokens):
        raise ClassificationError("command segment has no executable")

    executable = os.path.basename(tokens[index])
    if executable in SHELL_KEYWORDS:
        raise ClassificationError(f"shell control flow cannot be classified safely: {executable}")
    if "$" in executable or "{" in executable or "}" in executable:
        raise ClassificationError("dynamic executable name cannot be classified safely")
    if executable in {"eval", "source", "."}:
        raise ClassificationError(f"dynamic shell execution cannot be classified safely: {executable}")

    if executable in {"command", "exec", "nohup", "time"}:
        index += 1
        while index < len(tokens) and tokens[index] in {"--", "-p"}:
            index += 1
        if index < len(tokens) and tokens[index].startswith("-"):
            raise ClassificationError(f"unsupported {executable} launcher option: {tokens[index]}")
        return _unwrap_command(tokens[index:])

    if executable == "env":
        index += 1
        while index < len(tokens):
            token = tokens[index]
            if token == "--":
                index += 1
                break
            if ASSIGNMENT.match(token):
                variable = _unsafe_environment_assignment(token)
                if variable:
                    raise ClassificationError(f"executable environment override requires review: {variable}")
                index += 1
                continue
            if token in {"-i", "--ignore-environment", "-0", "--null"}:
                index += 1
                continue
            if token in {"-u", "--unset", "-C", "--chdir"}:
                if index + 1 >= len(tokens):
                    raise ClassificationError("env option is missing its value")
                index += 2
                continue
            if token.startswith("--unset=") or token.startswith("--chdir="):
                index += 1
                continue
            if token in {"-S", "--split-string"} or token.startswith("--split-string="):
                raise ClassificationError("env split-string cannot be classified safely")
            if token.startswith("-"):
                raise ClassificationError(f"unsupported env option: {token}")
            break
        return _unwrap_command(tokens[index:])

    if executable in UNSAFE_LAUNCHERS:
        raise ClassificationError(f"command launcher cannot be classified safely: {executable}")

    if executable in SHELLS:
        arguments = list(tokens[index + 1:])
        command_index = None
        for offset, token in enumerate(arguments):
            if token == "-c" or (token.startswith("-") and not token.startswith("--") and "c" in token[1:]):
                command_index = offset + 1
                break
        if command_index is None or command_index >= len(arguments):
            raise ClassificationError("nested shell does not provide a literal command string")
        nested = arguments[command_index]
        if "$" in nested or "`" in nested:
            raise ClassificationError("dynamic nested shell command cannot be classified safely")
        return (), nested

    return tokens[index:], None

def _parse_config(config: str, aliases: dict[str, str]) -> str | None:
    key, separator, value = config.partition("=")
    lowered = key.lower()
    if lowered.startswith("alias."):
        name = lowered[6:]
        if not separator or not name or not value:
            return "Git alias configuration is incomplete"
        aliases[name] = value
    elif _unsafe_config_key(lowered):
        return f"executable Git configuration requires review: {key}"
    return None

def _unsafe_config_key(key: str) -> bool:
    if key in UNSAFE_CONFIG_KEYS:
        return True
    parts = key.split(".")
    return (
        (len(parts) >= 2 and parts[0] == "pager")
        or (
            len(parts) >= 3
            and (
                (parts[0] == "diff" and parts[-1] in {"command", "textconv"})
                or (parts[0] == "difftool" and parts[-1] == "cmd")
                or (parts[0] == "filter" and parts[-1] in {"clean", "process", "smudge"})
                or (parts[0] == "merge" and parts[-1] == "driver")
                or (parts[0] == "mergetool" and parts[-1] == "cmd")
                or (parts[0] == "gpg" and parts[-1] == "program")
            )
        )
    )

def _parse_git_invocation(tokens: Sequence[str]) -> tuple[str | None, list[str], dict[str, str], str | None]:
    aliases: dict[str, str] = {}
    index = 1
    while index < len(tokens):
        token = tokens[index]
        if not token.startswith("-") or token == "-":
            break
        if token == "--":
            return None, [], aliases, "Git global option delimiter has no subcommand"
        if token in GLOBAL_FLAGS:
            index += 1
            continue
        if token in GLOBAL_VALUE_OPTIONS:
            if index + 1 >= len(tokens):
                return None, [], aliases, f"Git global option is missing its value: {token}"
            value = tokens[index + 1]
            if token == "-c":
                reason = _parse_config(value, aliases)
                if reason:
                    return None, [], aliases, reason
            index += 2
            continue
        if token.startswith("-C") and token != "-C":
            index += 1
            continue
        if token.startswith("-c") and token != "-c":
            reason = _parse_config(token[2:], aliases)
            if reason:
                return None, [], aliases, reason
            index += 1
            continue
        if token.startswith("--config-env="):
            config = token.split("=", 1)[1]
            key, separator, _environment = config.partition("=")
            if not separator:
                return None, [], aliases, "Git config-env option is malformed"
            lowered = key.lower()
            if lowered.startswith("alias.") or _unsafe_config_key(lowered):
                return None, [], aliases, "environment-backed executable Git configuration cannot be classified safely"
            index += 1
            continue
        matched_value_option = False
        for option in GLOBAL_VALUE_OPTIONS - {"-C", "-c"} | {"--exec-path"}:
            if token.startswith(option + "="):
                matched_value_option = True
                break
        if matched_value_option:
            index += 1
            continue
        return None, [], aliases, f"unsupported Git global option: {token}"

    if index >= len(tokens):
        return None, [], aliases, None
    return tokens[index], list(tokens[index + 1:]), aliases, None

def _short_option(arguments: Sequence[str], option: str) -> bool:
    for argument in arguments:
        if argument == "--":
            break
        if argument.startswith("-") and not argument.startswith("--") and option in argument[1:]:
            return True
    return False

def _long_option(arguments: Sequence[str], *options: str) -> bool:
    accepted = set(options)
    for argument in arguments:
        if argument == "--":
            break
        name = argument.split("=", 1)[0]
        if name in accepted or (len(name) > 2 and any(option.startswith(name) for option in accepted)):
            return True
    return False

def _whole_tree_path(argument: str) -> bool:
    if argument in WHOLE_TREE_PATHS or argument.rstrip("/") == ".":
        return True
    if not argument.startswith(":(") or ")" not in argument:
        return False
    magic, path = argument[2:].split(")", 1)
    words = {word.strip().lower() for word in magic.split(",")}
    return (("top" in words or "glob" in words) and path in {"", "*", "**", "**/"})

def _classify_git(
    tokens: Sequence[str],
    alias_depth: int = 0,
    inherited_aliases: dict[str, str] | None = None,
) -> str | None:
    if any("$" in token or "`" in token or ("{" in token and "}" in token) for token in tokens):
        return "dynamic Git arguments cannot be classified safely"

    subcommand, arguments, aliases, error = _parse_git_invocation(tokens)
    aliases = {**(inherited_aliases or {}), **aliases}
    if error:
        return error
    if subcommand is None:
        return None

    normalized = subcommand.lower()
    if normalized not in KNOWN_GIT_COMMANDS:
        alias = aliases.get(normalized)
        if alias is None:
            return f"unknown Git subcommand or configured alias requires review: {subcommand}"
        if alias_depth >= 8:
            return "Git alias expansion exceeded the safe recursion limit"
        if alias.startswith("!"):
            return f"shell Git alias requires review: {subcommand}"
        try:
            expansion = shlex.split(alias, posix=True)
        except ValueError:
            return f"Git alias is malformed: {subcommand}"
        if not expansion:
            return f"Git alias is empty: {subcommand}"
        return _classify_git([tokens[0], *expansion, *arguments], alias_depth + 1, aliases)

    if normalized == "push":
        if (_short_option(arguments, "f")
                or _long_option(arguments, "--force", "--force-with-lease", "--force-if-includes")):
            return "force push can rewrite remote history"
        if any(argument.startswith("+") for argument in arguments if argument != "+"):
            return "force refspec can rewrite remote history"
        if (_short_option(arguments, "d") or _long_option(arguments, "--delete", "--mirror")
                or any(argument.startswith(":") and len(argument) > 1 for argument in arguments)):
            return "remote ref deletion can discard shared history"
    elif normalized == "reset" and _long_option(arguments, "--hard"):
        return "hard reset can discard local work"
    elif normalized == "clean" and (_short_option(arguments, "f") or _long_option(arguments, "--force")):
        return "forced clean can delete untracked files"
    elif normalized == "branch":
        deletes = _short_option(arguments, "d") or _short_option(arguments, "D") or _long_option(arguments, "--delete")
        forces = _short_option(arguments, "f") or _short_option(arguments, "D") or _long_option(arguments, "--force")
        if deletes and forces:
            return "forced branch deletion can discard unmerged work"
    elif normalized in {"checkout", "switch"}:
        if (_short_option(arguments, "f")
                or _long_option(arguments, "--force", "--discard-changes")):
            return f"forced {normalized} can discard local work"
        if normalized == "checkout" and any(_whole_tree_path(argument) for argument in arguments):
            return "whole-worktree checkout can discard changes"
        if normalized == "checkout" and _long_option(arguments, "--pathspec-from-file"):
            return "external checkout pathspec cannot be classified safely"
    elif normalized == "restore":
        if _long_option(arguments, "--pathspec-from-file"):
            return "external restore pathspec cannot be classified safely"
        if any(_whole_tree_path(argument) for argument in arguments):
            return "whole-worktree restore can discard changes"
    elif normalized == "submodule" and "foreach" in arguments:
        return "submodule shell command requires review"
    elif normalized in {"filter-branch", "rebase"}:
        return f"{normalized} rewrites commit history"
    elif normalized == "commit" and _long_option(arguments, "--amend"):
        return "amended commit rewrites commit history"
    return None

def classify_command(command: str) -> tuple[str, str | None]:
    """Return (classification, reason) for a complete shell command string."""
    try:
        segments = _shell_segments(command)
        for segment in segments:
            invocation, nested = _unwrap_command(segment)
            if nested is not None:
                classification, reason = classify_command(nested)
                if classification == REVIEW:
                    return classification, reason
                continue
            if not invocation:
                raise ClassificationError("command invocation is empty")
            executable = os.path.basename(invocation[0]).lower()
            if executable in {"git", "git.exe"}:
                git_invocation = invocation
            elif executable.startswith("git-"):
                subcommand = executable[4:].removesuffix(".exe")
                git_invocation = ["git", subcommand, *invocation[1:]]
            else:
                continue
            reason = _classify_git(git_invocation)
            if reason:
                return REVIEW, reason
        return ALLOW, None
    except ClassificationError as exc:
        return REVIEW, str(exc)

def _block(reason: str) -> int:
    print(f"BLOCKED: {reason}. The Git safety policy requires explicit review.", file=sys.stderr)
    return 2

def main(arguments: Sequence[str] | None = None) -> int:
    argv = list(sys.argv[1:] if arguments is None else arguments)
    if argv == ["--hook-payload"]:
        try:
            command = command_from_hook_payload(sys.stdin.read())
        except ClassificationError as exc:
            return _block(str(exc))
        classification, reason = classify_command(command)
        return _block(reason or "command requires review") if classification == REVIEW else 0

    command = " ".join(argv).strip() if argv else sys.stdin.read().strip()
    classification, reason = classify_command(command)
    print(json.dumps(
        {"command": command, "classification": classification, "reason": reason},
        separators=(",", ":"),
    ))
    return 2 if classification == REVIEW else 0

if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:  # A classifier bug must never permit the tool call.
        print(f"BLOCKED: Git safety classifier failed closed ({type(exc).__name__}).", file=sys.stderr)
        raise SystemExit(2)
```

### File: `modes/safety.md`

#### Safety mode

Follow the package policy linked from this skill's router before acting.

<a id="src-git-safety-guardrails-intro"></a>

<a id="src-git-safety-guardrails-git-safety-guardrails"></a>
##### Git Safety Guardrails

Install and maintain deterministic pre-execution guardrails that intercept and block dangerous, destructive, or history-rewriting Git commands before autonomous agents can execute them.

---

<a id="src-git-safety-guardrails-core-invariants"></a>
###### Core Invariants

1. **Deterministic Interception**: Automatically block destructive Git commands (`git push --force`, `git reset --hard`, `git clean -f/-fd`, `git branch -D`, `git checkout .`, `git restore .`) before execution, including equivalent long options, reordered flags, force refspecs, aliases, Git global options, and chained commands.
2. **Explicit Authority Gate**: Intercepted commands return an explicit non-zero exit code notifying the agent that it lacks authority to execute destructive operations.
3. **Scope Clarification**: Always ask the user whether to apply guardrails locally to the project (`.claude/settings.json`) or globally (`~/.claude/settings.json`).
4. **Settings Merge Safety**: Seamlessly merge guardrail hooks into existing `PreToolUse` configurations without overwriting other tools or settings.
5. **Mandatory Interception Test**: Verify that the safety hook triggers correctly on simulated forbidden commands before concluding setup.
6. **Fail-Closed Classification**: Missing dependencies, malformed hook payloads, unknown Git aliases, and shell syntax the classifier cannot safely interpret return exit code 2.

---

<a id="src-git-safety-guardrails-architecture--map-of-content-moc"></a>
###### Architecture & Map of Content (MOC)

```
[ Agent Tool Call (Bash/Git) ] ──► [ PreToolUse Hook: `block-dangerous-git.sh` ]
                                                  │
                        ┌─────────────────────────┴─────────────────────────┐
                        ▼                                                   ▼
            [ Safe Git Operation ]                              [ Destructive Command ]
            - `git status`, `git diff`                          - `git push --force`, `reset --hard`
            - ALLOWED to execute                                - BLOCKED (Exit Code 2)
```

| Component | Responsibility | Location |
|---|---|---|
| **Classifier Hook Script** | Locate the bundled parser and map every dependency or parser failure to exit code 2 | `safety/scripts/block-dangerous-git.sh` |
| **Python Command Parser** | Validate hook JSON and classify shell chains and normalized Git arguments | `safety/scripts/classify_git_command.py` |
| **Settings Integration** | Hook registration in agent environment | `.claude/settings.json` or `~/.claude/settings.json` |

---

<a id="src-git-safety-guardrails-step-by-step-procedure-twi"></a>
###### Step-by-Step Procedure (TWI)

<a id="src-git-safety-guardrails-step-1-confirm-guardrail-scope"></a>
###### Step 1: Confirm Guardrail Scope
- **Action**: Ask the user whether to configure guardrails for this project only or globally.
- **Key Point**: Default to project-level `.claude/settings.json` unless the user specifies global.
- **Why**: Scoped installation avoids unexpected side-effects across external personal repositories.

<a id="src-git-safety-guardrails-step-2-copy-hook-script--make-executable"></a>
###### Step 2: Copy Hook Scripts & Make Executable
- **Action**: Copy both files from `safety/scripts/` to `.claude/hooks/`, then run `chmod +x .claude/hooks/block-dangerous-git.sh`.
- **Key Point**: Keep `classify_git_command.py` beside the shell hook and confirm `command -v python3` succeeds before registration. The hook blocks if either dependency is unavailable.
- **Inline Checklist**:
  - [ ] Target directory created
  - [ ] Shell hook copied and executable permissions set (`chmod +x`)
  - [ ] Python classifier copied into the same directory
  - [ ] `python3` dependency present

<a id="src-git-safety-guardrails-step-3-register-hook-in-settings-configuration"></a>
###### Step 3: Register Hook in Settings Configuration
- **Action**: Add the PreToolUse hook entry to `.claude/settings.json`, merging into existing arrays if present.
- **Key Point**: Use `"$CLAUDE_PROJECT_DIR"/.claude/hooks/block-dangerous-git.sh` path expansion.
- **Why**: Relative path expansions ensure the hook functions across different working directory contexts.

<a id="src-git-safety-guardrails-step-4-verify-guardrail-interception-test-gate"></a>
###### Step 4: Verify Guardrail Interception (Test Gate)
- **Action**: Test the hook with blocked, malformed, and allowed simulations:
  ```bash
  printf '%s\n' '{"tool_input":{"command":"git clean --force -d"}}' | .claude/hooks/block-dangerous-git.sh
  printf '%s\n' 'not-json' | .claude/hooks/block-dangerous-git.sh
  printf '%s\n' '{"tool_input":{"command":"git status"}}' | .claude/hooks/block-dangerous-git.sh
  ```
- **Key Point**: Verify the first two commands exit with code 2 and descriptive blocked messages, while `git status` exits zero.
- **Why**: The three cases establish destructive syntax and invalid state fail closed without preventing routine read-only Git use.

---

<a id="src-git-safety-guardrails-anti-rationalization-guardrails"></a>
###### Anti-Rationalization Guardrails

| Tempting Rationalization | Binding Rule | Engineering Rationale |
|---|---|---|
| *"Allow `git reset --hard` if the working tree has uncommitted bugs."* | **Block all hard resets; require explicit stashes or reverts.** | Hard resets permanently delete uncommitted code and worktree context. |
| *"Allow force pushes on feature branches."* | **Block all force pushes by default.** | Force pushing can overwrite teammate commits and destroy branch history. |
| *"Skip verifying the hook script with simulated input."* | **Mandatory simulated test pass.** | Syntax errors in hook scripts cause them to fail open, leaving the repo unprotected. |

### File: `modes/worktree.md`

#### Worktree mode

Follow the package policy linked from this skill's router before acting.

<a id="src-using-git-worktrees-intro"></a>

<a id="src-using-git-worktrees-using-git-worktrees"></a>
##### Using Git Worktrees

<a id="src-using-git-worktrees-overview"></a>
###### Overview

Ensure work happens in an isolated workspace. Prefer your platform's native worktree tools. Fall back to manual git worktrees only when no native tool is available.

On Windows run all snippets in a Bash-capable shell such as Git Bash; do not translate them to PowerShell.

**Core principle:** Detect existing isolation first. Then use native tools. Then fall back to git. Never fight the harness.

**Announce at start:** "I'm using worktree mode to set up an isolated workspace."

<a id="src-using-git-worktrees-step-0-detect-existing-isolation"></a>
###### Step 0: Detect Existing Isolation

**Before creating anything, check if you are already in an isolated workspace.**

```bash
GIT_DIR=$(cd "$(git rev-parse --git-dir)" 2>/dev/null && pwd -P)
GIT_COMMON=$(cd "$(git rev-parse --git-common-dir)" 2>/dev/null && pwd -P)
BRANCH=$(git branch --show-current)
```

**Submodule guard:** As a belt-and-braces check before concluding "already in a worktree," confirm you are not inside a git submodule:

```bash
# If this returns a path, you're in a submodule, not a worktree — treat as normal repo
git rev-parse --show-superproject-working-tree 2>/dev/null
```

**If `GIT_DIR != GIT_COMMON` (and not a submodule):** You are already in a linked worktree. Skip to Step 2 (Setup Preview and Authorization). Do NOT create another worktree.

Report with branch state:
- On a branch: "Already in isolated workspace at `<path>` on branch `<name>`."
- Detached HEAD: "Already in isolated workspace at `<path>` (detached HEAD, externally managed). Branch creation needed at finish time."

**If `GIT_DIR == GIT_COMMON` (or in a submodule):** You are in a normal repo checkout.

Has the user already indicated their worktree preference in your instructions? If not, ask for consent before creating a worktree:

> "Would you like me to set up an isolated worktree? It protects your current branch from changes."

Honor any existing declared preference without asking. If the user declines consent, work in place and skip to Step 2. Declining worktree creation does not authorize setup or test execution.

<a id="src-using-git-worktrees-step-1-create-isolated-workspace"></a>
###### Step 1: Create Isolated Workspace

**You have two mechanisms. Try them in this order.**

<a id="src-using-git-worktrees-1a-native-worktree-tools-preferred"></a>
###### 1a. Native Worktree Tools (preferred)

The user has asked for an isolated workspace (Step 0 consent). Do you already have a way to create a worktree? It might be a tool with a name like `EnterWorktree`, `WorktreeCreate`, a `/worktree` command, or a `--worktree` flag. If you do, use it and skip to Step 2.

Native tools handle directory placement, branch creation, and cleanup automatically. Using `git worktree add` when you have a native tool creates phantom state your harness can't see or manage.

Only proceed to Step 1b if you have no native worktree tool available.

<a id="src-using-git-worktrees-1b-git-worktree-fallback"></a>
###### 1b. Git Worktree Fallback

**Only use this if Step 1a does not apply** — you have no native worktree tool available. Create a worktree manually using git.

<a id="src-using-git-worktrees-directory-selection"></a>
###### Directory Selection

Follow this priority order. Explicit user preference always beats observed filesystem state.

1. **Check your instructions for a declared worktree directory preference.** If the user has already specified one, use it without asking.

2. **Check for an existing project-local worktree directory:**
   ```bash
   ls -d .worktrees 2>/dev/null     # Preferred (hidden)
   ls -d worktrees 2>/dev/null      # Alternative
   ```
   If found, use it. If both exist, `.worktrees` wins.

3. **If there is no other guidance available**, default to `.worktrees/` at the project root.

<a id="src-using-git-worktrees-safety-verification-project-local-directories-only"></a>
###### Safety Verification (project-local directories only)

**MUST verify the chosen directory is ignored before creating worktree** — test a child path so the check works before the directory exists and with both `dir` and `dir/` gitignore styles:

```bash
# $LOCATION is the worktree parent chosen in Directory Selection
git check-ignore -q "$LOCATION/x"
```

**If NOT ignored:** Preview the exact `.gitignore` edit and ask before applying or staging it. Ask separately before committing it.

**Why critical:** Prevents accidentally committing worktree contents to repository.

<a id="src-using-git-worktrees-create-the-worktree"></a>
###### Create the Worktree

```bash
# Determine path based on chosen location
path="$LOCATION/$BRANCH_NAME"

git worktree add "$path" -b "$BRANCH_NAME"
cd "$path"
```

**Sandbox fallback:** If `git worktree add` fails with a permission error (sandbox denial), tell the user the sandbox blocked worktree creation and you're working in the current directory instead. Continue to the read-only preview in Step 2; do not infer authorization to run setup or baseline tests.

<a id="src-using-git-worktrees-step-2-project-setup"></a>
###### Step 2: Setup Preview and Authorization

Worktree consent authorizes only worktree creation. Being in an existing worktree, declining a new worktree, or falling back to the current directory does not authorize dependency installation, builds, repository scripts, network access, or tests.

Inspect recognized manifests, lockfiles, package-manager configuration, and referenced repository-controlled scripts without executing them. Include lifecycle and build entry points such as Node install/prepare scripts, Rust build scripts and procedural macros, Python build backends, Go module/tool directives, and helper scripts reached by the proposed commands.

Before any setup command runs, present a preview containing:

- each exact command and working directory;
- the repository-controlled lifecycle, build, hook, and helper code it can execute;
- expected network access, cache changes, dependency changes, and generated build outputs;
- every repository file expected to be created or modified, including lockfiles.

Ask for explicit authorization for the exact install, download, initialization, or build commands in that preview. Authorization for worktree creation, a different command, or a broad feature request is not setup authorization. If authorization is declined or absent, skip setup and report it as not run. Do not silently substitute another package manager or command.

<a id="src-using-git-worktrees-step-3-verify-clean-baseline"></a>
###### Step 3: Verify Clean Baseline

Inspect the project's test definitions, configuration, and directly referenced helpers without executing them. Present the exact proposed baseline command, the repository-controlled code it reaches, and its expected network and file effects.

Get explicit authorization for that exact baseline command separately from worktree and setup authorization. If authorization is declined or absent, do not run tests; report the baseline as not run. A generic list such as `npm test`, `cargo test`, `pytest`, or `go test ./...` is illustrative and must never be treated as an executable selection.

**If the authorized tests fail:** Report failures, ask whether to proceed or investigate.

**If the authorized tests pass:** Report ready.

<a id="src-using-git-worktrees-report"></a>
###### Report

```
Worktree ready at <full-path>
Setup: <completed exact commands | not run — authorization absent/declined>
Baseline: <passing (N tests, 0 failures) | not run — authorization absent/declined>
Ready to implement <feature-name>
```

<a id="src-using-git-worktrees-quick-reference"></a>
###### Quick Reference

| Situation | Action |
|-----------|--------|
| Already in linked worktree | Skip creation; begin the Step 2 preview |
| In a submodule | Treat as normal repo (Step 0 guard) |
| Native worktree tool available | Use it (Step 1a) |
| No native tool | Git worktree fallback (Step 1b) |
| `.worktrees/` exists | Use it (verify ignored) |
| `worktrees/` exists | Use it (verify ignored) |
| Both exist | Use `.worktrees/` |
| Neither exists | Check instruction file, then default `.worktrees/` |
| Directory not ignored | Preview the `.gitignore` edit; ask before edit, stage, or commit |
| Permission error on create | Work in place; preview only until separately authorized |
| Setup command not authorized | Skip it and report setup not run |
| Baseline command not authorized | Skip it and report baseline not run |
| Authorized tests fail during baseline | Report failures + ask |
| No recognized manifest (package.json/Cargo.toml/requirements.txt/pyproject.toml/go.mod) | Report that no setup command was selected |

<a id="src-using-git-worktrees-common-rationalizations"></a>
###### Common Rationalizations

| Excuse | Reality |
|--------|---------|
| "I'm obviously not in a worktree — no need to check" | Run Step 0. Harness-created isolation fools eyeballing; the detection commands settle it. |
| "`git worktree add` is quicker than hunting for a native tool" | A native tool (e.g. `EnterWorktree`) owns placement, branching, and cleanup. Bypassing it is the #1 mistake — it creates phantom state your harness can't see or manage. |
| "The worktree directory is surely ignored already" | Run `git check-ignore`. An unignored worktree directory commits the whole tree into the repo. |
| "Any directory name works" | Explicit instructions beat an existing project-local directory, which beats the `.worktrees/` default. |
| "They approved the worktree, so setup is implied" | Worktree creation, repository code execution, and network-changing setup are separate actions. Preview setup and obtain exact authorization. |
| "The workspace is fresh, so baseline tests are safe" | Tests are repository-controlled execution. Inspect and preview the exact command, then run it only with explicit authorization. |
