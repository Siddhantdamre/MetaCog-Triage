#!/usr/bin/env node
// Usage: node docs/cli.mjs results/v2_run1/*_results.json
// Prints a Markdown report card. No dependencies.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const { analyze, toMarkdown, verdict } = createRequire(import.meta.url)("./engine.js");

const files = process.argv.slice(2);
if (!files.length) {
  console.error("usage: node docs/cli.mjs <results.json> [...]");
  process.exit(2);
}
const list = files.map((f) => {
  try {
    return analyze(JSON.parse(readFileSync(f, "utf8")));
  } catch (e) {
    console.error(`${f}: ${e.message}`);
    process.exit(1);
  }
});
console.log(toMarkdown(list));
console.log("");
list.forEach((a) => console.log("- " + verdict(a)));
