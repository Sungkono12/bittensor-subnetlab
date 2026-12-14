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
