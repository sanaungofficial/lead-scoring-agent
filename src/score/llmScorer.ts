import { ICP_PROMPT } from "../config/icp";
import { httpFailureMessage, HttpError, withRetry } from "../reliability";
import type { EnrichedLead, Score } from "../schema";
import { parseScoreContent, readChatContent } from "./parse";
import type { Scorer } from "./rulesScorer";

export type LlmScorerOptions = {
  apiKey: string;
  baseUrl: string;
  model: string;
  timeoutMs?: number;
  attempts?: number;
  baseDelayMs?: number;
  fetchImpl?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
};

export function buildLlmUserPrompt(lead: EnrichedLead): string {
  return [
    ICP_PROMPT,
    "",
    "Lead:",
    JSON.stringify(
      {
        id: lead.id,
        company: lead.company,
        domain: lead.domain,
        person_name: lead.person_name,
        title: lead.title,
        industry: lead.industry,
        research_summary: lead.research_summary,
        signals: lead.signals,
        notes: lead.notes,
      },
      null,
      2,
    ),
  ].join("\n");
}

export class LlmScorer implements Scorer {
  readonly name = "llm";
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: LlmScorerOptions) {
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async score(lead: EnrichedLead): Promise<Score> {
    const endpoint = `${this.options.baseUrl}/chat/completions`;
    return withRetry(
      async (signal) => {
        const response = await this.fetchImpl(endpoint, {
          method: "POST",
          signal,
          headers: {
            Authorization: `Bearer ${this.options.apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: this.options.model,
            temperature: 0,
            response_format: { type: "json_object" },
            messages: [
              {
                role: "system",
                content:
                  "You score sales leads and return only the JSON object requested by the user. Do not wrap it in markdown.",
              },
              { role: "user", content: buildLlmUserPrompt(lead) },
            ],
          }),
        });
        if (!response.ok) {
          throw new HttpError(response.status, httpFailureMessage("LLM", response.status));
        }
        const body: unknown = await response.json();
        return parseScoreContent(readChatContent(body));
      },
      {
        attempts: this.options.attempts ?? 3,
        baseDelayMs: this.options.baseDelayMs ?? 250,
        timeoutMs: this.options.timeoutMs ?? 20_000,
        sleep: this.options.sleep,
      },
    );
  }
}
