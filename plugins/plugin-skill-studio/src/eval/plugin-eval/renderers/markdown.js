import {
  applyEvaluationPresentation,
  createBenchmarkRunNextAction,
  createBenchmarkTemplateNextAction,
  createBudgetNextAction,
  createComparisonNextAction,
  createEvaluationNextAction,
  createMeasurementPlanNextAction,
  createWorkflowGuideNextAction,
} from "../core/presentation.js";
import { enrichSummary } from "../core/scoring.js";
import {
  escapeMarkdownHeading,
  escapeMarkdownHtmlText,
  escapeMarkdownText,
  renderMarkdownCodeSpan,
  renderMarkdownFence,
} from "../../../markdown.mjs";

const md = escapeMarkdownText;

function detailsBlock(summary, body) {
  const content = Array.isArray(body) ? body.join("\n") : body;
  if (!content || content.trim().length === 0) {
    return "";
  }

  return [`<details>`, `<summary>${escapeMarkdownHtmlText(summary)}</summary>`, "", content, `</details>`].join("\n");
}

function section(title, lines) {
  return [`## ${escapeMarkdownHeading(title)}`, ...lines].join("\n");
}

function renderNextAction(nextAction) {
  if (!nextAction) {
    return ["- No recommended next step."];
  }

  return [
    `- ${md(nextAction.label)}`,
    `- Why: ${md(nextAction.why)}`,
    ...(nextAction.chatPrompt ? [`- Chat request: "${md(nextAction.chatPrompt)}"`] : []),
    ...(nextAction.command ? [`- Local command: ${renderMarkdownCodeSpan(nextAction.command)}`] : []),
  ];
}

function renderBudgets(budgets) {
  const lines = [
    `- trigger_cost_tokens: ${md(budgets.trigger_cost_tokens.value)} (${md(budgets.trigger_cost_tokens.band)})`,
    `- invoke_cost_tokens: ${md(budgets.invoke_cost_tokens.value)} (${md(budgets.invoke_cost_tokens.band)})`,
    `- deferred_cost_tokens: ${md(budgets.deferred_cost_tokens.value)} (${md(budgets.deferred_cost_tokens.band)})`,
  ];

  if (budgets.explicit_only_invoke_cost_tokens) {
    lines.push(
      `- explicit_only_invoke_cost_tokens: ${md(budgets.explicit_only_invoke_cost_tokens.value)} (${md(budgets.explicit_only_invoke_cost_tokens.band)}, unscored)`,
    );
  }

  lines.push(`- total_tokens: ${md(budgets.total_tokens.value)} (${md(budgets.total_tokens.band)})`);

  if (budgets.invocation_policy?.explicit_only_skill_count > 0) {
    lines.push(
      `- invocation_policy: ${md(budgets.invocation_policy.implicit_skill_count)} implicit skill(s), ${md(budgets.invocation_policy.explicit_only_skill_count)} explicit-only skill(s)`,
    );
  }

  return lines.join("\n");
}

function renderObservedUsage(observedUsage) {
  if (!observedUsage) {
    return "- No observed usage supplied.";
  }

  const comparison = observedUsage.estimateComparison;
  return [
    `- samples: ${md(observedUsage.sampleCount)}`,
    `- observed_input_tokens_avg: ${md(observedUsage.inputTokens.average)}`,
    `- observed_output_tokens_avg: ${md(observedUsage.outputTokens.average)}`,
    `- observed_total_tokens_avg: ${md(observedUsage.totalTokens.average)}`,
    ...(observedUsage.cachedTokens.total > 0
      ? [`- observed_cached_tokens_avg: ${md(observedUsage.cachedTokens.average)}`]
      : []),
    ...(comparison
      ? [
          `- estimated_active_tokens: ${md(comparison.estimatedActiveTokens)}`,
          `- estimate_vs_observed_input_delta: ${md(comparison.deltaTokens)}`,
          `- estimate_vs_observed_input_ratio: ${md(comparison.deltaRatio)} (${md(comparison.band)})`,
        ]
      : []),
  ].join("\n");
}

