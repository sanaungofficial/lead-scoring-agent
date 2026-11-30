import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { parseArgs, resolveConfig } from "./config/runtime";
import { InputError } from "./errors";
import { LiveSearchEnrichmentProvider, MockEnrichmentProvider } from "./enrich/provider";
import { evaluatePaths } from "./eval/run";
import { loadEnrichment, loadLeads } from "./io/load";
import { createLogger } from "./log";
import { runPipeline, writeOutputs, type PipelineOutput } from "./pipeline";
import { LlmScorer } from "./score/llmScorer";
import { RulesScorer, type Scorer } from "./score/rulesScorer";

export const HELP = `lead-scoring-agent

Usage:
  lead-scoring-agent run [--input data/leads.json] [--out output] [--scorer rules|llm] [--provider bundled|live]
  lead-scoring-agent eval [--input data/leads.json] [--golden data/golden.json] [--report reports/eval-rules.md]

The default scorer is rules. The default enrichment provider reads the research shipped with this agent and needs no API key.
`;

function printSummary(output: PipelineOutput, outDir: string): void {
  const counts = { auto_route: 0, human_review: 0, disqualify: 0 };
  for (const result of output.results) counts[result.tier] += 1;
  process.stdout.write(
    [
      `scorer=${output.scorer} provider=${output.provider}`,
      `auto_route=${counts.auto_route}`,
      `human_review=${counts.human_review}`,
      `disqualify=${counts.disqualify}`,
      `errors=${output.errors.length}`,
      `output=${outDir}`,
      "",
    ].join("\n"),
  );
}

function buildRuntime(config: ReturnType<typeof resolveConfig>) {
  const scorer: Scorer =
    config.scorerName === "llm"
      ? new LlmScorer({
          apiKey: config.apiKey,
          baseUrl: config.baseUrl,
          model: config.model,
          timeoutMs: config.timeoutMs,
          attempts: config.attempts,
          baseDelayMs: config.baseDelayMs,
        })
      : new RulesScorer();
  const provider =
    config.providerName === "live"
      ? new LiveSearchEnrichmentProvider({
          apiUrl: config.searchApiUrl,
          apiKey: config.searchApiKey,
          timeoutMs: config.timeoutMs,
          attempts: config.attempts,
          baseDelayMs: config.baseDelayMs,
        })
      : new MockEnrichmentProvider(loadEnrichment(config.enrichmentPath));
  return { scorer, provider };
}

async function main(): Promise<void> {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed.command === "help") {
    process.stdout.write(HELP);
    return;
  }
  const config = resolveConfig(process.env, parsed.command, parsed.flags);
  if (config.command !== "run" && config.command !== "eval") {
    throw new InputError(`Unknown command "${config.command}". Run lead-scoring-agent help.`);
  }
  const logger = createLogger();
  const runtime = buildRuntime(config);

  if (config.command === "run") {
    const leads = loadLeads(config.inputPath);
    const output = await runPipeline({
      leads,
      provider: runtime.provider,
      scorer: runtime.scorer,
      logger,
    });
    await writeOutputs(config.outDir, output);
    printSummary(output, config.outDir);
    if (output.errors.length > 0) process.exitCode = 1;
    return;
  }

  if (config.command === "eval") {
    const { markdown, output } = await evaluatePaths({
      leadsPath: config.inputPath,
      goldenPath: config.goldenPath,
      provider: runtime.provider,
      scorer: runtime.scorer,
      logger,
    });
    await writeOutputs(config.outDir, output);
    await mkdir(path.dirname(config.reportPath), { recursive: true });
    await writeFile(config.reportPath, markdown);
    process.stdout.write(markdown);
    process.stderr.write(`Wrote ${config.reportPath}\n`);
    return;
  }

}

const isDirectRun = process.argv[1] && /cli\.ts$|cli\.js$/.test(process.argv[1]);
if (isDirectRun) {
  main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unexpected failure";
    process.stderr.write(`Error: ${message}\n`);
    process.exitCode = 1;
  });
}
