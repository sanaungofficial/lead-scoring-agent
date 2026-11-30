import { readFileSync } from "node:fs";

import { InputError } from "../errors";
import {
  EnrichmentRecordSchema,
  GoldenFileSchema,
  formatZodIssues,
  type EnrichmentRecord,
  type GoldenLabel,
  type Lead,
} from "../schema";
import { csvRecordToLead, csvToRecords, parseLeadList } from "./csv";

export function readText(path: string): string {
  try {
    return readFileSync(path, "utf8");
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
    if (code === "ENOENT") throw new InputError(`File not found: ${path}`);
    throw new InputError(`Could not read ${path}.`);
  }
}

export function loadLeads(path: string): Lead[] {
  const text = readText(path).replace(/^\uFEFF/, "");
  if (path.toLowerCase().endsWith(".csv")) {
    const records = csvToRecords(text);
    return parseLeadList(records.map((record, index) => csvRecordToLead(record, index)));
  }
  if (!path.toLowerCase().endsWith(".json")) {
    throw new InputError(`Unsupported lead file ${path}. Use a .json or .csv file.`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new InputError(`Lead file is not valid JSON: ${path}`);
  }
  return parseLeadList(parsed);
}

export function loadGolden(path: string): GoldenLabel[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readText(path));
  } catch (error) {
    if (error instanceof InputError) throw error;
    throw new InputError(`Golden file is not valid JSON: ${path}`);
  }
  const result = GoldenFileSchema.safeParse(parsed);
  if (!result.success) {
    throw new InputError(`Invalid golden file: ${formatZodIssues(result.error)}`);
  }
  const seen = new Set<string>();
  for (const label of result.data.labels) {
    if (seen.has(label.id)) throw new InputError(`Duplicate golden id ${label.id}.`);
    seen.add(label.id);
  }
  return result.data.labels;
}

export function loadEnrichment(path: string): EnrichmentRecord[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readText(path));
  } catch (error) {
    if (error instanceof InputError) throw error;
    throw new InputError(`Enrichment file is not valid JSON: ${path}`);
  }
  if (!Array.isArray(parsed)) {
    throw new InputError("Enrichment file must be a JSON array.");
  }
  return parsed.map((item, index) => {
    const result = EnrichmentRecordSchema.safeParse(item);
    if (!result.success) {
      throw new InputError(`Invalid enrichment record ${index}: ${formatZodIssues(result.error)}`);
    }
    if (!result.data.lead_id && !result.data.domain) {
      throw new InputError(`Enrichment record ${index} needs a lead_id or a domain.`);
    }
    return result.data;
  });
}
