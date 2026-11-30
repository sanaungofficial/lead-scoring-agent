import { describe, expect, it } from "vitest";

import { parseScoreContent } from "../src/score/parse";

const valid = {
  score: 82,
  confidence: 0.93,
  reason: "In-band HR buyer with layoffs.",
  segment: "b2b_employer",
};

describe("parseScoreContent", () => {
  it("accepts a JSON object", () => {
    expect(parseScoreContent(JSON.stringify(valid))).toEqual(valid);
  });

  it("accepts fenced JSON and ignores surrounding text", () => {
    const text = `Here is the score:\n\`\`\`json\n${JSON.stringify(valid)}\n\`\`\`\nThanks.`;
    expect(parseScoreContent(text)).toEqual(valid);
  });

  it("strips keys that are not in the contract", () => {
    expect(parseScoreContent(JSON.stringify({ ...valid, persona: "economic_buyer" }))).toEqual(valid);
  });

  it("allows the numeric edges", () => {
    expect(
      parseScoreContent(
        JSON.stringify({ score: 0, confidence: 0, reason: "No fit.", segment: "none" }),
      ).score,
    ).toBe(0);
    expect(
      parseScoreContent(
        JSON.stringify({ score: 100, confidence: 1, reason: "Clear fit.", segment: "mid_career_individual" }),
      ).confidence,
    ).toBe(1);
  });

  it("rejects a score above 100", () => {
    expect(() => parseScoreContent(JSON.stringify({ ...valid, score: 101 }))).toThrow(/validation/i);
  });

  it("rejects confidence above 1", () => {
    expect(() => parseScoreContent(JSON.stringify({ ...valid, confidence: 1.2 }))).toThrow(/validation/i);
  });

  it("rejects a blank reason", () => {
    expect(() => parseScoreContent(JSON.stringify({ ...valid, reason: "  " }))).toThrow(/validation/i);
  });

  it("rejects an unknown segment", () => {
    expect(() => parseScoreContent(JSON.stringify({ ...valid, segment: "enterprise" }))).toThrow(/validation/i);
  });

  it("rejects text that has no JSON object", () => {
    expect(() => parseScoreContent("no json here")).toThrow(/did not contain JSON/);
  });

  it("rejects broken JSON", () => {
    expect(() => parseScoreContent("{score: 10}")).toThrow(/invalid JSON/);
  });
});
