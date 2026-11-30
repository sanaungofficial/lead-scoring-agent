import { describe, expect, it } from "vitest";

import { applyEligibility } from "../src/route/policy";
import { routeLead } from "../src/route/router";
import { scoreLead } from "../src/score/rulesScorer";
import { enriched } from "./helpers";

function decided(overrides: Parameters<typeof enriched>[0]) {
  const score = scoreLead(enriched(overrides));
  return { ...score, tier: routeLead(score.score, score.confidence).tier };
}

describe("rules scorer", () => {
  it("scores an in-band HR buyer with layoffs as auto_route", () => {
    const result = decided({
      title: "VP of People",
      signals: { headcount: 2400, recent_layoffs: true, layoff_count: 180 },
    });
    expect(result.score).toBe(82);
    expect(result.confidence).toBe(0.93);
    expect(result.segment).toBe("b2b_employer");
    expect(result.tier).toBe("auto_route");
  });

  it("treats 200 and 5,000 as inside the band and 199 and 5,001 as outside", () => {
    const layoff = { recent_layoffs: true };
    expect(decided({ signals: { headcount: 200, ...layoff } }).tier).toBe("auto_route");
    expect(decided({ signals: { headcount: 5000, ...layoff } }).tier).toBe("auto_route");
    expect(decided({ signals: { headcount: 199, ...layoff } }).tier).toBe("human_review");
    expect(decided({ signals: { headcount: 5001, ...layoff } }).tier).toBe("human_review");
  });

  it("disqualifies a tiny employer and reviews a company just under 100 employees", () => {
    expect(decided({ signals: { headcount: 42, recent_layoffs: true } }).tier).toBe("disqualify");
    expect(decided({ signals: { headcount: 80, recent_layoffs: true } }).tier).toBe("human_review");
  });

  it("does not auto-route an employer buyer when headcount is missing", () => {
    const result = decided({
      title: "CHRO",
      signals: { recent_layoffs: true },
    });
    expect(result.score).toBe(64);
    expect(result.confidence).toBe(0.68);
    expect(result.tier).toBe("human_review");
    expect(result.reason).toContain("headcount is missing");
  });

  it("ignores free-text notes and the research summary", () => {
    const signals = { headcount: 2200, recent_layoffs: true, layoff_count: 200 };
    const base = enriched({
      title: "People Experience Lead",
      company: "Silverline Devices",
      domain: "silverline-devices.example",
      signals,
    });
    const withNotes = enriched({
      ...base,
      notes: "Owns the employee experience budget and is the likely buyer for outplacement.",
      research_summary: "A researcher would call this person the likely buyer.",
    });
    expect(scoreLead(withNotes)).toEqual(scoreLead(base));
    expect(scoreLead(base).reason.toLowerCase()).not.toContain("likely buyer");
    expect(decided({ ...base }).tier).toBe("disqualify");
  });

  it("auto-routes a mid-career person only when transition and personal layoff are both present", () => {
    expect(
      decided({
        title: "Senior Product Manager",
        signals: { headcount: 600, career_transition: true, layoff_affected: true },
      }).tier,
    ).toBe("auto_route");
    expect(
      decided({
        title: "Principal Designer",
        signals: { headcount: 900, career_transition: true },
      }).tier,
    ).toBe("human_review");
    expect(
      decided({
        title: "Senior Manager",
        signals: { headcount: 1100 },
      }).tier,
    ).toBe("disqualify");
  });

  it("lowers confidence when an individual lead has no domain", () => {
    const result = decided({
      company: "Independent",
      domain: "",
      title: "Director of Engineering",
      signals: { career_transition: true, layoff_affected: true },
    });
    expect(result.score).toBeGreaterThanOrEqual(70);
    expect(result.confidence).toBeLessThan(0.75);
    expect(result.tier).toBe("human_review");
  });

  it("does not let stacked signals auto-route an excluded company or a non-budget title", () => {
    const signals = {
      headcount: 400,
      recent_layoffs: true,
      reorg: true,
      funding_stage: "Series B",
      hiring: true,
    };
    const agency = scoreLead(
      enriched({
        company: "Peak Staffing",
        domain: "peakstaffing.example",
        title: "CHRO",
        signals,
      }),
    );
    const agencyDecision = applyEligibility(
      enriched({
        company: "Peak Staffing",
        domain: "peakstaffing.example",
        title: "CHRO",
        signals,
      }),
      agency,
    );
    expect(agency.score).toBeGreaterThanOrEqual(70);
    expect(agencyDecision.decision.tier).toBe("disqualify");

    const influencer = scoreLead(
      enriched({
        title: "HR Manager",
        signals: { ...signals, headcount: 2200 },
      }),
    );
    const influencerDecision = applyEligibility(
      enriched({
        title: "HR Manager",
        signals: { ...signals, headcount: 2200 },
      }),
      influencer,
    );
    expect(influencer.score).toBeGreaterThanOrEqual(70);
    expect(influencerDecision.decision.tier).toBe("human_review");
  });

  it("disqualifies competitors and staffing agencies", () => {
    expect(
      decided({
        company: "Pathwise Coaching",
        domain: "pathwise-coaching.example",
        signals: { headcount: 400, recent_layoffs: true },
      }).tier,
    ).toBe("disqualify");
    expect(
      decided({
        company: "Peak Staffing",
        domain: "peakstaffing.example",
        title: "Senior Recruiter",
        signals: { headcount: 300, hiring: true },
      }).tier,
    ).toBe("disqualify");
  });
});
