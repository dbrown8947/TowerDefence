# Tower Defence

A browser-based tower-defence game and AI experiment.

[Play](https://dbrown8947.github.io/TowerDefence/) · [Gallery](https://dbrown8947.github.io/TowerDefence/tower-gallery.html)

To run locally, open `index.html` in a browser or run `python -m http.server 8000`. No build step is required.

Use **Music** to toggle music independently; **Sound** controls the volume of both music and effects.
Use **Pause** to stop or resume the simulation at your chosen speed. Choosing a speed also resumes play.
Each map ends after wave 100. After clearing wave 20, you can move on to the next map between waves.
Starting at wave 5, a heavily armored goblin boss leads every fifth wave. The first boss has twice a standard goblin's health; later bosses have three times its health. Bosses move at three-quarters of standard speed and cost five lives if they escape; ordinary goblins cost one life.
Before starting each wave, the incoming preview shows its enemy count, health, and any leading boss.

Brewers apply one refreshable burn per tower to each goblin, up to three sources.
At the cap, a stronger new burn replaces a weakest one; equal or weaker burns do not.
Burns already applied continue after their tower is sold.
Shockwave, Explosive Furnace and Wildfire affect goblins within 50 board units;
Explosive Furnace hits each goblin at most once per volley.
Twin-Furnace costs 120 coins; selling a tower refunds 75% of its total purchase
and upgrade costs, rounded down.
Overclock costs 35 coins, Ricochet 95, Crusher 110 and Fourfold 165;
Explosive Furnace remains 203.

## Historical versions

[First version](history/first/index.html) · [Playable prototype](history/playable-prototype/index.html) · [Improved vector graphics](history/improved-vector-graphics/index.html) · [Snapshot notes](history/README.md)

## Audio credits

Voices were generated with Piper using Bryce Beattie's public-domain [Norman, John and ManyVoice models](https://brycebeattie.com/files/tts/).
The cutscene horn is the unmodified low-quality preview of [Hunting Horn.wav](https://freesound.org/people/Benboncan/sounds/72753/) by Benboncan, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Goblin calls are from [Tiny Creatures Sounds](https://opengameart.org/content/tiny-creatures-sounds) by fvcalderan, released under CC0.
Goblin death voices are from [15 vocal male strain/hurt/pain/jump sounds](https://opengameart.org/content/15-vocal-male-strainhurtpainjump-sounds) by qubodup, released under CC0.

Tower firing effects are edited (trimmed, faded, mixed, pitch-adjusted, or converted to mono Ogg) from:

- `warden-a` and `gearshot-a`: Crossbow Shoot and Crossbow Lever Trigger from [Medieval Weapon Textures](https://opengameart.org/content/medieval-sound-effects-weapon-textures) by Ben Jaszczak and Brian Nelson, CC0.
- `anvil-a` and `anvil-b`: Mace Katana Blade and Mace Spear Haft from [Medieval Weapon Impacts](https://opengameart.org/content/medieval-sound-effects-weapon-impacts) by Ben Jaszczak and Brian Nelson, CC0.
- `warden-b`: Bow from [Battle Sound Effects](https://opengameart.org/content/battle-sound-effects) by artisticdude, CC0.
- `furnace-a`: [Fireball](https://opengameart.org/content/fireball-1) by Julien Matthey, CC0.
- `furnace-b` and `brewer-a`: `snd_bulletcrackle.wav` and `snd_throw1.wav` from [Various Sound Effects](https://opengameart.org/content/various-sound-effects-0) by Spring Spring, CC0.
- `gearshot-b`: [Crossbow Shot](https://opengameart.org/content/crossbow-shot) by spookymodem, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/); trimmed to the firing portion, level-adjusted, faded, and converted to mono Ogg.
- `brewer-b`: [SFX:Throw](https://opengameart.org/content/sfxthrow), (c) copyright Blender Foundation (apricot.blender.org), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/); trimmed, level-adjusted, faded, and converted to mono Ogg.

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
