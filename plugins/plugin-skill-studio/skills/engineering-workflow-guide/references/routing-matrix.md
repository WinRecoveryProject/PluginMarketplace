# ChatGPT Skill Routing Matrix

This matrix maps common user prompts and engineering intents to the exact primary skill, secondary pipeline, and negative exclusions.

---

| User Intent / Phrasing | Primary Skill | Lifecycle Pipeline | Do NOT Use When |
|---|---|---|---|
| "Explore ideas", "Interview me", "Poke holes in my plan" | `studio-plan` (interview mode) | `studio-plan` (interview mode) ➔ `studio-plan` (spec mode) | Requirements already formal & clear |
| "Capture decisions into ADR", "Define domain terms" | `studio-plan` (interview mode) | `studio-plan` (interview mode) ➔ `studio-plan` (spec mode) | Writing production application code |
| "Write a technical spec", "Formalize requirements" | `studio-plan` (spec mode) | `studio-plan` (spec mode) ➔ `studio-plan` (tickets mode) | Spec already written & approved |
| "Break down into tickets", "Create task graph", "Tracer bullets" | `studio-plan` (tickets mode) | `studio-plan` (tickets mode) ➔ `studio-execute` (implement mode) | Requirements ambiguous or unapproved |
| "Ask stakeholder questions", "Async requirements survey" | `studio-plan` (questions mode) | `studio-plan` (questions mode) ➔ `studio-plan` (spec mode) | Information already in repository |
| "Quick prototype", "UI spike", "Throwaway exploration" | `prototype` | `prototype` ➔ `studio-plan` (interview mode) | Building permanent production features |
| "Design operational process", "Write SOP", "Review loop" | `workflow-designer` | `workflow-designer` ➔ `studio-plan` (spec mode) | One-off manual script execution |
| "Research third-party API", "Investigate documentation" | `studio-research` (note mode) | `studio-research` (note mode) ➔ `studio-plan` (spec mode) | Reading local project code files |
| "Define entity models", "Ubiquitous language", "CONTEXT.md" | `domain-modeling` | `domain-modeling` ➔ `codebase-design` | Generic database table migrations |
| "Design deep modules", "Module interface seams", "Ousterhout" | `codebase-design` | `codebase-design` ➔ `studio-execute` (implement mode) | Trivial one-line helper functions |
| "Audit codebase architecture", "Git churn hotspot analysis" | `improve-codebase-architecture` | `improve-codebase-architecture` ➔ `setup-ts-deep-modules` | Routine single-file bug fixing |
| "TypeScript boundaries", "dependency-cruiser rules" | `setup-ts-deep-modules` | `setup-ts-deep-modules` ➔ `studio-review` (code mode) | Non-TypeScript codebases |
| "Unsafe test typecasts", "Migrate to shoehorn" | `migrate-to-shoehorn` | `migrate-to-shoehorn` ➔ `studio-review` (code mode) | Production application types |
| "Implement approved spec", "Code feature", "Build ticket" | `studio-execute` (implement mode) | `studio-execute` (implement mode) ➔ `studio-review` (code mode) | Requirements fuzzy or unapproved |
| "Parallel subagents", "Isolated worktrees", "Multi-agent PR" | `studio-execute` (spec-run mode) | `studio-execute` (spec-run mode) ➔ `studio-review` (code mode) | Single developer / single-file edit |
| "Test-driven development", "Red-green-refactor", "Write tests" | `studio-test` (tdd mode) | `studio-test` (tdd mode) ➔ `studio-review` (code mode) | Throwaway exploratory spikes |
| "Diagnose bug", "Fix failing test", "Flaky CI", "Crash" | `studio-debug` (loop mode) | `studio-debug` (loop mode) ➔ `studio-test` (tdd mode) ➔ `studio-review` (code mode) | Trivial obvious syntax errors |
| "Review PR", "Review branch diff", "Check standards" | `studio-review` (code mode) | `studio-review` (code mode) | Writing new code or diagnosing bugs |
| "Merge conflict", "Rebase conflict", "Fix conflict markers" | `studio-git` (conflicts mode) | `studio-git` (conflicts mode) ➔ `studio-review` (code mode) | Routine safe git rebases without conflicts |
| "Prevent force push", "Block dangerous git", "Hard reset guard" | `studio-git` (safety mode) | `studio-git` (safety mode) | Safe git status or log commands |
| "Setup issue tracker", "Configure triage labels", "Setup docs" | `setup-engineering-workflows` | `setup-engineering-workflows` | General npm package installation |
| "Setup Husky", "lint-staged", "Prettier pre-commit hook" | `setup-pre-commit` | `setup-pre-commit` | Remote CI/CD pipeline automation |
| "Triage incoming issues", "Author agent brief", "Out of scope" | `studio-debug` (triage mode) | `studio-debug` (triage mode) ➔ `studio-execute` (implement mode) | Internal tickets from studio-plan tickets mode |
| "Map huge project", "Multi-session effort", "Fog of war" | `studio-plan` (map mode) | `studio-plan` (map mode) ➔ `studio-plan` (spec mode) | Small, single-session feature work |
| "Interactive bash wizard", "Dashboard credentials setup" | `wizard` | `wizard` | Tasks the AI can execute directly |
| "Train ML model", "LoRA fine-tuning", "vLLM serving" | `ai-engineering` | `ai-engineering` ➔ `ml-best-practices` | Standard CRUD backend development |
| "Self-healing data pipeline", "AST-validated data fixes" | `ai-data-remediation` | `ai-data-remediation` ➔ `studio-review` (code mode) | Routine database schema migrations |
| "Statistical ML", "95% bootstrap CIs", "EDA", "Data leakage" | `ml-best-practices` | `ml-best-practices` ➔ `ai-engineering` | Basic spreadsheet formatting |
| "Inner cognitive workspace", "Three registers", "Deep thinking" | `j-space` | `j-space` ➔ `studio-execute` (implement mode) | Trivial single-step lookups |
| "Synthesize /goal prompt", "Overnight autonomous run" | `studio-plan` (goal mode) | `studio-plan` (goal mode) ➔ `studio-execute` (spec-run mode) | Immediate single-turn execution |
| "Author new skill", "Skill evals", "10 Canonical Principles" | `skill-conductor` | `skill-conductor` ➔ `writing-for-agents` | General application coding |
| "Compact session", "Transfer context", "Save handoff" | `studio-handoff` (handoff mode) | `studio-handoff` (handoff mode) | Committing code to git |
| "Session retrospective", "Audit agent mistakes" | `retro` | `retro` ➔ `writing-for-agents` | Active mid-task implementation |
| "Re-pitch simpler", "Explain in plain English", "Wait what" | `wait-what` | `wait-what` | Initial planning or studio-plan discover mode |
| "Teach technical concept", "Interactive HTML lab", "ZPD" | `teach` | `teach` | Silent autonomous code generation |
| "Write agent instructions", "AGENTS.md rules", "Context pointers" | `writing-for-agents` | `writing-for-agents` ➔ `skill-conductor` | Human-facing marketing copy |
| "Brainstorm essay notes", "Capture raw fragments", "Metaphors" | `writing-fragments` | `writing-fragments` ➔ `writing-shape` | Final draft formatting |
| "Shape notes into draft", "Block-by-block article assembly" | `writing-shape` | `writing-shape` ➔ `writing-beats` | Initial raw fragment generation |
| "Narrative beats", "Beat-by-beat drafting journey" | `writing-beats` | `writing-beats` | Quick single-sentence edits |
| "Scaffold exercise folders", "Workshop tutorial boilerplate" | `scaffold-exercises` | `scaffold-exercises` ➔ `studio-review` (code mode) | Application feature scaffolding |
