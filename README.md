# Tower Defence

A browser-based tower-defence game and AI experiment. Open `index.html` in a modern browser or serve the folder with a static file server. No build step is required.

## Play

Choose a defence, place it off the road, and start a wave. Select placed towers to upgrade, change targeting, or sell them. Use the controls to adjust speed and sound or reset the current map.

After Wave 20 on Map 1 or 2, choose **Move on** to start the next map with fresh resources, or keep playing the current map. Cutscenes pause gameplay; use **Next**, **Skip scene**, or Escape to continue. Voice acting is muted by default; enable it with the scene checkbox. If autoplay is blocked, select **Enable scene audio**.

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
