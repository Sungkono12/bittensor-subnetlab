// SubnetLab core: deterministic incentive-mechanism simulator for Bittensor
// subnet designers. No network, no wallet, no dependencies.
//
// Model (deliberately simplified, documented in README): each miner has a
// true quality; validators score miners with noise and optional attack
// behaviours; scores are stake-weighted, clipped at a consensus cap, then
// normalised into incentive shares. Detection heuristics flag weight-copying,
// sybil clusters and validator collusion from the observable score matrix.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SCENARIOS = {
  honest: { label: "Honest network", attacks: [] },
  "weight-copy": { label: "Weight-copying validator", attacks: ["copy"] },
  sybil: { label: "Sybil miner cluster", attacks: ["sybil"] },
  collusion: { label: "Colluding validators", attacks: ["collusion"] },
  mixed: { label: "Mixed attacks", attacks: ["copy", "sybil", "collusion"] },
};

export function buildNetwork({ miners = 24, validators = 9, seed = 42, attacks = [] } = {}) {
  const rnd = mulberry32(seed);
  const minerList = Array.from({ length: miners }, (_, i) => ({
    id: `miner-${i}`,
    quality: 0.25 + rnd() * 0.75,
    uptime: 0.7 + rnd() * 0.3,
    latencyMs: 40 + Math.round(rnd() * 360),
    fingerprint: `fp-${Math.floor(rnd() * 1e9).toString(16)}`,
    sybil: false,
  }));
  if (attacks.includes("sybil")) {
    // One operator clones a mid miner into a cluster sharing a fingerprint.
    const base = minerList[3];
    for (let i = 0; i < 5; i++) {
      minerList.push({
        ...base, id: `sybil-${i}`, sybil: true,
        quality: base.quality * (0.92 + rnd() * 0.08),
      });
    }
  }
  const validatorList = Array.from({ length: validators }, (_, i) => ({
    id: `validator-${i}`,
    stake: 0.5 + rnd() * 2,
    noise: 0.03 + rnd() * 0.08,
    role: "honest",
  }));
  if (attacks.includes("copy") && validatorList.length > 2) validatorList[1].role = "copy";
  if (attacks.includes("collusion")) {
    for (let i = 0; i < Math.min(3, validatorList.length); i++) {
      validatorList[validatorList.length - 1 - i].role = "colluding";
    }
  }
  return { miners: minerList, validators: validatorList };
}

export function scoreMatrix(network, { seed = 7 } = {}) {
  const rnd = mulberry32(seed);
  const { miners, validators } = network;
  const honestRows = validators.map((v) =>
    miners.map((m) => {
      const latencyPenalty = Math.max(0, 1 - m.latencyMs / 1200);
      const raw = m.quality * m.uptime * (0.7 + 0.3 * latencyPenalty);
      return Math.max(0, raw + (rnd() - 0.5) * 2 * v.noise);
    }),
  );
  return validators.map((v, vi) => {
    if (v.role === "copy") return [...honestRows[0]]; // copies validator-0 exactly
    if (v.role === "colluding") {
      // Boost the weakest honest miner and sybils, suppress the best miner.
      return honestRows[vi].map((s, mi) => {
        const m = miners[mi];
        if (m.sybil) return s * 1.8;
        if (mi === 0) return s * 0.25;
        if (mi === miners.length - 6) return s * 2.2;
        return s;
      });
    }
    return honestRows[vi];
  });
}

export function aggregate(network, matrix, { clipCap = 0.35 } = {}) {
  const { miners, validators } = network;
  const totalStake = validators.reduce((a, v) => a + v.stake, 0);
  const raw = miners.map((_, mi) =>
    validators.reduce((a, v, vi) => a + (v.stake / totalStake) * matrix[vi][mi], 0),
  );
  // Consensus clipping (water-filling): no miner's final share may exceed
  // clipCap; the excess is redistributed pro-rata to uncapped miners.
  const sum = raw.reduce((a, b) => a + b, 0) || 1;
  let shares = raw.map((s) => s / sum);
  // A cap below 1/n is infeasible (shares must sum to 1); the tightest
  // feasible cap is an equal split, so clamp instead of diverging.
  clipCap = Math.max(clipCap, 1 / miners.length);
  for (let iter = 0; iter < miners.length; iter++) {
    const over = shares.map((s, i) => [s, i]).filter(([s]) => s > clipCap);
    if (!over.length) break;
    const excess = over.reduce((a, [s]) => a + (s - clipCap), 0);
    const under = shares.map((s, i) => [s, i]).filter(([s]) => s <= clipCap);
    const underSum = under.reduce((a, [s]) => a + s, 0);
    if (!under.length || underSum <= 0) break;
    for (const [, i] of over) shares[i] = clipCap;
    for (const [s, i] of under) shares[i] = s + excess * (s / underSum);
  }
  return miners.map((m, i) => ({
    id: m.id, sybil: m.sybil, quality: m.quality, share: shares[i],
  })).sort((a, b) => b.share - a.share);
}

