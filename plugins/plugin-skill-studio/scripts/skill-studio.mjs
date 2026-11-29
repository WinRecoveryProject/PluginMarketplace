#!/usr/bin/env node

import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { spawnSync } from "node:child_process";
import { pathToFileURL, fileURLToPath } from "node:url";

const ignoredDirectories = new Set([".git", "node_modules", ".plugin-eval"]);

function toPosix(value) {
  return value.split(path.sep).join("/");
}

function filesBelow(root) {
  const result = [];
  function visit(current) {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      if (entry.isDirectory() && ignoredDirectories.has(entry.name)) continue;
      const full = path.join(current, entry.name);
      if (entry.isSymbolicLink()) throw new Error(`Symbolic links are not accepted in skill sources: ${full}`);
      if (entry.isDirectory()) visit(full);
      else if (entry.isFile()) result.push(full);
    }
  }
  visit(root);
  return result.sort();
}

function parseFrontmatter(text) {
  const match = text.match(/^---\s*\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return { error: "SKILL.md is missing YAML frontmatter." };
  const value = (key) => match[1].match(new RegExp(`^${key}:\\s*(.+)$`, "m"))?.[1]?.trim()?.replace(/^['\"]|['\"]$/g, "");
  return { name: value("name"), description: value("description"), metadata: match[1] };
}

function diagnostic(severity, code, message, file = null) {
  return { severity, code, message, file };
}

export function validateSkill(input) {
  const supplied = path.resolve(input);
  const skillFile = path.basename(supplied).toLowerCase() === "skill.md" ? supplied : path.join(supplied, "SKILL.md");
  const skillRoot = path.dirname(skillFile);
  const findings = [];
  if (!fs.existsSync(skillFile)) {
    findings.push(diagnostic("error", "skill.missing", "SKILL.md does not exist.", skillFile));
    return { kind: "skill", skillRoot, identity: null, valid: false, counts: { errors: 1, warnings: 0 }, findings };
  }
  const text = fs.readFileSync(skillFile, "utf8");
  const frontmatter = parseFrontmatter(text);
  if (frontmatter.error) findings.push(diagnostic("error", "skill.frontmatter", frontmatter.error, skillFile));
  if (!frontmatter.name) findings.push(diagnostic("error", "skill.name", "Frontmatter name is required.", skillFile));
  else {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(frontmatter.name)) findings.push(diagnostic("error", "skill.name-format", "Skill name must be lowercase kebab-case.", skillFile));
    if (frontmatter.name !== path.basename(skillRoot)) findings.push(diagnostic("error", "skill.directory-name", "Skill name must match its directory name.", skillFile));
    if (frontmatter.name.length > 64) findings.push(diagnostic("error", "skill.name-length", "Skill name must be 64 characters or fewer.", skillFile));
  }
  if (!frontmatter.description) findings.push(diagnostic("error", "skill.description", "Frontmatter description is required.", skillFile));
  else if (frontmatter.description.length > 1024) findings.push(diagnostic("warning", "skill.description-length", "Skill description is unusually long and may make discovery expensive.", skillFile));
  const lineCount = text.split(/\r?\n/).length;
  if (lineCount > 500) findings.push(diagnostic("warning", "skill.entrypoint-size", "SKILL.md exceeds 500 lines; consider progressive disclosure.", skillFile));
  const linkPattern = /\]\((?!https?:\/\/|mailto:|#)([^)]+)\)/g;
  for (const match of text.matchAll(linkPattern)) {
    const clean = match[1].split("#")[0].replace(/^<|>$/g, "");
    if (!clean) continue;
    const linked = path.resolve(skillRoot, clean);
    if (!fs.existsSync(linked)) findings.push(diagnostic("error", "skill.broken-link", `Relative reference does not exist: ${match[1]}`, skillFile));
  }
  const count = (severity) => findings.filter((item) => item.severity === severity).length;
  return {
    kind: "skill",
    skillRoot,
    identity: { name: frontmatter.name ?? null, description: frontmatter.description ?? null },
    valid: count("error") === 0,
    counts: { errors: count("error"), warnings: count("warning") },
    metrics: { lineCount, estimatedTokens: Math.ceil(text.length / 4), fileCount: filesBelow(skillRoot).length },
    findings
  };
}

export function evaluateSkill(input) {
  const report = validateSkill(input);
  const penalty = report.counts.errors * 20 + report.counts.warnings * 5;
  const score = Math.max(0, 100 - penalty);
  const grade = score >= 93 ? "A" : score >= 85 ? "B" : score >= 70 ? "C" : score >= 55 ? "D" : "F";
  return {
    ...report,
    score,
    grade,
    riskLevel: report.counts.errors > 0 || score < 70 ? "high" : report.counts.warnings > 0 ? "medium" : "low",
    scoreMeaning: "Static skill readiness only; real task success, host selection and live token usage remain unverified.",
    fixFirst: report.findings.filter((item) => item.severity === "error").slice(0, 5)
  };
}

export function inventorySkills(rootInput) {
  const root = path.resolve(rootInput);
  if (!fs.existsSync(root)) throw new Error(`Source root does not exist: ${root}`);
  const records = [];
  for (const file of filesBelow(root)) {
    if (path.basename(file).toLowerCase() !== "skill.md") continue;
    const report = validateSkill(file);
    records.push({
      path: toPosix(path.relative(root, file)),
      skillRoot: toPosix(path.relative(root, report.skillRoot)) || ".",
      name: report.identity?.name ?? null,
      description: report.identity?.description ?? null,
      valid: report.valid,
      counts: report.counts,
      metrics: report.metrics
    });
  }
  return { root, count: records.length, records: records.sort((a, b) => a.path.localeCompare(b.path)) };
}

function yamlString(value) {
  return JSON.stringify(String(value));
}

export function scaffoldSkill(parentInput, options) {
  const name = options.name;
  const description = options.description;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name ?? "")) throw new Error("--name must be lowercase kebab-case.");
  if (name.length > 64) throw new Error("--name must be 64 characters or fewer.");
  if (!description) throw new Error("--description is required.");
  const target = path.join(path.resolve(parentInput), name);
  if (fs.existsSync(target)) throw new Error(`Refusing to overwrite existing target: ${target}`);
  fs.mkdirSync(path.join(target, "agents"), { recursive: true });
  const title = name.split("-").map((part) => part[0].toUpperCase() + part.slice(1)).join(" ");
  fs.writeFileSync(path.join(target, "SKILL.md"), `---\nname: ${name}\ndescription: ${yamlString(description)}\n---\n\n# ${title}\n\nState the outcome, non-obvious constraints and the smallest useful workflow here.\n`);
  const policy = options["explicit-only"] === "true" ? "\npolicy:\n  allow_implicit_invocation: false" : "";
  fs.writeFileSync(path.join(target, "agents", "openai.yaml"), `interface:\n  display_name: ${yamlString(title)}\n  short_description: ${yamlString(description.slice(0, 80))}\n  default_prompt: ${yamlString(`Use $${name} to help with this task.`)}${policy}\n`);
  const validation = validateSkill(target);
  if (!validation.valid) throw new Error(`Generated skill failed validation: ${JSON.stringify(validation.findings)}`);
  return { created: target, overwritten: false, validation };
}

function sha256(file) {
  return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
}

function manifestBelow(root) {
  return filesBelow(root).map((file) => {
    const stat = fs.statSync(file);
    return { path: toPosix(path.relative(root, file)), bytes: stat.size, sha256: sha256(file) };
  });
}

function digestManifest(files) {
  const digest = crypto.createHash("sha256");
  for (const file of files) digest.update(file.path).update("\0").update(String(file.bytes)).update("\0").update(file.sha256).update("\0");
  return digest.digest("hex");
}

function copyRegularFileNoFollow(sourceFile, targetFile) {
  let source;
  try {
    source = fs.openSync(sourceFile, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0));
  } catch (error) {
    if (error.code === "ELOOP") throw new Error(`Symbolic links are not accepted in skill sources: ${sourceFile}`);
    throw error;
  }
  try {
    const before = fs.fstatSync(source, { bigint: true });
    if (!before.isFile()) throw new Error(`Only regular files are accepted in skill sources: ${sourceFile}`);
    const expectedBytes = Number(before.size);
    if (!Number.isSafeInteger(expectedBytes)) throw new Error(`Skill source file is too large to snapshot safely: ${sourceFile}`);
    const target = fs.openSync(targetFile, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL, 0o600);
    const digest = crypto.createHash("sha256");
    const buffer = Buffer.allocUnsafe(64 * 1024);
    let copiedBytes = 0;
    try {
      while (copiedBytes < expectedBytes) {
        const bytesRead = fs.readSync(source, buffer, 0, Math.min(buffer.length, expectedBytes - copiedBytes), copiedBytes);
        if (bytesRead === 0) throw new Error(`Skill source changed while being snapshotted: ${sourceFile}`);
        let written = 0;
        while (written < bytesRead) {
          const bytesWritten = fs.writeSync(target, buffer, written, bytesRead - written);
          if (bytesWritten === 0) throw new Error(`Could not complete private skill snapshot: ${sourceFile}`);
          written += bytesWritten;
        }
        digest.update(buffer.subarray(0, bytesRead));
        copiedBytes += bytesRead;
      }
    } finally {
      fs.closeSync(target);
    }
    const after = fs.fstatSync(source, { bigint: true });
    const current = fs.lstatSync(sourceFile, { bigint: true });
    if (before.size !== after.size || before.mtimeNs !== after.mtimeNs || before.ctimeNs !== after.ctimeNs ||
        current.isSymbolicLink() || current.dev !== after.dev || current.ino !== after.ino) {
      throw new Error(`Skill source changed while being snapshotted: ${sourceFile}`);
    }
    return { bytes: copiedBytes, sha256: digest.digest("hex"), mode: Number(before.mode & 0o777n) };
  } finally {
    fs.closeSync(source);
  }
}

