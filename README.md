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
node cli.mjs --json           # machine-readable output
node --test                   # 10 unit tests
```

Open `index.html` in a browser (or serve the folder) for the dashboard:
pick a scenario, set miner/validator counts, see incentive shares, Gini,
sybil share and detection flags.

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

## Roadmap

- Import a real score/weight matrix (CSV/JSON) from a live subnet and run
  the same detectors on it
- Sweep clip cap / scoring parameters and chart sybil share vs. honest Gini
- Validator bond/dividend approximation
- Export a one-page mechanism report (Markdown/PDF) for subnet proposals

## License

MIT
