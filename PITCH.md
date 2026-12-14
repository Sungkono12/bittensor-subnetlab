# SubnetLab — short pitch
Track 2: Developer Tools & Infrastructure (testing frameworks / monitoring & analytics)

## Problem
Subnet designers discover gaming after emissions start: a validator copies
another's weights, one operator runs a sybil cluster, or a validator bloc
boosts its own miners. By then TAO is already flowing to the wrong miners,
and changing the mechanism means a governance fight.

## Product
SubnetLab stress-tests a subnet incentive mechanism before launch —
deterministically, offline, with no wallet, no TAO and no network:
- Five scenarios: honest, weight-copying validator, sybil miner cluster,
  colluding validators, and all three at once.
- Stake-weighted scoring, consensus clipping (water-filling), and detectors
  for weight-copying, sybil fingerprints, bottom-quartile miners earning top
  shares, and targeted boost/suppression (score disagreement).
- Import a real validator x miner score matrix (CSV/JSON) and run the same
  detectors on live-subnet data, locally in the browser or via CLI.
- Clip-cap sweep: sybil share vs Gini vs top share across caps, charted.
- One-page Markdown mechanism report for subnet proposals.
- CLI + static dashboard, zero dependencies, 16 unit tests, MIT.

## Evidence (default seed)
- A 6-miner sybil cluster captures 19.1% of incentives; 23.9% under mixed
  attacks, while the honest network's top miner earns 7.3%.
- Clip-cap sweep (mixed): cap 0.04 -> sybil 20.0%, Gini 0.113; cap >=0.06 ->
  sybil 23.9%. A cap only bites near the natural top share — designers
  should choose it with numbers, not folklore.

## Why Bittensor / incentive mechanism (30% criterion)
The tool is built entirely around Bittensor's core risk: incentive
mechanisms that resist collusion, sybil attacks and weight-copying.
It lets a subnet team compare mechanism choices under identical attacks
before committing to a testnet deployment.

## Market & go-to-market
Customers: new subnet teams pre-launch, existing subnet owners auditing
emissions, validators checking peers. Distribution: open-source repo +
hosted dashboard, Bittensor Discord/forum posts, integration path with
metagraph/taostats exports. Monetisation later: hosted monitoring/alerts
for live subnets, mechanism-design audits; the simulator stays free/open.

## Roadmap
Bond/dividend approximation, scoring-formula sweep, live metagraph importer,
hosted anomaly alerts.

## Honest limits
Design-time model, not a Yuma Consensus replica: no bonds, dividends, tempo
dynamics or real stake distribution. New project built during this hackathon
(Dec 2026); no pre-existing code.
