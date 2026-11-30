import { z, type ZodError } from "zod";

export const TIERS = ["auto_route", "human_review", "disqualify"] as const;
export const TierSchema = z.enum(TIERS);
export type Tier = z.infer<typeof TierSchema>;

export const SegmentSchema = z.enum(["b2b_employer", "mid_career_individual", "none"]);
export type Segment = z.infer<typeof SegmentSchema>;

export const HeadcountTrendSchema = z.enum(["growth", "decline", "flat", "unknown"]);
export type HeadcountTrend = z.infer<typeof HeadcountTrendSchema>;

export const SignalsSchema = z.object({
  headcount: z.number().int().nonnegative().nullable().optional(),
  recent_layoffs: z.boolean().optional(),
  layoff_count: z.number().int().nonnegative().optional(),
  hiring: z.boolean().optional(),
  hiring_freeze: z.boolean().optional(),
  funding_stage: z.string().trim().min(1).optional(),
  headcount_trend: HeadcountTrendSchema.optional(),
  career_transition: z.boolean().optional(),
  layoff_affected: z.boolean().optional(),
  reorg: z.boolean().optional(),
});
export type Signals = z.infer<typeof SignalsSchema>;

const emptyToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

export const LeadSchema = z
  .object({
    id: z.string().trim().min(1, "id is required"),
    company: z.string().trim().default(""),
    domain: z.string().trim().default(""),
    person_name: z.string().trim().default(""),
    title: z.string().trim().default(""),
    email: z
      .preprocess(emptyToUndefined, z.string().trim().email("email is invalid").optional())
      .transform((value) => value ?? ""),
    signals: SignalsSchema.default({}),
    notes: z.string().default(""),
  })
  .superRefine((lead, ctx) => {
    if (!lead.company && !lead.person_name) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "company or person_name is required",
        path: ["company"],
      });
    }
    if (lead.domain && !lead.domain.includes(".")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "domain must contain a dot",
        path: ["domain"],
      });
    }
  });

export type Lead = z.infer<typeof LeadSchema>;

export type EnrichedLead = Lead & {
  industry: string;
  research_summary: string;
  sources: string[];
};

export const ScoreSchema = z.object({
  score: z.number().min(0).max(100),
  confidence: z.number().min(0).max(1),
  reason: z.string().trim().min(1).max(600),
  segment: SegmentSchema,
});
export type Score = z.infer<typeof ScoreSchema>;

export class ScoreParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ScoreParseError";
  }
}

export function formatZodIssues(error: ZodError, prefix = ""): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join(".") : "";
      const location = [prefix, path].filter(Boolean).join(".");
      return location ? `${location}: ${issue.message}` : issue.message;
    })
    .join("; ");
}

export function canonicalSignals(signals: Signals): Signals {
  const next: Signals = {};
  if (signals.headcount !== undefined && signals.headcount !== null) {
    next.headcount = signals.headcount;
  }
  if (signals.recent_layoffs !== undefined) next.recent_layoffs = signals.recent_layoffs;
  if (signals.layoff_count !== undefined) next.layoff_count = signals.layoff_count;
  if (signals.hiring !== undefined) next.hiring = signals.hiring;
  if (signals.hiring_freeze !== undefined) next.hiring_freeze = signals.hiring_freeze;
  if (signals.funding_stage) next.funding_stage = signals.funding_stage;
  if (signals.headcount_trend !== undefined) next.headcount_trend = signals.headcount_trend;
  if (signals.career_transition !== undefined) next.career_transition = signals.career_transition;
  if (signals.layoff_affected !== undefined) next.layoff_affected = signals.layoff_affected;
  if (signals.reorg !== undefined) next.reorg = signals.reorg;
  return next;
}

export const GoldenFileSchema = z.object({
  version: z.literal(1),
  labels: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        expected_tier: TierSchema,
        rationale: z.string().trim().min(1),
      }),
    )
    .min(1),
});

export type GoldenLabel = z.infer<typeof GoldenFileSchema>["labels"][number];

export const EnrichmentRecordSchema = z.object({
  lead_id: z.string().trim().min(1).optional(),
  domain: z.string().trim().min(1).optional(),
  company: z.string().optional(),
  industry: z.string().optional(),
  research_summary: z.string().optional(),
  sources: z.array(z.string()).optional(),
  signals: SignalsSchema.optional(),
});
export type EnrichmentRecord = z.infer<typeof EnrichmentRecordSchema>;
