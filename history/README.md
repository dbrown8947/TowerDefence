# Historical snapshots

`first/` contains the unmodified files from commit
`1bd7183da447f4b66bba113681e8a88a2275e3c9`.

To create another snapshot, choose a new directory and export the desired commit:

```sh
mkdir -p history/example
git archive <commit> | tar -x -C history/example
```

Commit the exported files so GitHub Pages can serve them from `history/example/`.
