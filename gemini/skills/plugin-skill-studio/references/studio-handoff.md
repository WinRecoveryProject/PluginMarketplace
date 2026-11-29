# Skill: studio-handoff

- Plugin: `plugin-skill-studio` (0.12.0)
- Source: `plugins/plugin-skill-studio/skills/studio-handoff/SKILL.md`

> Use when ending a session, transferring work to another agent, switching workspaces or preparing a resume point, so current context, decisions, evidence and next actions must be compacted into a portable markdown handoff for a fresh session (even if the user just says "save progress"); or when development was interrupted and must resume from repository evidence, or the user requests an evidence-based session handoff with a precise next step. Do NOT use for committing code to git or creating branch PRs, or for automatic compaction-lifecycle transfers to a new thread (the Zilvereyes Context Handoff plugin owns those).

## Instructions

### Studio Handoff

<a id="policy"></a>
Read [Studio policy](_plugin-references-part02.md#file-referencesstudio-policymd) before this adapted workflow. User and host instructions override inherited defaults. All workflow dependencies must resolve locally using [the registry](_plugin-references-part01.md#file-referencesintegration-registryjson); never load companion plugins.

Pick one mode, read only that mode file, and follow it. Producing a handoff never sends it anywhere.

| Mode | Use when | Read |
|---|---|---|
| <a id="mode-handoff"></a>handoff | Write a portable markdown handoff for a fresh session: temp or scratch storage, pointers instead of copies, Suggested Skills, secret redaction, exact next command | [modes/handoff.md](studio-handoff.md#file-modeshandoffmd) |
| <a id="mode-resume"></a>resume | Resume interrupted work from evidence, or write an evidence-based handoff: recover goal and scope, separate done from unfinished, preserve user changes, continue the smallest milestone | [modes/resume.md](studio-handoff.md#file-modesresumemd) |

<a id="src-devsuite-handoff-jobs"></a>
For long-running local workloads and registered remote tasks, discover the actual capabilities and keep existing handles; never restart from a missing receipt alone.

<a id="boundary"></a>
Automatic transfer to a new thread when the host reports context compaction belongs to the Zilvereyes Context Handoff plugin, when it is installed. These modes cover handoffs the user asks for and resuming from evidence.

In this package, plan execution and the spec-run mode are `studio-execute`, durable state files are `studio-execute` (durable mode), and branch work is `studio-git`.

The mode files are shared byte-for-byte with DevSuite's `devsuite-handoff`. Change them only together with DevSuite, and update `references/consolidation/shared-handoff-modes.json` in both packages.

## Bundled files

### File: `agents/openai.yaml`

```yaml
interface:
  icon_small: "./assets/wrp-icon-128.png"
  icon_large: "./assets/wrp-icon-256.png"
  display_name: "Studio Handoff"
  short_description: "Portable handoffs and evidence-based resume"
  default_prompt: "Use $studio-handoff for this task."
policy:
  allow_implicit_invocation: true
```

### File: `assets/devsuite-handoff-icon.png`

_Binary asset, not embedded._

### File: `assets/wrp-icon-128.png`

_Binary asset, not embedded._

### File: `assets/wrp-icon-256.png`

_Binary asset, not embedded._

### File: `modes/handoff.md`

#### Handoff mode

Follow the package policy linked from this skill's router before acting.

<a id="src-handoff-intro"></a>

<a id="src-handoff-handoff"></a>
##### Handoff

Compact complex conversational history, locked architectural decisions, unblocked next actions, and verification evidence into a self-contained markdown handoff document for a fresh agent session.

---

<a id="src-handoff-core-invariants"></a>
###### Core Invariants

1. **External Temp Storage**: Save handoff documents to the OS temporary directory (`/tmp/handoff-<timestamp>.md`) or designated scratch folder—never pollute the project root repository files.
2. **Context Pointer Economy**: Point directly to repository artifacts, issue URLs, commit SHAs, and test suites rather than duplicating walls of text.
3. **Suggested Skills Routing**: Explicitly declare the `## Suggested Skills` block indicating which specialized skills the resuming agent should invoke first.
4. **Strict Secret Redaction**: Ensure zero credentials, tokens, API keys, or private auth headers are leaked into the handoff file.
5. **Exact Next Command**: Provide the exact command line or next prompt required to continue execution without ambiguity.

---

<a id="src-handoff-architecture--map-of-content-moc"></a>
###### Architecture & Map of Content (MOC)

```
[ Active Multi-Turn Session ] ──► [ Extract Invariants, Decisions & Blockers ] ──► [ Write `/tmp/handoff-*.md` ] ──► [ Output Resume Command ]
```

| Section | Purpose | Example Content |
|---|---|---|
| **Goal & Scope** | What this initiative accomplishes | Spec boundary, user requirements |
| **Decisions & Invariants** | Hard architectural contracts settled | Domain model choices, ADR pointers |
| **Current State & Diff** | Exact working tree status | Git status, modified files, passing tests |
| **Suggested Skills** | Local workflows needed for continuation | The package's execution skill, spec-run mode |
| **Exact Next Action** | Atomic next step | Command or task frontier claim |

---

<a id="src-handoff-step-by-step-procedure-twi"></a>
###### Step-by-Step Procedure (TWI)

<a id="src-handoff-step-1-synthesize-session-delta--decisions"></a>
###### Step 1: Synthesize Session Delta & Decisions
- **Action**: Extract the critical path decisions settled, active files modified, and outstanding questions.
- **Key Point**: Check that all decisions link to their primary ADRs or specs.
- **Why**: Resuming agents need the "why" behind choices without re-litigating settled discussions.

<a id="src-handoff-step-2-format-handoff-document--redact-secrets"></a>
###### Step 2: Format Handoff Document & Redact Secrets
- **Action**: Structure the markdown document with Goal, Completed Work, Active Blockers, Suggested Skills, and Next Actions.
- **Key Point**: Scan the text to ensure no private tokens or environment secrets are included.
- **Inline Checklist**:
  - [ ] Saved in `/tmp/` (e.g. `/tmp/handoff-2026-08-30.md`)
  - [ ] Suggested skills explicitly listed
  - [ ] Zero secrets present

<a id="src-handoff-step-3-emit-resume-instructions"></a>
###### Step 3: Emit Resume Instructions
- **Action**: Output a clean completion summary to the user with the exact path to the handoff file and how the next agent can ingest it.
- **Why**: Allows instant session resumption without context loss.

---

<a id="src-handoff-anti-rationalization-guardrails"></a>
###### Anti-Rationalization Guardrails

| Tempting Rationalization | Binding Rule | Engineering Rationale |
|---|---|---|
| *"Write the handoff directly into the project repository root."* | **Save handoffs to `/tmp/` or temporary OS directory.** | Ephemeral session dumps pollute git history and clutter repo source trees. |
| *"Paste full file contents into the handoff document."* | **Use concise context pointers and file paths.** | Pasting entire files consumes context budget on the resuming agent session. |
| *"Omit suggested skills and let the next agent guess."* | **Mandatory 'Suggested Skills' section.** | Direct skill guidance prevents the resuming agent from drifting into generic workflows. |

### File: `modes/resume.md`

#### Resume mode

Follow the package policy linked from this skill's router before acting.

<a id="src-devsuite-handoff-intro"></a>

<a id="src-devsuite-handoff-resume-or-hand-over-actual-state"></a>
##### Resume or hand over actual state

Recover original goal, accepted decisions and authorized scope from conversation, instructions and authoritative docs. Inspect status/diff, relevant commits, untracked files, incomplete markers, outputs and focused tests. Check previous summaries against evidence. Preserve valid user changes.

Distinguish completed from unfinished work with the smallest safe verification. If already complete, report evidence without speculative edits. Otherwise continue the smallest coherent milestone. Prefer observed behavior/current evidence over stale notes; clarify only when conflicting intent or data-loss risk changes the next step. Do not reset edits, rewrite history, upgrade dependencies or broadly clean temporary files.

A handoff contains goal, revision/environment, files/behavior changed, accepted architecture/contracts, commands/outcomes, verified/unverified claims, ordered remaining tasks, blockers/risks and exact next safe action. Link artifacts without credentials/full logs. Keep stable project docs separate from private transcripts. When board coordination is enabled, release own exact completed/stopped claim or explicitly retain bounded unfinished ownership; time or silence never proves another owner stale.

Report what was resumed/handed off and evidence. A summary alone is not completion. Native chat handoff/create/message actions require user authorization; producing a local handoff never automatically sends it.