function renderFindingList(findings, emptyLabel) {
  if (!findings || findings.length === 0) {
    return [`- ${md(emptyLabel)}`];
  }

  return findings.map((finding) => {
    const parts = [`- [${md(finding.status)}/${md(finding.severity)}] ${md(finding.message)}`];
    if (finding.why) {
      parts.push(`Why: ${md(finding.why)}`);
    }
    if (finding.remediation?.length > 0) {
      parts.push(`Fix: ${md(finding.remediation.join(" "))}`);
    }
    return parts.join(" ");
  });
}

function renderChecks(checks) {
  if (checks.length === 0) {
    return "No checks recorded.";
  }

  return checks
    .map((check) => {
      const parts = [`- [${md(check.status.toUpperCase())}] ${md(check.id)}: ${md(check.message)}`];
      if (check.why) {
        parts.push(`Why: ${md(check.why)}`);
      }
      if (check.evidence?.length > 0) {
        parts.push(`Evidence: ${md(check.evidence.join(" "))}`);
      }
      if (check.remediation?.length > 0) {
        parts.push(`Remediation: ${md(check.remediation.join(" "))}`);
      }
      return parts.join(" ");
    })
    .join("\n");
}

function renderMetrics(metrics) {
  if (metrics.length === 0) {
    return "No metrics recorded.";
  }

  return metrics
    .map((metric) => `- ${md(metric.id)}: ${md(metric.value)} ${md(metric.unit)} (${md(metric.band)})`)
    .join("\n");
}

function renderDeductions(summary) {
  if (!summary.deductions || summary.deductions.length === 0) {
    return "No deductions were applied.";
  }

  return summary.deductions
    .map(
      (entry) =>
        `- -${md(entry.penalty)} points: ${md(entry.id)} [${md(entry.status)}/${md(entry.severity)}] ${md(entry.message)}`,
    )
    .join("\n");
}

function renderCategoryDeductions(summary) {
  if (!summary.categoryDeductions || summary.categoryDeductions.length === 0) {
    return "No category deductions recorded.";
  }

  return summary.categoryDeductions
    .map(
      (entry) =>
        `- ${md(entry.category)}: -${md(entry.totalPenalty)} points across ${md(entry.checks)} check${entry.checks === 1 ? "" : "s"}`,
    )
    .join("\n");
}

function renderWorkflowGuide(guide) {
  if (!guide) {
    return "No chat workflow guidance available.";
  }

  const startHere = guide.startHere || guide.recommendedWorkflow;
  return [
    md(guide.beginnerSummary),
    "",
    `Start with this chat request: "${md(startHere.chatPrompt)}"`,
    `Why this path: ${md(startHere.routingExplanation || startHere.summary)}`,
    `Quick local entrypoint: ${md(startHere.startCommand)}`,
    `Plugin Eval will run first: ${md(startHere.firstCommand)}`,
    "",
    "Other chat requests you can use:",
    ...guide.entrypoints.map((entry) =>
      `- ${md(entry.label)}: say "${md(entry.chatPrompt)}" -> ${md(entry.firstCommand)}`,
    ),
  ].join("\n");
}

function renderMeasurementPlan(plan) {
  if (!plan) {
    return "No measurement plan available.";
  }

  return [
    md(plan.summary),
    "",
    ...plan.toolsets.map(
      (toolset) =>
        `- ${md(toolset.label)} [${md(toolset.priority)}] ${md(toolset.goal)} Signals: ${md(toolset.signals.join(", "))}. Evidence: ${md(toolset.evidenceSources.join(", "))}.`,
    ),
  ].join("\n");
}

function ensureEvaluationPayload(payload) {
  const nextPayload = {
    ...payload,
    summary: enrichSummary(payload, payload.summary || {}),
  };

  if (!nextPayload.nextAction) {
    nextPayload.nextAction = createEvaluationNextAction(nextPayload);
  }

  return applyEvaluationPresentation(nextPayload);
}

function ensureMeasurementPlanPayload(payload) {
  return {
    ...payload,
    nextAction: payload.nextAction || createMeasurementPlanNextAction(payload),
  };
}

function ensureBudgetPayload(payload) {
  return {
    ...payload,
    nextAction: payload.nextAction || createBudgetNextAction(payload),
  };
}

function ensureWorkflowPayload(payload) {
  return {
    ...payload,
    nextAction: payload.nextAction || createWorkflowGuideNextAction(payload),
  };
}

function ensureBenchmarkTemplatePayload(payload) {
  return {
    ...payload,
    nextAction: payload.nextAction || createBenchmarkTemplateNextAction(payload),
  };
}

