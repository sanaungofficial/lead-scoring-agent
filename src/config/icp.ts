export const CLEARPATH = {
  name: "Clearpath Careers",
  offer:
    "Outplacement programs for employers, and career coaching for mid-career professionals.",
} as const;

export const ICP = {
  employer: {
    employeeMin: 200,
    employeeMax: 5000,
    buyers:
      "HR, People, Talent Development, and L&D leaders who can sponsor a paid program.",
    triggers: [
      "recent layoffs",
      "hiring freeze",
      "reorg",
      "funding",
      "hiring",
      "headcount decline",
    ],
    weakFits: [
      "talent acquisition and recruiting titles",
      "HR business partners and HR managers",
      "learning managers who do not own budget",
    ],
    exclude: [
      "companies under 50 employees",
      "staffing and recruiting agencies",
      "other coaching or outplacement providers",
    ],
  },
  individual: {
    who: "Mid-career professionals with a transition signal, especially after a personal layoff.",
    exclude: ["students", "interns", "coordinators", "assistants", "people with no transition signal"],
  },
} as const;

export const ICP_PROMPT = `You score leads for Clearpath Careers.
Clearpath sells outplacement and career programs to HR, People, Talent Development, and L&D leaders at companies with 200 to 5,000 employees. Layoffs, hiring freezes, reorgs, funding, and hiring are buying triggers. Talent acquisition, HR coordinators, and staffing agencies are weak fits. Companies under 50 employees, and other coaching or outplacement firms, are not buyers.
Clearpath also sells individual coaching to mid-career professionals who show a career transition, especially after a personal layoff. Students and interns are not a fit.
Score 0 to 100 against that profile. Set confidence from 0 to 1 based on how complete the evidence is. Missing headcount on an employer lead should lower confidence. segment must be b2b_employer, mid_career_individual, or none.
Return JSON only, with this shape:
{"score": number, "confidence": number, "reason": string, "segment": "b2b_employer" | "mid_career_individual" | "none"}`;
