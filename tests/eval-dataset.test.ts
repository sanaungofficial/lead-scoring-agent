import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { MockEnrichmentProvider } from "../src/enrich/provider";
import { evaluatePaths } from "../src/eval/run";
import { reportSection } from "../src/eval/report";
import { loadEnrichment, loadGolden, loadLeads } from "../src/io/load";
import { RulesScorer } from "../src/score/rulesScorer";
import { repoRoot } from "./helpers";

describe("golden set", () => {
  it("matches the committed rules report and records the two known misses", async () => {
    const leadsPath = join(repoRoot, "data/leads.json");
    const goldenPath = join(repoRoot, "data/golden.json");
    const enrichmentPath = join(repoRoot, "data/enrichment.json");
    const { markdown, output } = await evaluatePaths({
      leadsPath,
      goldenPath,
      provider: new MockEnrichmentProvider(loadEnrichment(enrichmentPath)),
      scorer: new RulesScorer(),
    });
    expect(output.errors).toEqual([]);
    expect(output.results).toHaveLength(50);
    expect(loadLeads(leadsPath)).toHaveLength(50);
    expect(loadGolden(goldenPath)).toHaveLength(50);

    const committed = readFileSync(join(repoRoot, "reports/eval-rules.md"), "utf8");
    expect(markdown).toBe(committed);

    const labels = new Map(loadGolden(goldenPath).map((label) => [label.id, label.expected_tier]));
    const mismatches = output.results
      .filter((result) => labels.get(result.lead_id) !== result.tier)
      .map((result) => ({
        id: result.lead_id,
        expected: labels.get(result.lead_id),
        predicted: result.tier,
      }));
    expect(mismatches).toEqual([
      { id: "lead_044", expected: "auto_route", predicted: "disqualify" },
      { id: "lead_045", expected: "human_review", predicted: "disqualify" },
    ]);

    const readme = readFileSync(join(repoRoot, "README.md"), "utf8");
    for (const heading of ["## Summary", "## Precision and recall", "## Confusion matrix"]) {
      const section = reportSection(committed, heading).trim();
      expect(section.length).toBeGreaterThan(0);
      expect(readme).toContain(section);
    }
    expect(readme.toLowerCase()).not.toContain(["g", "t", "m"].join(""));
    expect(readme).not.toContain("\u2014");
    expect(readme).not.toContain("\u2013");
  });
});
