import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import type { EnrichmentProvider } from "./enrich/provider";
import { mergeLead } from "./enrich/merge";
import type { Logger } from "./log";
import { silentLogger } from "./log";
import { toHubspotUpsert, toReviewRecord, type HubspotUpsert, type ReviewRecord } from "./route/hubspot";
import { applyEligibility } from "./route/policy";
import type { QueueReason } from "./route/router";
import { ScoreSchema, type EnrichedLead, type Lead, type Score, type Tier } from "./schema";
import type { Scorer } from "./score/rulesScorer";

export type RoutedLead = {
  lead_id: string;
  tier: Tier;
  queue_reason: QueueReason;
  score: Score;
  research_summary: string;
  company: string;
  domain: string;
  person_name: string;
  title: string;
  email: string;
  signals: EnrichedLead["signals"];
  payload: HubspotUpsert | null;
  review: ReviewRecord;
};

export type PipelineError = {
  lead_id: string;
  message: string;
};

export type PipelineOutput = {
  results: RoutedLead[];
  errors: PipelineError[];
  scorer: string;
  provider: string;
};

export async function runPipeline(input: {
  leads: Lead[];
  provider: EnrichmentProvider;
  scorer: Scorer;
  logger?: Logger;
}): Promise<PipelineOutput> {
  const logger = input.logger ?? silentLogger;
  const results: RoutedLead[] = [];
  const errors: PipelineError[] = [];

  for (const lead of input.leads) {
    try {
      const enrichment = await input.provider.enrich(lead);
      const enriched = mergeLead(lead, enrichment);
      const parsed = ScoreSchema.parse(await input.scorer.score(enriched));
      const { score, decision } = applyEligibility(enriched, parsed);
      const review = toReviewRecord(enriched, score, decision.tier, decision.queue_reason);
      results.push({
        lead_id: lead.id,
        tier: decision.tier,
        queue_reason: decision.queue_reason,
        score,
        research_summary: enriched.research_summary,
        company: enriched.company,
        domain: enriched.domain,
        person_name: enriched.person_name,
        title: enriched.title,
        email: enriched.email,
        signals: enriched.signals,
        payload: decision.tier === "auto_route" ? toHubspotUpsert(enriched, score) : null,
        review,
      });
      logger.info(
        {
          lead_id: lead.id,
          tier: decision.tier,
          score: score.score,
          confidence: score.confidence,
        },
        "scored lead",
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown scoring error";
      errors.push({ lead_id: lead.id, message });
      logger.error({ lead_id: lead.id, err: message }, "lead failed");
    }
  }

  results.sort((left, right) => left.lead_id.localeCompare(right.lead_id));
  errors.sort((left, right) => left.lead_id.localeCompare(right.lead_id));
  return {
    results,
    errors,
    scorer: input.scorer.name,
    provider: input.provider.name,
  };
}

function toJsonl(rows: unknown[]): string {
  if (rows.length === 0) return "";
  return `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`;
}

export function renderOutputs(output: PipelineOutput): {
  auto_route: string;
  human_review: string;
  disqualify: string;
  results: string;
  errors: string;
} {
  const results = [...output.results].sort((left, right) => left.lead_id.localeCompare(right.lead_id));
  return {
    auto_route: toJsonl(
      results.flatMap((result) => (result.payload ? [result.payload] : [])),
    ),
    human_review: toJsonl(
      results.filter((result) => result.tier === "human_review").map((result) => result.review),
    ),
    disqualify: toJsonl(
      results.filter((result) => result.tier === "disqualify").map((result) => result.review),
    ),
    results: `${JSON.stringify(results, null, 2)}\n`,
    errors: toJsonl(output.errors),
  };
}

export async function writeOutputs(dir: string, output: PipelineOutput): Promise<void> {
  await mkdir(dir, { recursive: true });
  const rendered = renderOutputs(output);
  await writeFile(path.join(dir, "auto_route.jsonl"), rendered.auto_route);
  await writeFile(path.join(dir, "human_review.jsonl"), rendered.human_review);
  await writeFile(path.join(dir, "disqualify.jsonl"), rendered.disqualify);
  await writeFile(path.join(dir, "results.json"), rendered.results);
  await writeFile(path.join(dir, "errors.jsonl"), rendered.errors);
}
