import { ROUTING } from "../config/rubric";
import type { Tier } from "../schema";

export type QueueReason =
  | "low_confidence"
  | "high_score_high_confidence"
  | "low_score"
  | "mid_score";

export type RoutingDecision = {
  tier: Tier;
  queue_reason: QueueReason;
};

export function routeLead(score: number, confidence: number): RoutingDecision {
  if (confidence < ROUTING.reviewMinConfidence) {
    return { tier: "human_review", queue_reason: "low_confidence" };
  }
  if (score >= ROUTING.autoMinScore) {
    return { tier: "auto_route", queue_reason: "high_score_high_confidence" };
  }
  if (score < ROUTING.disqualifyBelowScore) {
    return { tier: "disqualify", queue_reason: "low_score" };
  }
  return { tier: "human_review", queue_reason: "mid_score" };
}
