# Tower Defence

A browser-based tower-defence game and AI experiment.

[Play](https://dbrown8947.github.io/TowerDefence/) · [Gallery](https://dbrown8947.github.io/TowerDefence/tower-gallery.html)

To run locally, open `index.html` in a browser or run `python -m http.server 8000`. No build step is required.

Use **Music** to toggle music independently; **Sound** controls the volume of both music and effects.
Each map ends after wave 100. After clearing wave 20, you can move on to the next map between waves.

## Historical versions

[First version](history/first/index.html) · [Playable prototype](history/playable-prototype/index.html) · [Snapshot notes](history/README.md)

## Audio credits

Voices were generated with Piper using Bryce Beattie's public-domain [Norman, John and ManyVoice models](https://brycebeattie.com/files/tts/).
The cutscene horn is the unmodified low-quality preview of [Hunting Horn.wav](https://freesound.org/people/Benboncan/sounds/72753/) by Benboncan, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Goblin calls are from [Tiny Creatures Sounds](https://opengameart.org/content/tiny-creatures-sounds) by fvcalderan, released under CC0.
Goblin death voices are from [15 vocal male strain/hurt/pain/jump sounds](https://opengameart.org/content/15-vocal-male-strainhurtpainjump-sounds) by qubodup, released under CC0.

Unmodified music by Kevin MacLeod (incompetech.com), each licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): [Celtic Impulse](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100297), [Angevin](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1200110), and [The Descent](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1200094).

## Tests

```sh
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-test.txt
python -m playwright install --only-shell chromium
python -m unittest discover -s tests -v
```

Linux may also require `python -m playwright install-deps chromium`.
