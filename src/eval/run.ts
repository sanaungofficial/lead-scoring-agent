import { InputError } from "../errors";
import type { EnrichmentProvider } from "../enrich/provider";
import { loadGolden, loadLeads } from "../io/load";
import type { Logger } from "../log";
import { silentLogger } from "../log";
import { runPipeline, type PipelineOutput } from "../pipeline";
import type { GoldenLabel } from "../schema";
import type { Scorer } from "../score/rulesScorer";
import { buildReport, type ReportInput } from "./report";
import type { EvalPair } from "./metrics";

export function pairResults(output: PipelineOutput, labels: GoldenLabel[]): EvalPair[] {
  if (output.errors.length > 0) {
    const details = output.errors.map((error) => `${error.lead_id}: ${error.message}`).join("\n");
    throw new InputError(`Scoring failed for ${output.errors.length} lead(s)\n${details}`);
  }
  const byId = new Map(output.results.map((result) => [result.lead_id, result]));
  const labelIds = new Set(labels.map((label) => label.id));
  const missing = labels.filter((label) => !byId.has(label.id)).map((label) => label.id);
  const extra = output.results.filter((result) => !labelIds.has(result.lead_id)).map((result) => result.lead_id);
  if (missing.length > 0 || extra.length > 0) {
    throw new InputError(
      `Golden labels do not match the lead file. Missing labels for: ${missing.join(", ") || "(none)"}. Extra leads: ${extra.join(", ") || "(none)"}.`,
    );
  }
  return labels.map((label) => {
    const result = byId.get(label.id);
    if (!result) {
      throw new InputError(`Missing scored lead ${label.id}.`);
    }
    return {
      id: label.id,
      expected: label.expected_tier,
      predicted: result.tier,
      score: result.score.score,
      confidence: result.score.confidence,
      reason: result.score.reason,
      rationale: label.rationale,
      queue_reason: result.queue_reason,
    };
  });
}

export async function evaluatePaths(input: {
  leadsPath: string;
  goldenPath: string;
  provider: EnrichmentProvider;
  scorer: Scorer;
  logger?: Logger;
}): Promise<{ markdown: string; output: PipelineOutput }> {
  const leads = loadLeads(input.leadsPath);
  const labels = loadGolden(input.goldenPath);
  const output = await runPipeline({
    leads,
    provider: input.provider,
    scorer: input.scorer,
    logger: input.logger ?? silentLogger,
  });
  const pairs = pairResults(output, labels);
  const sample = output.results.find((result) => result.tier === "auto_route")?.payload ?? null;
  const reportInput: ReportInput = {
    scorer: output.scorer,
    provider: output.provider,
    pairs,
    samplePayload: sample,
  };
  return { markdown: buildReport(reportInput), output };
}
