# Skill: language-docs

- Plugin: `powershell-workbench` (0.9.0-beta.8)
- Source: `plugins/powershell-workbench/skills/language-docs/SKILL.md`

> Use when researching Bash, Batch, cmd.exe, C#, CSS, HTML, JavaScript, JSON, Lua, Python, TypeScript, XML or YAML syntax, runtime, parser and component-contract documentation with explicit version scope inside PowerShell Workbench.

## Instructions

### Language Docs

Pick the language the task is about from the table, then follow that row only. If the language is
not in the table, use its own docs skill (`powershell-docs`, `sql-docs`, `toc-docs` or the Microsoft
and Ollama documentation skills) or report that no Workbench documentation route exists.

Read ../powershell-scaffold/references/language-docs.md and the chosen language's entry in
../../assets/language-documentation-catalog.json. Apply that row's scope. Then read the row's notes:
version cues, primary sources, pitfalls and safe checks for that language.

| Language | Scope | Notes | Typical request |
|---|---|---|---|
| `bash` | Bash version versus POSIX sh and shell expansion rules. | [references/bash.md](language-docs.md#file-referencesbashmd) | Find version-specific primary documentation for bash components. |
| `batch` | Batch file expansion, %% variables, delayed expansion, errorlevel and control flow. | [references/batch.md](language-docs.md#file-referencesbatchmd) | Find version-specific primary documentation for batch components. |
| `cmd` | cmd.exe switches, interactive versus batch parsing, quoting and command extensions. | [references/cmd.md](language-docs.md#file-referencescmdmd) | Find version-specific primary documentation for cmd components. |
| `csharp` | C# language version, SDK, framework and project type. | [references/csharp.md](language-docs.md#file-referencescsharpmd) | Find version-specific primary documentation for csharp components. |
| `css` | Module level, browser support and cascade context. | [references/css.md](language-docs.md#file-referencescssmd) | Find version-specific primary documentation for css components. |
| `html` | HTML parsing versus browser DOM, scripts and application behavior. | [references/html.md](language-docs.md#file-referenceshtmlmd) | Find version-specific primary documentation for html components. |
| `javascript` | ECMAScript versus Node/browser runtime and CommonJS versus ESM. | [references/javascript.md](language-docs.md#file-referencesjavascriptmd) | Find version-specific primary documentation for javascript components. |
| `json` | Strict JSON syntax versus JSON Schema and application contract. | [references/json.md](language-docs.md#file-referencesjsonmd) | Find version-specific primary documentation for json components. |
| `lua` | Exact Lua runtime, host embedding and game API version. | [references/lua.md](language-docs.md#file-referencesluamd) | Find version-specific primary documentation for lua components. |
| `python` | Exact Python minor version, grammar and runtime APIs. | [references/python.md](language-docs.md#file-referencespythonmd) | Find version-specific primary documentation for python components. |
| `typescript` | Compiler version, tsconfig, declaration and emit behavior. | [references/typescript.md](language-docs.md#file-referencestypescriptmd) | Find version-specific primary documentation for typescript components. |
| `xml` | XML version, namespaces, schema or application dialect. | [references/xml.md](language-docs.md#file-referencesxmlmd) | Find version-specific primary documentation for xml components. |
| `yaml` | YAML version, loader behavior, custom tags and schema. | [references/yaml.md](language-docs.md#file-referencesyamlmd) | Find version-specific primary documentation for yaml components. |

Open relevant primary sources before technical claims. Read ../../assets/component-parser-catalog.json
for parser IDs/capability states and apply ../powershell-scaffold/references/component-pipeline.md
before executing generated code. Documentation coverage does not imply parser support.

Use this skill only for documentation research within the stated language and
version scope. Do not execute examples, install tools, change systems or request
credentials as part of this research. Separate documented behavior from observed
parser support and tests.

## Bundled files

### File: `agents/openai.yaml`

```yaml
interface:
  display_name: "Language Docs"
  short_description: "Research language documentation by version"
  icon_small: "./assets/javascript.svg"
  icon_large: "./assets/javascript.svg"
  default_prompt: "Find version-specific primary documentation for this language's components."
```

### File: `assets/bash.svg`

_Binary asset, not embedded._

### File: `assets/batch.png`

_Binary asset, not embedded._

### File: `assets/cmd.png`

_Binary asset, not embedded._

### File: `assets/csharp.svg`

_Binary asset, not embedded._

### File: `assets/css.svg`

_Binary asset, not embedded._

### File: `assets/html.svg`

_Binary asset, not embedded._

### File: `assets/javascript.svg`

_Binary asset, not embedded._

### File: `assets/json.svg`

_Binary asset, not embedded._

### File: `assets/lua.svg`

_Binary asset, not embedded._

### File: `assets/python.svg`

_Binary asset, not embedded._

### File: `assets/typescript.svg`

_Binary asset, not embedded._

### File: `assets/xml.svg`

_Binary asset, not embedded._

### File: `assets/yaml.svg`

_Binary asset, not embedded._

### File: `references/bash.md`

#### Bash and POSIX sh: version cues, pitfalls and safe checks

These notes are research leads, not verified facts for a given project. Identify the exact version first, open the primary source for anything you rely on, and record what you checked.

##### Identify the version first

- Check the shebang and how the script is run. `#!/bin/sh` is often dash, not bash. macOS ships bash 3.2 by default; Linux distributions ship bash 5.x.
- Note whether it runs in Git Bash, MSYS2, WSL or Cygwin on Windows; paths and line endings differ.

##### Primary sources

Start with the catalog seed for this language, then:

- <https://www.gnu.org/software/bash/manual/> (Bash reference)
- <https://pubs.opengroup.org/onlinepubs/9799919799/utilities/V3_chap02.html> (POSIX shell language)
- <https://www.shellcheck.net/wiki/> (explanations of common shell bugs)

##### Pitfalls that change behavior

- `[[ ]]`, arrays, `function` and `$'…'` are bash, not POSIX sh. Associative arrays, `mapfile` and `${var,,}` need bash 4 or newer.
- Unquoted `$var` is split on whitespace and expanded as a glob; quote expansions unless splitting is intended.
- `set -e` does not stop the script inside conditions, `&&`/`||` chains or most command substitutions.
- CRLF line endings cause errors such as `$'\r': command not found`.
- A pipeline's exit status is the last command's unless `set -o pipefail` is used.

##### Safe checks that do not run the code

- `bash -n script.sh` parses without running. ShellCheck checks statically and does not execute the script.
- Run checks with the same shell (bash versus sh) and version that will run the script.

### File: `references/batch.md`

#### Batch files (.bat/.cmd): version cues, pitfalls and safe checks

These notes are research leads, not verified facts for a given project. Identify the exact version first, open the primary source for anything you rely on, and record what you checked.

##### Identify the version first

- Read the target Windows version and how the file is launched (double-click, scheduled task, another script). `setlocal EnableExtensions EnableDelayedExpansion` lines change parsing for the whole file.
- Command Extensions are on by default; a script started with `cmd /e:off` or a policy that disables them behaves differently.

##### Primary sources

Start with the catalog seed for this language, then:

- <https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/set> (`set`, `set /a`, `set /p`)
- <https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/setlocal> (extensions and delayed expansion)
- <https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/if>
- <https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/call>
- <https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/goto>
- <https://ss64.com/nt/> (community reference; corroborate with Microsoft docs)

##### Pitfalls that change behavior

- `%var%` is expanded when a whole parenthesized block is read, so a variable set inside `( … )` keeps its old value there. Use `!var!` with delayed expansion.
- With delayed expansion on, literal `!` characters in data are removed or misread; toggle it only around the code that needs it.
- `for` variables are `%%i` in a file and `%i` at an interactive prompt.
- `if errorlevel 1` means "1 or higher". `%ERRORLEVEL%` inside a block is stale for the same reason as other `%var%` values; `if not errorlevel 1` is safe there.
- Use `call :label` for subroutines and `exit /b <code>`; `goto :eof` ends the current call level.
- LF-only line endings can break labels, `goto` and `call :label`. Keep `.bat`/`.cmd` files CRLF (for example with a `.gitattributes` rule).
- `&`, `|`, `<`, `>`, `^` and parentheses must be escaped with `^` outside quotes. `set "name=value"` avoids trailing spaces and stray quotes in the value.
- `%~dp0` ends with a backslash, and `chcp 65001` changes how non-ASCII output and input are read.

##### Safe checks that do not run the code

- Do not run the file and do not use `cmd /c` to syntax-test it.
- Check line endings, balanced parentheses and `%var%` uses inside parenthesized blocks by reading the file.
- List every `exit`, `exit /b` and `goto` target so the error-code path is clear.

### File: `references/cmd.md`

#### cmd.exe (interactive and command lines): version cues, pitfalls and safe checks

These notes are research leads, not verified facts for a given project. Identify the exact version first, open the primary source for anything you rely on, and record what you checked.

##### Identify the version first

- Note the Windows version and how cmd.exe is started: interactive, `cmd /c`, `cmd /k`, or from another program that builds the command line.
- Check for an `AutoRun` value under `HKCU` or `HKLM\Software\Microsoft\Command Processor`; `cmd /d` skips it.

##### Primary sources

Start with the catalog seed for this language, then:

- <https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/cmd> (switches, quote handling for `/c` and `/k`)
- <https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/windows-commands> (command index)
- <https://learn.microsoft.com/en-us/troubleshoot/windows-client/shell-experience/command-line-string-limitation> (8191-character limit)

##### Pitfalls that change behavior

- Interactive and batch parsing differ: an undefined `%name%` stays literal at the prompt but becomes empty in a batch file, and `for` uses `%i` interactively but `%%i` in files.
- `cmd /c "..."` may strip the first and last quote of the command line; read the documented `/s` rules before nesting quotes.
- `/v:on` enables delayed expansion for that instance, `/e:off` disables extensions, `/u` makes redirected output UTF-16.
- The full command line is limited to 8191 characters, including expanded variables.
- Programs are found through `PATH` and `PATHEXT`, so the same command name can resolve differently on another machine.

##### Safe checks that do not run the code

- Reconstruct the exact command line a caller builds and read it; do not execute it to see what happens.
- Compare the quoting against the `cmd /?` rules for `/c` and `/s`.

### File: `references/csharp.md`

#### C#: version cues, pitfalls and safe checks

These notes are research leads, not verified facts for a given project. Identify the exact version first, open the primary source for anything you rely on, and record what you checked.

##### Identify the version first

- Read `<TargetFramework>` and `<LangVersion>` in the project file. The default language version follows the framework: C# 12 for .NET 8, C# 13 for .NET 9, C# 14 for .NET 10, and C# 7.3 for .NET Framework 4.x.
- Inside PowerShell: Windows PowerShell 5.1 `Add-Type` compiles with the .NET Framework compiler, which accepts only older C# (about C# 5). PowerShell 7 uses Roslyn.

##### Primary sources

Start with the catalog seed for this language, then:

- <https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/configure-language-version>
- <https://learn.microsoft.com/en-us/dotnet/csharp/whats-new/> (features per version)
- <https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/add-type>

##### Pitfalls that change behavior

- Feature versions: records (9), file-scoped namespaces and global usings (10), `required` members and raw strings (11), primary constructors and collection expressions (12).
- `<Nullable>enable</Nullable>` turns nullable warnings on; `<ImplicitUsings>` adds hidden `using` directives.
- Top-level statements generate a hidden `Main`; only one file per project may use them.

##### Safe checks that do not run the code

- Read the project file and code. `dotnet build` runs MSBuild targets, which can execute arbitrary tasks, so treat it as running code.
- For `Add-Type` snippets, check the syntax against the C# version of the PowerShell host that will run them.

### File: `references/css.md`

#### CSS: version cues, pitfalls and safe checks

These notes are research leads, not verified facts for a given project. Identify the exact version first, open the primary source for anything you rely on, and record what you checked.

##### Identify the version first

- CSS has no single version. Identify the modules involved (Selectors, Cascade, Grid, and so on) and the browsers the project must support.

##### Primary sources

Start with the catalog seed for this language, then:

- <https://www.w3.org/Style/CSS/current-work> (status of each module)
- <https://developer.mozilla.org/en-US/docs/Web/CSS> (properties, values and compatibility tables)
- <https://drafts.csswg.org/> (editor's drafts; may describe features no browser ships)

##### Pitfalls that change behavior

- Unsupported properties or values are dropped silently, so a typo does not fail visibly.
- Specificity, source order, `!important`, cascade layers (`@layer`) and origin decide which rule wins; layer order beats specificity.
- Custom properties are resolved at computed-value time; an invalid value makes the property `unset`, not the fallback.
- Vendor prefixes and old syntax may still be needed for some targets; check compatibility data, not memory.

##### Safe checks that do not run the code

- Parse or lint locally (for example with stylelint) to find syntax errors.
- Parsing does not show how a browser renders; keep rendering claims separate and name the browser and version.

### File: `references/html.md`

#### HTML: version cues, pitfalls and safe checks

These notes are research leads, not verified facts for a given project. Identify the exact version first, open the primary source for anything you rely on, and record what you checked.

##### Identify the version first

- Decide what is being asked: parsing (what DOM a browser builds), conformance (what the standard allows), or rendering and script behavior in specific browsers.

##### Primary sources

Start with the catalog seed for this language, then:

- <https://html.spec.whatwg.org/multipage/parsing.html> (how browsers parse, including error recovery)
- <https://developer.mozilla.org/en-US/docs/Web/HTML> (elements, attributes and browser compatibility)
- <https://validator.w3.org/nu/> (Nu Html Checker; an online service, so ask before sending content)

##### Pitfalls that change behavior

- Browsers never reject HTML: invalid markup is repaired, so "it renders" proves little about correctness.
- Missing or unusual `<!DOCTYPE html>` switches to quirks mode and changes layout.
- Content placed directly inside `<table>` can be moved out of the table (foster parenting); `<p>` closes automatically before block elements.
- `<script>` and `<style>` contents are raw text; `</script>` inside a string ends the element.
- `<template>` contents are not part of the document until cloned.

##### Safe checks that do not run the code

- Parse locally with a standards-based parser (for example html5lib or parse5) to see the resulting tree.
- Do not open the page in a browser or run its scripts as part of documentation research.

### File: `references/javascript.md`

#### JavaScript (Node.js and browsers): version cues, pitfalls and safe checks

These notes are research leads, not verified facts for a given project. Identify the exact version first, open the primary source for anything you rely on, and record what you checked.

##### Identify the version first

- Decide the runtime: Node.js (version from `engines` in `package.json` or `.nvmrc`), a browser target (browserslist), or another host.
- Decide the module system: `.mjs` is ESM, `.cjs` is CommonJS, and plain `.js` follows the nearest `package.json` `"type"`.

##### Primary sources

Start with the catalog seed for this language, then:

- <https://nodejs.org/api/esm.html> (ES modules in Node.js)
- <https://nodejs.org/api/packages.html> (module resolution and `type`)
- <https://developer.mozilla.org/en-US/docs/Web/JavaScript> (language and browser compatibility tables)
- <https://tc39.es/ecma262/> (the language specification)

##### Pitfalls that change behavior

- ESM has no `require`, `module.exports`, `__dirname` or `__filename`; use `import`, `import.meta.url` and, on recent Node versions, `import.meta.dirname`.
- Top-level `await` works only in ESM. ESM code is always strict, and top-level `this` is `undefined`.
- Importing JSON in ESM needs an import attribute (`with { type: 'json' }`) on current Node versions.
- CommonJS can load ESM only with `import()` (or `require(esm)` on newer Node versions with its own limits).

##### Safe checks that do not run the code

- `node --check file.js` parses a file without running it, using the module type Node would choose.
- Read `package.json` `type`, `exports` and `engines` before judging an import.

### File: `references/json.md`

#### JSON: version cues, pitfalls and safe checks

These notes are research leads, not verified facts for a given project. Identify the exact version first, open the primary source for anything you rely on, and record what you checked.

##### Identify the version first

- Decide which dialect the consumer accepts: strict JSON (RFC 8259), JSON with comments (`tsconfig.json`, VS Code settings), JSON5, or a format that only looks like JSON.
- Then decide whether a schema applies (JSON Schema draft and the application's own rules).

##### Primary sources

Start with the catalog seed for this language, then:

- <https://www.rfc-editor.org/rfc/rfc8259> (strict JSON)
- <https://json-schema.org/specification> (JSON Schema drafts)
- <https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/convertfrom-json>
- <https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/convertto-json>

##### Pitfalls that change behavior

- Strict JSON has no comments, no trailing commas and only double-quoted strings.
- Duplicate keys are not forbidden but their handling differs per parser; do not rely on either value.
- Numbers beyond 2^53 lose precision in JavaScript and other double-based parsers.
- `ConvertTo-Json` defaults to `-Depth 2` and silently truncates deeper objects; PowerShell 7 warns, Windows PowerShell 5.1 does not.
- PowerShell 7 `ConvertFrom-Json` turns ISO date strings into `DateTime` objects and offers `-AsHashtable`; 5.1 does neither.
- Writing JSON with a UTF-8 BOM breaks some consumers; RFC 8259 says not to add one.

##### Safe checks that do not run the code

- Parse without acting on the content, for example `ConvertFrom-Json` or `python -m json.tool`.
- Validate against the schema separately from syntax, and say which check you ran.

### File: `references/lua.md`

#### Lua: version cues, pitfalls and safe checks

These notes are research leads, not verified facts for a given project. Identify the exact version first, open the primary source for anything you rely on, and record what you checked.

##### Identify the version first

- Find the runtime before anything else: PUC Lua 5.1, 5.2, 5.3 or 5.4, LuaJIT (5.1 plus extensions), or an embedded host such as World of Warcraft.
- World of Warcraft embeds a modified Lua 5.1 with its own API, restricted libraries and taint rules. Lua 5.4 parser success says nothing about WoW.

##### Primary sources

Start with the catalog seed for this language, then:

- <https://www.lua.org/manual/5.1/> (and the 5.2, 5.3 and 5.4 manuals at the same path; pick the matching one)
- <https://www.lua.org/manual/5.4/manual.html#8> (incompatibilities with the previous version; each manual has this section)
- <https://luajit.org/extensions.html> (LuaJIT additions and limits)
- <https://warcraft.wiki.gg/wiki/World_of_Warcraft_API> (community WoW API reference; verify against the game build)

##### Pitfalls that change behavior

- 5.1 has `unpack`, `setfenv` and `loadstring`; 5.2+ moved to `table.unpack`, `_ENV` and `load`.
- `goto` and labels exist from 5.2; integers, `//` and native bitwise operators from 5.3; `<const>` and `<close>` from 5.4.
- In 5.3+, `string.format('%d', 1.5)` raises an error; in 5.1 it truncates.
- `#t` on a table with holes can return any border, not the count of elements.
- The implicit `arg` table for varargs is a Lua 5.0 leftover (compatibility only in 5.1, removed in 5.2); use `...` and `select('#', ...)`.
- Globals are shared across all addons in WoW; prefer locals and a single addon table.

##### Safe checks that do not run the code

- The Workbench Lua parser is unavailable in this release; do not report parser validation.
- If the user has a `luac` that matches the target version, `luac -p file.lua` parses without running. A match in version matters more than the result.
- Search for version-specific functions (`unpack`, `setfenv`, `goto`, `//`, `<const>`) to spot code written for a different Lua.

### File: `references/python.md`

#### Python: version cues, pitfalls and safe checks

These notes are research leads, not verified facts for a given project. Identify the exact version first, open the primary source for anything you rely on, and record what you checked.

##### Identify the version first

- Read `requires-python` in `pyproject.toml`, `python_requires` in `setup.cfg`/`setup.py`, `.python-version`, and the CI matrix. On Windows the `py -3.X` launcher may pick a different interpreter than `python`.

##### Primary sources

Start with the catalog seed for this language, then:

- <https://docs.python.org/3/whatsnew/index.html> (changes per version)
- <https://docs.python.org/3/reference/grammar.html> (full grammar for the documented version)
- <https://peps.python.org/> (accepted language changes)
- <https://docs.python.org/3/library/ast.html> (parsing without running code)

##### Pitfalls that change behavior

- Syntax by version: `:=` (3.8), `match` (3.10), `except*` (3.11), new f-string grammar (3.12, PEP 701), `type` statements (3.12).
- Removed modules break imports: `distutils` and `asynchat`/`asyncore`/`imp` are gone in 3.12; `cgi`, `crypt` and other legacy modules in 3.13.
- Text files use the locale encoding unless UTF-8 mode is on (PEP 540, PEP 686); pass `encoding='utf-8'` explicitly.
- `ast.parse(..., feature_version=(3, X))` is best effort and does not reproduce every older grammar exactly.

##### Safe checks that do not run the code

- `ast.parse` parses without executing. `py_compile` and `compileall` write `.pyc` files, so avoid them for read-only checks.
- Run any check with the interpreter version the project targets, not just the one that happens to be installed.

### File: `references/typescript.md`

#### TypeScript: version cues, pitfalls and safe checks

These notes are research leads, not verified facts for a given project. Identify the exact version first, open the primary source for anything you rely on, and record what you checked.

##### Identify the version first

- Read the compiler version (`typescript` in `package.json`) and `tsconfig.json`, including `extends`: `target`, `module`, `moduleResolution`, `strict`, `lib`.
- Find out whether `tsc` emits the JavaScript or another tool does (esbuild, swc, Babel, a bundler); they ignore type errors and some options.

##### Primary sources

Start with the catalog seed for this language, then:

- <https://www.typescriptlang.org/tsconfig> (every compiler option)
- <https://www.typescriptlang.org/docs/handbook/release-notes/overview.html> (changes per version)
- <https://www.typescriptlang.org/docs/handbook/modules/reference.html> (module resolution modes)

##### Pitfalls that change behavior

- Types are erased: nothing is validated at runtime unless code does it.
- `paths` aliases are not rewritten in emitted JavaScript; the runtime or bundler must resolve them.
- `moduleResolution` `node16`/`nodenext` requires file extensions in relative ESM imports; `bundler` does not.
- `isolatedModules` and `verbatimModuleSyntax` change which imports are kept; `enum` and `namespace` produce runtime code.
- `skipLibCheck` hides errors in `.d.ts` files, including the project's own declarations.

##### Safe checks that do not run the code

- `tsc --noEmit -p <tsconfig>` type-checks without writing files and without running project code.
- Use the project's own TypeScript version; results differ between compiler versions.

### File: `references/xml.md`

#### XML: version cues, pitfalls and safe checks

These notes are research leads, not verified facts for a given project. Identify the exact version first, open the primary source for anything you rely on, and record what you checked.

##### Identify the version first

- Separate the layers: XML 1.0 or 1.1 syntax, namespaces, a schema (XSD, RELAX NG or DTD), and the application dialect (MSBuild, `.config`, manifests and so on).

##### Primary sources

Start with the catalog seed for this language, then:

- <https://www.w3.org/TR/xml/> (XML 1.0)
- <https://www.w3.org/TR/xml-names/> (namespaces)
- <https://www.w3.org/TR/xmlschema11-1/> (XSD 1.1; many tools still implement XSD 1.0)
- <https://cheatsheetseries.owasp.org/cheatsheets/XML_External_Entity_Prevention_Cheat_Sheet.html>

##### Pitfalls that change behavior

- Well-formed is not the same as valid against a schema, and neither proves the application accepts it.
- A default namespace (`xmlns="…"`) applies to elements, not attributes, and XPath queries need an explicit prefix mapping for it.
- External entities and DTDs can read files or reach the network (XXE). Keep DTD processing off for untrusted input.
- The encoding declaration must match the actual bytes; a BOM and the declaration should agree.
- PowerShell `[xml]` loads into `XmlDocument`; whitespace is not preserved unless `PreserveWhitespace` is set before loading.

##### Safe checks that do not run the code

- Parse with DTD processing disabled and no network access.
- Validate against the schema only with a local copy of the schema, and report syntax, schema and application checks separately.

### File: `references/yaml.md`

#### YAML: version cues, pitfalls and safe checks

These notes are research leads, not verified facts for a given project. Identify the exact version first, open the primary source for anything you rely on, and record what you checked.

##### Identify the version first

- Find out which loader reads the file and which YAML version it implements. PyYAML follows YAML 1.1; ruamel.yaml and many newer libraries follow 1.2. GitHub Actions, Kubernetes and others have their own schemas.

##### Primary sources

Start with the catalog seed for this language, then:

- <https://yaml.org/spec/1.2.2/> (YAML 1.2)
- <https://yaml.org/type/bool.html> (YAML 1.1 boolean values)
- <https://pyyaml.org/wiki/PyYAMLDocumentation> (`safe_load` versus `load`)

##### Pitfalls that change behavior

- In YAML 1.1, `yes`, `no`, `on`, `off`, `y` and `n` are booleans: country code `NO` becomes `false` and an `on:` key can become `true`. Quote such values.
- Numbers differ too: `010` is octal in 1.1 and decimal in 1.2; `1_000` and `0o10` parse differently between versions.
- Tabs are not allowed for indentation.
- Anchors and aliases can expand exponentially ("billion laughs"); set limits on untrusted input.
- Custom tags such as `!!python/object` can construct objects or run code with unsafe loaders. Use safe loaders only.

##### Safe checks that do not run the code

- Parse with a safe loader (`yaml.safe_load` or equivalent) and do not act on the content.
- Check the application's schema separately; a file can be valid YAML and still be rejected by the tool that reads it.
