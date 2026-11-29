---
name: winrecoveryproject-devsuite
description: "WinRecoveryProject DevSuite: One development toolkit for planning, coding, security, testing, local processes and registered Codex tasks. Use when the user asks for devsuite, devsuite-convert, devsuite-debug, devsuite-environment, devsuite-git, devsuite-handoff, devsuite-implement, devsuite-jobs, devsuite-planning, devsuite-research, devsuite-review, devsuite-security-assess work, or names the winrecoveryproject-devsuite plugin."
---

# WinRecoveryProject DevSuite

Gemini export of the `winrecoveryproject-devsuite` plugin from WinRecoveryProject/PluginMarketplace, version `0.10.0`. Source: `plugins/winrecoveryproject-devsuite`.

Fra idé til verificeret kode: planlægning, implementering, fejlfinding, tests, kodegennemgang, sikkerhed og kvalitetskontrol i én DevSuite. Følg lokale builds og processer med Windows-kompatibel styring, eller brug eksisterende registrerede Codex Tasks-miljøer, når det er bestilt. Bevarer forbindelser og skelner mellem tilgængelige værktøjer og faktisk testede resultater. Ingen nye konti eller betalte tjenester kræves til lokale funktioner.

## How to use this skill

1. Pick the sub-skill below whose description matches the request.
2. Read its reference file completely before acting; it holds the original instructions plus every bundled script, template and reference as embedded text.
3. Scripts are shown for reading, adapting and explaining. Gemini cannot run them here; give the user the exact command to run locally (PowerShell/Node/Python as written in the file) and ask for the output when it matters.
4. Treat the original instructions as authoritative. Where they mention Codex- or Claude-only tools, use the closest Gemini capability or tell the user what to run.
5. When you propose a change to this plugin, name the original repository path (shown in each reference) so it can be applied in PluginMarketplace.
6. Instructions sometimes name another file by its original path (for example `../../shared/x.md` or `references/y.md`). Those paths do not exist in this upload: resolve them against the `Source:`/`File:` path of the text you are reading and look them up in `references/_index.md`, which says which reference file and section holds the content.

## Sub-skills