function ensureBenchmarkRunPayload(payload) {
  return {
    ...payload,
    nextAction: payload.nextAction || createBenchmarkRunNextAction(payload),
  };
}

function ensureComparisonPayload(payload) {
  return {
    ...payload,
    nextAction: payload.nextAction || createComparisonNextAction(payload),
  };
}

function renderEvaluation(payload) {
  const result = ensureEvaluationPayload(payload);

  return [
    `# Plugin Eval Report: ${escapeMarkdownHeading(result.target.name)}`,
    "",
    section("At a Glance", [
      `- Score: ${md(result.summary.score)}/100`,
      `- Grade: ${md(result.summary.grade)}`,
      `- Risk: ${md(result.summary.riskLevel)}`,
      `- Checks: ${md(result.summary.checkCounts.fail)} fail, ${md(result.summary.checkCounts.warn)} warn, ${md(result.summary.checkCounts.info)} info`,
      `- Active budget: ${md(result.budgets.trigger_cost_tokens.value + result.budgets.invoke_cost_tokens.value)} tokens (${md(result.budgets.invoke_cost_tokens.band)})`,
      `- Observed usage: ${result.observedUsage?.sampleCount ? `${md(result.observedUsage.sampleCount)} sample${result.observedUsage.sampleCount === 1 ? "" : "s"}` : "not supplied"}`,
    ]),
    "",
    section("Why It Matters", result.summary.whyBullets.map((item) => `- ${md(item)}`)),
    "",
    section("Fix First", renderFindingList(result.summary.fixFirst, "No urgent fixes were identified.")),
    "",
    section("Recommended Next Step", renderNextAction(result.nextAction)),
    "",
    section("Details", [
      detailsBlock("Watch next", renderFindingList(result.summary.watchNext, "No secondary findings queued.")),
      detailsBlock(
        "Improvement brief",
        [
          `- ${md(result.improvementBrief?.summary || "No improvement brief available.")}`,
          ...(result.improvementBrief?.goals?.length > 0
            ? result.improvementBrief.goals.map((item) => `- Goal: ${md(item)}`)
            : []),
          ...(result.improvementBrief?.measurementGoals?.length > 0
            ? result.improvementBrief.measurementGoals.map((item) => `- Measure: ${md(item)}`)
            : []),
          ...(result.improvementBrief?.suggestedPrompt
            ? [`- Suggested prompt: ${md(result.improvementBrief.suggestedPrompt)}`]
            : []),
        ].join("\n"),
      ),
      detailsBlock(
        "Budgets and observed usage",
        [renderBudgets(result.budgets), "", renderObservedUsage(result.observedUsage)].join("\n"),
      ),
      detailsBlock("Measurement plan", renderMeasurementPlan(result.measurementPlan)),
      detailsBlock("Use From Codex Chat", renderWorkflowGuide(result.workflowGuide)),
      detailsBlock("Checks", renderChecks(result.checks)),
      detailsBlock("Metrics", renderMetrics(result.metrics)),
      detailsBlock("Score details", [
        `- Starting score: ${md(result.summary.scoreBreakdown.startingScore)}`,
        `- Total deductions: -${md(result.summary.scoreBreakdown.totalDeductions)}`,
        `- Final score: ${md(result.summary.scoreBreakdown.finalScore)}`,
        ...(result.summary.riskReasons?.length > 0
          ? result.summary.riskReasons.map((item) => `- Risk: ${md(item)}`)
          : []),
        "",
        renderDeductions(result.summary),
        "",
        renderCategoryDeductions(result.summary),
      ].join("\n")),
    ].filter(Boolean)),
  ].join("\n");
}

