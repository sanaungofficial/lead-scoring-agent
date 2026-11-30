import { InputError } from "../errors";
import { httpFailureMessage, HttpError, withRetry } from "../reliability";
import {
  SignalsSchema,
  type EnrichmentRecord,
  type Lead,
} from "../schema";
import { companyLevelEnrichment, type Enrichment, recordToEnrichment } from "./merge";
import { z } from "zod";

export type EnrichmentProvider = {
  readonly name: string;
  enrich(lead: Lead): Promise<Enrichment>;
};

export class MockEnrichmentProvider implements EnrichmentProvider {
  readonly name = "bundled";

  constructor(private readonly records: EnrichmentRecord[]) {}

  async enrich(lead: Lead): Promise<Enrichment> {
    const byId = this.records.find((record) => record.lead_id === lead.id);
    if (byId) return recordToEnrichment(byId);
    const byDomain =
      lead.domain === ""
        ? undefined
        : this.records.find(
            (record) => record.domain?.toLowerCase() === lead.domain.toLowerCase(),
          );
    return companyLevelEnrichment(byDomain);
  }
}

const LivePayloadSchema = z.object({
  research_summary: z.string().optional(),
  industry: z.string().optional(),
  company: z.string().optional(),
  domain: z.string().optional(),
  headcount: z.number().int().nonnegative().optional(),
  recent_layoffs: z.boolean().optional(),
  layoff_count: z.number().int().nonnegative().optional(),
  hiring: z.boolean().optional(),
  hiring_freeze: z.boolean().optional(),
  funding_stage: z.string().optional(),
  headcount_trend: z.enum(["growth", "decline", "flat", "unknown"]).optional(),
  career_transition: z.boolean().optional(),
  layoff_affected: z.boolean().optional(),
  reorg: z.boolean().optional(),
}).strict();

export type LiveProviderOptions = {
  apiUrl: string;
  apiKey: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  attempts?: number;
  baseDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
};

function retryLiveError(error: unknown): boolean {
  if (error instanceof InputError) return false;
  if (error instanceof HttpError) {
    return error.status === 408 || error.status === 429 || error.status >= 500;
  }
  if (error instanceof TypeError || error instanceof SyntaxError) return true;
  return error instanceof Error && error.name === "AbortError";
}

export class LiveSearchEnrichmentProvider implements EnrichmentProvider {
  readonly name = "live";
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private readonly attempts: number;
  private readonly baseDelayMs: number;
  private readonly sleep: ((ms: number) => Promise<void>) | undefined;

  constructor(private readonly options: LiveProviderOptions) {
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 20_000;
    this.attempts = options.attempts ?? 3;
    this.baseDelayMs = options.baseDelayMs ?? 250;
    this.sleep = options.sleep;
  }

  async enrich(lead: Lead): Promise<Enrichment> {
    if (!this.options.apiUrl || !this.options.apiKey) {
      throw new InputError(
        "Live enrichment requires SEARCH_API_URL and SEARCH_API_KEY. Set ENRICHMENT_PROVIDER=bundled to use the research shipped with this agent.",
      );
    }
    let endpoint: URL;
    try {
      endpoint = new URL(this.options.apiUrl);
    } catch {
      throw new InputError("SEARCH_API_URL is not a valid URL.");
    }
    const query = [lead.company, lead.domain, lead.title, lead.person_name].filter(Boolean).join(" ");
    endpoint.searchParams.set("q", query);

    const payload = await withRetry(
      async (signal) => {
        const response = await this.fetchImpl(endpoint.toString(), {
          method: "GET",
          signal,
          headers: {
            Authorization: `Bearer ${this.options.apiKey}`,
            Accept: "application/json",
          },
        });
        if (!response.ok) {
          throw new HttpError(response.status, httpFailureMessage("Search", response.status));
        }
        const body: unknown = await response.json();
        const parsed = LivePayloadSchema.safeParse(body);
        if (!parsed.success) {
          throw new InputError("Live search returned JSON that does not match the enrichment contract.");
        }
        return parsed.data;
      },
      {
        attempts: this.attempts,
        baseDelayMs: this.baseDelayMs,
        timeoutMs: this.timeoutMs,
        sleep: this.sleep,
        shouldRetry: (error) => retryLiveError(error),
      },
    );

    const funding = payload.funding_stage?.trim();
    const signals = SignalsSchema.parse({
      headcount: payload.headcount,
      recent_layoffs: payload.recent_layoffs,
      layoff_count: payload.layoff_count,
      hiring: payload.hiring,
      hiring_freeze: payload.hiring_freeze,
      funding_stage: funding ? funding : undefined,
      headcount_trend: payload.headcount_trend,
      career_transition: payload.career_transition,
      layoff_affected: payload.layoff_affected,
      reorg: payload.reorg,
    });

    return {
      company: payload.company,
      domain: payload.domain,
      industry: payload.industry,
      research_summary: payload.research_summary?.trim() || "Live search returned no summary.",
      sources: ["live:search"],
      signals,
    };
  }
}
