# Skill: setup-pre-commit

- Plugin: `plugin-skill-studio` (0.11.0)
- Source: `plugins/plugin-skill-studio/skills/setup-pre-commit/SKILL.md`

> Configure pre-commit quality checks with Husky and lint-staged while preserving package manager conventions. Use when setting up git pre-commit hooks, automated formatters, staged linters, or typecheck gates — even if the user says "add pre-commit hooks". Do NOT use for continuous integration (CI) pipeline setup.

## Instructions

Read [Studio policy](_plugin-references-part01.md#file-referencesstudio-policymd) before this adapted workflow. User and host instructions override inherited defaults. All workflow dependencies must resolve locally using [the registry](_plugin-references-part01.md#file-referencesintegration-registryjson); never load companion plugins.

### Setup Pre-Commit Hooks

Plan and configure deterministic Git pre-commit quality gates using Husky, `lint-staged`, and Prettier while preserving existing repository package managers and build scripts. Dependency installation, repository-script execution, staging, and commits remain separately authorized actions.

---

#### Core Invariants

1. **Package Manager Fidelity**: Detect and use the repository's native package manager (`bun`, `pnpm`, `yarn`, `npm`); do NOT introduce conflicting lockfiles.
2. **Staged-Only Formatting**: Run Prettier strictly against staged files via `lint-staged` with `--ignore-unknown --write` to prevent un-staged code drift.
3. **Inspected Typecheck & Test Gates**: Include existing typecheck and test scripts only after inspecting their definitions and previewing the exact hook commands.
4. **Preserve Existing Configurations**: If `.prettierrc` or existing Husky hooks exist, merge scripts safely without overwriting user rules.
5. **Explicit Execution Boundaries**: A hook-setup request does not authorize dependency installation, repository scripts, hook execution, staging, or a Git commit; preview each effect and obtain the applicable distinct authorization.

---

#### Architecture & Map of Content (MOC)

```
[ Git Commit Attempt ] ──► [ .husky/pre-commit Hook ]
                                     │
         ┌───────────────────────────┼───────────────────────────┐
         ▼                           ▼                           ▼
  [ lint-staged ]             [ Typecheck Gate ]          [ Unit Test Gate ]
  - Prettier format           - `npm run typecheck`       - `npm run test`
  - Staged files only         - Full project types        - Unit/Integration pass
```

| Component | Responsibility | Configuration File |
|---|---|---|
| **Husky Engine** | Git hook manager v9+ | `.husky/pre-commit` |
| **lint-staged** | Run formatters exclusively on staged changes | `.lintstagedrc` |
| **Prettier** | Code style standardization | `.prettierrc` |

---

#### Step-by-Step Procedure (TWI)

##### Step 1: Detect Package Manager & Check Existing Setup
- **Action**: Detect the lockfile (`bun.lockb` $\rightarrow$ bun, `pnpm-lock.yaml` $\rightarrow$ pnpm, `yarn.lock` $\rightarrow$ yarn, else npm).
- **Key Point**: Inspect `package.json`, existing hooks, formatter configuration, and lockfiles to determine whether `prettier`, `lint-staged`, or `husky` are already declared.
- **Script Review**: Read lifecycle scripts and the exact `typecheck` and `test` definitions plus directly referenced helpers. Do not execute package-manager, hook, or project commands during inspection.
- **Why**: Reusing existing dependencies prevents package bloat and lockfile churn.

##### Step 2: Preview Dependencies & Husky Initialization
- **Action**: Prepare, but do not execute, the exact package-manager-specific commands needed to add missing devDependencies and initialize Husky.
- **Preview**: List the exact commands, working directory, package and lockfile changes, network access, caches, lifecycle scripts, generated files, and any other repository-controlled code those commands can execute.
- **Authorization Gate**: Ask for explicit authorization for those exact install and initialization commands. The request to configure hooks does not itself authorize installation or command execution. If authorization is absent or declined, do not run the commands or claim the dependencies were installed.
- **No Downloading Executor**: Do not use `npx`, `pnpx`, `bunx`, or any executor that can download a missing package. After an authorized installation, invoke only the declared local Husky binary through the detected package manager's no-download mechanism.
- **Key Point**: After authorized execution, verify by inspection that `husky`, `lint-staged`, and `prettier` are declared, the expected lockfile is the only lockfile changed, `.husky/` exists, and the intended `prepare` script is present.

##### Step 3: Write `.husky/pre-commit` & `.lintstagedrc`
- **Action**: Configure `.husky/pre-commit`:
  ```bash
  <detected package manager's local, no-download exec> lint-staged
  <detected package manager> run typecheck
  <detected package manager> run test
  ```
  *(Use the detected package manager, and omit `typecheck`/`test` if scripts are absent or their exact behavior was not reviewed and accepted in the file preview.)*
- **Key Point**: Invoke only declared local tools without a download fallback. Before writing, preview the exact hook commands and every file that will be created or modified.
- **Key Point**: Create `.lintstagedrc` with `{"*": "prettier --ignore-unknown --write"}`.
- **Why**: `prettier --ignore-unknown` safely ignores binaries and images while formatting all supported text formats.

##### Step 4: Static Review & Optional Execution
- **Static Review**: Inspect the resulting hook and configuration files, confirming that they use declared local tools and only the reviewed scripts. This review does not execute the hook.
- **Runtime Gate**: If a runtime smoke check is requested, preview its exact command and effects, then obtain explicit authorization for the hook, formatter, typecheck, and test commands it will execute. Approval for dependency installation does not authorize this execution.
- **Commit Gate**: A Git commit requires a second, distinct confirmation after listing the exact files to stage, the commit message, and every hook command the commit will trigger. Never infer commit authorization from hook setup or runtime-check approval.
- **No Commit**: Without both applicable authorizations, leave the changes unstaged and uncommitted and report which checks were not run.

---

#### Anti-Rationalization Guardrails

| Tempting Rationalization | Binding Rule | Engineering Rationale |
|---|---|---|
| *"Run prettier across the whole repository on every commit."* | **Run Prettier strictly on staged files via `lint-staged`.** | Full-repo formatting on every commit slows developer workflows and pollutes diffs. |
| *"Skip the typecheck and test steps in pre-commit to make it faster."* | **Include typecheck and fast tests in pre-commit.** | Catching type errors locally before push prevents broken remote CI builds. |
| *"Use npm commands in a pnpm or bun repository."* | **Strictly match detected package manager commands.** | Mismatched package managers create duplicate lockfiles and broken installations. |
| *"They asked for hooks, so install the tools now."* | **Preview dependency and lifecycle effects, then obtain exact install authorization.** | Repository-controlled install scripts and network changes are a separate execution boundary. |
| *"Use npx so the command works even when missing."* | **Use only declared local tools with download fallback disabled.** | An executor download can introduce unreviewed code at hook setup or commit time. |
| *"A test commit is part of setup."* | **Keep hook execution and Git commit behind distinct confirmations.** | A commit changes history and can trigger repository-controlled code with ambient authority. |

## Bundled files

### File: `agents/openai.yaml`

```yaml
interface:
  icon_small: "./assets/wrp-icon-128.png"
  icon_large: "./assets/wrp-icon-256.png"
  display_name: "Setup Pre-Commit"
  short_description: "Add pre-commit quality checks"
```

### File: `assets/wrp-icon-128.png`

_Binary asset, not embedded._

### File: `assets/wrp-icon-256.png`

_Binary asset, not embedded._