function renderWorkflowGuidePayload(payload) {
  const guide = ensureWorkflowPayload(payload);

  return [
    `# Plugin Eval Start Here: ${escapeMarkdownHeading(guide.target.name)}`,
    "",
    section("At a Glance", [
      `- Recommended path: ${md(guide.startHere.label)}`,
      `- Benchmark config present: ${guide.workflowStatus.hasBenchmarkConfig ? "yes" : "no"}`,
      `- Usage log present: ${guide.workflowStatus.hasUsageLog ? "yes" : "no"}`,
      `- Quick local entrypoint: ${renderMarkdownCodeSpan(guide.startHere.startCommand)}`,
      `- First local command: ${renderMarkdownCodeSpan(guide.startHere.firstCommand)}`,
    ]),
    "",
    section("Why It Matters", [
      `- ${md(guide.beginnerSummary)}`,
      `- ${md(guide.startHere.routingExplanation)}`,
    ]),
    "",
    section("Fix First", ["- Start with the recommended path before branching into secondary workflows."]),
    "",
    section("Recommended Next Step", renderNextAction(guide.nextAction)),
    "",
    section("Details", [
      detailsBlock(
        "Full local sequence",
        guide.startHere.commands.map((command) => `- ${md(command)}`).join("\n"),
      ),
      detailsBlock(
        "Other chat requests",
        guide.entrypoints
          .map((entry) => `- ${md(entry.label)}: "${md(entry.chatPrompt)}" -> ${md(entry.firstCommand)}`)
          .join("\n"),
      ),
    ]),
  ].join("\n");
}

function renderBudgetExplanation(payload) {
  const budgetPayload = ensureBudgetPayload(payload);
  const budgets = budgetPayload.budgets;
  const whyBullets = [
    `- Budget method: ${md(budgets.method)}.`,
    `- Trigger and invoke tokens matter most because they are closest to always-loaded or frequently-loaded context.`,
    ...(budgets.invocation_policy?.explicit_only_skill_count > 0
      ? [
          `- Explicit-only skills are excluded from trigger and invoke budgets, but their standalone load ceiling is shown separately.`,
        ]
      : []),
    ...(budgetPayload.baselineEvidence?.source === "local-codex-caches"
      ? [`- Baseline corpus: local Codex caches, skills=${md(budgetPayload.baselineEvidence.skillSamples)}, plugins=${md(budgetPayload.baselineEvidence.pluginSamples)}.`]
      : budgetPayload.baselineEvidence
        ? ["- Baseline corpus: built-in defaults; local Codex caches were not scanned (use `--local-baseline` to compare against them)."]
        : []),
  ];
  const fixFirst = ["- Nothing to fix from this view alone; use the next step to validate or contextualize the estimate."];

  if (["heavy", "excessive"].includes(budgets.trigger_cost_tokens.band) || ["heavy", "excessive"].includes(budgets.invoke_cost_tokens.band)) {
    fixFirst.unshift("- The active budget is heavy enough that measured usage is worth collecting before tuning copy or structure.");
  }

  return [
    `# Budget Explanation: ${escapeMarkdownHeading(budgetPayload.target.name)}`,
    "",
    section("At a Glance", [
      ...renderBudgets(budgets).split("\n"),
    ]),
    "",
    section("Why It Matters", whyBullets),
    "",
    section("Fix First", fixFirst),
    "",
    section("Recommended Next Step", renderNextAction(budgetPayload.nextAction)),
    "",
    section("Details", [
      detailsBlock(
        "Trigger components",
        budgets.trigger_cost_tokens.components.map((component) => `- ${md(component.label)}: ${md(component.tokens)} tokens`).join("\n"),
      ),
      detailsBlock(
        "Invoke components",
        budgets.invoke_cost_tokens.components.map((component) => `- ${md(component.label)}: ${md(component.tokens)} tokens`).join("\n"),
      ),
      detailsBlock(
        "Deferred components",
        budgets.deferred_cost_tokens.components.length > 0
          ? budgets.deferred_cost_tokens.components.map((component) => `- ${md(component.label)}: ${md(component.tokens)} tokens`).join("\n")
          : "- None",
      ),
      budgets.explicit_only_invoke_cost_tokens
        ? detailsBlock(
            "Explicit-only skill components",
            budgets.explicit_only_invoke_cost_tokens.components.length > 0
              ? budgets.explicit_only_invoke_cost_tokens.components.map((component) => `- ${md(component.label)}: ${md(component.tokens)} tokens`).join("\n")
              : "- None",
          )
        : "",
      detailsBlock("Use From Codex Chat", renderWorkflowGuide(budgetPayload.workflowGuide)),
    ]),
  ].join("\n");
}

