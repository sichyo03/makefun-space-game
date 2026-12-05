# makefun-space-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/sichyo03/makefun-space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/sichyo03/makefun-space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Amber Reach — Survey of the Far Sector.** Pilot the survey ship Kestrel-9 across 26 star systems in four named regions — the Pale Verge, the Cinder Shoals, Low Amber and the Quiet Deep — and 60+ worlds: plot fuel/day routes — direct or in two hops via a refuel station, cheaper still along charted lanes between surveyed systems — against a 120-day clock, scan planets, land and drive the rover between survey sites across eight living surfaces — wave-washed shores, lava flows, crystal fields, broken ruins — with a sector overview inset keeping the whole Reach, the rival's heading and the uncharted remainder in the same frame as the rover, sell samples at station markets — the dock prints a priced cargo manifest before you choose — buy six ship upgrades, log eight named discoveries, recover five Amber Fragments, and find the Signal Source before the expedition window closes. Every discovery rewrites your next route — and so does the rival captain: Capt. I. Marsh of the RV Duskwings is surveying the same sector, and a site she claims first pays nothing, so the chart is also a race, with live survey standings pinned to its corner ranking both captains by sites claimed. The cartographers' guild posts named survey contracts, too — two stand open at a time, each with its count and credit reward, and a finished contract pays at once and is replaced, so every route has a price on it — and paid work climbs the guild's standing ladder (Unproven → Known → Trusted → Chartered → Master), printed on the board itself. And the Reach interrupts: a freighter in trouble lights a distress beacon at a charted system — pulsing rings on the chart, a priced line in the navigation readout — and answering before it fades pays guild credits for the detour. Solar storm cells sit over charted systems for a fortnight at a time, taxing every leg to or from them by 3.0 fuel — the planner prices the cell into each leg, so the cheapest route may be the one that goes around the weather. Twelve named expedition feats — charting, hauling, discovering, rescuing, out-surveying the rival — are recorded against your name as they land. Plain JavaScript modules, no libraries, no network — the whole sector is generated from a seed. Open the game with no seed in the URL and you fly today's daily expedition (the UTC date is the seed, code `AR-YYYYMMDD` in the HUD): the same sector for every captain that day, so scores compare. Share a sector with `?expedition=AR-YYYYMMDD` or `?seed=N`.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in desktop Chrome
```

Controls: mouse to plot a route and pick planets · ENTER to engage the drive or land · E to scan and collect · WASD / arrow keys to drive the rover · F refuel, R repair, 1–6 upgrades at stations.

---

<sub>Entered on [make.fun](https://make.fun/?ref=p3gwn12d&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
