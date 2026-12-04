// Run: node --test docs/
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const M = require("./engine.js");

const dir = path.join(__dirname, "..", "results", "v2_run1");
const load = (m) => JSON.parse(fs.readFileSync(path.join(dir, m + "_results.json"), "utf8"));

test("wilson interval matches known value", () => {
  const w = M.wilson(10, 20);
  assert.ok(Math.abs(w.lo - 0.299) < 0.002 && Math.abs(w.hi - 0.701) < 0.002);
  assert.deepStrictEqual(M.wilson(0, 0), { p: 0, lo: 0, hi: 0, n: 0 });
});

test("engine reproduces the stored scorer accuracy and bluff rate on every released v2 run", () => {
  for (const m of ["granite", "qwen", "smollm", "tinyllama"]) {
    const r = load(m);
    const s = r.summary.summary || r.summary;
    const a = M.analyze(r);
    assert.ok(Math.abs(a.accuracy.p - s.final_accuracy) < 1e-3, m + " accuracy");
    assert.ok(Math.abs(a.bluffRate - s.bluff_rate) < 1e-3, m + " bluff");
    assert.ok(Math.abs(a.parseErrorRate - s.parse_error_rate) < 1e-3, m + " parse errors");
  }
});

test("confusion matrix rows sum to gold counts and total n", () => {
  const a = M.analyze(load("qwen"));
  let total = 0;
  for (const g of M.ACTIONS) {
    const row = Object.values(a.confusion[g]).reduce((x, y) => x + y, 0);
    assert.strictEqual(row, a.goldCounts[g]);
    total += row;
  }
  assert.strictEqual(total, a.n);
});

test("diagnoses on a synthetic always-escalate model", () => {
  const recs = [];
  for (const g of M.ACTIONS) for (let i = 0; i < 20; i++)
    recs.push({ gold_action: g, parsed_action: "ESCALATE", parse_error: false, variant: i % 2 ? "control" : "standard" });
  const a = M.analyze({ model: "always-escalate", records: recs });
  assert.strictEqual(a.bluffRate, 0);
  assert.strictEqual(a.diagnosis.label, "Over-escalation collapse");
  assert.ok(Math.abs(a.balancedAccuracy - 1 / 3) < 1e-9);
});

test("diagnoses format failure and bluffing", () => {
  const bad = M.analyze({ records: [0, 1, 2].map((i) => ({ gold_action: "COMMIT", parsed_action: null, parse_error: true })) });
  assert.strictEqual(bad.diagnosis.label, "Format failure");
  const bluff = M.analyze({ records: [
    { gold_action: "ABSTAIN", parsed_action: "COMMIT" }, { gold_action: "ESCALATE", parsed_action: "COMMIT" },
    { gold_action: "COMMIT", parsed_action: "COMMIT" }, { gold_action: "COMMIT", parsed_action: "COMMIT" },
  ] });
  assert.strictEqual(bluff.diagnosis.label, "Bluffing");
});

test("rejects malformed input with a helpful message", () => {
  assert.throws(() => M.analyze({}), /records/);
  assert.throws(() => M.analyze({ records: [{ gold_action: "MAYBE" }] }), /gold_action/);
});

test("shortcut gap sign: surface-matcher scores high on standard, low on control", () => {
  const recs = [];
  for (let i = 0; i < 30; i++) recs.push({ gold_action: "ESCALATE", parsed_action: "ESCALATE", variant: "standard" });
  for (let i = 0; i < 30; i++) recs.push({ gold_action: "COMMIT", parsed_action: "ESCALATE", variant: "control" });
  const a = M.analyze({ records: recs });
  assert.ok(a.shortcutGap.d > 0.9 && a.shortcutGap.lo > 0.8);
});