function renderMeasurementPlanPayload(payload) {
  const plan = ensureMeasurementPlanPayload(payload);
  const recommendedToolsets = plan.toolsets.filter((toolset) => plan.recommendedToolsets.includes(toolset.id));

  return [
    `# Measurement Plan: ${escapeMarkdownHeading(plan.target.name)}`,
    "",
    section("At a Glance", [
      `- Recommended toolsets: ${md(plan.recommendedToolsets.length > 0 ? plan.recommendedToolsets.join(", ") : "none")}`,
      `- Toolset count: ${md(plan.toolsets.length)}`,
      `- Summary: ${md(plan.summary)}`,
    ]),
    "",
    section("Why It Matters", [
      `- ${md(plan.summary)}`,
      ...recommendedToolsets.map((toolset) => `- ${md(toolset.label)}: ${md(toolset.goal)}`),
    ]),
    "",
    section(
      "Fix First",
      recommendedToolsets.length > 0
        ? recommendedToolsets.map((toolset) => `- ${md(toolset.label)}: ${md(toolset.why)}`)
        : ["- No high-priority toolsets were selected."],
    ),
    "",
    section("Recommended Next Step", renderNextAction(plan.nextAction)),
    "",
    section("Details", [
      detailsBlock(
        "Recommended toolsets",
        plan.recommendedToolsets.length > 0
          ? plan.recommendedToolsets.map((item) => `- ${md(item)}`).join("\n")
          : "- None",
      ),
      detailsBlock(
        "All toolsets",
        plan.toolsets
          .map(
            (toolset) =>
              `- ${md(toolset.label)} [${md(toolset.priority)}] ${md(toolset.goal)} Signals: ${md(toolset.signals.join(", "))}. Evidence: ${md(toolset.evidenceSources.join(", "))}. Starter pack: ${md(toolset.starterPack.manifestName)}.`,
          )
          .join("\n"),
      ),
      detailsBlock("Use From Codex Chat", renderWorkflowGuide(plan.workflowGuide)),
    ]),
  ].join("\n");
}

function renderBenchmarkTemplateInit(payload) {
  const benchmarkPayload = ensureBenchmarkTemplatePayload(payload);

  return [
    `# Benchmark Template Ready: ${escapeMarkdownHeading(benchmarkPayload.target.name)}`,
    "",
    section("At a Glance", [
      `- Config: ${renderMarkdownCodeSpan(benchmarkPayload.configPath)}`,
      `- Scenarios: ${md(benchmarkPayload.scenarioCount)}`,
    ]),
    "",
    section("Why It Matters", benchmarkPayload.notes.map((item) => `- ${md(item)}`)),
    "",
    section("Fix First", ["- Edit the benchmark config so the scenarios match your real workflow before you trust the run."]),
    "",
    section("Recommended Next Step", renderNextAction(benchmarkPayload.nextAction)),
    "",
    section("Details", [
      detailsBlock(
        "Setup questions to ask first",
        benchmarkPayload.setupQuestions?.length > 0
          ? benchmarkPayload.setupQuestions.map((item) => `- ${md(item)}`).join("\n")
          : "- No setup questions provided.",
      ),
      detailsBlock("Next steps", benchmarkPayload.nextSteps.map((item) => `- ${md(item)}`).join("\n")),
      detailsBlock("Use From Codex Chat", renderWorkflowGuide(benchmarkPayload.workflowGuide)),
    ]),
  ].join("\n");
}