function snapshotDirectory(sourceRoot, targetRoot, records, relativeRoot = "") {
  const before = fs.lstatSync(sourceRoot, { bigint: true });
  if (before.isSymbolicLink() || !before.isDirectory()) throw new Error(`Skill source is not a regular directory: ${sourceRoot}`);
  const entries = fs.readdirSync(sourceRoot, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.isDirectory() && ignoredDirectories.has(entry.name)) continue;
    const source = path.join(sourceRoot, entry.name);
    const relative = relativeRoot ? `${relativeRoot}/${entry.name}` : entry.name;
    const target = path.join(targetRoot, entry.name);
    const stat = fs.lstatSync(source, { bigint: true });
    if (stat.isSymbolicLink()) throw new Error(`Symbolic links are not accepted in skill sources: ${source}`);
    if (stat.isDirectory()) {
      fs.mkdirSync(target, { mode: 0o700 });
      snapshotDirectory(source, target, records, relative);
    } else if (stat.isFile()) {
      records.push({ path: toPosix(relative), ...copyRegularFileNoFollow(source, target) });
    } else {
      throw new Error(`Special files are not accepted in skill sources: ${source}`);
    }
  }
  const after = fs.lstatSync(sourceRoot, { bigint: true });
  if (after.isSymbolicLink() || after.dev !== before.dev || after.ino !== before.ino ||
      after.mtimeNs !== before.mtimeNs || after.ctimeNs !== before.ctimeNs) {
    throw new Error(`Skill source directory changed while being snapshotted: ${sourceRoot}`);
  }
}

