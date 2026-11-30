import { InputError } from "../errors";
import { canonicalSignals, LeadSchema, type Lead, type Signals } from "../schema";

export const LEAD_CSV_COLUMNS = [
  "id",
  "company",
  "domain",
  "person_name",
  "title",
  "email",
  "notes",
  "headcount",
  "recent_layoffs",
  "layoff_count",
  "hiring",
  "hiring_freeze",
  "funding_stage",
  "headcount_trend",
  "career_transition",
  "layoff_affected",
  "reorg",
] as const;

const BOOLEAN_COLUMNS = new Set([
  "recent_layoffs",
  "hiring",
  "hiring_freeze",
  "career_transition",
  "layoff_affected",
  "reorg",
]);

const NUMBER_COLUMNS = new Set(["headcount", "layoff_count"]);

export function parseCsv(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (char === undefined) continue;
    if (inQuotes) {
      if (char === '"') {
        if (input[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
      continue;
    }
    if (char === ",") {
      row.push(field);
      field = "";
      continue;
    }
    if (char === "\n") {
      row.push(field);
      field = "";
      if (!(row.length === 1 && row[0] === "")) rows.push(row);
      row = [];
      continue;
    }
    field += char;
  }

  if (inQuotes) throw new InputError("CSV has an unterminated quote.");
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export function csvToRecords(text: string): Record<string, string>[] {
  const rows = parseCsv(text);
  const header = rows[0];
  if (!header || header.every((cell) => cell.trim() === "")) {
    throw new InputError("CSV is empty.");
  }
  return rows.slice(1).map((cells, index) => {
    if (cells.length !== header.length) {
      throw new InputError(
        `CSV row ${index + 2} has ${cells.length} columns, expected ${header.length}.`,
      );
    }
    const record: Record<string, string> = {};
    header.forEach((key, cellIndex) => {
      record[key.trim()] = cells[cellIndex] ?? "";
    });
    return record;
  });
}

function parseBoolCell(value: string, column: string, rowLabel: string): boolean {
  const normalized = value.trim().toLowerCase();
  if (normalized === "true") return true;
  if (normalized === "false") return false;
  throw new InputError(`${rowLabel} column ${column} must be true or false.`);
}

function parseNumberCell(value: string, column: string, rowLabel: string): number {
  if (!/^\d+$/.test(value.trim())) {
    throw new InputError(`${rowLabel} column ${column} must be a whole number.`);
  }
  return Number(value);
}

export function csvRecordToLead(record: Record<string, string>, index: number): unknown {
  const rowLabel = record.id?.trim() ? record.id.trim() : `row ${index + 2}`;
  const signals: Record<string, unknown> = {};
  for (const [column, raw] of Object.entries(record)) {
    if (!BOOLEAN_COLUMNS.has(column) && !NUMBER_COLUMNS.has(column) && column !== "funding_stage" && column !== "headcount_trend") {
      continue;
    }
    const value = raw.trim();
    if (!value) continue;
    if (BOOLEAN_COLUMNS.has(column)) signals[column] = parseBoolCell(value, column, rowLabel);
    else if (NUMBER_COLUMNS.has(column)) signals[column] = parseNumberCell(value, column, rowLabel);
    else signals[column] = value;
  }
  return {
    id: record.id ?? "",
    company: record.company ?? "",
    domain: record.domain ?? "",
    person_name: record.person_name ?? "",
    title: record.title ?? "",
    email: record.email ?? "",
    notes: record.notes ?? "",
    signals,
  };
}

function cell(value: string | number | boolean | undefined): string {
  if (value === undefined) return "";
  return String(value);
}

export function leadToCsvRecord(lead: Lead): Record<string, string> {
  const signals: Signals = lead.signals;
  return {
    id: lead.id,
    company: lead.company,
    domain: lead.domain,
    person_name: lead.person_name,
    title: lead.title,
    email: lead.email,
    notes: lead.notes,
    headcount: cell(signals.headcount ?? undefined),
    recent_layoffs: cell(signals.recent_layoffs),
    layoff_count: cell(signals.layoff_count),
    hiring: cell(signals.hiring),
    hiring_freeze: cell(signals.hiring_freeze),
    funding_stage: cell(signals.funding_stage),
    headcount_trend: cell(signals.headcount_trend),
    career_transition: cell(signals.career_transition),
    layoff_affected: cell(signals.layoff_affected),
    reorg: cell(signals.reorg),
  };
}

function escapeCsv(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}

export function leadsToCsv(leads: Lead[]): string {
  const lines = [LEAD_CSV_COLUMNS.join(",")];
  for (const lead of leads) {
    const record = leadToCsvRecord(lead);
    lines.push(LEAD_CSV_COLUMNS.map((column) => escapeCsv(record[column] ?? "")).join(","));
  }
  return `${lines.join("\n")}\n`;
}

export function finalizeLead(lead: Lead): Lead {
  return { ...lead, signals: canonicalSignals(lead.signals) };
}

export function parseLeadList(raw: unknown): Lead[] {
  const list = unwrapLeadList(raw);
  const leads: Lead[] = [];
  const errors: string[] = [];
  list.forEach((item, index) => {
    const parsed = LeadSchema.safeParse(item);
    const id = readId(item, index);
    if (!parsed.success) {
      errors.push(`${id}: ${parsed.error.issues.map((issue) => issue.message).join("; ")}`);
      return;
    }
    leads.push(finalizeLead(parsed.data));
  });
  if (errors.length > 0) {
    throw new InputError(`Invalid leads\n${errors.join("\n")}`);
  }
  const seen = new Set<string>();
  for (const lead of leads) {
    if (seen.has(lead.id)) throw new InputError(`Duplicate lead id ${lead.id}.`);
    seen.add(lead.id);
  }
  return leads;
}

function unwrapLeadList(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === "object" && "leads" in raw && Array.isArray(raw.leads)) {
    return raw.leads;
  }
  throw new InputError("Lead file must be a JSON array or an object with a leads array.");
}

function readId(item: unknown, index: number): string {
  if (item && typeof item === "object" && "id" in item && typeof item.id === "string" && item.id.trim()) {
    return item.id.trim();
  }
  return `index ${index}`;
}
