# Research cluster consolidation: design and plan

Status: design approved by the owner on 2026-11-29. Not yet implemented.

Scope: this is sub-project 9, the last cluster in the consolidation order from the capability overview. It uses the same mechanisms as the earlier clusters: a capability matrix, shared mode files pinned by hash, a generator with a recorded list of rewordings, and routing tests.

## Decisions

| Topic | Decision |
|---|---|
| Sources | Studio `research` and Studio `research-systematically`. |
| Hosts | Studio gets a new self-contained skill, `studio-research`, which replaces both. DevSuite gets a new skill, `devsuite-research`, which brings it to 15 workflows. Both carry the same two modes, byte-identical and pinned by hash. |
| `repo-discovery` | Stays in Studio as part of plugin building (`studio-build` autopilot) and is not touched. |
| Other packages | `codex-security:finding-discovery`, `vercel:investigation-mode` and `powershell-workbench:powershell-portfolio-discovery` belong to their own domains and are not touched. |
| Old names | Studio `research` and `research-systematically` are removed, with no aliases. Their triggers, including the `Do NOT use for writing production feature code` boundary, route to the new modes. |
| Base branches | The current `main` of Studio (`ecf992d`), DevSuite (`db243ba`) and the marketplace (`178baf4`). |

## Modes

| Mode | Source |
|---|---|
| `note` | Studio `research`: bounded question, high-trust primary sources, cited markdown note, guardrails |
| `systematic` | Studio `research-systematically`: frozen question, local versions first, version-matched documentation, retrieved text as evidence, bounded experiments, claims bound to evidence, independent verification, honest report, pause points and boundaries |

- **Generated content.** The shared files carry no package links and no names of skills that exist in only one package. The generator drops the policy pointer.
- **Recorded rewordings.** Every rewording comes from the recorded list `[file, from, to, count]`. The generator fails unless each `from` occurs exactly `count` times, and also when an entry is unused. Any Studio-only skill names in the sources become package-neutral wording.

## Shared execute mode

`studio-execute/modes/spec-run.md` names the skill `research` ("Background subagent (`research`)"). It is shared byte-for-byte with DevSuite `devsuite-implement`. The wording becomes "the package's research workflow". The change goes through the execution generator's recorded rewordings, or an equivalent recorded edit, and the execute hashes are re-pinned in both packages in the same change.

The ticket type `research` in the shared planning mode `map.md` ("Child issues (`research`, `prototype`, `grilling`, `task`)") is a generic ticket category and is not changed.

## Studio 0.12.0

- **New skill.** `skills/studio-research/SKILL.md` contains the guide, the mode map with `mode-` anchors and the policy anchor. Studio also gets `references/consolidation/research-matrix.json` and `shared-research-modes.json`.
- **Routing.** In `src/registry.mjs`, `systematic` comes before `note`, so version-matched lookups, experiments and benchmarks are not taken as a simple note.
- **Re-pointing.** These files name a removed skill and are updated:
  - `communicate-clearly`;
  - `solve-efficiently`;
  - `studio-execute` (router);
  - `engineering-workflow-guide/references/catalog.md`;
  - `engineering-workflow-guide/references/routing-matrix.md`;
  - the shared `spec-run.md`, as described above.
- **Removal.** Both skills are snapshotted, then deleted. The version becomes 0.12.0 in every version field, with a CHANGELOG entry.

## DevSuite 0.10.0

- **New skill.** `devsuite-research` consists of a router, the shared modes and an `agents/openai.yaml` that uses the DevSuite icons.
- **Registration.** As with `devsuite-git`, the skill is added to:
  - `runtime/routing.py`: `RESEARCH_MODES`, plus `LOCAL_WORKFLOWS` for Claude;
  - the doctor count, which becomes 15;
  - the VS Code `knownSkills` list;
  - the capability matrix, with rows for the two Studio skills;
  - the start guides;
  - `editors/claude/test_portable.py` (`SKILLS`);
  - `references/consolidation/research-matrix.json`, checked by `tests/test_research_consolidation.py`.
- **Router update.** `devsuite-implement` no longer says DevSuite has no research workflow and points to `devsuite-research`.
- **Version.** 0.10.0 in every version field. The README and editor counts update to 15 workflow guides, and the Claude package gets eight local workflows plus the start guide.

## Matrix

- **Studio and DevSuite:** sources are Studio `research` and Studio `research-systematically`.
- **Status rule.** Every entry must be `covered` or `merged-with`. No entry may be `dropped` without the owner's `approved:true` and a reason.
- **Anchors.** Every anchor is computed with the package's own `slug()` and validated while mapping.

## Plan

1. **Studio branch.** Create `feat/research-consolidation-0.12.0` from `main`. Write failing tests first: matrix union, shared hashes, no package links, removed triggers route to `studio-research/<mode>`, common research requests route correctly, and the old names are absent. The removed-name test treats the generic ticket type `research` in `map.md` as an ordinary word.
2. **Generator.** `gen-research.mjs` writes `note.md` and `systematic.md` using the recorded list of rewordings. Re-run the execution generator, or apply the recorded edit, for `spec-run.md`.
3. **Studio skill and routing.**
   - Write `studio-research`, the registry entry and the routing rules, then re-point the dependents.
   - Seed and map the matrix, and re-pin the execute hashes.
   - Snapshot and delete the old skills, and bump to 0.12.0.
   - Run Node and Python tests, the self-check, all matrices and two deterministic builds.
   - Commit.
4. **DevSuite branch.** Create `feat/research-consolidation-0.10.0` from `main`. Write failing tests first. Then:
   - add `devsuite-research` with the shared modes;
   - apply the shared `spec-run.md` change and the execute pins;
   - register the skill everywhere listed above;
   - write the matrix and snapshots;
   - bump to 0.10.0.

   Run unittest, doctor, Claude portable and VS Code tests, and both package builds. Commit.
5. **Marketplace branch.** On `feat/research-cluster`:
   - sync the Studio and DevSuite snapshots, the Claude package, lock entries and zip hash;
   - regenerate the Gemini export;
   - run the validator, `scripts/*.test.mjs` and Gemini `--check`;
   - commit.
6. **Delivery.** Push and open three draft PRs against `main`.

## Verification

- All existing tests stay green on Windows.
- The new matrix, hash, trigger and removed-name tests pass in both packages.
- The shared execute pins are identical in both packages.
- Studio's deterministic build passes, and both DevSuite packages build.
- Marketplace: `validate-marketplace.mjs`, `scripts/*.test.mjs`, and Gemini `--check` after regeneration.

## Delivery

Three draft PRs against `main`. Nothing is merged without the owner's explicit yes, and nothing is force-pushed.