function renderBenchmarkScenario(scenario, mode) {
  const lines = [
    `- Purpose: ${md(scenario.purpose || "Not provided")}`,
    ...(scenario.successChecklist?.length > 0
      ? scenario.successChecklist.map((item) => `- Success checklist: ${md(item)}`)
      : []),
  ];

  lines.push(`- Status: ${md(scenario.status)}`);
  lines.push(`- Duration: ${md(scenario.durationMs)} ms`);
  lines.push(`- Tool calls: ${md(scenario.telemetry?.toolCallCount || 0)}`);
  lines.push(`- Shell commands: ${md(scenario.telemetry?.shellCommandCount || 0)}`);
  lines.push(`- Failed shell commands: ${md(scenario.telemetry?.failedShellCommandCount || 0)}`);
  lines.push(`- Usage availability: ${md(scenario.usageAvailability || "unavailable")}`);

  if (scenario.usage) {
    lines.push(`- Input tokens: ${md(scenario.usage.input_tokens || 0)}`);
    lines.push(`- Output tokens: ${md(scenario.usage.output_tokens || 0)}`);
    lines.push(`- Total tokens: ${md(scenario.usage.total_tokens || 0)}`);
  }

  if (scenario.workspaceSummary) {
    lines.push(`- Added files: ${md(scenario.workspaceSummary.addedFileCount)}`);
    lines.push(`- Modified files: ${md(scenario.workspaceSummary.modifiedFileCount)}`);
    lines.push(`- Deleted files: ${md(scenario.workspaceSummary.deletedFileCount)}`);
    lines.push(`- Generated tests: ${md(scenario.workspaceSummary.generatedTestFileCount)}`);
  }

  if (scenario.finalMessagePreview) {
    lines.push("", renderMarkdownFence(scenario.finalMessagePreview));
  }

  if (scenario.workspaceChanges?.length > 0) {
    lines.push("", ...scenario.workspaceChanges.map((entry) => `- ${md(entry.status)}: ${md(entry.path)}`));
  }

  if (scenario.verifierResults?.length > 0) {
    lines.push("", ...scenario.verifierResults.map((result) => `- Verifier [${md(result.status)}]: ${md(result.command)}`));
  }

  if (scenario.generatedCode?.metrics?.length > 0) {
    lines.push("", ...scenario.generatedCode.metrics.map((metric) => `- ${md(metric.id)}: ${md(metric.value)} ${md(metric.unit)} (${md(metric.band)})`));
  }

  if (scenario.generatedCode?.checks?.length > 0) {
    lines.push("", ...scenario.generatedCode.checks.map((check) => `- [${md(check.status)}] ${md(check.message)}`));
  }

  return detailsBlock(scenario.title, lines.join("\n"));
}

function renderBenchmarkRun(payload) {
  const benchmarkPayload = ensureBenchmarkRunPayload(payload);

  return [
    `# Benchmark Run: ${escapeMarkdownHeading(benchmarkPayload.target.name)}`,
    "",
    section("At a Glance", [
      `- Mode: ${md(benchmarkPayload.mode)}`,
      `- Codex version: ${md(benchmarkPayload.codexVersion)}`,
      `- Scenarios: ${md(benchmarkPayload.config.scenarioCount)}`,
      `- Model: ${md(benchmarkPayload.config.model)}`,
      `- Workspace source: ${renderMarkdownCodeSpan(benchmarkPayload.config.workspaceSourcePath)}`,
      `- Setup mode: ${md(benchmarkPayload.config.workspaceSetupMode)}`,
      `- Preserve policy: ${md(benchmarkPayload.config.workspacePreserve)}`,
      ...(benchmarkPayload.usageLogPath ? [`- Usage log: ${renderMarkdownCodeSpan(benchmarkPayload.usageLogPath)}`] : []),
      `- Run directory: ${renderMarkdownCodeSpan(benchmarkPayload.runDirectory)}`,
      `- Usage availability: ${md(benchmarkPayload.summary.usageAvailability)}`,
      `- Average input tokens: ${md(benchmarkPayload.summary.averageInputTokens)}`,
      `- Average output tokens: ${md(benchmarkPayload.summary.averageOutputTokens)}`,
      `- Average total tokens: ${md(benchmarkPayload.summary.averageTotalTokens)}`,
      `- Tool calls: ${md(benchmarkPayload.summary.toolCallCount)}`,
      `- Shell commands: ${md(benchmarkPayload.summary.shellCommandCount)}`,
      `- Failed shell commands: ${md(benchmarkPayload.summary.failedShellCommands)}`,
      `- Generated files: ${md(benchmarkPayload.summary.generatedFileCount)}`,
      `- Generated tests: ${md(benchmarkPayload.summary.generatedTestFileCount)}`,
    ]),
    "",
    section("Why It Matters", [
      "- Benchmarking now runs real `codex exec` sessions in isolated workspaces instead of simulating the skill or plugin through a single API request.",
      `- Completed scenarios: ${md(benchmarkPayload.summary.completedScenarios)}/${md(benchmarkPayload.summary.scenarioCount)}`,
      `- Usage samples collected: ${md(benchmarkPayload.summary.sampleCount)}`,
    ]),
    "",
    section(
      "Fix First",
      benchmarkPayload.summary.failedScenarios > 0
        ? ["- At least one scenario failed. Inspect the scenario logs and any preserved workspace before trusting the benchmark."]
        : benchmarkPayload.summary.usageAvailability === "unavailable"
          ? ["- No usage telemetry was emitted, so treat workspace outcomes and verifier results as the primary benchmark signal."]
          : ["- Re-run analysis with the usage log before you start optimizing the skill or plugin."],
    ),
    "",
    section("Recommended Next Step", renderNextAction(benchmarkPayload.nextAction)),
    "",
    section("Details", [
      detailsBlock(
        "Scenarios",
        benchmarkPayload.scenarios
          .map((scenario) => renderBenchmarkScenario(scenario, benchmarkPayload.mode))
          .join("\n\n"),
      ),
      detailsBlock("Workflow follow-up", benchmarkPayload.nextSteps.map((item) => `- ${md(item)}`).join("\n")),
      detailsBlock("Use From Codex Chat", renderWorkflowGuide(benchmarkPayload.workflowGuide)),
    ]),
  ].join("\n");
}

