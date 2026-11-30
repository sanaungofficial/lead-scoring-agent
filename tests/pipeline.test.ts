import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { MockEnrichmentProvider } from "../src/enrich/provider";
import { loadEnrichment, loadLeads } from "../src/io/load";
import { renderOutputs, runPipeline, writeOutputs } from "../src/pipeline";
import { RulesScorer } from "../src/score/rulesScorer";
import { repoRoot } from "./helpers";
import type { EnrichedLead, Score } from "../src/schema";
import type { Scorer } from "../src/score/rulesScorer";

describe("pipeline", () => {
  it("writes the same files on a second run", async () => {
    const leads = loadLeads(join(repoRoot, "data/leads.json")).slice(0, 5);
    const provider = new MockEnrichmentProvider(loadEnrichment(join(repoRoot, "data/enrichment.json")));
    const first = await runPipeline({ leads, provider, scorer: new RulesScorer() });
    const second = await runPipeline({ leads, provider, scorer: new RulesScorer() });
    expect(renderOutputs(second)).toEqual(renderOutputs(first));

    const dir = await mkdtemp(join(tmpdir(), "lead-scoring-"));
    await writeOutputs(dir, first);
    await writeOutputs(dir, second);
    const auto = await readFile(join(dir, "auto_route.jsonl"), "utf8");
    expect(auto.length).toBeGreaterThan(0);
    expect(auto.endsWith("\n")).toBe(true);
    const lines = auto.trim().split("\n").map((line) => JSON.parse(line) as { lead_id: string });
    const ids = lines.map((line) => line.lead_id);
    expect(ids).toEqual([...ids].sort());
  });

  it("keeps going when one lead fails and records the error", async () => {
    const leads = loadLeads(join(repoRoot, "data/leads.json")).slice(0, 2);
    const failing = leads[0];
    const passing = leads[1];
    if (!failing || !passing) throw new Error("fixture leads missing");
    const scorer: Scorer = {
      name: "fake",
      async score(lead: EnrichedLead): Promise<Score> {
        if (lead.id === failing.id) throw new Error("model exploded");
        return { score: 10, confidence: 0.9, reason: "Not a fit.", segment: "none" };
      },
    };
    const output = await runPipeline({
      leads,
      provider: new MockEnrichmentProvider([]),
      scorer,
    });
    expect(output.errors).toEqual([{ lead_id: failing.id, message: "model exploded" }]);
    expect(output.results.map((result) => result.lead_id)).toEqual([passing.id]);
    expect(output.results[0]?.tier).toBe("disqualify");
  });
});
