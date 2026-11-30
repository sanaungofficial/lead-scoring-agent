import { describe, expect, it } from "vitest";

import { accuracy, confusionMatrix, formatMetric, tierStats, type EvalPair } from "../src/eval/metrics";

function pair(
  id: string,
  expected: EvalPair["expected"],
  predicted: EvalPair["predicted"],
): EvalPair {
  return {
    id,
    expected,
    predicted,
    score: 50,
    confidence: 0.8,
    reason: "reason",
    rationale: "rationale",
    queue_reason: "mid_score",
  };
}

describe("eval math", () => {
  const pairs = [
    pair("1", "auto_route", "auto_route"),
    pair("2", "auto_route", "human_review"),
    pair("3", "human_review", "human_review"),
    pair("4", "human_review", "human_review"),
    pair("5", "disqualify", "disqualify"),
    pair("6", "disqualify", "auto_route"),
  ];

  it("computes accuracy", () => {
    expect(accuracy(pairs)).toBeCloseTo(4 / 6);
    expect(accuracy([])).toBe(0);
  });

  it("builds a confusion matrix with labeled rows and predicted columns", () => {
    const matrix = confusionMatrix(pairs);
    expect(matrix.auto_route).toEqual({ auto_route: 1, human_review: 1, disqualify: 0 });
    expect(matrix.human_review).toEqual({ auto_route: 0, human_review: 2, disqualify: 0 });
    expect(matrix.disqualify).toEqual({ auto_route: 1, human_review: 0, disqualify: 1 });
  });

  it("computes precision, recall, and f1", () => {
    const stats = tierStats(confusionMatrix(pairs));
    expect(stats.auto_route.precision).toBeCloseTo(0.5);
    expect(stats.auto_route.recall).toBeCloseTo(0.5);
    expect(stats.auto_route.labeled).toBe(2);
    expect(stats.auto_route.predicted).toBe(2);
    expect(stats.human_review.precision).toBeCloseTo(2 / 3);
    expect(stats.human_review.recall).toBeCloseTo(1);
    expect(stats.human_review.f1).toBeCloseTo((2 * (2 / 3) * 1) / (2 / 3 + 1));
    expect(stats.disqualify.precision).toBeCloseTo(1);
    expect(stats.disqualify.recall).toBeCloseTo(0.5);
  });

  it("returns an F1 of zero when precision and recall are both zero", () => {
    const swapped = [
      pair("1", "auto_route", "human_review"),
      pair("2", "human_review", "auto_route"),
    ];
    const stats = tierStats(confusionMatrix(swapped));
    expect(stats.auto_route.precision).toBe(0);
    expect(stats.auto_route.recall).toBe(0);
    expect(stats.auto_route.f1).toBe(0);
    expect(formatMetric(0)).toBe("0.000");
  });

  it("returns n/a when a tier was never predicted or never labeled", () => {
    const onlyAuto = [pair("1", "auto_route", "auto_route")];
    const stats = tierStats(confusionMatrix(onlyAuto));
    expect(stats.disqualify.precision).toBeNull();
    expect(stats.disqualify.recall).toBeNull();
    expect(stats.disqualify.f1).toBeNull();
    expect(formatMetric(null)).toBe("n/a");
    expect(formatMetric(2 / 3)).toBe("0.667");
  });
});