function makeTreeReadOnly(root) {
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const file = path.join(root, entry.name);
    if (entry.isDirectory()) makeTreeReadOnly(file);
    else fs.chmodSync(file, 0o400);
  }
  fs.chmodSync(root, 0o500);
}

function removePrivateTree(root) {
  if (!fs.existsSync(root)) return;
  function makeWritable(file) {
    const stat = fs.lstatSync(file);
    if (!stat.isDirectory()) {
      if (stat.isFile()) fs.chmodSync(file, 0o600);
      return;
    }
    fs.chmodSync(file, 0o700);
    for (const entry of fs.readdirSync(file)) makeWritable(path.join(file, entry));
  }
  try { makeWritable(root); }
  finally { fs.rmSync(root, { recursive: true, force: true }); }
}

function snapshotSource(sourceRoot) {
  const supplied = path.resolve(sourceRoot);
  const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), "zilvereyes-skill-stage-"));
  fs.chmodSync(temporaryRoot, 0o700);
  try {
    const snapshotRoot = path.join(temporaryRoot, path.basename(supplied));
    fs.mkdirSync(snapshotRoot, { mode: 0o700 });
    const records = [];
    snapshotDirectory(supplied, snapshotRoot, records);
    records.sort((a, b) => a.path === b.path ? 0 : a.path < b.path ? -1 : 1);
    const files = records.map(({ mode, ...file }) => file);
    const reviewedTreeSha256 = digestManifest(files);
    makeTreeReadOnly(snapshotRoot);
    if (digestManifest(manifestBelow(snapshotRoot)) !== reviewedTreeSha256) throw new Error("Private skill snapshot changed before risk review; installation is blocked.");
    return {
      sourceRoot: snapshotRoot,
      files,
      modes: new Map(records.map((file) => [file.path, file.mode])),
      reviewedTreeSha256,
      cleanup: () => removePrivateTree(temporaryRoot)
    };
  } catch (error) {
    removePrivateTree(temporaryRoot);
    throw error;
  }
}

