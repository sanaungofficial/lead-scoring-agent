export const PERSONA_POINTS = {
  economic_buyer: 40,
  ld_leader: 38,
  hr_influencer: 20,
  talent_acquisition: 16,
  mid_career: 34,
  junior: 4,
  unrelated: 6,
  unclear: 12,
} as const;

export const SIZE_POINTS = {
  inBand: 26,
  borderline: 10,
  midLarge: 6,
  veryLarge: 4,
  under100: 2,
  under50: 0,
  unknownEmployer: 8,
  individualKnown: 4,
} as const;

export const SIGNAL_POINTS = {
  layoffEmployer: 16,
  layoffAffected: 18,
  careerTransition: 20,
  reorgOrFreeze: 8,
  funding: 8,
  hiring: 6,
  headcountDecline: 8,
  headcountGrowth: 4,
  cap: 40,
} as const;

export const PENALTIES = {
  under50: 18,
  under100: 12,
  competitor: 45,
  staffingAgency: 25,
} as const;

export const ROUTING = {
  autoMinScore: 70,
  disqualifyBelowScore: 40,
  reviewMinConfidence: 0.75,
} as const;

export const CONFIDENCE = {
  base: 0.55,
  specificTitle: 0.2,
  vagueTitle: 0.05,
  knownHeadcount: 0.15,
  knownDomain: 0.08,
  missingDomain: 0.12,
  anySignal: 0.07,
  missingHeadcountEmployer: 0.22,
  unclearTitle: 0.18,
  min: 0.2,
  max: 0.93,
} as const;

export const EMPLOYEE_BAND = {
  min: 200,
  max: 5000,
  borderLow: 100,
  borderHigh: 8000,
  midLargeMax: 15000,
  tiny: 50,
} as const;
