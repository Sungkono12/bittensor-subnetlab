import assert from "node:assert/strict";
import test from "node:test";
import { aggregate, buildNetwork, compareScenarios, detect, gini, runScenario, scoreMatrix } from "../sim.mjs";

test("shares sum to 1 in every scenario", () => {
  for (const name of ["honest", "weight-copy", "sybil", "collusion", "mixed"]) {
    const r = runScenario(name);
    const sum = r.shares.reduce((a, s) => a + s.share, 0);
    assert.ok(Math.abs(sum - 1) < 1e-9, `${name} sum=${sum}`);
  }
});

test("deterministic for a fixed seed", () => {
  assert.deepEqual(runScenario("mixed"), runScenario("mixed"));
});

test("weight-copy validator is detected", () => {
  const r = runScenario("weight-copy");
  assert.ok(r.flags.some((f) => f.type === "weight-copy"));
});

test("sybil cluster is detected and earns a visible share", () => {
  const r = runScenario("sybil");
  assert.ok(r.flags.some((f) => f.type === "sybil-cluster"));
  assert.ok(r.sybilShare > 0.05, `sybilShare=${r.sybilShare}`);
});

test("colluding validators raise score-outlier flags", () => {
  const r = runScenario("collusion");
  assert.ok(r.flags.some((f) => f.type === "score-outlier"));
});

test("honest network raises no high-severity flags", () => {
  const r = runScenario("honest");
  assert.equal(r.flags.filter((f) => f.severity === "high").length, 0);
  assert.equal(r.sybilShare, 0);
});

test("gini bounds", () => {
  assert.equal(gini([1, 1, 1, 1]), 0);
  assert.ok(gini([0, 0, 0, 10]) > 0.7);
});

test("clipping caps a runaway miner", () => {
  const network = buildNetwork({ miners: 4, validators: 1, attacks: [] });
  const matrix = [[100, 1, 1, 1]];
  const shares = aggregate(network, matrix, { clipCap: 0.35 });
  assert.ok(shares[0].share < 0.6, `top=${shares[0].share}`);
});

test("compareScenarios covers all scenarios", () => {
  const rows = compareScenarios();
  assert.equal(rows.length, 5);
  for (const row of rows) assert.ok(row.topSharePct > 0);
});

test("detect() is usable standalone", () => {
  const network = buildNetwork({ attacks: ["copy", "sybil"] });
  const matrix = scoreMatrix(network);
  const shares = aggregate(network, matrix);
  const { flags } = detect(network, matrix, shares);
  assert.ok(flags.length >= 2);
});

import { analyzeImported, parseImportedMatrix, reportMarkdown, sweepClipCap, sweepImported } from "../sim.mjs";
import { readFileSync } from "node:fs";

test("import CSV detects weight-copy", () => {
  const csv = readFileSync(new URL("../examples/sample-matrix.csv", import.meta.url), "utf8");
  const r = analyzeImported(csv);
  assert.equal(r.miners, 6); assert.equal(r.validators, 4);
  assert.ok(r.flags.some((f) => f.type === "weight-copy"));
  assert.ok(Math.abs(r.shares.reduce((a, s) => a + s.share, 0) - 1) < 1e-9);
});

test("import JSON detects sybil cluster and honours stake", () => {
  const json = readFileSync(new URL("../examples/sample-matrix.json", import.meta.url), "utf8");
  const r = analyzeImported(json);
  assert.ok(r.flags.some((f) => f.type === "sybil-cluster"));
  assert.ok(r.sybilShare > 0.2);
  assert.equal(r.qualityEstimated, false);
});

test("headerless CSV and bare JSON array parse", () => {
  assert.equal(parseImportedMatrix("0.9,0.1\n0.8,0.2").miners.length, 2);
  assert.equal(parseImportedMatrix("[[0.9,0.1],[0.8,0.2]]").validators.length, 2);
});

test("import rejects ragged / negative matrices", () => {
  assert.throws(() => analyzeImported("validator,a,b\nv0,0.1"));
  assert.throws(() => analyzeImported("[[0.9,-1]]"));
  assert.throws(() => analyzeImported('{"matrix":[[0.9],[0.1,0.2]]}'));
});

test("clip-cap sweep is monotone-ish and clamps infeasible caps", () => {
  const rows = sweepClipCap("mixed");
  assert.equal(rows.length, 9);
  const tight = rows[0], loose = rows.at(-1);
  assert.ok(tight.topSharePct <= loose.topSharePct);
  assert.ok(tight.sybilSharePct < loose.sybilSharePct, "tight cap cuts sybil share in mixed");
  const imp = sweepImported("[[10,1,1,1]]", [0.1, 0.35]);
  assert.ok(imp[0].topSharePct <= 25.1, "cap below 1/n clamps to equal split");
});

test("report markdown contains comparison, sweep and limits", () => {
  const md = reportMarkdown({ comparison: compareScenarios(), sweep: sweepClipCap("mixed") });
  assert.match(md, /Scenario comparison/); assert.match(md, /Clip-cap sweep/);
  assert.match(md, /not a Yuma Consensus replica/);
});