function parseGitHubUrl(value) {
  const url = new URL(value);
  if (url.hostname.toLowerCase() !== "github.com") throw new Error("Only github.com URLs are supported for remote skill sources.");
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length < 2) throw new Error("GitHub URL must include owner and repository.");
  const owner = parts[0];
  const repository = parts[1].replace(/\.git$/i, "");
  let ref = "main";
  let subpath = "";
  if (parts[2] === "tree") {
    ref = parts[3] ?? "main";
    subpath = parts.slice(4).join("/");
  }
  return { owner, repository, ref, subpath, cloneUrl: `https://github.com/${owner}/${repository}.git` };
}

function materializeSource(sourceInput) {
  if (!/^https?:\/\//i.test(sourceInput)) return { sourceRoot: path.resolve(sourceInput), cleanup: null, provenance: { kind: "local", source: path.resolve(sourceInput) } };
  const github = parseGitHubUrl(sourceInput);
  const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), "zilvereyes-skill-source-"));
  const checkout = path.join(temporaryRoot, "checkout");
  const result = spawnSync("git", ["clone", "--depth", "1", "--branch", github.ref, "--", github.cloneUrl, checkout], { encoding: "utf8", windowsHide: true });
  if (result.status !== 0) {
    fs.rmSync(temporaryRoot, { recursive: true, force: true });
    throw new Error(`Git clone failed: ${(result.stderr || result.stdout).trim()}`);
  }
  const sourceRoot = github.subpath ? path.resolve(checkout, github.subpath) : checkout;
  if (!sourceRoot.startsWith(`${path.resolve(checkout)}${path.sep}`) && sourceRoot !== path.resolve(checkout)) {
    fs.rmSync(temporaryRoot, { recursive: true, force: true });
    throw new Error("GitHub subpath escapes the checkout root.");
  }
  return {
    sourceRoot,
    cleanup: () => fs.rmSync(temporaryRoot, { recursive: true, force: true }),
    provenance: { kind: "github", source: sourceInput, repository: `${github.owner}/${github.repository}`, ref: github.ref, subpath: github.subpath }
  };
}

