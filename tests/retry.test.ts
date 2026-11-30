import { describe, expect, it } from "vitest";

import { parseArgs, resolveConfig } from "../src/config/runtime";
import { HttpError, RetryError, withRetry } from "../src/reliability";

describe("withRetry", () => {
  it("backs off and then returns the value", async () => {
    const sleeps: number[] = [];
    let calls = 0;
    const value = await withRetry(
      async () => {
        calls += 1;
        if (calls < 3) throw new HttpError(503, "unavailable");
        return "ok";
      },
      {
        attempts: 3,
        baseDelayMs: 100,
        timeoutMs: 1000,
        sleep: async (ms) => {
          sleeps.push(ms);
        },
      },
    );
    expect(value).toBe("ok");
    expect(sleeps).toEqual([100, 200]);
  });

  it("wraps the last error", async () => {
    await expect(
      withRetry(async () => {
        throw new HttpError(429, "LLM request was rate limited (HTTP 429).");
      }, {
        attempts: 2,
        baseDelayMs: 1,
        timeoutMs: 1000,
        sleep: async () => {},
      }),
    ).rejects.toBeInstanceOf(RetryError);
  });
});

describe("runtime config", () => {
  it("defaults to the offline rules scorer", () => {
    const config = resolveConfig({}, "run", {});
    expect(config.scorerName).toBe("rules");
    expect(config.providerName).toBe("bundled");
    expect(config.reportPath).toBe("reports/eval-rules.md");
  });

  it("requires a key for the LLM scorer and keeps the rules report path unless asked", () => {
    expect(() => resolveConfig({}, "eval", { scorer: "llm" })).toThrow(/LLM_API_KEY/);
    const config = resolveConfig({ LLM_API_KEY: "test", SCORER: "llm" }, "eval", {});
    expect(config.scorerName).toBe("llm");
    expect(config.reportPath).toBe("reports/eval-llm.md");
    expect(resolveConfig({ LLM_API_KEY: "test" }, "eval", { scorer: "llm", report: "custom.md" }).reportPath).toBe(
      "custom.md",
    );
  });

  it("rejects unknown flags and unknown scorer names", () => {
    expect(() => parseArgs(["run", "--scorer"])).toThrow(/Missing value/);
    expect(() => parseArgs(["run", "--nope", "x"])).toThrow(/Unknown flag/);
    expect(() => resolveConfig({}, "run", { scorer: "magic" })).toThrow(/Unknown scorer/);
    expect(() => resolveConfig({}, "run", { provider: "clay" })).toThrow(/Unknown enrichment provider/);
  });
});
