---
name: studio-test
description: "Use when implementing features and bug fixes test-first with red-green-refactor cycles: writing new functionality, adding regression tests, fixing bugs with test coverage, or designing behavior through test assertions (even if the user says \"write tests for this\"); when a feature, bug fix or behavior change should run as a recorded red-green-refactor cycle; or for feature testing, broad QA, user journeys, regression checks and evidence-based verification. Do NOT use for throwaway exploratory prototypes."
---

# Studio Test

<a id="policy"></a>
Read [Studio policy](../../references/studio-policy.md) before this adapted workflow. User and host instructions override inherited defaults. All workflow dependencies must resolve locally using [the registry](../../references/integration-registry.json); never load companion plugins.

Pick one mode, read only that mode file, and follow it. A green unit suite does not establish full QA.

| Mode | Use when | Read |
|---|---|---|
| <a id="mode-tdd"></a>tdd | Build a feature or fix test-first through a public seam: red, minimal green, verify, one vertical slice at a time | [modes/tdd.md](modes/tdd.md) |
| <a id="mode-cycle"></a>cycle | Run a recorded red-green-refactor cycle for a feature, bug fix or behavior change, with the evidence of each step | [modes/cycle.md](modes/cycle.md) |
| <a id="mode-qa"></a>qa | Test a change or a whole product: acceptance criteria to checks, edge and failure cases, journeys, state, accessibility, and a PASS/PARTIAL/FAIL/INCONCLUSIVE verdict | [modes/qa.md](modes/qa.md) |

Mode resources: `modes/tdd/` holds the mocking guidelines and test examples, and `modes/cycle/` holds the guide to writing good tests.

In this package, module and seam design is `codebase-design`, review is `studio-review` (code mode), browser and desktop flows are `automate-ui`, defects without a demonstrated cause go to `studio-debug`, and session handoffs are `studio-handoff`.

The mode files and everything under `modes/` are shared byte-for-byte with DevSuite's `devsuite-test`. Change them only together with DevSuite, and update `references/consolidation/shared-test-modes.json` in both packages.
