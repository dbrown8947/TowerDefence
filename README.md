# Tower Defence

This repository is an AI experiment: a small browser-based tower-defence game. Open `index.html` in a modern browser, or serve the repository with a static file server.

Choose a defence, place it off the road, and start each wave. Defences are listed by base price, lowest first. Controls include three game speeds, reset (with confirmation), synthesized gameplay sounds, and a congratulatory message every five cleared waves. The visible game title is **Tower Defence**.

Newly placed towers are automatically selected; click an existing tower to inspect it, see its range, or sell it for 75% of the coins spent on it, rounded down. Click empty ground to continue building the selected defence. Trail Wardens can become the 45-coin **Trail Captain**, which grants other towers in range 20% attack speed per Captain, or the 45-coin **Trail Trapper**, whose hits slow goblins by 50% for three game seconds and refresh that slow. The strongest active slow applies; weaker effects can resume when it expires.

Gearshots can become the 113-coin **Gearshot Overclock**, which fires 50% faster, or the 113-coin **Gearshot Ricochet**, which hits up to two goblins in range for one damage each. Speed bonuses stack additively. Each tower can choose only one upgrade; upgrade prices round up.

Anvil Spires can become the 135-coin **Anvil Crusher**, dealing 6 damage to one target, or the 135-coin **Anvil Shockwave**, dealing 3 to its target and 1 to each other goblin within 40 board units of that target, even beyond tower range.

Twin-Furnaces can become the 203-coin **Fourfold Forge**, hitting up to four goblins for 1 damage each, or the 203-coin **Explosive Furnace**, hitting up to two targets and goblins within 40 board units of either target for 1 damage each. A goblin is hit at most once per explosive volley, even where blasts overlap.

**Ember Brewer** costs 110 coins and lobs a flask at one goblin for 1 damage, then burns it for 1 damage per game second for 2 game seconds. Repeated hits refresh the burn without postponing its next tick. Only the strongest active burn applies, with weaker burns resuming if still active. The 165-coin **Forgefire Brewer** increases burn damage to 2 per second; the 165-coin **Wildfire Brewer** also burns living goblins within 40 board units of the target, but only the primary takes direct damage.

Each tower can target **First** (furthest along the path, the default) or **Last** (least far along) among goblins in its range. Multi-target towers use the same ordering for all their shots.

Use the Sound button to cycle game audio through 100%, 50%, and 0%. Sounds are synthesized locally and begin after a browser-approved interaction; the sound level remains in effect when the game is reset.

After clearing Wave 20 on Map 1 or Map 2, choose **Move on** to enter the next map with fresh lives, coins, towers, and waves. You can instead continue playing and move on between any later waves. Map 3, Cinderforge, has a shorter route through volcanic terrain; lava is scenery and does not damage units or block placement. Reset restarts the current map; sound volume is preserved. After Map 3 Wave 20, you can continue playing, but moving on is unavailable until another map is added.

Goblin colors change for each level through level 11, the highest level reached by Wave 20; levels beyond that cycle the palette.

Game definitions live in `definitions.js`; `simulation.js` runs deterministic gameplay independently of the interface. `game.js` connects the simulation to the controls, and `audio.js` supplies synthesized cues. `graphics.js` coordinates rendering and animation state, while `graphics-map.js`, `graphics-towers.js`, `graphics-goblins.js`, and `graphics-projectiles.js` draw their respective parts of the scene. The game itself requires no build step or dependencies.

The board and cached terrain render at the displayed size and device pixel ratio, in quarter-scale steps capped at twice the logical map resolution. Terrain is regenerated only when that scale changes; gameplay coordinates remain unchanged.

To add a tower, define its existing-style type and stats in `definitions.js`, implement its combat effects in `simulation.js`, add its artwork and projectile to the appropriate graphics files, and map a synthesized cue in `audio.js`. The interface builds its tower cards from the definitions.

Upgrade choices are defined in `towerUpgrades` by tower type and branch, including each choice's name, price and description. The interface and purchase/refund handling use these definitions; branch-specific combat effects and artwork belong in `simulation.js` and `graphics-towers.js`. Keep scripts in `index.html` in dependency order and add focused tests for new behavior.

## Tests

With Python installed, set up the browser-test dependencies once:

```sh
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-test.txt
python -m playwright install --only-shell chromium
```

On Linux, Playwright may also require system libraries; `python -m playwright install-deps chromium` installs them on supported distributions. Run all checks with:

```sh
python -m unittest discover -s tests -v
```

The same command runs in the GitHub Actions test workflow.
