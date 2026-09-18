#!/usr/bin/env node
/**
 * Banned-string check for user-facing copy.
 *
 * Scans .ts, .tsx, .sql (email templates and seed copy) under the product
 * directories for:
 *   1. em dashes (U+2014) anywhere
 *   2. "AI" / "algorithm" / "powered by" inside string literals or JSX text
 *   3. banned marketing words inside string literals or JSX text
 *
 * Code identifiers (aiMatching, AI_MATCH_CALIBRATION) and comments are allowed;
 * only text a person could read is checked. Lines carrying `copy-ok` are
 * skipped: use it for prompt instructions that name the banned words in order
 * to forbid them, and for example attendee text where "AI" is the attendee's
 * own subject matter.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOTS = ["app", "components", "lib", "supabase/seed.sql"];
const EXT = new Set([".ts", ".tsx", ".sql"]);
const SKIP_DIRS = new Set(["node_modules", ".next", "_archive"]);
const SKIP_FILES = [
  /\.test\.ts$/,
  /types\/database\.ts$/,
  /scripts\/check-copy\.mjs$/,
];

const BANNED_WORDS = [
  /\bAI\b/,
  /\balgorithm(s|ic)?\b/i,
  /\bpowered by\b/i,
  /\bmachine learning\b/i,
  /\bseamless(ly)?\b/i,
  /\bleverag(e|es|ing)\b/i,
  /\bempower(s|ed|ing)?\b/i,
  /\bunlock(s|ed|ing)? (your|the|a)\b/i,
  /\bjourney\b/i,
  /\bdelve\b/i,
  /\brobust\b/i,
  /\bcutting[- ]edge\b/i,
];

// Text a person could read: string literals, template literals, JSX text.
const TEXT_SEGMENTS =
  /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`|>([^<{}\n]+)</g;

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (EXT.has(name.slice(name.lastIndexOf(".")))) out.push(full);
  }
}

const files = [];
for (const root of ROOTS) {
  try {
    const st = statSync(root);
    if (st.isDirectory()) walk(root, files);
    else files.push(root);
  } catch {
    /* optional root */
  }
}

const findings = [];
for (const file of files) {
  if (SKIP_FILES.some((re) => re.test(file))) continue;
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    if (line.includes("copy-ok")) return;
    const where = `${relative(".", file)}:${i + 1}`;
    if (line.includes("—")) findings.push(`${where}: em dash`);
    if (line.trimStart().startsWith("//") || line.trimStart().startsWith("*"))
      return;
    for (const m of line.matchAll(TEXT_SEGMENTS)) {
      const text = m[0];
      for (const re of BANNED_WORDS) {
        if (re.test(text))
          findings.push(`${where}: "${text.slice(0, 60)}" matches ${re}`);
      }
    }
  });
}

if (findings.length) {
  console.error(`check:copy found ${findings.length} problem(s):\n`);
  for (const f of findings) console.error("  " + f);
  process.exit(1);
}
console.log(`check:copy: ${files.length} files clean`);
