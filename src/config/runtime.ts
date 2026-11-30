import { InputError } from "../errors";

export type ScorerName = "rules" | "llm";
export type ProviderName = "bundled" | "live";

export type Flags = {
  scorer?: string;
  provider?: string;
  input?: string;
  out?: string;
  golden?: string;
  enrichment?: string;
  report?: string;
};

export type RuntimeConfig = {
  command: string;
  scorerName: ScorerName;
  providerName: ProviderName;
  apiKey: string;
  baseUrl: string;
  model: string;
  timeoutMs: number;
  attempts: number;
  baseDelayMs: number;
  inputPath: string;
  outDir: string;
  goldenPath: string;
  enrichmentPath: string;
  reportPath: string;
  searchApiUrl: string;
  searchApiKey: string;
};

const ALLOWED_FLAGS = new Set([
  "scorer",
  "provider",
  "input",
  "out",
  "golden",
  "enrichment",
  "report",
]);

export function parseArgs(argv: string[]): { command: string; flags: Flags } {
  const [command, ...rest] = argv;
  if (!command || command === "help" || command === "--help" || command === "-h") {
    return { command: "help", flags: {} };
  }
  const flags: Record<string, string> = {};
  for (let index = 0; index < rest.length; index += 1) {
    const token = rest[index];
    if (!token?.startsWith("--")) {
      throw new InputError(`Unexpected argument "${token ?? ""}".`);
    }
    const key = token.slice(2);
    if (!ALLOWED_FLAGS.has(key)) {
      throw new InputError(`Unknown flag --${key}.`);
    }
    const value = rest[index + 1];
    if (!value || value.startsWith("--")) {
      throw new InputError(`Missing value for --${key}.`);
    }
    flags[key] = value;
    index += 1;
  }
  return { command, flags };
}

function parsePositiveInt(raw: string | undefined, fallback: number, name: string): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  if (!/^\d+$/.test(raw.trim())) {
    throw new InputError(`${name} must be a positive integer.`);
  }
  const value = Number(raw);
  if (value < 1) throw new InputError(`${name} must be a positive integer.`);
  return value;
}

export function resolveConfig(env: NodeJS.ProcessEnv, command: string, flags: Flags): RuntimeConfig {
  const scorerRaw = flags.scorer ?? env.SCORER ?? "rules";
  if (scorerRaw !== "rules" && scorerRaw !== "llm") {
    throw new InputError(`Unknown scorer "${scorerRaw}". Use rules or llm.`);
  }
  const providerRaw = flags.provider ?? env.ENRICHMENT_PROVIDER ?? "bundled";
  if (providerRaw !== "bundled" && providerRaw !== "live") {
    throw new InputError(`Unknown enrichment provider "${providerRaw}". Use bundled or live.`);
  }
  const apiKey = flags.scorer === "rules" ? "" : env.LLM_API_KEY || env.OPENAI_API_KEY || "";
  if (scorerRaw === "llm" && !apiKey) {
    throw new InputError(
      "LLM scoring requires LLM_API_KEY or OPENAI_API_KEY. Use --scorer rules to run offline.",
    );
  }
  const reportDefault = scorerRaw === "llm" ? "reports/eval-llm.md" : "reports/eval-rules.md";
  return {
    command,
    scorerName: scorerRaw,
    providerName: providerRaw,
    apiKey,
    baseUrl: (env.LLM_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, ""),
    model: env.LLM_MODEL || "gpt-4o-mini",
    timeoutMs: parsePositiveInt(env.LLM_TIMEOUT_MS, 20_000, "LLM_TIMEOUT_MS"),
    attempts: 3,
    baseDelayMs: 250,
    inputPath: flags.input ?? "data/leads.json",
    outDir: flags.out ?? "output",
    goldenPath: flags.golden ?? "data/golden.json",
    enrichmentPath: flags.enrichment ?? "data/enrichment.json",
    reportPath: flags.report ?? reportDefault,
    searchApiUrl: env.SEARCH_API_URL || "",
    searchApiKey: env.SEARCH_API_KEY || "",
  };
}
