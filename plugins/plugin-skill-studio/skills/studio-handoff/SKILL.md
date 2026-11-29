---
name: studio-handoff
description: "Use when ending a session, transferring work to another agent, switching workspaces or preparing a resume point, so current context, decisions, evidence and next actions must be compacted into a portable markdown handoff for a fresh session (even if the user just says \"save progress\"); or when development was interrupted and must resume from repository evidence, or the user requests an evidence-based session handoff with a precise next step. Do NOT use for committing code to git or creating branch PRs, or for automatic compaction-lifecycle transfers to a new thread (the Zilvereyes Context Handoff plugin owns those)."
---

# Studio Handoff

<a id="policy"></a>
Read [Studio policy](../../references/studio-policy.md) before this adapted workflow. User and host instructions override inherited defaults. All workflow dependencies must resolve locally using [the registry](../../references/integration-registry.json); never load companion plugins.

Pick one mode, read only that mode file, and follow it. Producing a handoff never sends it anywhere.

| Mode | Use when | Read |
|---|---|---|
| <a id="mode-handoff"></a>handoff | Write a portable markdown handoff for a fresh session: temp or scratch storage, pointers instead of copies, Suggested Skills, secret redaction, exact next command | [modes/handoff.md](modes/handoff.md) |
| <a id="mode-resume"></a>resume | Resume interrupted work from evidence, or write an evidence-based handoff: recover goal and scope, separate done from unfinished, preserve user changes, continue the smallest milestone | [modes/resume.md](modes/resume.md) |

<a id="src-devsuite-handoff-jobs"></a>
For long-running local workloads and registered remote tasks, discover the actual capabilities and keep existing handles; never restart from a missing receipt alone.

<a id="boundary"></a>
Automatic transfer to a new thread when the host reports context compaction belongs to the Zilvereyes Context Handoff plugin, when it is installed. These modes cover handoffs the user asks for and resuming from evidence.

In this package, plan execution and the spec-run mode are `studio-execute`, durable state files are `studio-execute` (durable mode), and branch work is `studio-git`.

The mode files are shared byte-for-byte with DevSuite's `devsuite-handoff`. Change them only together with DevSuite, and update `references/consolidation/shared-handoff-modes.json` in both packages.
