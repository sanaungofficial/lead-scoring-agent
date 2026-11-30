import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { mergeLead } from "../src/enrich/merge";
import { LiveSearchEnrichmentProvider, MockEnrichmentProvider } from "../src/enrich/provider";
import { loadEnrichment, loadLeads } from "../src/io/load";
import { routeLead } from "../src/route/router";
import { scoreLead } from "../src/score/rulesScorer";
import { enriched, repoRoot } from "./helpers";

describe("enrichment", () => {
  const leads = loadLeads(join(repoRoot, "data/leads.json"));
  const records = loadEnrichment(join(repoRoot, "data/enrichment.json"));
  const provider = new MockEnrichmentProvider(records);

  it("covers every lead in the bundle", () => {
    expect(records.map((record) => record.lead_id).sort()).toEqual(leads.map((lead) => lead.id).sort());
  });

  it("lets an explicit raw false beat a bundled true", () => {
    const merged = mergeLead(enriched({ signals: { recent_layoffs: false, headcount: 1000 } }), {
      research_summary: "Bundled file says layoffs.",
      sources: ["mock:bundled"],
      signals: { recent_layoffs: true, layoff_count: 10 },
    });
    expect(merged.signals.recent_layoffs).toBe(false);
    expect(merged.signals.layoff_count).toBe(10);
  });

  it("fills a blank headcount and a missing layoff flag from the bundle", async () => {
    const nimbus = leads.find((lead) => lead.id === "lead_012");
    const clinics = leads.find((lead) => lead.id === "lead_009");
    expect(nimbus?.signals.headcount).toBeUndefined();
    expect(clinics?.signals.recent_layoffs).toBeUndefined();
    if (!nimbus || !clinics) throw new Error("missing demo leads");

    const nimbusMerged = mergeLead(nimbus, await provider.enrich(nimbus));
    const clinicsMerged = mergeLead(clinics, await provider.enrich(clinics));
    expect(nimbusMerged.signals.headcount).toBe(430);
    expect(clinicsMerged.signals.recent_layoffs).toBe(true);

    const before = routeLead(
      scoreLead(mergeLead(clinics, { research_summary: "none", sources: [], signals: {} })).score,
      scoreLead(mergeLead(clinics, { research_summary: "none", sources: [], signals: {} })).confidence,
    );
    const after = routeLead(scoreLead(clinicsMerged).score, scoreLead(clinicsMerged).confidence);
    expect(before.tier).toBe("human_review");
    expect(after.tier).toBe("auto_route");
  });

  it("does not copy another person's signals when research matches on domain only", async () => {
    const shared = new MockEnrichmentProvider([
      {
        lead_id: "lead_person_a",
        domain: "shared.example",
        industry: "Software",
        research_summary: "Person A is in a career transition after a layoff.",
        signals: {
          headcount: 800,
          recent_layoffs: true,
          career_transition: true,
          layoff_affected: true,
        },
      },
    ]);
    const other = leads[0];
    if (!other) throw new Error("missing lead");
    const coworker = {
      ...other,
      id: "lead_person_b",
      domain: "shared.example",
      signals: {},
    };
    const enrichment = await shared.enrich(coworker);
    expect(enrichment.signals.headcount).toBe(800);
    expect(enrichment.signals.recent_layoffs).toBe(true);
    expect(enrichment.signals.career_transition).toBeUndefined();
    expect(enrichment.signals.layoff_affected).toBeUndefined();
    expect(enrichment.research_summary).not.toContain("Person A");

    const samePerson = await shared.enrich({ ...coworker, id: "lead_person_a" });
    expect(samePerson.signals.career_transition).toBe(true);
    expect(samePerson.signals.layoff_affected).toBe(true);
  });

  it("refuses live enrichment when the search settings are missing", async () => {
    const live = new LiveSearchEnrichmentProvider({ apiUrl: "", apiKey: "" });
    await expect(live.enrich(leads[0]!)).rejects.toThrow(/SEARCH_API_URL/);
  });

  it("maps a live search payload and does not retry a contract failure", async () => {
    let calls = 0;
    const live = new LiveSearchEnrichmentProvider({
      apiUrl: "https://search.example/lookup",
      apiKey: "test-key",
      sleep: async () => {},
      fetchImpl: async (url, init) => {
        calls += 1;
        const headers = new Headers(init?.headers);
        expect(String(url)).toContain("Northwind");
        expect(headers.get("authorization")).toBe("Bearer test-key");
        return new Response(
          JSON.stringify({ headcount: 2400, research_summary: "From search.", recent_layoffs: true }),
          { status: 200 },
        );
      },
    });
    const enrichment = await live.enrich(leads[0]!);
    expect(enrichment.signals.headcount).toBe(2400);
    expect(enrichment.research_summary).toBe("From search.");
    expect(calls).toBe(1);

    let badCalls = 0;
    const bad = new LiveSearchEnrichmentProvider({
      apiUrl: "https://search.example/lookup",
      apiKey: "test-key",
      sleep: async () => {},
      fetchImpl: async () => {
        badCalls += 1;
        return new Response(JSON.stringify({ unexpected: true }), { status: 200 });
      },
    });
    await expect(bad.enrich(leads[0]!)).rejects.toThrow(/enrichment contract/);
    expect(badCalls).toBe(1);
  });
});
