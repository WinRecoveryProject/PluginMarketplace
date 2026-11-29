# Test and TDD cluster consolidation: design and plan

Status: design approved by the owner on 2026-11-29. Not yet implemented.

Scope: this is sub-project 8 of the catalog consolidation. It follows the handoff cluster and uses the same mechanisms: a capability matrix, shared mode files pinned by hash, a generator with a recorded list of rewordings, and routing tests.

## Decisions

| Topic | Decision |
|---|---|
| Sources | Studio `tdd` (with `mocking.md` and `tests.md`), Studio `test-driven-development` (with `writing-good-tests.md`), and DevSuite `devsuite-test` 0.8.0. |
| Hosts | Studio gets a new self-contained skill, `studio-test`, which replaces both Studio skills. DevSuite extends `devsuite-test`, so its skill count stays 14. Both carry the same three modes, byte-identical and pinned by hash. |
| Sum in both packages | Studio gains DevSuite's feature-testing and QA workflow. DevSuite gains both Studio test-first workflows and their guides. |
| Other packages | `codex-dev-workflows:feature-testing` and `codex-dev-workflows:comprehensive-qa` stay unchanged and are mapped as covered by `devsuite-test` (qa mode). |
| Old names | Studio `tdd` and `test-driven-development` are removed, with no aliases. Their triggers, including the `Do NOT use for throwaway exploratory prototypes` boundary, route to the new modes. |
| Base branches | The current `main` of Studio (`752ec36`), DevSuite (`0d0e244`) and the marketplace (`37f4bff`). |

## Modes

| Mode | Source | Companion files, under `modes/<mode>/` |
|---|---|---|
| `tdd` | Studio `tdd` | `mocking.md`, `tests.md` |
| `cycle` | Studio `test-driven-development` | `writing-good-tests.md` |
| `qa` | DevSuite `devsuite-test` | (none) |

- **Generated content.** The shared files carry no package links and no names of skills that exist in only one package. The generator drops the policy pointer.
- **Recorded rewordings.** Every rewording comes from the recorded list `[file, from, to, count]`. The generator fails unless each `from` occurs exactly `count` times. Known rewordings:
  - In `tdd.md`, "`studio-review` (code mode)" becomes "the package's review skill (code mode)".
  - In `cycle.md`, the `writing-good-tests.md` link points to `cycle/writing-good-tests.md`. In `tdd.md`, links to `mocking.md` and `tests.md`, if any, point to `tdd/`.
  - In `qa.md`, only the sentence "[Environment](../devsuite-environment/SKILL.md) handles desktop and handoffs." is removed. The rest of that paragraph stays. The sentence stays in DevSuite's guide.

## Studio 0.11.0

- **New skill.** `skills/studio-test/SKILL.md` contains the guide, the mode map with `mode-` anchors and the policy anchor. Studio also gets `references/consolidation/test-matrix.json` and `shared-test-modes.json`.
- **Routing.** In `src/registry.mjs`, the specific rules are `cycle` (recorded cycle), then `tdd` (test-first, red-green-refactor, "write tests for this"), then `qa` (feature testing, broad QA, user journeys, regression checks). The broad rule `tdd|test.driven|testdrevet` now routes to `studio-test` (tdd mode).
- **Re-pointing.** These files name a removed skill and are updated:
  - `studio-debug/SKILL.md` ("test-first implementation is `tdd`");
  - `engineering-workflow-guide/SKILL.md`;
  - `engineering-workflow-guide/references/catalog.md`;
  - `engineering-workflow-guide/references/chatgpt-routing-contract.md`;
  - `engineering-workflow-guide/references/routing-matrix.md`.

  The generic word "tdd" in the shared `studio-execute` anchor slug is unchanged.
- **Removal.** Both skills are snapshotted, then deleted. The version becomes 0.11.0 in every version field, with a CHANGELOG entry.

## DevSuite 0.9.0

- **Guide.** `skills/devsuite-test/SKILL.md` gets a mode map with `mode-` anchors, the policy and platform links, the environment sentence and the shared `modes/` tree.
- **Registration.**
  - `runtime/routing.py` gets `TEST_MODES`, matched on the raw request after the handoff modes. The broad test branch returns `qa`.
  - `editors/claude/package.py` adaptations are checked against the new guide.
  - `editors/claude/test_portable.py` checks that the test mode files are in the package and match the pinned hashes.
  - The capability matrix gets rows for the two Studio skills. The existing `codex-dev-workflows` rows stay, without duplicates.
  - `references/consolidation/test-matrix.json` is checked by `tests/test_test_consolidation.py`.
- **Version.** 0.9.0 in every version field.

## Matrix

- **Studio:** sources are Studio `tdd`, Studio `test-driven-development` and DevSuite `devsuite-test` 0.8.0.
- **DevSuite:** sources are the same three, plus `codex-dev-workflows:feature-testing` and `codex-dev-workflows:comprehensive-qa`.
- **Status rule.** Every entry must be `covered` or `merged-with`. No entry may be `dropped` without the owner's `approved:true` and a reason.

## Plan

1. **Studio branch.** Create `feat/test-consolidation-0.11.0` from `main`. Write failing tests first: matrix union, shared hashes, no package links, removed triggers route to `studio-test/<mode>`, common test requests route correctly, and the old names are absent.
2. **Generator.** `gen-test.mjs` writes `tdd.md`, `cycle.md` and `qa.md` and the companion folders, using the recorded list of rewordings.
3. **Studio skill and routing.**
   - Write `studio-test`, the registry entry and the routing rules, then re-point the dependents.
   - Seed and map the matrix. Use the package's own `slug()` for every anchor.
   - Snapshot and delete the old skills, and bump to 0.11.0.
   - Run Node and Python tests, the self-check, all matrices and two deterministic builds.
   - Commit.
4. **DevSuite branch.** Create `feat/test-consolidation-0.9.0` from `main`. Write failing tests first. Then:
   - copy the shared modes byte-identical;
   - rewrite the guide as a router;
   - add `TEST_MODES`;
   - check the Claude adaptation;
   - write the matrix and snapshots;
   - add the capability rows;
   - bump to 0.9.0.

   Run unittest, doctor, Claude portable and VS Code tests, and both package builds. Commit.
5. **Marketplace branch.** On `feat/test-cluster`:
   - sync the Studio and DevSuite snapshots, the Claude package, lock entries and zip hash;
   - regenerate the Gemini export;
   - run the validator, `scripts/*.test.mjs` and Gemini `--check`;
   - commit.
6. **Delivery.** Push and open three draft PRs against `main`.

## Verification

- All existing tests stay green on Windows.
- The new matrix, hash, trigger and removed-name tests pass in both packages.
- Studio's deterministic build passes, and both DevSuite packages build.
- Marketplace: `validate-marketplace.mjs`, `scripts/*.test.mjs`, and Gemini `--check` after regeneration.

## Delivery

Three draft PRs against `main`. Nothing is merged without the owner's explicit yes, and nothing is force-pushed.
