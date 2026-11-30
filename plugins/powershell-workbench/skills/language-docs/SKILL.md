---
name: language-docs
description: "Use when researching Bash, Batch, cmd.exe, C#, CSS, HTML, JavaScript, JSON, Lua, Python, TypeScript, XML or YAML syntax, runtime, parser and component-contract documentation with explicit version scope inside PowerShell Workbench."
---
# Language Docs

Pick the language the task is about from the table, then follow that row only. If the language is
not in the table, use its own docs skill (`powershell-docs`, `sql-docs`, `toc-docs` or the Microsoft
and Ollama documentation skills) or report that no Workbench documentation route exists.

Read ../powershell-scaffold/references/language-docs.md and the chosen language's entry in
../../assets/language-documentation-catalog.json. Apply that row's scope. Then read the row's notes:
version cues, primary sources, pitfalls and safe checks for that language.

| Language | Scope | Notes | Typical request |
|---|---|---|---|
| `bash` | Bash version versus POSIX sh and shell expansion rules. | [references/bash.md](references/bash.md) | Find version-specific primary documentation for bash components. |
| `batch` | Batch file expansion, %% variables, delayed expansion, errorlevel and control flow. | [references/batch.md](references/batch.md) | Find version-specific primary documentation for batch components. |
| `cmd` | cmd.exe switches, interactive versus batch parsing, quoting and command extensions. | [references/cmd.md](references/cmd.md) | Find version-specific primary documentation for cmd components. |
| `csharp` | C# language version, SDK, framework and project type. | [references/csharp.md](references/csharp.md) | Find version-specific primary documentation for csharp components. |
| `css` | Module level, browser support and cascade context. | [references/css.md](references/css.md) | Find version-specific primary documentation for css components. |
| `html` | HTML parsing versus browser DOM, scripts and application behavior. | [references/html.md](references/html.md) | Find version-specific primary documentation for html components. |
| `javascript` | ECMAScript versus Node/browser runtime and CommonJS versus ESM. | [references/javascript.md](references/javascript.md) | Find version-specific primary documentation for javascript components. |
| `json` | Strict JSON syntax versus JSON Schema and application contract. | [references/json.md](references/json.md) | Find version-specific primary documentation for json components. |
| `lua` | Exact Lua runtime, host embedding and game API version. | [references/lua.md](references/lua.md) | Find version-specific primary documentation for lua components. |
| `python` | Exact Python minor version, grammar and runtime APIs. | [references/python.md](references/python.md) | Find version-specific primary documentation for python components. |
| `typescript` | Compiler version, tsconfig, declaration and emit behavior. | [references/typescript.md](references/typescript.md) | Find version-specific primary documentation for typescript components. |
| `xml` | XML version, namespaces, schema or application dialect. | [references/xml.md](references/xml.md) | Find version-specific primary documentation for xml components. |
| `yaml` | YAML version, loader behavior, custom tags and schema. | [references/yaml.md](references/yaml.md) | Find version-specific primary documentation for yaml components. |

Open relevant primary sources before technical claims. Read ../../assets/component-parser-catalog.json
for parser IDs/capability states and apply ../powershell-scaffold/references/component-pipeline.md
before executing generated code. Documentation coverage does not imply parser support.

Use this skill only for documentation research within the stated language and
version scope. Do not execute examples, install tools, change systems or request
credentials as part of this research. Separate documented behavior from observed
parser support and tests.
