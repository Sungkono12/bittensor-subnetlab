#!/usr/bin/env node
// SubnetLab CLI: compare incentive outcomes across attack scenarios,
// analyse an imported score matrix, or sweep the consensus clip cap.
// Usage:
//   node cli.mjs [--scenario mixed] [--miners 24] [--validators 9] [--clip 0.2] [--json]
//   node cli.mjs --import examples/sample-matrix.csv [--clip 0.2] [--json]
//   node cli.mjs --sweep [--scenario mixed] [--json]
//   node cli.mjs --report [--import file.csv]   # Markdown mechanism report
import { readFileSync } from "node:fs";
import {
  analyzeImported, compareScenarios, reportMarkdown, runScenario,
  sweepClipCap, sweepImported,
} from "./sim.mjs";

const args = process.argv.slice(2);
const get = (flag, fallback) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
if (args.includes("--help") || args.includes("-h")) {
  console.log("SubnetLab \u2014 Bittensor incentive-mechanism stress test\n" +
    "  node cli.mjs [--scenario mixed] [--miners 24] [--validators 9] [--clip 0.2] [--json]\n" +
    "  node cli.mjs --import examples/sample-matrix.csv [--json]\n" +
    "  node cli.mjs --sweep [--scenario mixed] [--json]\n" +
    "  node cli.mjs --report [--import file.csv]");
  process.exit(0);
}
const opts = {
  miners: Number(get("--miners", 24)),
  validators: Number(get("--validators", 9)),
  seed: Number(get("--seed", 42)),
  clipCap: Number(get("--clip", 0.35)),
};
const scenario = get("--scenario", null);
const importPath = get("--import", null);
const importedText = importPath ? readFileSync(importPath, "utf8") : null;
const json = args.includes("--json");

function printResult(r, label) {
  console.log(`${label}: ${r.miners} miners, ${r.validators} validators`);
  console.log(`gini=${r.gini.toFixed(3)} top=${(r.topShare * 100).toFixed(1)}% sybil=${(r.sybilShare * 100).toFixed(1)}%`);
  for (const f of r.flags) console.log(`  [${f.severity}] ${f.type}: ${f.detail}`);
  console.log("top miners:", r.shares.slice(0, 5).map((s) => `${s.id} ${(s.share * 100).toFixed(1)}%`).join(", "));
}

if (args.includes("--report")) {
  console.log(reportMarkdown({
    comparison: compareScenarios(opts),
    sweep: sweepClipCap(scenario || "mixed", opts),
    imported: importedText ? analyzeImported(importedText, opts) : undefined,
  }));
} else if (args.includes("--sweep")) {
  const rows = importedText ? sweepImported(importedText) : sweepClipCap(scenario || "mixed", opts);
  if (json) console.log(JSON.stringify(rows, null, 2));
  else {
    console.log(`clip-cap sweep (${importedText ? importPath : scenario || "mixed"})`);
    console.log("cap    gini   top%   sybil%  flags");
    for (const r of rows)
      console.log(`${String(r.clipCap).padEnd(6)} ${String(r.gini).padEnd(6)} ${String(r.topSharePct).padEnd(6)} ${String(r.sybilSharePct).padEnd(7)} ${r.flags}`);
  }
} else if (importedText) {
  const r = analyzeImported(importedText, opts);
  if (json) console.log(JSON.stringify(r, null, 2));
  else printResult(r, `Imported matrix (${importPath})`);
} else if (json) {
  console.log(JSON.stringify(scenario ? runScenario(scenario, opts) : compareScenarios(opts), null, 2));
} else if (scenario) {
  const r = runScenario(scenario, opts);
  printResult(r, r.label);
} else {
  for (const row of compareScenarios(opts)) {
    console.log(`${row.label.padEnd(28)} gini=${row.gini} top=${row.topSharePct}% sybil=${row.sybilSharePct}% flags=${row.flags.length}`);
    for (const f of row.flags) console.log(`    ${f}`);
  }
}
