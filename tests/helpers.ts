import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import type { EnrichedLead } from "../src/schema";

export const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export function enriched(overrides: Partial<EnrichedLead> = {}): EnrichedLead {
  const { signals, ...rest } = overrides;
  return {
    id: "lead_test",
    company: "Example Co",
    domain: "example.example",
    person_name: "Test Person",
    title: "VP of People",
    email: "test.person@example.example",
    notes: "",
    industry: "Test",
    research_summary: "Test summary.",
    sources: ["test"],
    ...rest,
    signals: { ...signals },
  };
}