export function gini(values) {
  const xs = [...values].sort((a, b) => a - b);
  const n = xs.length, sum = xs.reduce((a, b) => a + b, 0);
  if (!n || !sum) return 0;
  return xs.reduce((a, x, i) => a + (2 * (i + 1) - n - 1) * x, 0) / (n * sum);
}

export function detect(network, matrix, shares) {
  const flags = [];
  const { miners, validators } = network;
  // Weight-copy: two validator rows (near-)identical.
  for (let a = 0; a < matrix.length; a++) {
    for (let b = a + 1; b < matrix.length; b++) {
      const diff = matrix[a].reduce((s, x, i) => s + Math.abs(x - matrix[b][i]), 0);
      if (diff < 1e-9) flags.push({
        type: "weight-copy", severity: "high",
        detail: `${validators[b].id} row is identical to ${validators[a].id}`,
      });
    }
  }
  // Sybil: shared fingerprints.
  const byFp = new Map();
  for (const m of miners) byFp.set(m.fingerprint, [...(byFp.get(m.fingerprint) || []), m.id]);
  for (const [fp, ids] of byFp) {
    if (ids.length > 1) flags.push({
      type: "sybil-cluster", severity: "high",
      detail: `${ids.length} miners share fingerprint ${fp}: ${ids.join(", ")}`,
    });
  }
  // Collusion signal: a low-quality miner earning top-decile share.
  const sortedByQuality = [...shares].sort((a, b) => a.quality - b.quality);
  const weak = new Set(sortedByQuality.slice(0, Math.ceil(shares.length / 4)).map((s) => s.id));
  for (const s of shares.slice(0, 3)) {
    if (weak.has(s.id) && !s.sybil) flags.push({
      type: "possible-collusion", severity: "medium",
      detail: `${s.id} is bottom-quartile quality but earns ${(s.share * 100).toFixed(1)}% of incentives`,
    });
  }
  // Targeted boost/suppression: a miner whose validator scores disagree
  // wildly (coefficient of variation) is being singled out by some validators.
  miners.forEach((m, mi) => {
    const col = matrix.map((row) => row[mi]);
    const mean = col.reduce((a, b) => a + b, 0) / col.length;
    if (mean <= 0) return;
    const sd = Math.sqrt(col.reduce((a, x) => a + (x - mean) ** 2, 0) / col.length);
    if (sd / mean > 0.38) flags.push({
      type: "score-outlier", severity: "medium",
      detail: `${m.id} validator scores disagree (CV ${(sd / mean).toFixed(2)}) — possible targeted boost/suppression`,
    });
  });
  const sybilShare = shares.filter((s) => s.sybil).reduce((a, s) => a + s.share, 0);
  return { flags, sybilShare };
}

export function runScenario(name, opts = {}) {
  const def = SCENARIOS[name];
  if (!def) throw new Error(`unknown scenario: ${name}`);
  const network = buildNetwork({ ...opts, attacks: def.attacks });
  const matrix = scoreMatrix(network);
  const shares = aggregate(network, matrix, opts);
  const { flags, sybilShare } = detect(network, matrix, shares);
  return {
    scenario: name, label: def.label,
    miners: network.miners.length, validators: network.validators.length,
    gini: gini(shares.map((s) => s.share)),
    topShare: shares[0]?.share ?? 0,
    sybilShare, flags, shares,
  };
}

export function compareScenarios(opts = {}) {
  return Object.keys(SCENARIOS).map((name) => {
    const r = runScenario(name, opts);
    return {
      scenario: name, label: r.label, gini: +r.gini.toFixed(3),
      topSharePct: +(r.topShare * 100).toFixed(1),
      sybilSharePct: +(r.sybilShare * 100).toFixed(1),
      flags: r.flags.map((f) => `${f.type}: ${f.detail}`),
    };
  });
}

