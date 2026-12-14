#!/usr/bin/env node
// SubnetLab CLI: compare incentive outcomes across attack scenarios.
// Usage: node cli.mjs [--scenario mixed] [--miners 24] [--validators 9] [--json]
import { compareScenarios, runScenario } from "./sim.mjs";

const args = process.argv.slice(2);
const get = (flag, fallback) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const opts = {
  miners: Number(get("--miners", 24)),
  validators: Number(get("--validators", 9)),
  seed: Number(get("--seed", 42)),
};
const scenario = get("--scenario", null);

if (args.includes("--json")) {
  console.log(JSON.stringify(scenario ? runScenario(scenario, opts) : compareScenarios(opts), null, 2));
} else if (scenario) {
  const r = runScenario(scenario, opts);
  console.log(`${r.label}: ${r.miners} miners, ${r.validators} validators`);
  console.log(`gini=${r.gini.toFixed(3)} top=${(r.topShare * 100).toFixed(1)}% sybil=${(r.sybilShare * 100).toFixed(1)}%`);
  for (const f of r.flags) console.log(`  [${f.severity}] ${f.type}: ${f.detail}`);
  console.log("top miners:", r.shares.slice(0, 5).map((s) => `${s.id} ${(s.share * 100).toFixed(1)}%`).join(", "));
} else {
  for (const row of compareScenarios(opts)) {
    console.log(`${row.label.padEnd(28)} gini=${row.gini} top=${row.topSharePct}% sybil=${row.sybilSharePct}% flags=${row.flags.length}`);
    for (const f of row.flags) console.log(`    ${f}`);
  }
}
