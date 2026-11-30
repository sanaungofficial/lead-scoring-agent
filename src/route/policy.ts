import type { EnrichedLead, Score } from "../schema";
import { classifyTitle, isCompetitor, isStaffingAgency } from "../score/titles";
import { routeLead, type RoutingDecision } from "./router";

const POLICY_NOTE_LIMIT = 600;

function appendReason(score: Score, note: string): Score {
  const reason = `${score.reason} ${note}`.trim();
  return { ...score, reason: reason.slice(0, POLICY_NOTE_LIMIT) };
}

export function applyEligibility(
  lead: EnrichedLead,
  score: Score,
): { score: Score; decision: RoutingDecision } {
  const base = routeLead(score.score, score.confidence);
  const excluded = isCompetitor(lead.company, lead.domain) || isStaffingAgency(lead.company, lead.domain);
  if (excluded && base.tier !== "disqualify") {
    return {
      score: appendReason(
        score,
        "The company is a staffing agency or a coaching or outplacement competitor, so the point total cannot keep it in play.",
      ),
      decision: { tier: "disqualify", queue_reason: "low_score" },
    };
  }

  const persona = classifyTitle(lead.title);
  const notBudgetOwner = persona === "hr_influencer" || persona === "talent_acquisition";
  if (notBudgetOwner && base.tier === "auto_route") {
    return {
      score: appendReason(
        score,
        "This title does not own the program budget, so extra signals cannot auto-route the lead.",
      ),
      decision: { tier: "human_review", queue_reason: "mid_score" },
    };
  }

  return { score, decision: base };
}
