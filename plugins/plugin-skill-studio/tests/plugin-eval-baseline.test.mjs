import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import { loadBudgetBaseline } from "../src/eval/plugin-eval/core/baseline.js";
import { explainBudget } from "../src/eval/plugin-eval/core/analyze.js";

const execFileAsync = promisify(execFile);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fixture = path.join(root, "fixtures", "plugin-eval", "minimal-skill");

// A fake home whose Codex caches hold one skill and one plugin sample.
async function fakeHome() {
  const home = await fs.mkdtemp(path.join(os.tmpdir(), "plugin-eval-home-"));
  const skill = path.join(home, ".codex", "skills", "sample");
  await fs.mkdir(skill, { recursive: true });
  await fs.writeFile(path.join(skill, "SKILL.md"), "---\nname: sample\ndescription: Use when sampling the baseline.\n---\n\n# Sample\n\nBody text.\n");
  const plugin = path.join(home, ".codex", "plugins", "cache", "openai-curated", "sample-plugin");
  await fs.mkdir(path.join(plugin, ".codex-plugin"), { recursive: true });
  await fs.writeFile(path.join(plugin, ".codex-plugin", "plugin.json"), JSON.stringify({ name: "sample-plugin", version: "1.0.0", description: "Sample plugin." }));
  return home;
}

test("the budget baseline does not scan local Codex caches by default", async () => {
  const home = await fakeHome();
  try {
    const baseline = await loadBudgetBaseline({ home });
    assert.equal(baseline.evidence.source, "built-in");
    assert.equal(baseline.evidence.skillSamples, 0);
    assert.equal(baseline.evidence.pluginSamples, 0);
    assert.deepEqual(baseline.evidence.sourceRoots, []);
  } finally {
    await fs.rm(home, { recursive: true, force: true });
  }
});

test("local Codex caches are scanned only when requested", async () => {
  const home = await fakeHome();
  try {
    const baseline = await loadBudgetBaseline({ home, localCaches: true });
    assert.equal(baseline.evidence.source, "local-codex-caches");
    assert.equal(baseline.evidence.skillSamples, 1);
    assert.equal(baseline.evidence.pluginSamples, 1);
    assert.equal(baseline.evidence.sourceRoots.length, 3);
  } finally {
    await fs.rm(home, { recursive: true, force: true });
  }
});

test("PLUGIN_EVAL_LOCAL_BASELINE=1 opts in without a flag", async () => {
  const home = await fakeHome();
  const previous = process.env.PLUGIN_EVAL_LOCAL_BASELINE;
  process.env.PLUGIN_EVAL_LOCAL_BASELINE = "1";
  try {
    assert.equal((await loadBudgetBaseline({ home })).evidence.source, "local-codex-caches");
  } finally {
    if (previous === undefined) delete process.env.PLUGIN_EVAL_LOCAL_BASELINE;
    else process.env.PLUGIN_EVAL_LOCAL_BASELINE = previous;
    await fs.rm(home, { recursive: true, force: true });
  }
});

test("explainBudget reports which baseline it used", async () => {
  const home = await fakeHome();
  try {
    assert.equal((await explainBudget(fixture, { baselineHome: home })).baselineEvidence.source, "built-in");
    assert.equal((await explainBudget(fixture, { baselineHome: home, localBaseline: true })).baselineEvidence.skillSamples, 1);
  } finally {
    await fs.rm(home, { recursive: true, force: true });
  }
});

test("the CLI scans local caches only with --local-baseline", async () => {
  const home = await fakeHome();
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  delete env.PLUGIN_EVAL_LOCAL_BASELINE;
  const cli = path.join(root, "scripts", "plugin-eval.js");
  try {
    const plain = JSON.parse((await execFileAsync(process.execPath, [cli, "explain-budget", fixture, "--format", "json"], { env })).stdout);
    assert.equal(plain.baselineEvidence.source, "built-in");
    const local = JSON.parse((await execFileAsync(process.execPath, [cli, "explain-budget", fixture, "--format", "json", "--local-baseline"], { env })).stdout);
    assert.equal(local.baselineEvidence.source, "local-codex-caches");
    assert.equal(local.baselineEvidence.skillSamples, 1);
  } finally {
    await fs.rm(home, { recursive: true, force: true });
  }
});
