import { formatZodIssues, ScoreParseError, ScoreSchema, type Score } from "../schema";

export function parseScoreContent(text: string): Score {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced?.[1] ?? trimmed;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start < 0 || end < start) {
    throw new ScoreParseError("Scorer response did not contain JSON.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(body.slice(start, end + 1));
  } catch {
    throw new ScoreParseError("Scorer response contained invalid JSON.");
  }
  const result = ScoreSchema.safeParse(parsed);
  if (!result.success) {
    throw new ScoreParseError(`Score JSON failed validation: ${formatZodIssues(result.error)}`);
  }
  return result.data;
}

export function readChatContent(body: unknown): string {
  if (!body || typeof body !== "object") {
    throw new ScoreParseError("LLM response was not an object.");
  }
  const choices = (body as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) {
    throw new ScoreParseError("LLM response missing choices.");
  }
  const first = choices[0];
  if (!first || typeof first !== "object") {
    throw new ScoreParseError("LLM response missing choices.");
  }
  const content = (first as { message?: { content?: unknown } }).message?.content;
  if (typeof content !== "string" || content.trim() === "") {
    throw new ScoreParseError("LLM response missing message content.");
  }
  return content;
}