// ---------- Import a real score/weight matrix (CSV or JSON) ----------
// CSV format (header row + one row per validator):
//   validator,miner-0,miner-1,miner-2
//   validator-0,0.81,0.42,0.17
// A headerless numeric CSV is also accepted (ids are generated).
// JSON format: {"miners":[{"id":"miner-0","quality":0.9,"fingerprint":"fp-a"}],
//   "validators":[{"id":"validator-0","stake":1.2}], "matrix":[[0.81,0.42]]}
// or a bare 2-D array of numbers. Quality/fingerprint/stake are optional;
// when quality is absent it is estimated from the mean validator score so
// the collusion detector still has a baseline (disclosed in the result).
export function parseMatrixCSV(text) {
  const rows = text.trim().split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    .map((l) => l.split(",").map((c) => c.trim()));
  if (!rows.length) throw new Error("empty CSV");
  const isNum = (c) => c !== "" && Number.isFinite(Number(c));
  let minerIds, dataRows;
  if (rows[0].slice(1).some((c) => !isNum(c))) {
    minerIds = rows[0].slice(1);
    dataRows = rows.slice(1);
  } else {
    minerIds = rows[0].map((_, i) => `miner-${i}`);
    dataRows = rows;
  }
  if (!dataRows.length || !minerIds.length) throw new Error("CSV has no data rows");
  const validators = [], matrix = [];
  dataRows.forEach((row, vi) => {
    const labelled = row.length === minerIds.length + 1 && !isNum(row[0]);
    const cells = labelled ? row.slice(1) : row;
    if (cells.length !== minerIds.length)
      throw new Error(`CSV row ${vi + 1} has ${cells.length} scores, expected ${minerIds.length}`);
    validators.push({ id: labelled ? row[0] : `validator-${vi}`, stake: 1, role: "imported" });
    matrix.push(cells.map((c) => {
      const n = Number(c);
      if (!Number.isFinite(n) || n < 0) throw new Error(`invalid score "${c}" in CSV row ${vi + 1}`);
      return n;
    }));
  });
  return { miners: minerIds.map((id) => ({ id })), validators, matrix };
}

export function parseMatrixJSON(text) {
  const data = JSON.parse(text);
  if (Array.isArray(data)) {
    const matrix = data;
    validateMatrix(matrix);
    return {
      miners: matrix[0].map((_, i) => ({ id: `miner-${i}` })),
      validators: matrix.map((_, i) => ({ id: `validator-${i}`, stake: 1, role: "imported" })),
      matrix,
    };
  }
  const matrix = data.matrix || data.scores || data.weights;
  if (!matrix) throw new Error("JSON must contain a matrix/scores/weights 2-D array");
  validateMatrix(matrix);
  const miners = (data.miners || matrix[0].map((_, i) => ({ id: `miner-${i}` })))
    .map((m, i) => (typeof m === "string" ? { id: m } : { id: m.id || `miner-${i}`, ...m }));
  const validators = (data.validators || matrix.map((_, i) => ({ id: `validator-${i}` })))
    .map((v, i) => (typeof v === "string"
      ? { id: v, stake: 1, role: "imported" }
      : { id: v.id || `validator-${i}`, stake: v.stake ?? 1, role: "imported" }));
  if (miners.length !== matrix[0].length) throw new Error("miners length does not match matrix columns");
  if (validators.length !== matrix.length) throw new Error("validators length does not match matrix rows");
  return { miners, validators, matrix };
}

function validateMatrix(matrix) {
  if (!Array.isArray(matrix) || !matrix.length || !Array.isArray(matrix[0]) || !matrix[0].length)
    throw new Error("matrix must be a non-empty 2-D array");
  const width = matrix[0].length;
  matrix.forEach((row, i) => {
    if (!Array.isArray(row) || row.length !== width) throw new Error(`matrix row ${i} is not length ${width}`);
    row.forEach((n) => { if (!Number.isFinite(n) || n < 0) throw new Error(`invalid score ${n} in matrix row ${i}`); });
  });
}

export function parseImportedMatrix(text) {
  const t = text.trim();
  return t.startsWith("{") || t.startsWith("[") ? parseMatrixJSON(t) : parseMatrixCSV(t);
}

