import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { InputError } from "../src/errors";
import { csvRecordToLead, csvToRecords, parseCsv, parseLeadList } from "../src/io/csv";
import { loadLeads } from "../src/io/load";
import { repoRoot } from "./helpers";

describe("lead validation", () => {
  it("parses the JSON and CSV datasets to the same leads", () => {
    const fromJson = loadLeads(join(repoRoot, "data/leads.json"));
    const fromCsv = loadLeads(join(repoRoot, "data/leads.csv"));
    expect(fromCsv).toEqual(fromJson);
    expect(fromJson).toHaveLength(50);
  });

  it("keeps commas inside quoted CSV fields", () => {
    const csv = [
      "id,company,domain,person_name,title,email,notes,headcount,recent_layoffs,layoff_count,hiring,hiring_freeze,funding_stage,headcount_trend,career_transition,layoff_affected,reorg",
      'lead_x,Acme,acme.example,Ann Lee,VP of People,ann.lee@acme.example,"hello, there",100,true,,false,,,,,,',
    ].join("\n");
    const leads = parseLeadList(csvToRecords(csv).map((record, index) => csvRecordToLead(record, index)));
    expect(leads[0]?.notes).toBe("hello, there");
    expect(leads[0]?.signals.headcount).toBe(100);
    expect(leads[0]?.signals.recent_layoffs).toBe(true);
    expect(leads[0]?.signals.hiring).toBe(false);
  });

  it("rejects a duplicate id", () => {
    expect(() =>
      parseLeadList([
        { id: "lead_a", company: "Acme", person_name: "Ann" },
        { id: "lead_a", company: "Other", person_name: "Bea" },
      ]),
    ).toThrow(/Duplicate lead id/);
    expect(() => parseLeadList([{ id: "lead_a", company: "Acme" }])).not.toThrow();
  });

  it("rejects a row with neither company nor person", () => {
    expect(() => parseLeadList([{ id: "lead_a", title: "VP of People" }])).toThrow(InputError);
    expect(() => parseLeadList([{ id: "lead_a", title: "VP of People" }])).toThrow(/company or person_name/);
  });

  it("rejects an invalid email", () => {
    expect(() => parseLeadList([{ id: "lead_a", company: "Acme", email: "not-an-email" }])).toThrow(/email/i);
  });

  it("drops unknown fields such as a label on the input row", () => {
    const [lead] = parseLeadList([
      {
        id: "lead_a",
        company: "Acme",
        person_name: "Ann Lee",
        expected_tier: "auto_route",
      },
    ]);
    expect(lead).not.toHaveProperty("expected_tier");
  });

  it("rejects an unterminated quote and a bad boolean", () => {
    expect(() => parseCsv('"unterminated')).toThrow(/unterminated quote/);
    const csv = [
      "id,company,domain,person_name,title,email,notes,headcount,recent_layoffs,layoff_count,hiring,hiring_freeze,funding_stage,headcount_trend,career_transition,layoff_affected,reorg",
      "lead_x,Acme,acme.example,Ann Lee,VP of People,ann.lee@acme.example,,100,yes,,,,,,,,",
    ].join("\n");
    expect(() => parseLeadList(csvToRecords(csv).map((record, index) => csvRecordToLead(record, index)))).toThrow(
      /true or false/,
    );
  });
});
