import { describe, expect, it } from "vitest";

import { LlmScorer } from "../src/score/llmScorer";
import { enriched } from "./helpers";

const valid = {
  score: 80,
  confidence: 0.9,
  reason: "Employer buyer inside the band.",
  segment: "b2b_employer",
};

function chat(content: string, status = 200): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("LLM scorer", () => {
  it("retries a 500 and then accepts JSON", async () => {
    const sleeps: number[] = [];
    let calls = 0;
    const scorer = new LlmScorer({
      apiKey: "test-key",
      baseUrl: "https://llm.example/v1",
      model: "test-model",
      timeoutMs: 1000,
      baseDelayMs: 250,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      fetchImpl: async (url, init) => {
        calls += 1;
        expect(String(url)).toBe("https://llm.example/v1/chat/completions");
        expect(new Headers(init?.headers).get("authorization")).toBe("Bearer test-key");
        const body = JSON.parse(String(init?.body)) as { model: string; messages: { content: string }[] };
        expect(body.model).toBe("test-model");
        expect(body.messages[1]?.content).toContain("Clearpath Careers");
        expect(body.messages[1]?.content).toContain("lead_test");
        if (calls < 3) return new Response("unavailable", { status: 500 });
        return chat(JSON.stringify(valid));
      },
    });
    await expect(scorer.score(enriched({ notes: "mentioned on a podcast" }))).resolves.toEqual(valid);
    expect(calls).toBe(3);
    expect(sleeps).toEqual([250, 500]);
  });

  it("does not retry a 400", async () => {
    let calls = 0;
    const scorer = new LlmScorer({
      apiKey: "test-key",
      baseUrl: "https://llm.example/v1",
      model: "test-model",
      sleep: async () => {
        throw new Error("should not sleep");
      },
      fetchImpl: async () => {
        calls += 1;
        return new Response("bad request", { status: 400 });
      },
    });
    await expect(scorer.score(enriched())).rejects.toThrow(/HTTP 400/);
    expect(calls).toBe(1);
  });

  it("retries invalid score JSON and then accepts a fenced payload", async () => {
    const payloads = ["not json", "```json\n" + JSON.stringify(valid) + "\n```"];
    let calls = 0;
    const scorer = new LlmScorer({
      apiKey: "test-key",
      baseUrl: "https://llm.example/v1",
      model: "test-model",
      sleep: async () => {},
      fetchImpl: async () => {
        const content = payloads[calls] ?? "";
        calls += 1;
        return chat(content);
      },
    });
    await expect(scorer.score(enriched())).resolves.toEqual(valid);
    expect(calls).toBe(2);
  });

  it("stops after the attempt budget when the request times out", async () => {
    let calls = 0;
    const scorer = new LlmScorer({
      apiKey: "test-key",
      baseUrl: "https://llm.example/v1",
      model: "test-model",
      timeoutMs: 30,
      attempts: 2,
      sleep: async () => {},
      fetchImpl: (_url, init) =>
        new Promise((_resolve, reject) => {
          calls += 1;
          const abort = () => {
            const error = new Error("The operation was aborted");
            error.name = "AbortError";
            reject(error);
          };
          if (init?.signal?.aborted) {
            abort();
            return;
          }
          init?.signal?.addEventListener("abort", abort);
        }),
    });
    await expect(scorer.score(enriched())).rejects.toThrow(/aborted/i);
    expect(calls).toBe(2);
  });
});
