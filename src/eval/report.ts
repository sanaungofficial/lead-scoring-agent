import type { HubspotUpsert } from "../route/hubspot";
import { TIERS } from "../schema";
import {
  accuracy,
  confusionMatrix,
  formatMetric,
  tierStats,
  type EvalPair,
} from "./metrics";

export type ReportInput = {
  scorer: string;
  provider: string;
  pairs: EvalPair[];
  samplePayload: HubspotUpsert | null;
};

function cell(value: string): string {
  return value.replaceAll("|", "/").replaceAll("\n", " ");
}

export function buildReport(input: ReportInput): string {
  const matrix = confusionMatrix(input.pairs);
  const stats = tierStats(matrix);
  const correct = input.pairs.filter((pair) => pair.expected === pair.predicted).length;
  const human = stats.human_review.predicted;
  const rate = input.pairs.length === 0 ? 0 : human / input.pairs.length;
  const mismatches = input.pairs
    .filter((pair) => pair.expected !== pair.predicted)
    .sort((left, right) => left.id.localeCompare(right.id));

  const lines: string[] = [
    "# Accuracy evaluation",
    "",
    `Scorer: ${input.scorer}`,
    `Enrichment: ${input.provider}`,
    `Leads: ${input.pairs.length}`,
    `Correct: ${correct}`,
    "",
    "## Summary",
    "",
    "| Metric | Value |",
    "| --- | --- |",
    `| Accuracy | ${formatMetric(accuracy(input.pairs))} |`,
    `| Human review count | ${human} |`,
    `| Human review rate | ${formatMetric(rate)} |`,
    "",
    "## Precision and recall",
    "",
    "| Tier | Precision | Recall | F1 | Labeled | Predicted |",
    "| --- | --- | --- | --- | --- | --- |",
  ];

  for (const tier of TIERS) {
    const row = stats[tier];
    lines.push(
      `| ${tier} | ${formatMetric(row.precision)} | ${formatMetric(row.recall)} | ${formatMetric(row.f1)} | ${row.labeled} | ${row.predicted} |`,
    );
  }

  lines.push(
    "",
    "## Confusion matrix",
    "",
    "Rows are the labeled tier. Columns are the predicted tier.",
    "",
    "| Labeled \\ Predicted | auto_route | human_review | disqualify |",
    "| --- | --- | --- | --- |",
  );
  for (const expected of TIERS) {
    lines.push(
      `| ${expected} | ${matrix[expected].auto_route} | ${matrix[expected].human_review} | ${matrix[expected].disqualify} |`,
    );
  }

  const reasonCounts = new Map<string, number>();
  for (const pair of input.pairs) {
    reasonCounts.set(pair.queue_reason, (reasonCounts.get(pair.queue_reason) ?? 0) + 1);
  }
  lines.push("", "## Routing reasons", "", "| Reason | Count |", "| --- | --- |");
  for (const reason of [
    "high_score_high_confidence",
    "low_confidence",
    "mid_score",
    "low_score",
  ]) {
    lines.push(`| ${reason} | ${reasonCounts.get(reason) ?? 0} |`);
  }

  lines.push(
    "",
    "## Mismatches",
    "",
  );
  if (mismatches.length === 0) {
    lines.push("None.");
  } else {
    lines.push(
      "| Lead | Labeled | Predicted | Score | Confidence | Label rationale | Scorer reason |",
      "| --- | --- | --- | --- | --- | --- | --- |",
    );
    for (const pair of mismatches) {
      lines.push(
        `| ${pair.id} | ${pair.expected} | ${pair.predicted} | ${pair.score} | ${pair.confidence.toFixed(2)} | ${cell(pair.rationale)} | ${cell(pair.reason)} |`,
      );
    }
  }

  lines.push("", "## Auto-route payload", "");
  if (!input.samplePayload) {
    lines.push("None.");
  } else {
    lines.push("```json", JSON.stringify(input.samplePayload, null, 2), "```");
  }

  lines.push(
    "",
    "This accuracy evaluation is produced by `npm run eval` with the rules scorer and the bundled research provider unless you pass another scorer. LLM scores are not part of a rules run. A run with `--scorer llm` depends on the model in `LLM_MODEL` and will differ from these numbers.",
    "",
  );
  return lines.join("\n");
}

export function reportSection(report: string, heading: string): string {
  const start = report.indexOf(heading);
  if (start < 0) return "";
  const rest = report.slice(start + heading.length).replace(/^\n/, "");
  const next = rest.search(/\n## /);
  const body = next === -1 ? rest : rest.slice(0, next);
  return `${heading}\n\n${body.trim()}\n`;
}
