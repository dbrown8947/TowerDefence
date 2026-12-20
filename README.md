# Tower Defence

A browser-based tower-defence game and AI experiment. Open `index.html` in a modern browser or serve the folder with a static file server. No build step is required.

## Play

Choose a defence, place it off the road, and start a wave. Select placed towers to upgrade, change targeting, or sell them. Use the controls to adjust speed and sound or reset the current map.

After Wave 20 on Map 1 or 2, choose **Move on** to start the next map with fresh resources, or keep playing the current map. Cutscenes pause gameplay; use **Next**, **Skip scene**, or Escape to continue. Voice acting is muted by default; enable it with the scene checkbox. If autoplay is blocked, select **Enable scene audio**.

## Tower, goblin and map art gallery

Open [`tower-gallery.html`](tower-gallery.html) directly in a browser, or visit it
beside `index.html` on your static server (for example,
`http://localhost:8000/tower-gallery.html` after `python -m http.server 8000`).
This standalone reference page does not load gameplay, simulation, or audio.

Each tower shows its base and every upgrade with labeled up/down/left/right
renders at a common 4x board scale. Each variant appears once using the current
model, not duplicated by map or accompanied by legacy artwork. Goblins show every
unique level palette/armor combination in all four facings, without health
bars; later levels repeat colors and keep tier-3 armor. Every map has a full,
clean render of terrain and roads only, with no towers, enemies, HUD, or
placement overlays.

Everything is on one scrollable page, with no selectors, tabs, or required
clicks. Optional jump links help navigate. Refresh to validate current artwork
without playing. Animation controls are intentionally omitted: towers use
resting poses and goblins use a fixed walking pose. Some renderers change only
the head or weapon with direction.

For future artwork work, use this page to compare all facings and upgrades:
it reads `definitions.js` and calls `createTowerGraphics` from
`graphics-towers.js`, including `graphics-anvil-art.js`, rather than maintaining
copies of the artwork or tower list. New definitions and renderer changes are
reflected on reload. In checkouts that still have a map-specific Warden switch,
the gallery selects the updated model (`grassland: true`); a unified renderer
can ignore that option without changing the gallery. Clean maps use
`createMapGraphics` from `graphics-map.js`
and the same map definitions. Goblins use `createGoblinGraphics` from
`graphics-goblins.js`; its optional `showHealthBars: false` hides gallery bars
while the game's default remains unchanged.
It displays only the code in the checkout being served;
uncommitted changes in another worktree (including an ongoing Ember Brewer
rework) appear only after integration.

## Voice clips

Replace a clip in `audio/cutscenes/` or update its line ID and relative file path in `cutscene-voices.js`. Use browser-supported, properly licensed audio; set an entry to `null` to disable it. Captions remain available if a clip is missing.

Voices were generated locally with Piper using Bryce Beattie's public-domain [Norman, John and ManyVoice models](https://brycebeattie.com/files/tts/). The engine and models are not needed to play.

## Tests

```sh
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-test.txt
python -m playwright install --only-shell chromium
python -m unittest discover -s tests -v
```

On Linux, Playwright may also require `python -m playwright install-deps chromium`.