| Skill | When to use | Reference |
| --- | --- | --- |
| `devsuite` | Use when development spans planning, implementation, security, verification, coordination, cloud work or conversion and needs one integrated workflow. | `references/devsuite.md` |
| `devsuite-convert` | Use for authorized file conversion through free/included CloudConvert or installed local tools, with verified output and no added charges. | `references/devsuite-convert.md` |
| `devsuite-debug` | Use when observed software behavior differs from its expected contract and needs reproduction, root-cause diagnosis or an authorized fix; when a failure, flaky behavior, performance regression or runtime exception lacks a demonstrated root cause and needs falsifiable experiments; when the user reports broken behavior, failing tests or flaky CI, or says "debug this" / "diagnose this", even without an error message, so a tight automated feedback loop must reproduce it first; or when incoming issues, external bug reports, feature requests or contributor pull requests need classification, reproduction, out-of-scope rejection or an agent-ready brief ("triage these issues"). Do NOT use for routine test-driven feature development, internal tickets already produced by devsuite-planning (tickets mode), or security findings (use the security workflows). | `references/devsuite-debug.md` |
| `devsuite-environment` | Use for local/cloud development, repositories, packages, Docker, networking/VPN, desktop testing and environment repair. | `references/devsuite-environment.md` |
| `devsuite-git` | Use when starting feature work that needs an isolated workspace or worktree before executing a plan; integrating a finished branch (verify tests, choose merge, PR, keep or discard, clean up worktrees); resolving in-progress merge or rebase conflicts and CONFLICT markers by traced intent (even if the user just says "fix this merge"); or safeguarding a repository against force pushes, hard resets, branch deletions, cleans, destructive restores and history rewrites ("clean up git history"). Do NOT use for routine safe git status, fetch, diff or branch queries, or for routine rebasing without conflicts. | `references/devsuite-git.md` |
| `devsuite-handoff` | Use when development was interrupted and must resume, or when the user requests an evidence-based session handoff and precise next step; or when ending a session, transferring work to another agent, switching workspaces or preparing a resume point, so context, decisions, evidence and next actions must be compacted into a portable markdown handoff for a fresh session (even if the user just says "save progress"). Do NOT use for committing code to git or creating branch PRs (use devsuite-git), or for automatic compaction-lifecycle transfers to a new thread (the Zilvereyes Context Handoff plugin owns those). | `references/devsuite-handoff.md` |
| `devsuite-implement` | Use when authorized to implement, refactor, migrate or maintain software with bounded changes and fresh evidence; executing a written implementation plan inline task by task, or by dispatching one subagent per task with review gates; building scoped code changes from an approved spec, plan or tickets (even if the user doesn't say "implement"); executing a full specification across ticket branches into one unified PR ("build the whole spec"); dispatching one subagent per independent problem that can run concurrently; or running long, interruption-prone work from a durable state file with falsifiable criteria. Do NOT use for initial architecture exploration, vague requirements, or planning work that has no plan yet (use devsuite-planning). | `references/devsuite-implement.md` |
| `devsuite-jobs` | Use when running or inspecting finite local builds, tests and background processes with exact job ownership; Windows uses real host sessions. | `references/devsuite-jobs.md` |
| `devsuite-planning` | Use for scoped project planning, architecture, concise AGENTS.md instructions, task-boundary coordination or project board lifecycle; discovering intent and design before a new feature; interviewing or grilling the user to stress-test an idea, plan or decision (even if they just say "grill me" or "poke holes in my plan"); recording domain terms and ADRs; writing a buildable technical spec or an implementation plan; breaking a spec into dependency-linked tickets; turning stakeholder unknowns into a questionnaire; crafting a /goal prompt for unattended autonomous runs; or mapping a massive multi-session project through decision tickets. Do NOT use for executing an existing plan, writing code, or trivial single-file changes the user already specified. | `references/devsuite-planning.md` |
| `devsuite-research` | Use when a technical question must be investigated against high-trust primary sources and captured as a cited markdown note: gathering API facts, reading documentation, verifying library capabilities or delegating reading legwork (even if the user says "look into this library"); or when comparisons, experiments, benchmarks, investigations, or external library, SDK, CLI and API facts need source-bound research with version-matched documentation and independent verification. Do NOT use for writing production feature code (use devsuite-implement). | `references/devsuite-research.md` |
| `devsuite-review` | Use for independent code review of a branch, diff or pull request against standards and spec intent (even if the user just says "review this"); immutable patch risk assessment and release readiness; specification and quality verdicts; dispatching a bounded read-only reviewer before merge; receiving review feedback and pushing back with evidence; deciding which reviewed parts need human attention; gating any claim that work is complete, fixed or passing on fresh verification output, or independently auditing a finished delivery; and one shared quality gate: tests, lint/type/build gates and existing Linter or MegaLinter integration. Do NOT use for authoring new code or diagnosing failing runtime bugs. | `references/devsuite-review.md` |
| `devsuite-security-assess` | Use for repository or diff security audits, threat models, discovery, static triage, attack paths and controlled validation. | `references/devsuite-security-assess.md` |
| `devsuite-security-fix` | Use when fixing security findings, verifying remediation, proposing hardening, writing policy/disclosures or tracking validated findings. | `references/devsuite-security-fix.md` |
| `devsuite-tasks` | Use to discover registered Codex environments or inspect and, when explicitly requested, create or continue a durable remote Codex task. | `references/devsuite-tasks.md` |
| `devsuite-test` | Use for feature testing, broad QA, user journeys, regression checks and evidence-based verification; when implementing features and bug fixes test-first with red-green-refactor cycles, adding regression tests or designing behavior through test assertions (even if the user says "write tests for this"); or when a feature, bug fix or behavior change should run as a recorded red-green-refactor cycle. Do NOT use for throwaway exploratory prototypes. | `references/devsuite-test.md` |

## Example prompts

- Planlæg og implementér denne ændring, og test resultatet.
- Gennemgå projektet og ret de godkendte fejl med friske kontrolresultater.
- Vis mine registrerede Codex-miljøer uden at oprette en opgave.

## Plugin-level files

Manifests, hooks, top-level scripts, tests and docs (outside `skills/`):

- `references/_plugin.md`
- `references/_plugin-assets.md`
- `references/_plugin-codex-plugin.md`
- `references/_plugin-licenses.md`
- `references/_plugin-references-part01.md`
- `references/_plugin-references-part02.md`
- `references/_plugin-runtime.md`
- `references/_plugin-scripts.md`
- `references/_plugin-submission.md`
- `references/_plugin-tests.md`
- `references/_index.md`
