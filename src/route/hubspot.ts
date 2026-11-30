import type { EnrichedLead, Score, Signals, Tier } from "../schema";
import type { QueueReason } from "./router";

export type HubspotUpsert = {
  idempotency_key: string;
  lead_id: string;
  score: number;
  confidence: number;
  segment: Score["segment"];
  reason: string;
  upsert_ready: boolean;
  contact: {
    idProperty: "email";
    properties: {
      email: string;
      firstname: string;
      lastname: string;
      jobtitle: string;
      company: string;
    };
  };
  company: {
    idProperty: "domain";
    properties: {
      name: string;
      domain: string;
      numberofemployees: string;
      industry: string;
      description: string;
    };
  };
};

export type ReviewRecord = {
  lead_id: string;
  tier: Tier;
  queue_reason: QueueReason;
  score: number;
  confidence: number;
  segment: Score["segment"];
  reason: string;
  research_summary: string;
  company: string;
  domain: string;
  person_name: string;
  title: string;
  email: string;
  signals: Signals;
};

export function splitName(full: string): { firstname: string; lastname: string } {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? "";
  if (parts.length < 2) return { firstname: first, lastname: "" };
  return { firstname: first, lastname: parts.slice(1).join(" ") };
}

export function toHubspotUpsert(lead: EnrichedLead, score: Score): HubspotUpsert {
  const name = splitName(lead.person_name);
  return {
    idempotency_key: `clearpath:${lead.id}`,
    lead_id: lead.id,
    score: score.score,
    confidence: score.confidence,
    segment: score.segment,
    reason: score.reason,
    upsert_ready: Boolean(lead.email && lead.domain),
    contact: {
      idProperty: "email",
      properties: {
        email: lead.email,
        firstname: name.firstname,
        lastname: name.lastname,
        jobtitle: lead.title,
        company: lead.company,
      },
    },
    company: {
      idProperty: "domain",
      properties: {
        name: lead.company,
        domain: lead.domain,
        numberofemployees:
          typeof lead.signals.headcount === "number" ? String(lead.signals.headcount) : "",
        industry: lead.industry,
        description: lead.research_summary,
      },
    },
  };
}

export function toReviewRecord(
  lead: EnrichedLead,
  score: Score,
  tier: Tier,
  queueReason: QueueReason,
): ReviewRecord {
  return {
    lead_id: lead.id,
    tier,
    queue_reason: queueReason,
    score: score.score,
    confidence: score.confidence,
    segment: score.segment,
    reason: score.reason,
    research_summary: lead.research_summary,
    company: lead.company,
    domain: lead.domain,
    person_name: lead.person_name,
    title: lead.title,
    email: lead.email,
    signals: lead.signals,
  };
}
