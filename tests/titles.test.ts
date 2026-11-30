import { describe, expect, it } from "vitest";

import { classifyTitle, isCompetitor, isStaffingAgency } from "../src/score/titles";

describe("classifyTitle", () => {
  it("maps buyer titles", () => {
    expect(classifyTitle("VP of People")).toBe("economic_buyer");
    expect(classifyTitle("CHRO")).toBe("economic_buyer");
    expect(classifyTitle("Chief People Officer")).toBe("economic_buyer");
    expect(classifyTitle("SVP Human Resources")).toBe("economic_buyer");
    expect(classifyTitle("Head of HR")).toBe("economic_buyer");
    expect(classifyTitle("VP People Operations")).toBe("economic_buyer");
    expect(classifyTitle("Associate Director of HR")).toBe("economic_buyer");
    expect(classifyTitle("Head of L&D")).toBe("ld_leader");
    expect(classifyTitle("Director of Talent Development")).toBe("ld_leader");
    expect(classifyTitle("Chief Learning Officer")).toBe("ld_leader");
    expect(classifyTitle("Head of Learning and Development")).toBe("ld_leader");
  });

  it("keeps influencers and recruiters out of the buyer bucket", () => {
    expect(classifyTitle("HR Manager")).toBe("hr_influencer");
    expect(classifyTitle("HR Business Partner")).toBe("hr_influencer");
    expect(classifyTitle("People Partner")).toBe("hr_influencer");
    expect(classifyTitle("Learning Manager")).toBe("hr_influencer");
    expect(classifyTitle("VP of Talent Acquisition")).toBe("talent_acquisition");
    expect(classifyTitle("Senior Recruiter")).toBe("talent_acquisition");
  });

  it("separates juniors, vague titles, and unrelated titles", () => {
    expect(classifyTitle("Marketing Intern")).toBe("junior");
    expect(classifyTitle("People Operations Coordinator")).toBe("junior");
    expect(classifyTitle("Warehouse Associate")).toBe("junior");
    expect(classifyTitle("Student Career Advisor")).toBe("junior");
    expect(classifyTitle("Director")).toBe("unclear");
    expect(classifyTitle("")).toBe("unclear");
    expect(classifyTitle("Software Engineer")).toBe("unrelated");
    expect(classifyTitle("Office Manager")).toBe("unrelated");
    expect(classifyTitle("People Experience Lead")).toBe("unrelated");
  });

  it("treats Chief of Staff as mid-career because the word Staff matches a seniority rule", () => {
    expect(classifyTitle("Chief of Staff")).toBe("mid_career");
    expect(classifyTitle("Senior Product Manager")).toBe("mid_career");
    expect(classifyTitle("Director of Engineering")).toBe("mid_career");
  });

  it("flags competitors and staffing firms from the company name or domain", () => {
    expect(isCompetitor("Pathwise Coaching", "pathwise-coaching.example")).toBe(true);
    expect(isCompetitor("Pond and Pine Outplacement", "pondpine-outplacement.example")).toBe(true);
    expect(isCompetitor("Northwind Logistics", "northwind-logistics.example")).toBe(false);
    expect(isStaffingAgency("Peak Staffing", "peakstaffing.example")).toBe(true);
    expect(isStaffingAgency("Kite Software", "kite-software.example")).toBe(false);
  });
});
