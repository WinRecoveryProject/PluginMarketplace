# Handoff and resume cluster consolidation: design and plan

Status: design approved by the owner on 2026-11-24. Not yet implemented.

Scope: this is sub-project 7 of the catalog consolidation. It follows the debugging cluster and uses the same mechanisms: a capability matrix, shared mode files pinned by hash, a generator with a recorded list of rewordings, and routing tests.

## Decisions

| Topic | Decision |
|---|---|
| Sources | Studio `handoff`, and DevSuite `devsuite-handoff` 0.7.0. |
| Hosts | Studio gets a new self-contained skill, `studio-handoff`, which replaces `handoff`. DevSuite extends `devsuite-handoff`, so its skill count stays 14. Both carry the same two modes, byte-identical and pinned by hash. |
| Sum in both packages | Studio gains DevSuite's evidence-based resume. DevSuite gains Studio's portable handoff file. |
| `zilvereyes-context-handoff` | Kept as a standalone plugin. Its hooks and Python script react to Codex compaction messages and are not absorbed, so its capabilities are not marked as covered. Both handoff skills get an explicit boundary: compaction lifecycle and automatic transfer to a new thread belong to that plugin. |
| Other packages | `codex-dev-workflows:session-handoff` and `codex-dev-workflows:resume-interrupted-task` stay unchanged and are mapped as covered by `devsuite-handoff`. `powershell-workbench:powershell-checkpoint-resume-contract` is not touched. |
| Old names | Studio `handoff` is removed, with no alias. Its triggers, including the `Do NOT use for…` boundary, route to `studio-handoff` (handoff mode). |
| Base branches | The current `main` of Studio (`3045a4b`), DevSuite (`7010460`) and the marketplace (`e29dcb3`). |

## Modes

| Mode | Source | Content |
|---|---|---|
| `handoff` | Studio `handoff` | A portable markdown handoff for a fresh session. It is saved to a temporary or scratch folder, never to the repository. It points to artifacts instead of copying them, has a mandatory Suggested Skills section, redacts secrets, gives the exact next command, and keeps the guardrails against rationalizing. |
| `resume` | DevSuite `devsuite-handoff` | Rebuilds the actual state from evidence: status, diff, commits, untracked files and focused tests. It preserves valid user changes, separates completed from unfinished work, and continues the smallest coherent milestone. It also defines the handoff contents and the board-claim rule. A summary is not completion, and nothing is sent without authorization. |

- Shared files carry no package links and no names of skills that exist in only one package.
- The generator drops the policy line, as in earlier clusters.
- Every rewording comes from the recorded list `[file, from, to, count]`. The generator fails unless each `from` occurs exactly `count` times. Known rewordings:
  - The handoff example `skills/studio-execute/modes/spec-run.md` becomes the package's spec-run execution mode.
  - DevSuite's links to process jobs and Codex Tasks stay in DevSuite's guide, not in the shared file.

## Studio 0.10.0

- **New skill.** `skills/studio-handoff/SKILL.md` contains the guide, the mode map with `mode-` anchors, the policy anchor and the context-handoff boundary. Studio also gets `references/consolidation/handoff-matrix.json` and `shared-handoff-modes.json`.
- **Routing.** In `src/registry.mjs`, the `studio-handoff` rules put `resume` before `handoff`, so "resume interrupted work" is not taken as writing a new handoff. The old `handoff` triggers route to `handoff` mode.
- **Re-pointing.** These files name the skill `handoff` and are updated:
  - `engineering-workflow-guide/references/catalog.md`;
  - `engineering-workflow-guide/references/routing-matrix.md`;
  - `engineering-workflow-guide/PHASE-BOUNDARIES.md`, where `/handoff` names the skill.

  The ordinary word "handoff" elsewhere, such as "Python handoff" in `workspace-operator`, is unchanged.
- **Removal.** `handoff` is snapshotted, then deleted. The version becomes 0.10.0 in every version field, with a CHANGELOG entry.

## DevSuite 0.8.0

- **Guide.** `skills/devsuite-handoff/SKILL.md` gets:
  - a mode map with `mode-` anchors;
  - the policy link;
  - the process-jobs and Codex Tasks paragraph;
  - the context-handoff boundary;
  - the shared `modes/` tree.
- **Registration.**
  - `runtime/routing.py` gets `HANDOFF_MODES`, matched on the raw request after the debug modes. The broad handoff branch returns `resume`.
  - `editors/claude/test_portable.py` checks that the handoff mode files are in the package and match the pinned hashes.
  - The capability matrix covers Studio `handoff`. The existing `codex-dev-workflows` rows stay, without duplicates.
  - `references/consolidation/handoff-matrix.json` is checked by `tests/test_handoff_consolidation.py`.
- **Version.** 0.8.0 in every version field.

## Matrix

- **Studio:** sources are Studio `handoff` and DevSuite `devsuite-handoff` 0.7.0. The second source is included because its text becomes a Studio mode.
- **DevSuite:** sources are Studio `handoff`, DevSuite `devsuite-handoff` 0.7.0, `codex-dev-workflows:session-handoff` and `codex-dev-workflows:resume-interrupted-task`.
- **Status rule.** Every entry must be `covered` or `merged-with`. No entry may be `dropped` without the owner's `approved:true` and a reason.

## Plan

1. **Studio branch.** Create `feat/handoff-consolidation-0.10.0` from `main`. Write failing tests first: matrix union, shared hashes, no package links, removed triggers route to `studio-handoff/<mode>`, resume requests route to `resume`, and the old name is absent.
2. **Generator.** `gen-handoff.mjs` writes `handoff.md` from Studio `handoff` and `resume.md` from DevSuite `devsuite-handoff`, using the recorded list of rewordings.
3. **Studio skill and routing.** Write `studio-handoff`, the registry entry and the routing rules, then re-point the dependents. Seed and map the matrix, snapshot and delete `handoff`, and bump to 0.10.0. Run all tests, the self-check, the six earlier matrices plus the new one, and the deterministic build. Commit.
4. **DevSuite branch.** Create `feat/handoff-consolidation-0.8.0` from `main`. Write failing tests first. Then:
   - copy the shared modes byte-identical;
   - rewrite the guide as a router;
   - add `HANDOFF_MODES`;
   - write the matrix and snapshots;
   - add the capability rows;
   - bump to 0.8.0.

   Run unittest, doctor, Claude portable and VS Code tests, and both package builds. Commit.
5. **Marketplace branch.** On `feat/handoff-cluster`:
   - sync the Studio and DevSuite snapshots, the Claude package, lock entries and zip hash;
   - regenerate the Gemini export;
   - run the validator, `scripts/*.test.mjs` and Gemini `--check`;
   - commit.
6. **Delivery.** Push and open three draft PRs against `main`.

## Verification

- All existing tests stay green.
- The new matrix, hash, trigger and removed-name tests pass in both packages.
- Studio's deterministic build passes, and both DevSuite packages build.
- Marketplace: `validate-marketplace.mjs`, `scripts/*.test.mjs`, and Gemini `--check` after regeneration.

## Delivery

Three draft PRs against `main`. Nothing is merged without the owner's explicit yes, and nothing is force-pushed.