export function installSkill(sourceInput, options = {}) {
  const materialized = materializeSource(sourceInput);
  let snapshot;
  try {
    if (!fs.existsSync(materialized.sourceRoot)) throw new Error(`Skill source does not exist: ${materialized.sourceRoot}`);
    snapshot = snapshotSource(materialized.sourceRoot);
    const stagedValidation = validateSkill(snapshot.sourceRoot);
    if (!stagedValidation.valid) throw new Error(`Skill source failed validation: ${JSON.stringify(stagedValidation.findings)}`);
    const validation = { ...stagedValidation, skillRoot: path.resolve(materialized.sourceRoot) };
    const scanArgs = [fileURLToPath(new URL("./studio.mjs", import.meta.url)), "risk-scan", snapshot.sourceRoot];
    if (options.suppressions) scanArgs.push("--suppressions", path.resolve(options.suppressions));
    const scan = spawnSync(process.execPath, scanArgs, { encoding: "utf8", windowsHide: true, timeout: 30000, maxBuffer: 8 * 1024 * 1024 });
    let scannedRiskReview;
    try { scannedRiskReview = JSON.parse(scan.stdout); }
    catch { throw new Error("Pre-install risk scan could not complete reliably: " + (scan.error?.message || scan.stderr || "invalid scanner response")); }
    if (scan.error || ![0, 1].includes(scan.status) || scannedRiskReview.complete === false) throw new Error("Pre-install risk scan is incomplete; installation is blocked.");
    if (digestManifest(manifestBelow(snapshot.sourceRoot)) !== snapshot.reviewedTreeSha256) throw new Error("Private skill snapshot changed after risk review; installation is blocked.");
    const riskReview = { ...scannedRiskReview, target: path.resolve(materialized.sourceRoot), reviewedTreeSha256: snapshot.reviewedTreeSha256 };
    const skillName = options.name ?? validation.identity.name;
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(skillName ?? "")) throw new Error("Installed skill name must be lowercase kebab-case.");
    const defaultHome = process.env.CODEX_HOME || path.join(process.env.USERPROFILE || os.homedir(), ".codex");
    const destinationRoot = path.resolve(options.dest ?? path.join(defaultHome, "skills"));
    const target = path.join(destinationRoot, skillName);
    const files = snapshot.files;
    const plan = { source: materialized.provenance, target, skillName, reviewedTreeSha256: snapshot.reviewedTreeSha256, fileCount: files.length, totalBytes: files.reduce((sum, file) => sum + file.bytes, 0), files };
    if (options["dry-run"] === "true") return { mode: "dry-run", written: false, plan, validation, riskReview };
    if (scan.status !== 0) throw new Error("Installation blocked by active risk findings; review exact evidence and supply only justified fingerprint/rule-version suppressions.");
    if (fs.existsSync(target)) throw new Error(`Refusing to overwrite existing skill: ${target}`);
    const installerVersion = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
    if (typeof installerVersion !== "string" || !installerVersion.trim()) throw new Error("Installer package version is missing; installation is blocked.");
    fs.mkdirSync(destinationRoot, { recursive: true });
    const staging = path.join(destinationRoot, `.zilvereyes-staging-${crypto.randomUUID()}`);
    const receipt = {
      schemaVersion: 1,
      installedAt: new Date().toISOString(),
      installer: "plugin-skill-studio",
      installerVersion,
      source: materialized.provenance,
      target,
      reviewedTreeSha256: snapshot.reviewedTreeSha256,
      files,
      riskReview: { complete: true, exitCode: 0, reviewedTreeSha256: snapshot.reviewedTreeSha256, safetyCertification: false }
    };
    try {
      fs.mkdirSync(staging, { recursive: false });
      for (const item of files) {
        const sourceFile = path.join(snapshot.sourceRoot, item.path.split("/").join(path.sep));
        const targetFile = path.join(staging, item.path.split("/").join(path.sep));
        fs.mkdirSync(path.dirname(targetFile), { recursive: true });
        const copied = copyRegularFileNoFollow(sourceFile, targetFile);
        if (copied.bytes !== item.bytes || copied.sha256 !== item.sha256) throw new Error(`Post-copy hash mismatch: ${targetFile}`);
      }
      if (digestManifest(manifestBelow(staging)) !== snapshot.reviewedTreeSha256) throw new Error("Installed staging tree does not match the reviewed skill snapshot.");
      for (const item of files) fs.chmodSync(path.join(staging, item.path.split("/").join(path.sep)), snapshot.modes.get(item.path));
      fs.writeFileSync(path.join(staging, ".zilvereyes-install-receipt.json"), `${JSON.stringify(receipt, null, 2)}\n`, { flag: "wx" });
      fs.renameSync(staging, target);
    } catch (error) {
      if (fs.existsSync(staging)) fs.rmSync(staging, { recursive: true, force: true });
      throw error;
    }
    return { mode: "install", written: true, plan, receipt, validation: validateSkill(target) };
  } finally {
    if (snapshot) snapshot.cleanup();
    if (materialized.cleanup) materialized.cleanup();
  }
}

function parseOptions(args) {
  const options = {};
  for (let index = 0; index < args.length; index += 1) {
    if (args[index].startsWith("--")) {
      const key = args[index].slice(2);
      const next = args[index + 1];
      if (!next || next.startsWith("--")) options[key] = "true";
      else { options[key] = next; index += 1; }
    }
  }
  return options;
}

function print(value) {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}

export function main(argv = process.argv.slice(2)) {
  const [command, target = ".", ...rest] = argv;
  const options = parseOptions(rest);
  if (command === "inventory") return print(inventorySkills(target));
  if (command === "validate") return print(validateSkill(target));
  if (command === "evaluate") return print(evaluateSkill(target));
  if (command === "scaffold") return print(scaffoldSkill(target, options));
  if (command === "install") return print(installSkill(target, options));
  throw new Error("Usage: skill-studio <inventory|validate|evaluate|scaffold|install> <path-or-url> [options]");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try { main(); }
  catch (error) { process.stderr.write(`${error.message}\n`); process.exitCode = 1; }
}