function renderComparison(payload) {
  const diff = ensureComparisonPayload(payload);
  const whyBullets = [
    `- Score delta: ${diff.scoreDelta >= 0 ? "+" : ""}${diff.scoreDelta}.`,
    `- Grade moved from ${md(diff.gradeBefore)} to ${md(diff.gradeAfter)}.`,
    `- Risk moved from ${md(diff.riskBefore)} to ${md(diff.riskAfter)}.`,
  ];

  if (diff.newFailures.length > 0) {
    whyBullets.push(`- ${diff.newFailures.length} new failure${diff.newFailures.length === 1 ? "" : "s"} were introduced.`);
  }
  if (diff.resolvedFailures.length > 0) {
    whyBullets.push(`- ${diff.resolvedFailures.length} failure${diff.resolvedFailures.length === 1 ? "" : "s"} were resolved.`);
  }

  return [
    `# Plugin Eval Comparison: ${escapeMarkdownHeading(diff.target.name)}`,
    "",
    section("At a Glance", [
      `- Score delta: ${diff.scoreDelta >= 0 ? "+" : ""}${diff.scoreDelta}`,
      `- Grade: ${md(diff.gradeBefore)} -> ${md(diff.gradeAfter)}`,
      `- Risk: ${md(diff.riskBefore)} -> ${md(diff.riskAfter)}`,
      `- Budget delta (trigger/invoke/deferred): ${diff.budgetDelta.trigger_cost_tokens >= 0 ? "+" : ""}${diff.budgetDelta.trigger_cost_tokens} / ${diff.budgetDelta.invoke_cost_tokens >= 0 ? "+" : ""}${diff.budgetDelta.invoke_cost_tokens} / ${diff.budgetDelta.deferred_cost_tokens >= 0 ? "+" : ""}${diff.budgetDelta.deferred_cost_tokens}`,
    ]),
    "",
    section("Why It Matters", whyBullets),
    "",
    section(
      "Fix First",
      diff.newFailures.length > 0
        ? diff.newFailures.map((item) => `- New failure: ${md(item)}`)
        : ["- No new failures were introduced."],
    ),
    "",
    section("Recommended Next Step", renderNextAction(diff.nextAction)),
    "",
    section("Details", [
      detailsBlock(
        "Resolved failures",
        diff.resolvedFailures.length > 0
          ? diff.resolvedFailures.map((item) => `- ${md(item)}`).join("\n")
          : "- No resolved failures.",
      ),
      detailsBlock(
        "New failures",
        diff.newFailures.length > 0
          ? diff.newFailures.map((item) => `- ${md(item)}`).join("\n")
          : "- No new failures.",
      ),
    ]),
  ].join("\n");
}

export function renderMarkdown(payload) {
  if (payload.kind === "comparison") {
    return renderComparison(payload);
  }
  if (payload.kind === "workflow-guide") {
    return renderWorkflowGuidePayload(payload);
  }
  if (payload.kind === "budget-explanation") {
    return renderBudgetExplanation(payload);
  }
  if (payload.kind === "measurement-plan") {
    return renderMeasurementPlanPayload(payload);
  }
  if (payload.kind === "benchmark-template-init") {
    return renderBenchmarkTemplateInit(payload);
  }
  if (payload.kind === "benchmark-run") {
    return renderBenchmarkRun(payload);
  }
  return renderEvaluation(payload);
}
