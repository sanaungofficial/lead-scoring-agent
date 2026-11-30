import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

import { repoRoot } from "./helpers";

const SKIP = new Set(["node_modules", "dist", "output", "coverage", ".git"]);

function filesIn(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry)) continue;
    const path = join(dir, entry);
    const stat = statSync(path);
    if (stat.isDirectory()) found.push(...filesIn(path));
    else found.push(path);
  }
  return found;
}

describe("project name", () => {
  it("does not use the avoided three-letter name in source, docs, data, or workflow files", () => {
    const needle = ["g", "t", "m"].join("");
    const files = filesIn(repoRoot).filter((path) => relative(repoRoot, path) !== "package-lock.json");
    const hits = files.filter((path) => readFileSync(path).toString("utf8").toLowerCase().includes(needle));
    expect(hits.map((path) => relative(repoRoot, path))).toEqual([]);
  });
});
