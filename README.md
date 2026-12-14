# SubnetLab

**Stress-test a Bittensor subnet incentive mechanism before you launch it.**

Subnet designers usually discover gaming after emissions start: a validator
copies another's weights, one operator runs a sybil cluster, or a validator
bloc quietly boosts its own miners. SubnetLab simulates those actors locally —
deterministically, with no wallet, no TAO and no network — and shows who
actually gets paid under each attack.

Built for the **2026 Bittensor Global Hackathon**, Track 2: Developer Tools
& Infrastructure (testing frameworks / monitoring & analytics).

## Quick start

```bash
node cli.mjs                  # compare all five scenarios
node cli.mjs --scenario mixed # one scenario in detail
node cli.mjs --clip 0.05      # tighter consensus clip cap
node cli.mjs --sweep          # clip-cap sweep: sybil share vs Gini vs top share
node cli.mjs --import examples/sample-matrix.csv   # analyse a real score matrix
node cli.mjs --import examples/sample-matrix.json --json
node cli.mjs --report --import examples/sample-matrix.csv > report.md
node --test                   # 16 unit tests
```

Open `index.html` in a browser (or serve the folder) for the dashboard:
pick a scenario, set miner/validator counts and the clip cap, see incentive
shares, Gini, sybil share and detection flags, view the clip-cap sweep chart,
import a CSV/JSON score matrix, and download a one-page mechanism report.
Live demo: https://sungkono12.github.io/bittensor-subnetlab/

## Scenarios

| Scenario | What happens |
|---|---|
| Honest network | Validators score quality × uptime × latency with noise |
| Weight-copying validator | One validator copies another's row exactly |
| Sybil miner cluster | One operator clones a miner 5× under one fingerprint |
| Colluding validators | A bloc boosts a chosen miner, suppresses the best |
| Mixed attacks | All three at once |

## How the model works (and its limits)

Each miner has true quality, uptime and latency. Validators produce a score
matrix; scores are stake-weighted, then **consensus-clipped** (water-filling:
no miner's final share exceeds a cap, excess redistributed) and normalised
into incentive shares. Detectors flag identical validator rows
(weight-copying), shared miner fingerprints (sybil clusters), bottom-quartile
miners earning top shares and wild validator disagreement per miner
(targeted boost/suppression).

This is a *design-time* model, not a replica of Yuma Consensus: it omits
bonds, dividends, tempo dynamics and real stake distribution. The point is
comparing mechanism choices (clip cap, scoring formula, sybil resistance)
under identical attacks before committing to a testnet deployment.

Example finding (default seed): a 6-miner sybil cluster captures **19.1%**
of incentives in the sybil scenario and **23.9%** under mixed attacks,
while the honest network's top miner earns 7.3% — exactly the kind of
number a designer wants before launch, not after.

## Importing a real matrix

CSV (header row, one row per validator) or JSON
(`{"miners":[{"id","quality","fingerprint","sybil"}], "validators":[{"id","stake"}], "matrix":[[…]]}`,
or a bare 2-D array). See `examples/`. Stake weighting, consensus clipping
and all detectors apply exactly as in the simulator; when miner quality is
absent it is estimated from mean validator scores and disclosed in output.

## What the sweep shows (default seed, mixed attacks)

| Clip cap | Gini | Top share | Sybil share |
|---:|---:|---:|---:|
| 0.02–0.03 | 0.002 | 3.5% | 17.2% |
| 0.04 | 0.113 | 4.0% | 20.0% |
| 0.05 | 0.190 | 5.0% | 23.9% |
| ≥0.06 | 0.195 | 5.4% | 23.9% |

A cap only bites when it is near the natural top share; caps below
1/miners are infeasible and clamp to an equal split. That is a design
decision a subnet owner should make with numbers, not folklore — which is
the point of the tool.

## Roadmap

- Validator bond/dividend approximation
- Scoring-formula sweep (quality exponent, latency weight)
- Taostats/metagraph export importer for live subnets

## License

MIT