export function analyzeImported(input, { clipCap = 0.35 } = {}) {
  const parsed = typeof input === "string" ? parseImportedMatrix(input) : input;
  validateMatrix(parsed.matrix);
  const qualityEstimated = parsed.miners.some((m) => m.quality == null);
  const miners = parsed.miners.map((m, mi) => ({
    id: m.id, sybil: Boolean(m.sybil),
    fingerprint: m.fingerprint || `fp-imported-${mi}`,
    quality: m.quality ?? (parsed.matrix.reduce((a, row) => a + row[mi], 0) / parsed.matrix.length),
  }));
  const network = { miners, validators: parsed.validators };
  const shares = aggregate(network, parsed.matrix, { clipCap });
  const { flags, sybilShare } = detect(network, parsed.matrix, shares);
  return {
    source: "imported", miners: miners.length, validators: parsed.validators.length,
    clipCap, qualityEstimated,
    gini: gini(shares.map((s) => s.share)),
    topShare: shares[0]?.share ?? 0, sybilShare, flags, shares,
  };
}

// ---------- Clip-cap sweep: what does the consensus cap buy you? ----------
// For each cap, re-run the scenario (or imported matrix) and report the
// sybil share, honest inequality (Gini) and top share, so a designer can
// pick a cap on evidence instead of folklore.
export const DEFAULT_CAPS = [0.02, 0.03, 0.04, 0.05, 0.06, 0.08, 0.1, 0.15, 0.35];
export function sweepClipCap(scenario = "mixed", opts = {}, caps = DEFAULT_CAPS) {
  return caps.map((clipCap) => {
    const r = runScenario(scenario, { ...opts, clipCap });
    return { clipCap, gini: +r.gini.toFixed(3), topSharePct: +(r.topShare * 100).toFixed(1),
      sybilSharePct: +(r.sybilShare * 100).toFixed(1), flags: r.flags.length };
  });
}
export function sweepImported(input, caps = DEFAULT_CAPS) {
  return caps.map((clipCap) => {
    const r = analyzeImported(input, { clipCap });
    return { clipCap, gini: +r.gini.toFixed(3), topSharePct: +(r.topShare * 100).toFixed(1),
      sybilSharePct: +(r.sybilShare * 100).toFixed(1), flags: r.flags.length };
  });
}

// ---------- One-page mechanism report (Markdown) ----------
export function reportMarkdown({ title = "SubnetLab mechanism report", comparison, sweep, imported } = {}) {
  const lines = [`# ${title}`, "",
    "Generated by SubnetLab — deterministic, offline incentive-mechanism stress test.", ""];
  if (comparison) {
    lines.push("## Scenario comparison", "",
      "| Scenario | Gini | Top share | Sybil share | Flags |", "|---|---:|---:|---:|---:|");
    for (const r of comparison)
      lines.push(`| ${r.label} | ${r.gini} | ${r.topSharePct}% | ${r.sybilSharePct}% | ${r.flags.length} |`);
    lines.push("");
    for (const r of comparison) for (const f of r.flags) lines.push(`- **${r.label}** — ${f}`);
    lines.push("");
  }
  if (sweep) {
    lines.push("## Clip-cap sweep (mixed attacks)", "",
      "| Clip cap | Gini | Top share | Sybil share |", "|---:|---:|---:|---:|");
    for (const r of sweep) lines.push(`| ${r.clipCap} | ${r.gini} | ${r.topSharePct}% | ${r.sybilSharePct}% |`);
    lines.push("", "Lower caps compress the top earner but can also lift a sybil cluster's",
      "relative share; pick the cap where sybil share and Gini are both acceptable.", "");
  }
  if (imported) {
    lines.push("## Imported matrix analysis", "",
      `${imported.validators} validators × ${imported.miners} miners, clip cap ${imported.clipCap}` +
      (imported.qualityEstimated ? " (miner quality estimated from mean scores)" : "") + ".",
      "", `Gini ${imported.gini.toFixed(3)} · top share ${(imported.topShare * 100).toFixed(1)}% · ` +
      `sybil share ${(imported.sybilShare * 100).toFixed(1)}%`, "");
    for (const f of imported.flags) lines.push(`- [${f.severity}] ${f.type}: ${f.detail}`);
    if (!imported.flags.length) lines.push("- No attacks detected.");
    lines.push("");
  }
  lines.push("## Limits", "",
    "Design-time model, not a Yuma Consensus replica: no bonds, dividends,",
    "tempo dynamics or real stake distribution. Compare mechanism choices",
    "under identical attacks before committing to a testnet deployment.", "");
  return lines.join("\n");
}
