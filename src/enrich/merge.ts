import {
  canonicalSignals,
  type EnrichedLead,
  type EnrichmentRecord,
  type HeadcountTrend,
  type Lead,
  type Signals,
} from "../schema";

export type Enrichment = {
  company?: string;
  domain?: string;
  industry?: string;
  research_summary: string;
  sources: string[];
  signals: Signals;
};

const PERSON_SIGNAL_KEYS = ["career_transition", "layoff_affected"] as const;

export function companyLevelEnrichment(record: EnrichmentRecord | undefined): Enrichment {
  if (!record) {
    return {
      research_summary: "No bundled research for this lead.",
      sources: ["bundled:none"],
      signals: {},
    };
  }
  const signals = { ...(record.signals ?? {}) };
  for (const key of PERSON_SIGNAL_KEYS) {
    delete signals[key];
  }
  return {
    company: record.company,
    domain: record.domain,
    industry: record.industry,
    research_summary:
      "Company-level research matched on domain. Person-specific signals and notes were not copied.",
    sources: ["bundled:domain"],
    signals,
  };
}

export function recordToEnrichment(record: EnrichmentRecord | undefined): Enrichment {
  if (!record) {
    return {
      research_summary: "No bundled research for this lead.",
      sources: ["bundled:none"],
      signals: {},
    };
  }
  return {
    company: record.company,
    domain: record.domain,
    industry: record.industry,
    research_summary: record.research_summary?.trim() || "Bundled research record had no summary.",
    sources: record.sources && record.sources.length > 0 ? [...record.sources] : ["bundled"],
    signals: record.signals ?? {},
  };
}

function pickBool(raw: boolean | undefined, extra: boolean | undefined): boolean | undefined {
  if (raw !== undefined) return raw;
  return extra;
}

function pickNumber(
  raw: number | null | undefined,
  extra: number | null | undefined,
): number | undefined {
  if (typeof raw === "number") return raw;
  if (typeof extra === "number") return extra;
  return undefined;
}

function pickString(raw: string | undefined, extra: string | undefined): string | undefined {
  if (raw) return raw;
  if (extra) return extra;
  return undefined;
}

function pickTrend(
  raw: HeadcountTrend | undefined,
  extra: HeadcountTrend | undefined,
): HeadcountTrend | undefined {
  return raw ?? extra;
}

export function mergeLead(lead: Lead, enrichment: Enrichment): EnrichedLead {
  const extra = enrichment.signals;
  const merged: Signals = {};
  const recentLayoffs = pickBool(lead.signals.recent_layoffs, extra.recent_layoffs);
  const layoffCount = pickNumber(lead.signals.layoff_count, extra.layoff_count);
  const hiring = pickBool(lead.signals.hiring, extra.hiring);
  const hiringFreeze = pickBool(lead.signals.hiring_freeze, extra.hiring_freeze);
  const funding = pickString(lead.signals.funding_stage, extra.funding_stage);
  const trend = pickTrend(lead.signals.headcount_trend, extra.headcount_trend);
  const transition = pickBool(lead.signals.career_transition, extra.career_transition);
  const layoffAffected = pickBool(lead.signals.layoff_affected, extra.layoff_affected);
  const reorg = pickBool(lead.signals.reorg, extra.reorg);
  const headcount = pickNumber(lead.signals.headcount, extra.headcount);

  if (headcount !== undefined) merged.headcount = headcount;
  if (recentLayoffs !== undefined) merged.recent_layoffs = recentLayoffs;
  if (layoffCount !== undefined) merged.layoff_count = layoffCount;
  if (hiring !== undefined) merged.hiring = hiring;
  if (hiringFreeze !== undefined) merged.hiring_freeze = hiringFreeze;
  if (funding !== undefined) merged.funding_stage = funding;
  if (trend !== undefined) merged.headcount_trend = trend;
  if (transition !== undefined) merged.career_transition = transition;
  if (layoffAffected !== undefined) merged.layoff_affected = layoffAffected;
  if (reorg !== undefined) merged.reorg = reorg;

  return {
    ...lead,
    company: lead.company || enrichment.company || "",
    domain: lead.domain || enrichment.domain || "",
    industry: enrichment.industry?.trim() ?? "",
    research_summary: enrichment.research_summary,
    sources: [...enrichment.sources],
    signals: canonicalSignals(merged),
  };
}
