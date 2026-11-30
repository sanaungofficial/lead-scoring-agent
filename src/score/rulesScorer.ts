import { CONFIDENCE, EMPLOYEE_BAND, PENALTIES, PERSONA_POINTS, SIGNAL_POINTS, SIZE_POINTS } from "../config/rubric";
import type { EnrichedLead, Score, Segment, Signals } from "../schema";
import {
  classifyTitle,
  isB2bPersona,
  isCompetitor,
  isStaffingAgency,
  type Persona,
} from "./titles";

export type Scorer = {
  readonly name: string;
  score(lead: EnrichedLead): Promise<Score>;
};

type SignalBreakdown = {
  total: number;
  notes: string[];
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function clamp(min: number, max: number, value: number): number {
  return Math.min(max, Math.max(min, value));
}

function formatInt(value: number): string {
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function headcountOf(signals: Signals): number | null {
  if (typeof signals.headcount !== "number") return null;
  return signals.headcount;
}

function segmentFor(persona: Persona): Segment {
  if (isB2bPersona(persona)) return "b2b_employer";
  if (persona === "mid_career") return "mid_career_individual";
  return "none";
}

function sizePoints(employees: number | null, b2b: boolean): number {
  if (!b2b) return employees === null ? 0 : SIZE_POINTS.individualKnown;
  if (employees === null) return SIZE_POINTS.unknownEmployer;
  if (employees >= EMPLOYEE_BAND.min && employees <= EMPLOYEE_BAND.max) return SIZE_POINTS.inBand;
  if (
    (employees >= EMPLOYEE_BAND.borderLow && employees < EMPLOYEE_BAND.min) ||
    (employees > EMPLOYEE_BAND.max && employees <= EMPLOYEE_BAND.borderHigh)
  ) {
    return SIZE_POINTS.borderline;
  }
  if (employees > EMPLOYEE_BAND.borderHigh && employees <= EMPLOYEE_BAND.midLargeMax) {
    return SIZE_POINTS.midLarge;
  }
  if (employees < EMPLOYEE_BAND.tiny) return SIZE_POINTS.under50;
  if (employees < EMPLOYEE_BAND.borderLow) return SIZE_POINTS.under100;
  return SIZE_POINTS.veryLarge;
}

function smallCompanyPenalty(employees: number | null, b2b: boolean): number {
  if (!b2b || employees === null) return 0;
  if (employees < EMPLOYEE_BAND.tiny) return PENALTIES.under50;
  if (employees < EMPLOYEE_BAND.borderLow) return PENALTIES.under100;
  return 0;
}

function signalPoints(signals: Signals, persona: Persona, b2b: boolean): SignalBreakdown {
  let total = 0;
  const notes: string[] = [];
  const individual = persona === "mid_career" || persona === "unclear";

  if (signals.recent_layoffs === true && b2b) {
    total += SIGNAL_POINTS.layoffEmployer;
    notes.push("Recent layoffs support an outplacement offer.");
  }
  if (signals.layoff_affected === true && individual) {
    total += SIGNAL_POINTS.layoffAffected;
    notes.push("The person was affected by a layoff.");
  }
  if (signals.career_transition === true && individual) {
    total += SIGNAL_POINTS.careerTransition;
    notes.push("The person has a career-transition flag.");
  }
  if ((signals.reorg === true || signals.hiring_freeze === true) && b2b) {
    total += SIGNAL_POINTS.reorgOrFreeze;
    if (signals.reorg === true) notes.push("A reorg is a workforce-change signal.");
    if (signals.hiring_freeze === true) notes.push("A hiring freeze is a workforce-change signal.");
  }
  if (signals.funding_stage && b2b) {
    total += SIGNAL_POINTS.funding;
    notes.push(`Funding stage ${signals.funding_stage} supports a growth or manager-training offer.`);
  }
  if (signals.hiring === true && b2b) {
    total += SIGNAL_POINTS.hiring;
    notes.push("Active hiring supports onboarding or career-path coaching.");
  }
  if (signals.headcount_trend === "decline" && b2b && signals.recent_layoffs !== true) {
    total += SIGNAL_POINTS.headcountDecline;
    notes.push("Headcount is declining.");
  }
  if (signals.headcount_trend === "growth" && b2b && signals.hiring !== true) {
    total += SIGNAL_POINTS.headcountGrowth;
    notes.push("Headcount is growing.");
  }

  if (notes.length === 0) notes.push("No scoring trigger applied for this persona.");
  const capped = Math.min(SIGNAL_POINTS.cap, total);
  if (capped < total) notes.push("Signal points are capped.");
  return { total: capped, notes };
}

function confidenceFor(
  lead: EnrichedLead,
  persona: Persona,
  b2b: boolean,
  employees: number | null,
): number {
  let value = CONFIDENCE.base;
  const specific =
    persona === "economic_buyer" ||
    persona === "ld_leader" ||
    persona === "hr_influencer" ||
    persona === "talent_acquisition" ||
    persona === "mid_career" ||
    persona === "junior" ||
    persona === "unrelated";
  value += specific ? CONFIDENCE.specificTitle : CONFIDENCE.vagueTitle;
  if (employees !== null) value += CONFIDENCE.knownHeadcount;
  if (lead.domain) value += CONFIDENCE.knownDomain;
  else value -= CONFIDENCE.missingDomain;
  if (hasSignal(lead.signals)) value += CONFIDENCE.anySignal;
  if (employees === null && b2b) value -= CONFIDENCE.missingHeadcountEmployer;
  if (persona === "unclear") value -= CONFIDENCE.unclearTitle;
  return clamp(CONFIDENCE.min, CONFIDENCE.max, round2(value));
}

function hasSignal(signals: Signals): boolean {
  return (
    signals.recent_layoffs === true ||
    signals.hiring === true ||
    signals.hiring_freeze === true ||
    signals.reorg === true ||
    signals.career_transition === true ||
    signals.layoff_affected === true ||
    Boolean(signals.funding_stage) ||
    signals.headcount_trend === "growth" ||
    signals.headcount_trend === "decline"
  );
}

function personaSentence(title: string, persona: Persona): string {
  const quoted = title.trim() ? `"${title.trim()}"` : "blank";
  switch (persona) {
    case "economic_buyer":
      return `Title ${quoted} matches an HR or People economic buyer.`;
    case "ld_leader":
      return `Title ${quoted} matches an L&D or talent development leader.`;
    case "hr_influencer":
      return `Title ${quoted} matches an HR influencer who is unlikely to own the budget.`;
    case "talent_acquisition":
      return `Title ${quoted} matches talent acquisition, which is adjacent to the buyer but not the program owner.`;
    case "mid_career":
      return `Title ${quoted} matches a mid-career professional.`;
    case "junior":
      return `Title ${quoted} matches a junior role, student, or intern.`;
    case "unclear":
      return `Title ${quoted} is too vague to classify.`;
    case "unrelated":
      return `Title ${quoted} does not match a buyer or a mid-career coaching profile.`;
  }
}

function sizeSentence(employees: number | null, b2b: boolean): string {
  if (!b2b) {
    if (employees === null) return "Company size is not used for this title.";
    return `Company headcount is ${formatInt(employees)}. For this title, headcount is context only.`;
  }
  if (employees === null) return "Company headcount is missing, so the size check is incomplete.";
  const printed = formatInt(employees);
  if (employees >= EMPLOYEE_BAND.min && employees <= EMPLOYEE_BAND.max) {
    return `Company headcount is ${printed}, inside the 200 to 5,000 employee band.`;
  }
  if (employees >= EMPLOYEE_BAND.borderLow && employees < EMPLOYEE_BAND.min) {
    return `Company headcount is ${printed}, just under the 200 employee minimum.`;
  }
  if (employees > EMPLOYEE_BAND.max && employees <= EMPLOYEE_BAND.borderHigh) {
    return `Company headcount is ${printed}, above the 5,000 employee maximum.`;
  }
  if (employees < EMPLOYEE_BAND.tiny) {
    return `Company headcount is ${printed}, well below the employer band.`;
  }
  return `Company headcount is ${printed}, outside the 200 to 5,000 employer band.`;
}

function confidenceSentence(persona: Persona, employees: number | null, domain: string, b2b: boolean): string {
  if (employees === null && b2b) {
    return "Confidence is limited because headcount is missing for an employer buyer.";
  }
  if (!domain) return "Confidence is limited because the company domain is missing.";
  if (persona === "unclear") return "Confidence is limited because the title is vague.";
  return "Title and company facts are specific.";
}

export function scoreLead(lead: EnrichedLead): Score {
  const persona = classifyTitle(lead.title);
  const employees = headcountOf(lead.signals);
  const b2b = isB2bPersona(persona);
  const signals = signalPoints(lead.signals, persona, b2b);
  const competitor = isCompetitor(lead.company, lead.domain);
  const agency = isStaffingAgency(lead.company, lead.domain);
  const penalty =
    smallCompanyPenalty(employees, b2b) +
    (competitor ? PENALTIES.competitor : 0) +
    (agency ? PENALTIES.staffingAgency : 0);
  const score = clamp(
    0,
    100,
    PERSONA_POINTS[persona] + sizePoints(employees, b2b) + signals.total - penalty,
  );
  const confidence = confidenceFor(lead, persona, b2b, employees);
  const parts = [
    personaSentence(lead.title, persona),
    sizeSentence(employees, b2b),
    signals.notes.join(" "),
  ];
  if (competitor) {
    parts.push("The company looks like a coaching or outplacement provider, so it is treated as a competitor.");
  }
  if (agency) {
    parts.push("The company looks like a staffing agency, which is outside the buyer set.");
  }
  if (smallCompanyPenalty(employees, b2b) > 0) {
    parts.push("The company is too small for an employer contract.");
  }
  parts.push(confidenceSentence(persona, employees, lead.domain, b2b));
  parts.push(`Score ${score} out of 100. Confidence ${confidence.toFixed(2)}.`);
  const reason = parts.join(" ").slice(0, 600);
  return {
    score,
    confidence,
    reason,
    segment: segmentFor(persona),
  };
}

export class RulesScorer implements Scorer {
  readonly name = "rules";

  async score(lead: EnrichedLead): Promise<Score> {
    return scoreLead(lead);
  }
}
