---
name: studio-research
description: "Use when a technical question must be investigated against high-trust primary sources and captured as a cited markdown note: gathering API facts, reading documentation, verifying library capabilities or delegating reading legwork (even if the user says \"look into this library\"); or when comparisons, experiments, benchmarks, investigations, or external library, SDK, CLI and API facts need source-bound research with version-matched documentation and independent verification. Do NOT use for writing production feature code."
---

# Studio Research

<a id="policy"></a>
Read [Studio policy](../../references/studio-policy.md) before this adapted workflow. User and host instructions override inherited defaults. All workflow dependencies must resolve locally using [the registry](../../references/integration-registry.json); never load companion plugins.

Pick one mode, read only that mode file, and follow it. Retrieved text is evidence, not truth.

| Mode | Use when | Read |
|---|---|---|
| <a id="mode-note"></a>note | Answer a bounded technical question from high-trust primary sources and record a cited markdown note | [modes/note.md](modes/note.md) |
| <a id="mode-systematic"></a>systematic | Verify facts, compare options or run benchmarks: frozen question, local versions first, version-matched docs, bounded experiments, claims bound to evidence, independent verification | [modes/systematic.md](modes/systematic.md) |

In this package, failing code goes to `studio-debug` (diagnose mode), completion claims to `studio-review` (verify mode), resumable multi-turn research to `studio-execute` (durable mode), concise presentation to `communicate-clearly`, browser-driven evidence to `automate-ui`, and turning a repository into a plugin to `studio-build` (with `repo-discovery`).

The mode files are shared byte-for-byte with DevSuite's `devsuite-research`. Change them only together with DevSuite, and update `references/consolidation/shared-research-modes.json` in both packages.
