# Balance simulator proof of concept

This is an AI experiment that compares fixed-tile tower-building strategies in the actual game rules. From the repository root, serve the site with a static file server and open `/experiments/balance-simulator/`. For a GitHub Pages project site named `TowerDefence`, the game and simulator routes are `/TowerDefence/` and `/TowerDefence/experiments/balance-simulator/` under the owner's Pages domain. Choose a strategy and a wave cap from 1 to 35; the simulator's upper-bound panel checks Wave 35 directly, while selected-strategy runs stress-test actual gameplay up to the cap or game over.

## Wave 35 upper bound

The simulator calculates this check from the rules and tower cards loaded from the game. Enemy HP is `ceil((level + 3) × 1.05^min(max(wave - 11, 0), 9) × 1.24^max(wave - 20, 0))`: unchanged through Wave 11, then 1.05 per wave from Waves 12–20 (nine factors by Wave 20), followed by an additional 1.24 per wave from Wave 21. The exact combined multipliers at Waves 11, 12, 20, 21, and 35 are 1, 1.05, 1.5513282159785158, 1.9236469878133595, and 39.08669672085053. Movement gets an additional 1.5% speed per wave after Wave 20, and spawn intervals shrink by 0.01 seconds per wave after Wave 20 to a 0.32-second floor.

At Wave 35 there are 75 enemies, levels 18–19, with 821–860 HP. The spawn interval is 0.32 seconds; using the slowest Wave 35 enemy and the entire path gives a deliberately generous 30.3-second attack window. With all 20 lives, at least 56 enemies must be killed; the 20th leak ends the game. The 56 easiest enemies now require 45,976 damage.

The upper bound credits a full-clear run with every enemy killed from Waves 1–35 at the highest live reward (6 coins), including every Wave 35 kill reward, then converts all 8,710 coins into fractional Tall-tower capacity at the best current DPS-per-coin. It assumes unlimited placement, perfect coverage, full uptime for every tower during the whole window, no wasted damage, and all 20 lives entering Wave 35. This allows at most about 7,970 damage, well below the minimum needed. Therefore surviving Wave 35 is impossible without an arbitrary wave cap; the game ends naturally when lives reach zero. This is intentionally more favorable than any legal strategy.

## Audio and milestones

Tower firing, wave start/end, and every-fifth-wave celebration use short synthesized Web Audio tones. Audio initializes only after a trusted user gesture, uses no external assets, and safely remains silent when Web Audio is unavailable or blocked. Firing cues are quiet and globally rate-limited. Clearing Waves 5, 10, 15, and so on also shows a congratulatory message.
