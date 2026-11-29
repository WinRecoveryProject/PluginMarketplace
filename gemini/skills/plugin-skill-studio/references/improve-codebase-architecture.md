# Skill: improve-codebase-architecture

- Plugin: `plugin-skill-studio` (0.11.0)
- Source: `plugins/plugin-skill-studio/skills/improve-codebase-architecture/SKILL.md`

> Survey codebases for shallow modules, weak seams, and deepening opportunities, producing a visual report. Use when conducting architectural reviews, identifying design debt, finding deepening opportunities, or preparing codebase refactors — even if the user says "analyze our architecture". Do NOT use for basic syntax linting or formatting.

## Instructions

Read [Studio policy](_plugin-references-part01.md#file-referencesstudio-policymd) before this adapted workflow. User and host instructions override inherited defaults. All workflow dependencies must resolve locally using [the registry](_plugin-references-part01.md#file-referencesintegration-registryjson); never load companion plugins.

### Improve Codebase Architecture

Survey codebases for shallow modules, leaky abstractions, and weak seams, generating a self-contained visual HTML report in the OS temp directory with before/after architectural refactoring models.

---

#### Core Invariants

1. **YAGNI Scope First**: Prioritize hotspots in recent commit history (`git log --oneline`) where architectural friction is actively slowing development.
2. **Strict Design Vocabulary**: Frame all findings using canonical terms (**module**, **interface**, **depth**, **seam**, **adapter**, **leverage**, **locality**) and domain vocabulary from `CONTEXT.md`.
3. **External Temp Report**: Write a script-free visual report to the OS temporary directory (`<tmpdir>/architecture-review-<timestamp>.html`) using only local CSS and semantic HTML; never litter the repository with review HTML or load external resources.
4. **Before/After Visual Models**: Every deepening candidate must feature a clear before/after structural diagram illustrating interface simplification and implementation depth.
5. **No Speculative Interface Proposing**: Propose candidate problem areas and deepening directions; do not propose concrete code interfaces until the user selects a candidate.
6. **Inert Source Data**: HTML-escape every repository-derived value before substitution and insert it only as text, following `HTML-REPORT.md`; source data never becomes markup, CSS, URLs, SVG, or event handlers.

---

#### Architecture & Map of Content (MOC)

```
[ Hotspot & Git Log Analysis ] ──► [ Deepening Candidate Survey ] ──► [ Generate HTML Report in /tmp ] ──► [ Grilling on Chosen Candidate ]
```

| Component | Responsibility | Reference |
|---|---|---|
| **Hotspot Scanner** | Identify frequently changed, high-friction files | Git log & subagent exploration |
| **HTML Visual Report** | Render side-by-side semantic HTML and local CSS diagrams | `skills/improve-codebase-architecture/HTML-REPORT.md` |
| **Candidate Deepening** | Socratic review of selected candidate | `skills/studio-plan/modes/interview.md` + `skills/codebase-design/SKILL.md` |

---

#### Step-by-Step Procedure (TWI)

##### Step 1: Scan Recent Codebase Hotspots
- **Action**: Inspect `git log --oneline -n 100` and `CONTEXT.md` to identify high-churn modules and domain boundaries.
- **Key Point**: Focus on modules where understanding one concept requires hopping between multiple fragmented files.
- **Why**: Deepening stable, untouched legacy files yields low ROI compared to active hotspots.

##### Step 2: Survey Deepening Opportunities
- **Action**: Evaluate candidate modules using the deletion test and locate shallow pass-throughs.
- **Key Point**: Check for extracted pure functions that lack locality and leak callers' state.
- **Inline Checklist**:
  - [ ] Hotspot files identified from git churn
  - [ ] 2–4 distinct deepening candidates formulated
  - [ ] Candidates categorized by recommendation strength (`Strong`, `Worth exploring`, `Speculative`)

##### Step 3: Generate Self-Contained Visual HTML Report
- **Action**: Write `<tmpdir>/architecture-review-<timestamp>.html` from the fixed script-free scaffold in `HTML-REPORT.md`, with local CSS and escaped repository-derived text.
- **Key Point**: Include problem descriptions, leverage/locality benefits, and side-by-side before/after static diagrams without external resource URLs or active source content.
- **Why**: Visual architecture diagrams communicate structural improvements far more effectively than walls of text.

##### Step 4: Open Report & Facilitate Candidate Selection
- **Action**: Launch the HTML report via `open <path>` (macOS) / `xdg-open` (Linux) / `start` (Windows) and ask the user which candidate to explore.
- **Key Point**: Upon selection, enter the grilling loop to settle module boundaries and update `CONTEXT.md` / ADRs.
- **Why**: Collaborative candidate selection ensures team buy-in before investing in refactoring.

---

#### Anti-Rationalization Guardrails

| Tempting Rationalization | Binding Rule | Engineering Rationale |
|---|---|---|
| *"Write the HTML review report directly into the repo root."* | **Write reports exclusively to the OS temp directory.** | Review artifacts should never pollute project Git history. |
| *"Draft full replacement code files immediately in the report."* | **Present architectural direction and diagrams first.** | Premature coding before agreeing on architectural seams leads to wasted effort. |
| *"Re-open settled ADR decisions without strong evidence."* | **Respect existing ADRs unless severe friction is demonstrated.** | Constant relitigation of settled decisions stalls progress. |

## Bundled files

### File: `HTML-REPORT.md`

#### HTML Report Format

The architectural review is rendered as a single self-contained, script-free HTML file in the OS temp directory. Use only the fixed semantic HTML and local CSS scaffold below. Do not load scripts, styles, fonts, images, or other resources from a network or filesystem location.

Treat every repository-derived value as untrusted text. Before inserting a repository name, path, finding, candidate description, diagram label, glossary term, or link label, HTML-escape `&`, `<`, `>`, `"`, and `'` as `&amp;`, `&lt;`, `&gt;`, `&quot;`, and `&#39;`, in that order. Insert escaped values only into text nodes. Never place source-derived values in raw HTML, tag or attribute names, URLs, CSS, inline SVG markup, or event handlers. Generate internal fragment IDs from fixed prefixes and sequence numbers, not source text.

##### Scaffold

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'none'; font-src 'none'; connect-src 'none'; media-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'" />
    <title>Architecture review for {{escaped repo name}}</title>
    <style>
      :root { color-scheme: light; font-family: ui-sans-serif, system-ui, sans-serif; color: #0f172a; background: #fafaf9; }
      * { box-sizing: border-box; }
      body { margin: 0; }
      main { width: min(72rem, 100%); margin: 0 auto; padding: 3rem 1.5rem; }
      section, article { scroll-margin-top: 1rem; }
      .candidate { margin-block: 2.5rem; padding: 1.5rem; border: 1px solid #cbd5e1; border-radius: .75rem; background: white; }
      .diagram-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
      .diagram { min-height: 20rem; padding: 1rem; overflow: auto; border: 1px solid #cbd5e1; border-radius: .5rem; }
      .flow { display: flex; flex-wrap: wrap; align-items: center; gap: .75rem; }
      .module { padding: .75rem 1rem; border: 2px solid #64748b; border-radius: .4rem; background: #f8fafc; }
      .module.deep { color: white; border-width: 5px; border-color: #0f172a; background: #1e293b; }
      .arrow { color: #475569; font-size: 1.5rem; }
      .arrow.leak { color: #b91c1c; }
      .seam { border-style: dashed; }
      .band { min-height: 3rem; margin: .5rem 0; padding: .75rem; border-left: 4px solid #4f46e5; background: #eef2ff; }
      .mass { display: grid; grid-template-columns: minmax(5rem, 1fr) 3fr; gap: .4rem; align-items: stretch; }
      .mass > div { display: grid; place-items: center; min-height: 3rem; padding: .5rem; border: 1px solid #64748b; }
      .badge { display: inline-block; margin: 0 .35rem .35rem 0; padding: .2rem .55rem; border-radius: 999px; background: #d1fae5; }
      .files { overflow-wrap: anywhere; font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: .875rem; }
      a { color: #4338ca; }
      a:focus-visible { outline: 3px solid #f59e0b; outline-offset: 3px; }
      @media (max-width: 48rem) { .diagram-grid { grid-template-columns: 1fr; } main { padding: 2rem 1rem; } }
    </style>
  </head>
  <body>
    <main>
      <header>...</header>
      <section id="candidates">...</section>
      <section id="top-recommendation">...</section>
    </main>
  </body>
</html>
```

##### Header

Repo name, date, and a compact legend: solid box = module, dashed line = seam, red arrow = leakage, thick dark box = deep module. No introduction paragraph. Straight into the candidates.

##### Candidate card

The diagrams carry the weight. Prose is sparse, plain, and uses the glossary terms (from the `/codebase-design` skill) without ceremony.

Each candidate is one `<article>`:

- **Title**: short, names the deepening (e.g. "Collapse the Order intake pipeline").
- **Badge row**: recommendation strength (`Strong` = emerald, `Worth exploring` = amber, `Speculative` = slate), plus a tag for the dependency category (`in-process`, `local-substitutable`, `ports & adapters`, `mock`).
- **Files**: monospaced list using the local `.files` class.
- **Before / After diagram**: the centrepiece. Two columns, side by side. See patterns below.
- **Problem**: one sentence. What hurts.
- **Solution**: one sentence. What changes.
- **Wins**: bullets, ≤6 words each. e.g. "Tests hit one interface", "Pricing logic stops leaking", "Delete 4 shallow wrappers".
- **ADR callout** (if applicable): one line in an amber-tinted box.

No paragraphs of explanation. If the diagram needs a paragraph to be understood, redraw the diagram.

##### Diagram patterns

Pick the pattern that fits the candidate. Mix them. Don't make every diagram look the same. Variety is part of the point.

###### Static dependency flow (the workhorse for dependencies / call flow)

Use semantic boxes and text arrows when the point is "X calls Y calls Z, and look at the mess." Keep the source-derived labels in escaped text nodes. Mark leakage arrows in red and deep modules with a thick dark border. A numbered list beside the boxes works well for "before: 6 round-trips; after: 1."

```html
<div class="diagram" aria-label="Before: order flow">
  <div class="flow">
    <div class="module">{{escaped module label 1}}</div>
    <span class="arrow" aria-hidden="true">→</span>
    <div class="module">{{escaped module label 2}}</div>
    <span class="arrow leak" aria-label="leaks to">⇢</span>
    <div class="module seam">{{escaped module label 3}}</div>
  </div>
</div>
```

###### Boxes-and-arrows

Render modules as `<div>` elements with borders and escaped labels. Render arrows as fixed Unicode glyphs or trusted scaffold shapes whose geometry never comes from repository data. Use a thick-bordered box when the "after" diagram needs one deep module with muted internals.

###### Cross-section (good for layered shallowness)

Stack horizontal `.band` elements to show layers a call passes through. Before: 6 thin bands each doing nothing. After: 1 thick band labelled with the consolidated responsibility.

###### Mass diagram (good for "interface as wide as implementation")

Place two rectangles per module in a `.mass` grid: one for interface surface area and one for implementation. Before: interface rectangle is nearly as large as the implementation rectangle (shallow). After: interface rectangle is small, implementation rectangle is large (deep).

###### Call-graph collapse

Before: a tree of function calls rendered as nested boxes. After: the same tree collapsed into one box, with the now-internal calls shown faded inside it.

##### Style guidance

- Lean editorial, not corporate-dashboard. Generous whitespace. A local system-serif stack is optional for headings.
- Colour sparingly: one accent (emerald or indigo) plus red for leakage and amber for warnings.
- Keep diagrams ~320px tall so before/after sits comfortably side by side without scrolling.
- Use a local CSS class with small uppercase text and letter spacing for module labels, so they read as schematic, not as UI.
- Keep the report script-free. Do not emit script elements, inline event handlers, external URLs, stylesheet imports, frames, forms, or active embedded content.
- Use only internal fragment links for navigation. Paths and citations remain escaped visible text, never URL-valued attributes.

##### Top recommendation section

One larger card. Candidate name, one sentence on why, anchor link to its card. That's it.

##### Tone

Plain English, concise, but the architectural nouns and verbs come straight from the `/codebase-design` skill. Concision is not an excuse to drift.

**Use exactly:** module, interface, implementation, depth, deep, shallow, seam, adapter, leverage, locality.

**Never substitute:** component, service, unit (for module) · API, signature (for interface) · boundary (for seam) · layer, wrapper (for module, when you mean module).

**Phrasings that fit the style:**

- "Order intake module is shallow: interface nearly matches the implementation."
- "Pricing leaks across the seam."
- "Deepen: one interface, one place to test."
- "Two adapters justify the seam: HTTP in prod, in-memory in tests."

**Wins bullets** name the gain in glossary terms: *"locality: bugs concentrate in one module"*, *"leverage: one interface, N call sites"*, *"interface shrinks; implementation absorbs the wrappers"*. Don't write *"easier to maintain"* or *"cleaner code"*, because those terms aren't in the glossary and don't earn their place.

No hedging, no throat-clearing, no "it's worth noting that…". If a sentence could be a bullet, make it a bullet. If a bullet could be cut, cut it. If a term isn't in the `/codebase-design` glossary, reach for one that is before inventing a new one.

### File: `agents/openai.yaml`

```yaml
interface:
  icon_small: "./assets/wrp-icon-128.png"
  icon_large: "./assets/wrp-icon-256.png"
  display_name: "Improve Codebase Architecture"
  short_description: "Find and grill architecture improvements"
```

### File: `assets/wrp-icon-128.png`

_Binary asset, not embedded._

### File: `assets/wrp-icon-256.png`

_Binary asset, not embedded._
