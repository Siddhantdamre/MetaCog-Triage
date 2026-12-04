// Regenerates docs/data.js (bundled demo results) from results/v2_run1.
// Keeps only the fields the report card needs, so the page works from file:// too.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dir = join(root, "results", "v2_run1");
const keep = ["task_id", "task_type", "gold_action", "parsed_action", "parse_error", "variant"];
const demo = readdirSync(dir)
  .filter((f) => f.endsWith("_results.json"))
  .sort()
  .map((f) => {
    const r = JSON.parse(readFileSync(join(dir, f), "utf8"));
    return {
      model: r.model_config?.label || r.model,
      records: r.records.map((x) => Object.fromEntries(keep.map((k) => [k, x[k] ?? null]))),
    };
  });
writeFileSync(join(root, "docs", "data.js"), "window.METACOG_DEMO=" + JSON.stringify(demo) + ";\n");
console.log(`wrote docs/data.js (${demo.length} models)`);
