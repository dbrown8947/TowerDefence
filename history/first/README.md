# Tower Defence

A small, dependency-free tower defence game that runs in a modern browser.

Open `index.html` directly, or serve this folder with any static file server. Select a tower, click an open tile beside the road to place it, and start each wave when you're ready.

## Balance simulator

Serve the folder locally (for example, `python3 -m http.server 8000`) and open `http://localhost:8000/balance-sim.html`. The utility embeds the actual game and drives its tower cards, placement, waves, and combat, so it does not maintain a separate copy of the balance rules. It compares four visible, fixed-tile purchase plans at Fast (5×), reporting completed/reached waves, outcome, kills, leaks, lives, coins, and towers built; current tower stats and kill rewards are read from the live game. Set a wave cap from 1 to 20; a completed cap is reported separately from game over. Plans buy from their stated priority queue between waves, saving when the next tower is unaffordable.

The Wave 20 target uses an explicit 70%-of-nominal-DPS proxy for idle time and imperfect coverage; the game does not artificially reduce tower firing. Wave 20 spawns 45 enemies averaging about 13.3 HP over a 20.34-second spawn window, or roughly 29.4 HP/s. Sixteen Tall towers deliver about 33.9 DPS at the proxy efficiency, giving a modest buffer. The Tall-core scenario starts with one and queues fifteen more at fixed positions. With full clears, 100 starting coins plus rewards through Wave 15 total about 1,941 coins, enough to fund that 1,600-coin line; this is a projection, not a Wave 20 playtest. Starting Wave 21 enemy HP is multiplied by 1.2 per wave. Rewards plateau at 6 coins per kill. At Wave 23, the 51 enemies can award at most 306 coins for that wave, versus about 2,551 with the former uncapped formula and special level bumps. Under the capped curve, a fresh run's full-clear total through Wave 23 is about 4,053 coins. An optimistic bound that converts all earned coins to Tall towers, grants 70% DPS, and allows full-path attack time first falls below spawn workload around Wave 28; finite placement space and imperfect kills can end a run earlier.

Use the game-speed buttons to run at Slow (1×), Medium (2.5×), or Fast (5×). Reset returns to Slow. Enemies move, attack cooldowns, projectiles, and wave spawns all advance at the selected simulation speed while the display continues to render smoothly.

## Towers

| Tower | Damage | Targets | Speed | Range | Nominal DPS | Cost | DPS / coin |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Small (Slow) | 1 | 1 | 1 | 129 | 0.81 | 30 coins | 0.0269 |
| Fast | 1 | 1 | 3 | 129 | 2.42 | 85 coins | 0.0285 |
| Tall | 3 | 1 | 1.25 | 159 | 3.02 | 100 coins | 0.0302 |
| Wide | 1 | 2 | 1.5 | 137 | 2.42 | 115 coins | 0.0210 |

Speed is a relative attack-rate multiplier: speed 1 fires once every 1.24 seconds, and higher speed divides that interval. Range is measured in canvas pixels. Nominal DPS is `damage × targets × speed / 1.24`, assuming enough enemies stay in range to use every target slot. Wide's two-target limit gives it 2.42 nominal DPS and 0.0210 DPS per coin; tower prices are unchanged.

Enemy base HP is its level plus 3 through Wave 20: levels 1, 2, and 3 have 4, 5, and 6 HP. From Wave 21 onward, HP is `ceil((level + 3) × 1.2^(wave - 20))`. Enemy levels continue increasing with each wave using the existing progression and spawn bump; normal progression reaches level 4 in Wave 7. Levels 3 and above keep the red visual class while displaying their actual level and HP bar. Enemy movement is 15% faster than the base wave/level formula. Kill rewards are 4, 5, and 6 coins for levels 1, 2, and 3; because no higher-level values were specified, level 3 and every higher level pay 6 coins. You start with 100 coins. Towers may visually overlap the road, but their centers must stay outside it and at least 32 pixels apart. Defeat enemies to earn coins, keep them from reaching the exit, and continue through unlimited waves that grow tougher over time.
