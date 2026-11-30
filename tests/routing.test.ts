import { describe, expect, it } from "vitest";

import { ROUTING } from "../src/config/rubric";
import { routeLead } from "../src/route/router";

describe("routeLead", () => {
  it("uses the published thresholds", () => {
    expect(ROUTING.autoMinScore).toBe(70);
    expect(ROUTING.disqualifyBelowScore).toBe(40);
    expect(ROUTING.reviewMinConfidence).toBe(0.75);
  });

  it("auto-routes a high score when confidence is high enough", () => {
    expect(routeLead(70, 0.75)).toEqual({
      tier: "auto_route",
      queue_reason: "high_score_high_confidence",
    });
    expect(routeLead(90, 0.93).tier).toBe("auto_route");
  });

  it("sends low confidence to a person before trusting a high or low score", () => {
    expect(routeLead(90, 0.74)).toEqual({ tier: "human_review", queue_reason: "low_confidence" });
    expect(routeLead(10, 0.5)).toEqual({ tier: "human_review", queue_reason: "low_confidence" });
  });

  it("disqualifies a low score only when confidence clears the bar", () => {
    expect(routeLead(39, 0.9)).toEqual({ tier: "disqualify", queue_reason: "low_score" });
    expect(routeLead(0, 0.75).tier).toBe("disqualify");
  });

  it("keeps the middle of the scale for review", () => {
    expect(routeLead(40, 0.9)).toEqual({ tier: "human_review", queue_reason: "mid_score" });
    expect(routeLead(69, 0.9)).toEqual({ tier: "human_review", queue_reason: "mid_score" });
  });
});
