import { TIERS, type Tier } from "../schema";

export type EvalPair = {
  id: string;
  expected: Tier;
  predicted: Tier;
  score: number;
  confidence: number;
  reason: string;
  rationale: string;
  queue_reason: string;
};

export type TierStats = {
  precision: number | null;
  recall: number | null;
  f1: number | null;
  labeled: number;
  predicted: number;
};

export type ConfusionMatrix = Record<Tier, Record<Tier, number>>;

export function emptyMatrix(): ConfusionMatrix {
  const matrix = {} as ConfusionMatrix;
  for (const expected of TIERS) {
    matrix[expected] = { auto_route: 0, human_review: 0, disqualify: 0 };
  }
  return matrix;
}

export function confusionMatrix(pairs: EvalPair[]): ConfusionMatrix {
  const matrix = emptyMatrix();
  for (const pair of pairs) {
    matrix[pair.expected][pair.predicted] += 1;
  }
  return matrix;
}

export function accuracy(pairs: EvalPair[]): number {
  if (pairs.length === 0) return 0;
  const correct = pairs.filter((pair) => pair.expected === pair.predicted).length;
  return correct / pairs.length;
}

export function tierStats(matrix: ConfusionMatrix): Record<Tier, TierStats> {
  const stats = {} as Record<Tier, TierStats>;
  for (const tier of TIERS) {
    const truePositive = matrix[tier][tier];
    const labeled = TIERS.reduce((sum, predicted) => sum + matrix[tier][predicted], 0);
    const predicted = TIERS.reduce((sum, expected) => sum + matrix[expected][tier], 0);
    const falsePositive = predicted - truePositive;
    const falseNegative = labeled - truePositive;
    const precision =
      truePositive + falsePositive === 0 ? null : truePositive / (truePositive + falsePositive);
    const recall =
      truePositive + falseNegative === 0 ? null : truePositive / (truePositive + falseNegative);
    const f1 =
      precision === null || recall === null
        ? null
        : precision + recall === 0
          ? 0
          : (2 * precision * recall) / (precision + recall);
    stats[tier] = { precision, recall, f1, labeled, predicted };
  }
  return stats;
}

export function formatMetric(value: number | null): string {
  if (value === null) return "n/a";
  return value.toFixed(3);
}
