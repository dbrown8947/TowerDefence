# Tower Defence

This repository is an AI experiment: a small browser-based tower-defence game and an evolving proof of concept for balancing and interaction design. Open `index.html` in a modern browser, or serve the repository with a static file server.

Choose a defence, place it off the road, and start each wave. Controls include three game speeds, reset, synthesized gameplay sounds, and a congratulatory message every five cleared waves. The visible game title is **Tower Defence**.

Goblin colors change for each level through level 11, the highest level reached by Wave 20; levels beyond that cycle the palette.

Canvas rendering and synthesized audio cues are separated into `graphics.js` and `audio.js`.

The [balance simulator proof of concept](experiments/balance-simulator/) is an AI experiment for comparing repeatable build strategies and checking late-wave difficulty.
