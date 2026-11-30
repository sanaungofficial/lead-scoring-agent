export type Persona =
  | "economic_buyer"
  | "ld_leader"
  | "hr_influencer"
  | "talent_acquisition"
  | "mid_career"
  | "junior"
  | "unrelated"
  | "unclear";

export function isB2bPersona(persona: Persona): boolean {
  return (
    persona === "economic_buyer" ||
    persona === "ld_leader" ||
    persona === "hr_influencer" ||
    persona === "talent_acquisition"
  );
}

function isJunior(title: string): boolean {
  if (/\b(intern|student|coordinator|assistant)\b/i.test(title)) return true;
  if (/\bjunior\b/i.test(title)) return true;
  if (/\bassociate\b/i.test(title) && !/\bassociate\s+(director|vice|vp)\b/i.test(title)) return true;
  return false;
}

function isEconomicBuyer(title: string): boolean {
  return (
    /\bchro\b/i.test(title) ||
    /chief\s+people\s+officer/i.test(title) ||
    /chief\s+human\s+resources\s+officer/i.test(title) ||
    /\b(vp|vice\s+president|svp|senior\s+vice\s+president)\b.*\b(people|hr|human\s+resources)\b/i.test(
      title,
    ) ||
    /\bhead\s+of\s+(people|hr|human\s+resources)\b/i.test(title) ||
    /\bdirector\s+of\s+(people|hr|human\s+resources)\b/i.test(title) ||
    /\bvp\s+people\s+operations\b/i.test(title)
  );
}

function isLearningLeader(title: string): boolean {
  return (
    /chief\s+learning\s+officer/i.test(title) ||
    /\b(head|director|vp|vice\s+president)\s+of\s+(l&d|learning(?:\s+and\s+development)?|talent\s+development)\b/i.test(
      title,
    )
  );
}

function isInfluencer(title: string): boolean {
  return (
    /\bhrbp\b/i.test(title) ||
    /\bhr\s+business\s+partner\b/i.test(title) ||
    /\bpeople\s+partner\b/i.test(title) ||
    /\bhr\s+manager\b/i.test(title) ||
    /\blearning\s+manager\b/i.test(title) ||
    /\bl&d\s+manager\b/i.test(title)
  );
}

export function classifyTitle(title: string): Persona {
  const value = title.trim();
  if (!value) return "unclear";
  if (isJunior(value)) return "junior";
  if (/\b(recruiter|recruiting|talent\s+acquisition|sourcer)\b/i.test(value)) {
    return "talent_acquisition";
  }
  if (isEconomicBuyer(value)) return "economic_buyer";
  if (isLearningLeader(value)) return "ld_leader";
  if (isInfluencer(value)) return "hr_influencer";
  if (
    /\b(senior|staff|principal)\b/i.test(value) ||
    /\bdirector\s+of\b/i.test(value) ||
    /\bhead\s+of\b/i.test(value)
  ) {
    return "mid_career";
  }
  if (/^(director|manager|senior\s+manager)$/i.test(value)) return "unclear";
  return "unrelated";
}

export function isCompetitor(company: string, domain: string): boolean {
  return /\b(coaching|outplacement)\b/i.test(`${company} ${domain}`);
}

export function isStaffingAgency(company: string, domain: string): boolean {
  return (
    /\bstaffing\b/i.test(`${company} ${domain}`) ||
    /\brecruiting\s+agency\b/i.test(`${company} ${domain}`)
  );
}
