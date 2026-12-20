# Historical snapshots

`first/` contains the unmodified files from commit
`1bd7183da447f4b66bba113681e8a88a2275e3c9`.

`playable-prototype/` contains the playable runtime and voice clips from commit
`0519429c8983952150984b78413fcb88688ad267`. The voice models are credited in
the [main README](../README.md#voice-clips).

To create another snapshot, export the runtime files and assets from the chosen
commit into a new directory, without including existing snapshots or development
files. For example, for the playable prototype:

```sh
mkdir -p history/playable-prototype
git archive 0519429c8983952150984b78413fcb88688ad267 -- \
  index.html style.css definitions.js simulation.js graphics-map.js \
  graphics-towers.js graphics-goblins.js graphics-projectiles.js graphics.js \
  audio.js cutscenes.js cutscene-voices.js game.js audio \
  | tar -x -C history/playable-prototype
```

Commit the exported files so GitHub Pages can serve the snapshot.
