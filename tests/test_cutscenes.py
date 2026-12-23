import functools
import http.server
import os
import re
import tempfile
import threading
import unittest
import wave
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


class CutsceneTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = http.server.ThreadingHTTPServer(
            ("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.chromium.launch()

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.playwright.stop()
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def open_game(self, url, width=1366, height=768, reduced_motion="no-preference"):
        page = self.browser.new_page(
            viewport={"width": width, "height": height}, reduced_motion=reduced_motion)
        page.add_init_script("""(() => {
          let Simulation;
          Object.defineProperty(window, "TowerDefenceSimulation", {
            configurable: true,
            set(Base) { Simulation = class extends Base {
              constructor(...args) { super(...args); window.testSimulation = this; }
            }; },
            get() { return Simulation; },
          });
        })();""")
        page.goto(url)
        page.locator("#start-game").click()
        self.addCleanup(page.close)
        return page

    def scene(self, page, name):
        page.wait_for_function(
            "name => document.querySelector('#cutscene').open && "
            "document.querySelector('#cutscene').dataset.scene === name", arg=name)
        self.assertTrue(page.locator("#cutscene-next").is_visible())
        self.assertTrue(page.locator("#cutscene-skip").is_visible())

    def clear_wave(self, page, wave=20):
        page.evaluate("""wave => {
          const sim = window.testSimulation;
          Object.assign(sim.state, {wave, gameState: 'playing', spawnRemaining: 0, enemies: []});
          sim.update(1 / 60);
        }""", wave)
        page.wait_for_function("document.querySelector('#wave').textContent === '20'")

    def advance_all(self, page, expected):
        actual = []
        while page.locator("#cutscene").evaluate("element => element.open"):
            actual.append((page.locator("#cutscene-speaker").inner_text(),
                           page.locator("#cutscene-text").inner_text()))
            if page.locator("#cutscene-choices").is_visible():
                page.locator("#cutscene-next-map").click()
            else:
                page.locator("#cutscene-next").click()
        self.assertEqual(actual, expected)

    def skip_progression(self, page):
        page.locator("#cutscene-skip").click()
        page.locator("#cutscene-next-map").click()

    def test_creature_calls_play_in_opening_and_once_per_wave_when_unmuted(self):
        page = self.browser.new_page(reduced_motion="reduce")
        self.addCleanup(page.close)
        page.add_init_script("""(() => {
          window.creaturePlays = [];
          const NativeAudio = window.Audio;
          window.Audio = function(url) {
            const clip = new NativeAudio(url);
            if (url.startsWith('audio/creatures/')) {
              clip.play = () => { creaturePlays.push(url); return Promise.resolve(); };
            }
            return clip;
          };
          let Simulation;
          Object.defineProperty(window, 'TowerDefenceSimulation', {
            configurable:true,
            set(Base) { Simulation = class extends Base {
              constructor(...args) { super(...args); window.testSimulation = this; }
            }; }, get() { return Simulation; },
          });
        })();""")
        page.goto((ROOT / "index.html").as_uri())
        page.locator("#start-game").click()
        page.wait_for_function("document.querySelector('#cutscene').open")
        page.locator("#cutscene-voice-enabled").check()
        self.assertEqual(page.evaluate("creaturePlays"), ["audio/creatures/laugh.ogg"])
        page.locator("#cutscene-skip").click()
        page.locator("#wave-button").click()
        page.evaluate("testSimulation.startWave()")
        page.wait_for_timeout(100)
        cries = page.evaluate("creaturePlays.filter(url => url.includes('battlecry'))")
        self.assertEqual(len(cries), 1)
        page.once("dialog", lambda dialog: dialog.accept())
        page.locator("#reset-button").click()
        page.locator("#sound-toggle").click()
        page.locator("#sound-toggle").click()
        page.locator("#wave-button").click()
        page.wait_for_timeout(100)
        self.assertEqual(page.evaluate("creaturePlays.filter(url => url.includes('battlecry')).length"), 1)

    def test_move_on_glows_only_during_eligible_intermissions(self):
        page = self.open_game((ROOT / "index.html").as_uri(), reduced_motion="reduce")
        page.locator("#cutscene-skip").click()
        button = page.locator(".move-on-button")

        def set_state(wave, state, glow):
            page.evaluate("""([wave, gameState]) => Object.assign(window.testSimulation.state,
              {wave, gameState, spawnRemaining: 100, enemies: []})""", [wave, state])
            page.wait_for_function("""expected => document.querySelector('.move-on-button')
              .classList.contains('ready-to-advance') === expected""", arg=glow)
            self.assertEqual(button.evaluate("el => getComputedStyle(el).animationName"), "none")

        set_state(19, "between", False)
        set_state(20, "playing", False)
        self.clear_wave(page)
        page.wait_for_function("document.querySelector('.move-on-button').classList.contains('ready-to-advance')")
        self.assertNotEqual(button.evaluate("el => getComputedStyle(el).boxShadow"), "none")
        set_state(24, "between", True)
        set_state(25, "playing", False)
        set_state(21, "over", False)
        self.scene(page, "defeat")
        page.locator("#cutscene-skip").click()
        self.assertTrue(button.is_enabled())
        self.assertFalse(button.evaluate("el => el.classList.contains('ready-to-advance')"))

        final = self.open_game((ROOT / "index.html").as_uri() + "?map=2", reduced_motion="reduce")
        self.clear_wave(final)
        final.locator(".move-on-button").click()
        self.skip_progression(final)
        self.clear_wave(final)
        self.scene(final, "victory")
        final.locator("#cutscene-skip").click()
        final_button = final.locator(".move-on-button")
        self.assertTrue(final_button.is_disabled())
        self.assertFalse(final_button.evaluate("el => el.classList.contains('ready-to-advance')"))

    def test_progression_choices_preserve_or_reset_run(self):
        for map_query, scene, width, height in (
            ("", "stonehold", 1366, 768),
            ("?map=2", "forge", 390, 844),
        ):
            with self.subTest(scene=scene):
                page = self.open_game((ROOT / "index.html").as_uri() + map_query, width, height)
                if scene == "stonehold":
                    page.locator("#cutscene-skip").click()
                self.clear_wave(page)
                page.evaluate("Object.assign(window.testSimulation.state, {coins: 345, lives: 7})")
                original = page.evaluate("""() => {
                  const s = window.testSimulation.state;
                  return [s.wave, s.coins, s.lives, s.gameState, s.towers.length];
                }""")
                initial_map = page.locator("body").get_attribute("data-map")
                page.locator(".move-on-button").click()
                self.scene(page, scene)
                page.locator("#cutscene-skip").click()
                self.assertTrue(page.locator("#cutscene").evaluate("el => el.open"))
                self.assertTrue(page.locator("#cutscene-next").is_hidden())
                self.assertTrue(page.locator("#cutscene-skip").is_hidden())
                self.assertEqual(page.evaluate("document.activeElement.id"), "cutscene-next-map")
                self.screenshot(page, f"cutscene-choices-{width}.png")
                for selector in ("#cutscene-stay", "#cutscene-next-map"):
                    bounds = page.locator(selector).bounding_box()
                    self.assertGreater(bounds["width"], 0)
                    self.assertGreaterEqual(bounds["x"], 0)
                    self.assertLessEqual(bounds["x"] + bounds["width"], width)
                    self.assertLessEqual(bounds["y"] + bounds["height"], height)
                page.keyboard.press("Shift+Tab")
                self.assertEqual(page.evaluate("document.activeElement.id"), "cutscene-stay")
                page.keyboard.press("Enter")
                self.assertFalse(page.locator("#cutscene").evaluate("el => el.open"))
                self.assertEqual(page.locator("body").get_attribute("data-map"), initial_map)
                self.assertEqual(page.evaluate("""() => {
                  const s = window.testSimulation.state;
                  return [s.wave, s.coins, s.lives, s.gameState, s.towers.length];
                }"""), original)
                self.assertTrue(page.locator(".move-on-button").is_enabled())
                page.locator(".move-on-button").click()
                page.keyboard.press("Escape")
                self.assertFalse(page.locator("#cutscene").evaluate("el => el.open"))
                self.assertEqual(page.locator("body").get_attribute("data-map"), initial_map)
                page.locator(".move-on-button").click()
                page.locator("#cutscene-skip").click()
                page.keyboard.press("Enter")
                self.assertNotEqual(page.locator("body").get_attribute("data-map"), initial_map)
                self.assertEqual(page.evaluate("""() => {
                  const s = window.testSimulation.state;
                  return [s.wave, s.coins, s.lives, s.gameState, s.towers.length];
                }"""), [0, 100, 20, "ready", 0])
                page.evaluate("document.querySelector('#cutscene-next-map').click()")
                self.assertEqual(page.locator("body").get_attribute("data-map"), str(int(initial_map) + 1))
                page.close()

    def test_wave_one_hundred_ends_each_map_and_final_map_shows_victory(self):
        page = self.open_game((ROOT / "index.html").as_uri() + "?map=2")

        def finish_last_wave():
            page.evaluate("""() => {
              const sim = window.testSimulation;
              Object.assign(sim.state, {wave: 99, gameState: 'between', enemies: []});
              sim.startWave();
              Object.assign(sim.state, {spawnRemaining: 0, enemies: []});
              sim.update(1 / 60);
            }""")
            page.wait_for_function("document.querySelector('#wave-title').textContent === 'All waves cleared'")
            self.assertEqual(page.evaluate("window.testSimulation.state.wave"), 100)
            self.assertTrue(page.locator("#wave-button").is_disabled())
            page.evaluate("window.testSimulation.startWave()")
            self.assertEqual(page.evaluate("window.testSimulation.state.wave"), 100)

        finish_last_wave()
        self.assertTrue(page.locator(".move-on-button").is_enabled())
        self.assertFalse(page.locator(".move-on-button").evaluate(
            "el => el.classList.contains('ready-to-advance')"))
        page.locator(".move-on-button").click()
        page.locator("#cutscene-skip").click()
        page.locator("#cutscene-stay").click()
        self.assertEqual(page.evaluate("window.testSimulation.state.gameState"), "complete")
        page.locator(".move-on-button").click()
        self.skip_progression(page)
        self.assertIn("MAP 3", page.locator("#map-name").inner_text())
        finish_last_wave()
        self.scene(page, "victory")
        self.assertTrue(page.locator("#cutscene-choices").is_hidden())
        page.locator("#cutscene-skip").click()
        self.assertTrue(page.locator(".move-on-button").is_disabled())
        self.assertIn("campaign is complete", page.locator("#wave-copy").inner_text())
        self.assertFalse(page.locator("#cutscene").evaluate("el => el.open"))

    def screenshot(self, page, name):
        directory = os.environ.get("CUTSCENE_SCREENSHOTS")
        if directory:
            page.screenshot(path=str(Path(directory) / name))

    def assert_motion(self, page, selector):
        element = page.locator(selector)
        transform = element.evaluate("node => getComputedStyle(node).transform")
        page.wait_for_timeout(300)
        self.assertNotEqual(transform, element.evaluate("node => getComputedStyle(node).transform"))

    def test_startup_bypasses_stale_unversioned_audio_game_and_controller_scripts(self):
        page = self.browser.new_page()
        self.addCleanup(page.close)
        stale = []
        def serve_stale(route):
            stale.append(route.request.url)
            route.fulfill(status=200, content_type="application/javascript",
                          body="throw new Error('stale cached script');")
        page.route(re.compile(r"/(?:audio|game|cutscene-controller)\.js$"), serve_stale)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(f"http://127.0.0.1:{self.server.server_port}/index.html")
        self.assertTrue(page.locator("#start-gate").evaluate("element => element.open"))
        page.locator("#start-game").click()
        self.scene(page, "opening")
        self.assertEqual(stale, [])
        self.assertEqual(errors, [])

    def test_start_gate_unlocks_sound_before_welcome_and_scene(self):
        browser = self.playwright.chromium.launch(args=["--autoplay-policy=user-gesture-required"])
        self.addCleanup(browser.close)
        for url in ((ROOT / "index.html").as_uri(),
                    f"http://127.0.0.1:{self.server.server_port}/index.html"):
            with self.subTest(url=url):
                page = browser.new_page(viewport={"width": 390, "height": 844})
                self.addCleanup(page.close)
                page.add_init_script("""(() => {
                  const nativePlay = HTMLMediaElement.prototype.play;
                  window.hornStarts = [];
                  HTMLMediaElement.prototype.play = function() {
                    if (this.src.includes('hunting-horn-benboncan.ogg')) {
                      window.hornStarts.push({muted: this.muted, active: navigator.userActivation.isActive,
                        sceneOpen: document.querySelector('#cutscene').open, clip: this});
                    }
                    return nativePlay.call(this);
                  };
                })();""")
                page.goto(url)
                self.assertTrue(page.locator("#start-gate").evaluate("element => element.open"))
                self.assertEqual(page.evaluate("document.activeElement.id"), "start-game")
                self.assertTrue(page.locator("#board-announcement").is_hidden())
                self.assertFalse(page.locator("#cutscene").evaluate("element => element.open"))
                self.assertEqual(page.evaluate("window.hornStarts.length"), 0)
                page.evaluate("document.querySelector('#wave-button').click()")
                self.assertEqual(page.locator("#wave").inner_text(), "0")
                page.keyboard.press("Enter")
                self.assertTrue(page.locator("#start-gate").is_hidden())
                self.assertTrue(page.locator("#board-announcement").is_visible())
                self.assertFalse(page.locator("#cutscene").evaluate("element => element.open"))
                self.assertEqual(page.evaluate("window.hornStarts.map(({muted, active, sceneOpen}) => [muted, active, sceneOpen])"),
                                 [[True, True, False]])
                self.scene(page, "opening")
                page.wait_for_function("window.hornStarts.length === 2 && window.hornStarts[1].clip.currentTime > 0")
                self.assertFalse(page.evaluate("window.hornStarts[1].muted"))
                self.assertTrue(page.evaluate("window.hornStarts[1].sceneOpen"))
                self.assertTrue(page.locator("#cutscene-horn-retry").is_hidden())
                page.close()

    def test_start_gate_preserves_muted_choice(self):
        page = self.browser.new_page()
        self.addCleanup(page.close)
        page.add_init_script("""(() => {
          const nativePlay = HTMLMediaElement.prototype.play;
          window.hornStarts = [];
          HTMLMediaElement.prototype.play = function() {
            if (this.src.includes('hunting-horn-benboncan.ogg')) window.hornStarts.push(this.muted);
            return nativePlay.call(this);
          };
        })();""")
        page.goto((ROOT / "index.html").as_uri())
        page.locator("#start-sound").click()
        page.locator("#start-sound").click()
        self.assertEqual(page.locator("#start-sound").inner_text(), "Sound 0%")
        page.locator("#start-game").click()
        self.scene(page, "opening")
        self.assertEqual(page.locator("#cutscene-sound").inner_text(), "Sound 0%")
        self.assertEqual(page.evaluate("window.hornStarts"), [True])

    def test_map_music_follows_scenes_sound_and_reset(self):
        page = self.browser.new_page()
        self.addCleanup(page.close)
        page.add_init_script("""(() => {
          let Simulation;
          window.musicEvents = [];
          Object.defineProperty(window, 'TowerDefenceSimulation', {
            configurable: true,
            set(Base) { Simulation = class extends Base {
              constructor(...args) { super(...args); window.testSimulation = this; }
            }; },
            get() { return Simulation; },
          });
          const nativePlay = HTMLMediaElement.prototype.play;
          const nativePause = HTMLMediaElement.prototype.pause;
          HTMLMediaElement.prototype.play = function() {
            if (!this.src.includes('/audio/music/')) return nativePlay.call(this);
            this.testPlaying = true;
            window.musicClip = this;
            window.musicEvents.push({action: 'play', src: this.src, loop: this.loop});
            return Promise.resolve();
          };
          HTMLMediaElement.prototype.pause = function() {
            if (!this.src.includes('/audio/music/')) return nativePause.call(this);
            this.testPlaying = false;
            window.musicEvents.push({action: 'pause', src: this.src});
          };
        })();""")
        page.goto((ROOT / "index.html").as_uri())
        self.assertEqual(page.evaluate("window.musicEvents.length"), 0)
        page.locator("#start-game").click()
        self.assertTrue(page.evaluate("window.musicClip.testPlaying"))
        self.assertTrue(page.evaluate("window.musicEvents.at(-1).loop"))
        self.assertTrue(page.evaluate("window.musicClip.src.endsWith('celtic-impulse.mp3')"))
        self.scene(page, "opening")
        self.assertTrue(page.evaluate("window.musicClip.testPlaying"))
        self.assertAlmostEqual(page.evaluate("window.musicClip.volume"), 0.15)
        page.locator("#cutscene-skip").click()
        self.assertTrue(page.evaluate("window.musicClip.testPlaying"))
        self.assertAlmostEqual(page.evaluate("window.musicClip.volume"), 0.5)
        page.locator("#sound-toggle").click()
        self.assertAlmostEqual(page.evaluate("window.musicClip.volume"), 0.25)
        page.locator("#sound-toggle").click()
        self.assertFalse(page.evaluate("window.musicClip.testPlaying"))
        page.locator("#sound-toggle").click()
        self.assertTrue(page.evaluate("window.musicClip.testPlaying"))
        plays = page.evaluate("window.musicEvents.filter(event => event.action === 'play').length")
        page.once("dialog", lambda dialog: dialog.accept())
        page.locator("#reset-button").click()
        self.assertEqual(page.evaluate("window.musicEvents.filter(event => event.action === 'play').length"), plays)
        for scene, filename in (("stonehold", "angevin.mp3"), ("forge", "the-descent.mp3")):
            self.clear_wave(page)
            page.locator(".move-on-button").click()
            self.scene(page, scene)
            self.assertTrue(page.evaluate("window.musicClip.testPlaying"))
            self.assertAlmostEqual(page.evaluate("window.musicClip.volume"), 0.15)
            self.skip_progression(page)
            self.assertTrue(page.evaluate("window.musicClip.testPlaying"))
            self.assertTrue(page.evaluate("(name) => window.musicClip.src.endsWith(name)", filename))
        page.evaluate("Object.assign(window.testSimulation.state, {gameState: 'over', lives: 0})")
        self.scene(page, "defeat")
        self.assertTrue(page.evaluate("window.musicClip.testPlaying"))
        self.assertAlmostEqual(page.evaluate("window.musicClip.volume"), 0.15)
        page.locator("#cutscene-skip").click()
        self.assertTrue(page.evaluate("window.musicClip.testPlaying"))

    def test_music_toggle_is_independent_of_master_sound(self):
        page = self.browser.new_page(viewport={"width": 390, "height": 844})
        self.addCleanup(page.close)
        page.add_init_script("""(() => {
          let Simulation, Audio;
          window.musicPlays = 0;
          window.effectCues = [];
          Object.defineProperty(window, 'TowerDefenceSimulation', {
            configurable: true,
            set(Base) { Simulation = class extends Base {
              constructor(...args) { super(...args); window.testSimulation = this; }
            }; },
            get() { return Simulation; },
          });
          Object.defineProperty(window, 'TowerDefenceAudio', {
            configurable: true,
            set(Base) { Audio = class extends Base {
              constructor(...args) { super(...args); window.testAudio = this; }
              play(name, delay) { window.effectCues.push(name); return super.play(name, delay); }
            }; },
            get() { return Audio; },
          });
          const nativePlay = HTMLMediaElement.prototype.play;
          const nativePause = HTMLMediaElement.prototype.pause;
          HTMLMediaElement.prototype.play = function() {
            if (!this.src.includes('/audio/music/')) return nativePlay.call(this);
            window.musicClip = this;
            this.testPlaying = true;
            window.musicPlays++;
            return Promise.resolve();
          };
          HTMLMediaElement.prototype.pause = function() {
            if (!this.src.includes('/audio/music/')) return nativePause.call(this);
            this.testPlaying = false;
          };
        })();""")
        page.goto((ROOT / "index.html").as_uri())
        page.locator("#start-gate .music-choice").click()
        self.assertEqual(page.locator("#music-toggle").get_attribute("aria-pressed"), "false")
        page.locator("#start-game").click()
        self.scene(page, "opening")
        self.assertEqual(page.locator("#cutscene .music-choice").get_attribute("aria-pressed"), "false")
        page.locator("#cutscene .music-choice").click()
        self.assertEqual(page.locator("#music-toggle").get_attribute("aria-pressed"), "true")
        self.assertEqual(page.evaluate("window.musicPlays"), 1)
        self.assertTrue(page.evaluate("window.musicClip.testPlaying"))
        page.locator("#cutscene .music-choice").click()
        self.assertEqual(page.evaluate("window.musicPlays"), 1)
        self.assertFalse(page.evaluate("window.musicClip.testPlaying"))
        self.assertEqual(page.evaluate("window.testAudio.level"), 1)
        page.locator("#cutscene-skip").click()
        page.locator("#wave-button").click()
        page.wait_for_function("window.effectCues.includes('waveStart')")
        self.assertEqual(page.evaluate("window.musicPlays"), 1)
        self.clear_wave(page)
        page.locator(".move-on-button").click()
        self.scene(page, "stonehold")
        self.skip_progression(page)
        self.assertEqual(page.evaluate("window.musicPlays"), 1)
        page.once("dialog", lambda dialog: dialog.accept())
        page.locator("#reset-button").click()
        self.assertEqual(page.locator("#music-toggle").get_attribute("aria-pressed"), "false")
        self.assertEqual(page.evaluate("window.musicPlays"), 1)

        page.locator("#sound-toggle").click()
        page.locator("#sound-toggle").click()
        self.assertEqual(page.evaluate("window.testAudio.level"), 0)
        page.locator("#music-toggle").click()
        self.assertEqual(page.locator("#music-toggle").get_attribute("aria-pressed"), "true")
        self.assertEqual(page.evaluate("window.musicPlays"), 1)
        page.locator("#sound-toggle").click()
        self.assertTrue(page.evaluate("window.musicClip.testPlaying"))
        self.assertTrue(page.evaluate("window.musicClip.src.endsWith('angevin.mp3')"))
        page.locator("#music-toggle").click()
        self.assertFalse(page.evaluate("window.musicClip.testPlaying"))
        self.assertEqual(page.evaluate("window.testAudio.level"), 1)
        page.locator("#music-toggle").click()
        self.assertTrue(page.evaluate("window.musicClip.testPlaying"))

    def test_map_music_files_play_over_file_and_http(self):
        for url in ((ROOT / "index.html").as_uri(),
                    f"http://127.0.0.1:{self.server.server_port}/index.html"):
            with self.subTest(url=url):
                page = self.browser.new_page()
                self.addCleanup(page.close)
                page.add_init_script("""(() => {
                  let Simulation;
                  Object.defineProperty(window, 'TowerDefenceSimulation', {
                    configurable: true,
                    set(Base) { Simulation = class extends Base {
                      constructor(...args) { super(...args); window.testSimulation = this; }
                    }; },
                    get() { return Simulation; },
                  });
                  const nativePlay = HTMLMediaElement.prototype.play;
                  HTMLMediaElement.prototype.play = function() {
                    if (this.src.includes('/audio/music/')) window.musicClip = this;
                    return nativePlay.call(this);
                  };
                })();""")
                page.goto(url)
                page.locator("#start-game").click()
                page.wait_for_function("window.musicClip && window.musicClip.currentTime > 0")
                self.scene(page, "opening")
                self.assertFalse(page.evaluate("window.musicClip.paused"))
                self.assertAlmostEqual(page.evaluate("window.musicClip.volume"), 0.15, places=2)
                page.locator("#cutscene-skip").click()
                for index, filename in enumerate(("celtic-impulse.mp3", "angevin.mp3", "the-descent.mp3")):
                    page.wait_for_function(
                        "name => window.musicClip.src.endsWith(name) && window.musicClip.currentTime > 0",
                        arg=filename)
                    result = page.evaluate("({duration: window.musicClip.duration, time: window.musicClip.currentTime})")
                    self.assertGreater(result["duration"], 100)
                    self.assertGreater(result["time"], 0)
                    page.evaluate("window.musicClip.currentTime = window.musicClip.duration - 0.2")
                    page.wait_for_function("window.musicClip.currentTime < 1 && !window.musicClip.paused")
                    if index < 2:
                        self.clear_wave(page)
                        page.locator(".move-on-button").click()
                        self.skip_progression(page)
                self.assertEqual(page.locator("#music-status").inner_text(), "")
                page.close()

    def test_music_credits_are_available_in_game(self):
        page = self.open_game((ROOT / "index.html").as_uri())
        page.locator("#cutscene-skip").click()
        page.locator(".sound-credits summary").click()
        credits = page.locator(".sound-credits p").nth(1)
        self.assertIn("Kevin MacLeod", credits.inner_text())
        self.assertIn("unmodified", credits.inner_text())
        for title, isrc in (("Celtic Impulse", "USUAN1100297"),
                            ("Angevin", "USUAN1200110"),
                            ("The Descent", "USUAN1200094")):
            self.assertIn(isrc, credits.get_by_role("link", name=title).get_attribute("href"))
        self.assertEqual(credits.get_by_role("link", name="CC BY 4.0").get_attribute("href"),
                         "https://creativecommons.org/licenses/by/4.0/")

    def test_recorded_horn_loads_over_file_and_http(self):
        for url in ((ROOT / "index.html").as_uri(),
                    f"http://127.0.0.1:{self.server.server_port}/index.html"):
            with self.subTest(url=url):
                page = self.browser.new_page()
                self.addCleanup(page.close)
                page.add_init_script("""(() => {
                  const nativePlay = HTMLMediaElement.prototype.play;
                  HTMLMediaElement.prototype.play = function() {
                    if (this.src.includes('hunting-horn-benboncan.ogg')) window.recordedHorn = this;
                    return nativePlay.call(this);
                  };
                })();""")
                page.goto(url)
                page.locator("#start-game").click()
                self.scene(page, "opening")
                page.wait_for_function("window.recordedHorn")
                if page.locator("#cutscene-horn-retry").is_visible():
                    page.locator("#cutscene-horn-retry").click()
                page.wait_for_function("window.recordedHorn.currentTime > 0")
                result = page.evaluate("""() => new Promise(resolve => {
                  const clip = document.createElement('audio');
                  clip.src = 'audio/cutscenes/hunting-horn-benboncan.ogg';
                  clip.addEventListener('canplaythrough', () => resolve(clip.duration), {once: true});
                  clip.addEventListener('error', () => resolve(null), {once: true});
                  clip.load();
                })""")
                self.assertIsNotNone(result)
                self.assertGreater(result, 4)
                self.assertLess(result, 5)
                page.close()

    def test_horn_scene_lifecycle_volume_and_stale_playback(self):
        page = self.open_game_with_horn_stub()
        self.assertEqual(page.evaluate("window.horns.length"), 0)
        self.scene(page, "opening")
        self.assertEqual(page.evaluate("window.horns.length"), 1)
        self.assertEqual(page.evaluate("window.horns[0].volume"), 1)
        page.locator("#cutscene-sound").click()
        self.assertEqual(page.evaluate("window.horns[0].volume"), 0.5)
        page.locator("#cutscene-next").click()
        self.assertTrue(page.evaluate("window.horns[0].testPaused"))
        page.evaluate("window.horns[0].testPaused = false; window.horns[0].resolvePlay()")
        page.wait_for_function("window.horns[0].testPaused")
        self.assertEqual(page.evaluate("window.horns.length"), 1)
        page.locator("#cutscene-skip").click()

        self.clear_wave(page)
        page.locator(".move-on-button").click()
        self.scene(page, "stonehold")
        self.assertEqual(page.evaluate("window.horns.length"), 2)
        self.assertEqual(page.evaluate("window.horns[1].volume"), 0.5)
        page.locator("#cutscene-sound").click()
        self.assertTrue(page.evaluate("window.horns[1].testPaused"))
        self.skip_progression(page)
        self.clear_wave(page)
        page.locator(".move-on-button").click()
        self.scene(page, "forge")
        self.assertEqual(page.evaluate("window.horns.length"), 2)
        page.locator("#cutscene-sound").click()
        self.assertEqual(page.evaluate("window.horns.length"), 2)
        self.skip_progression(page)
        self.clear_wave(page)
        self.scene(page, "victory")
        self.assertEqual(page.evaluate("window.horns.length"), 3)
        page.locator("#cutscene-skip").click()
        page.evaluate("window.horns[2].rejectPlay(new DOMException('blocked', 'NotAllowedError'))")
        self.assertTrue(page.locator("#cutscene-horn-retry").is_hidden())
        page.evaluate("Object.assign(window.testSimulation.state, {gameState: 'over', lives: 0})")
        self.scene(page, "defeat")
        self.assertEqual(page.evaluate("window.horns.length"), 4)
        page.locator("#cutscene-skip").click()
        self.assertTrue(page.evaluate("window.horns[3].testPaused"))

    def test_horn_autoplay_retry_and_error_are_scene_scoped(self):
        page = self.open_game_with_horn_stub()
        self.scene(page, "opening")
        page.evaluate("window.horns[0].rejectPlay(new DOMException('blocked', 'NotAllowedError'))")
        page.wait_for_function("!document.querySelector('#cutscene-horn-retry').hidden")
        page.locator("#cutscene-horn-retry").click()
        self.assertEqual(page.evaluate("window.horns.length"), 2)
        page.evaluate("window.horns[1].rejectPlay(new Error('missing recording'))")
        page.wait_for_function("document.querySelector('#cutscene-horn-status').textContent.includes('unavailable')")
        self.assertTrue(page.locator("#cutscene-horn-retry").is_hidden())
        page.locator("#cutscene-next").click()
        self.assertEqual(page.locator("#cutscene-horn-status").inner_text(), "")
        self.assertTrue(page.evaluate("window.horns[1].testPaused"))

    def test_cutscene_entrance_respects_reduced_motion(self):
        for motion, expected in (("no-preference", "cutscene-entrance"), ("reduce", "none")):
            with self.subTest(motion=motion):
                page = self.open_game((ROOT / "index.html").as_uri(), reduced_motion=motion)
                self.scene(page, "opening")
                self.assertEqual(page.locator("#cutscene").evaluate(
                    "element => getComputedStyle(element).animationName"), expected)
                page.close()

    def open_game_with_horn_stub(self):
        page = self.browser.new_page()
        self.addCleanup(page.close)
        page.add_init_script("""(() => {
          let Simulation;
          window.horns = [];
          Object.defineProperty(window, 'TowerDefenceSimulation', {
            configurable: true,
            set(Base) { Simulation = class extends Base {
              constructor(...args) { super(...args); window.testSimulation = this; }
            }; },
            get() { return Simulation; },
          });
          const nativePlay = HTMLMediaElement.prototype.play;
          const nativePause = HTMLMediaElement.prototype.pause;
          HTMLMediaElement.prototype.play = function() {
            if (!this.src.includes('hunting-horn-benboncan.ogg')) return nativePlay.call(this);
            if (this.muted) return Promise.resolve();
            const attempt = {testPaused: false, get volume() { return this.element.volume; }, element: this};
            this.testAttempt = attempt;
            window.horns.push(attempt);
            return new Promise((resolve, reject) => {
              attempt.resolvePlay = resolve;
              attempt.rejectPlay = reject;
            });
          };
          HTMLMediaElement.prototype.pause = function() {
            if (!this.src.includes('hunting-horn-benboncan.ogg')) return nativePause.call(this);
            if (this.testAttempt) this.testAttempt.testPaused = true;
          };
        })();""")
        page.goto((ROOT / "index.html").as_uri())
        page.locator("#start-game").click()
        return page

    def test_move_on_after_defeat_requires_clearing_wave_twenty(self):
        for wave, eligible in ((20, False), (21, True)):
            with self.subTest(wave=wave):
                page = self.open_game((ROOT / "index.html").as_uri())
                page.locator("#cutscene-skip").click()
                page.evaluate("""wave => {
                  const sim = window.testSimulation;
                  Object.assign(sim.state, {wave, lives: 1, gameState: 'playing', spawnRemaining: 0,
                    enemies: [{distance: sim.totalPathLength, hp: 1, maxHp: 1, level: 1,
                      radius: 12, speed: 0, burnEffects: []}]});
                  sim.update(1 / 60);
                }""", wave)
                self.scene(page, "defeat")
                page.locator("#cutscene-skip").click()
                page.wait_for_function("document.querySelector('#wave-title').textContent === 'Game over'")
                self.assertEqual(page.locator("#move-on-option").is_visible(), eligible)
                if eligible:
                    page.locator(".move-on-button").click()
                    self.scene(page, "stonehold")
                    self.skip_progression(page)
                    self.assertIn("MAP 2", page.locator("#map-name").inner_text())
                else:
                    page.evaluate("document.querySelector('.move-on-button').click()")
                    self.assertFalse(page.locator("#cutscene").evaluate("element => element.open"))
                    self.assertIn("MAP 1", page.locator("#map-name").inner_text())
                page.close()

    def test_move_on_after_defeat_on_stonehold_and_final_map_limit(self):
        page = self.open_game((ROOT / "index.html").as_uri() + "?map=2")
        page.evaluate("Object.assign(window.testSimulation.state, {wave: 21, gameState: 'over', lives: 0})")
        self.scene(page, "defeat")
        page.locator("#cutscene-skip").click()
        page.locator(".move-on-button").click()
        self.scene(page, "forge")
        self.skip_progression(page)
        self.assertIn("MAP 3", page.locator("#map-name").inner_text())
        page.evaluate("Object.assign(window.testSimulation.state, {wave: 21, gameState: 'over', lives: 0})")
        self.scene(page, "defeat")
        page.locator("#cutscene-skip").click()
        self.assertTrue(page.locator(".move-on-button").is_disabled())
        page.evaluate("document.querySelector('.move-on-button').click()")
        self.assertFalse(page.locator("#cutscene").evaluate("element => element.open"))
        self.assertIn("MAP 3", page.locator("#map-name").inner_text())

    def test_scene_art_changes_with_scene_and_respects_reduced_motion(self):
        page = self.open_game((ROOT / "index.html").as_uri(), reduced_motion="reduce")
        scene = page.locator("#cutscene")
        artwork = page.locator(".cutscene-art svg")
        self.assertEqual(artwork.get_attribute("viewBox"), "0 0 640 300")
        page.locator("#cutscene-next").click()
        self.assertEqual(artwork.get_attribute("viewBox"), "700 0 640 300")
        self.assertEqual(page.locator(".portrait-scout").evaluate(
            "node => getComputedStyle(node).display"), "inline")
        page.locator("#cutscene-next").click()
        self.assertEqual(page.locator(".portrait-captain").evaluate(
            "node => getComputedStyle(node).display"), "inline")
        self.assertEqual(page.locator(".portrait-scout").evaluate(
            "node => getComputedStyle(node).display"), "none")
        for name in ("opening", "stonehold", "forge", "victory", "defeat"):
            with self.subTest(scene=name):
                scene.evaluate("(node, name) => { node.dataset.scene = name; node.dataset.beat = '0'; }", name)
                self.assertEqual(page.locator(f".scene-{name}").first.evaluate(
                    "node => getComputedStyle(node).display"), "inline")
                self.assertEqual(page.locator(".scene-party").evaluate(
                    "node => getComputedStyle(node).animationName"), "none")
                self.assertEqual(page.locator(".scene-goblins").evaluate(
                    "node => getComputedStyle(node).animationName"), "none")
        scene.evaluate("node => { node.dataset.scene = 'victory'; node.dataset.beat = '6'; }")
        self.assertEqual(page.locator(".scene-celebration").evaluate(
            "node => getComputedStyle(node).display"), "inline")
        self.assertEqual(page.locator(".scene-goblins").evaluate(
            "node => getComputedStyle(node).display"), "none")
        scene.evaluate("node => { node.dataset.scene = 'defeat'; node.dataset.beat = '6'; }")
        self.assertEqual(page.locator(".scene-retreat-clearing").first.evaluate(
            "node => getComputedStyle(node).display"), "inline")
        self.assertEqual(page.locator(".scene-tools").evaluate(
            "node => getComputedStyle(node).animationName"), "none")

    def test_story_beats_change_staging_and_character_gestures(self):
        page = self.open_game((ROOT / "index.html").as_uri(), reduced_motion="reduce")
        page.locator("#cutscene-next").click()
        self.assertTrue(page.locator(".scout-warning-gesture").is_visible())
        page.locator("#cutscene-next").click()
        self.assertTrue(page.locator(".captain-calm-gesture").is_visible())
        self.assertFalse(page.locator(".captain-rally-gesture").is_visible())
        page.locator("#cutscene-skip").click()
        page.evaluate("Object.assign(window.testSimulation.state, {gameState: 'over', lives: 0})")
        self.scene(page, "defeat")
        self.assertTrue(page.locator(".scene-goblins").is_visible())
        for _ in range(3):
            page.locator("#cutscene-next").click()
        self.assertIn("regroup", page.locator("#cutscene-text").inner_text())
        self.assertTrue(page.locator(".scene-retreat-clearing").first.is_visible())
        self.assertFalse(page.locator(".scene-goblins").is_visible())
        for _ in range(2):
            page.locator("#cutscene-next").click()
            self.assertTrue(page.locator(".portrait-backdrops .scene-retreat-clearing").is_visible())
            self.assertFalse(page.locator(".portrait-backdrops .scene-defeat").is_visible())
        page.locator("#cutscene-next").click()
        self.assertTrue(page.locator(".scene-retreat-clearing").first.is_visible())
        self.assertEqual(page.locator(".scene-anvil, .portrait-standard, .portrait-workbench").count(), 0)
        page.close()

        page = self.open_game((ROOT / "index.html").as_uri(), reduced_motion="reduce")
        page.locator("#cutscene-skip").click()
        for scene_name in ("stonehold", "forge"):
            self.clear_wave(page)
            page.locator(".move-on-button").click()
            self.scene(page, scene_name)
            self.skip_progression(page)
        self.clear_wave(page)
        self.scene(page, "victory")
        page.locator("#cutscene-next").click()
        self.assertTrue(page.locator(".scout-clear-gesture").is_visible())
        self.assertFalse(page.locator(".scout-warning-gesture").is_visible())
        for _ in range(5):
            page.locator("#cutscene-next").click()
        self.assertTrue(page.locator(".captain-cheer").is_visible())
        self.assertEqual(page.locator(".scene-dwarf-two .dwarf-arms").count(), 2)
        for arm in page.locator(".scene-dwarf-two .dwarf-arms").all():
            self.assertFalse(arm.is_visible())

    def test_story_order_transition_continue_victory_and_defeat(self):
        page = self.open_game((ROOT / "index.html").as_uri())
        self.scene(page, "opening")
        self.screenshot(page, "cutscene-opening-desktop.png")
        self.advance_all(page, [
            ("THE ROAD", "A horn sounds over the grasslands. Goblins gather beyond the distant gate."),
            ("SCOUT", "Captain! Goblins on the road!"),
            ("CAPTAIN", "Again? What's got them marching this time?"),
            ("SCOUT", "They're heading for Cinderforge."),
            ("SMITH", "If they reach the forge, they'll turn its fires against every hold in the valley."),
            ("CAPTAIN", "Then we stop them here. Dwarves, hold the road!"),
        ])
        page.locator("#sound-toggle").click()
        self.clear_wave(page)
        page.locator("#wave-button").click()
        self.assertEqual(page.locator("#wave").inner_text(), "21")
        self.assertFalse(page.locator("#cutscene").evaluate("element => element.open"))
        page.evaluate("""() => {
          const sim = window.testSimulation;
          Object.assign(sim.state, {gameState: 'playing', spawnRemaining: 0, enemies: []});
          sim.update(1 / 60);
        }""")
        page.wait_for_function("!document.querySelector('#move-on-option').hidden")
        page.locator(".move-on-button").click()
        self.scene(page, "stonehold")
        self.screenshot(page, "cutscene-stonehold-desktop.png")
        self.assertIn("MAP 1", page.locator("#map-name").inner_text())
        page.evaluate("""() => {
          document.querySelector('.move-on-button').click();
          document.querySelector('#wave-button').click();
        }""")
        self.assertEqual(page.locator("#wave").inner_text(), "21")
        self.advance_all(page, [
            ("THE ROAD", "The last goblin flees. A second horn echoes from the mountains."),
            ("SCOUT", "More of them! They've taken the road through Stonehold."),
            ("SMITH", "That road leads straight to Cinderforge."),
            ("CAPTAIN", "Then we'd best get there first. Pack the tools, bring the hammers, and leave the grass to the sheep!"),
            ("THE ROAD", "The dwarves prepare to march toward the stone gates."),
        ])
        self.assertIn("MAP 2", page.locator("#map-name").inner_text())
        self.assertEqual(page.evaluate("""() => {
          const s = window.testSimulation.state;
          return [s.wave, s.coins, s.lives, s.towers.length];
        }"""), [0, 100, 20, 0])
        self.assertEqual(page.locator("#sound-toggle").get_attribute("data-level"), "0.5")
        self.clear_wave(page)
        page.locator(".move-on-button").click()
        self.scene(page, "forge")
        self.screenshot(page, "cutscene-forge-desktop.png")
        self.advance_all(page, [
            ("THE ROAD", "Stonehold's gates shut behind the retreating goblins. A red glow flickers beyond the mountain pass."),
            ("SCOUT", "Cinderforge is just ahead. The goblins are already at its gates."),
            ("SMITH", "Those fires are burning far too high."),
            ("CAPTAIN", "Then let's cool their enthusiasm. To the forge!"),
            ("THE ROAD", "The dwarves prepare to enter the smoke-filled pass."),
        ])
        self.assertIn("MAP 3", page.locator("#map-name").inner_text())
        self.clear_wave(page)
        self.scene(page, "victory")
        self.screenshot(page, "cutscene-victory-desktop.png")
        self.advance_all(page, [
            ("THE ROAD", "The last goblin runs. The dwarves seal the forge gates, and the flames settle to a steady glow."),
            ("SCOUT", "The road is clear, Captain."),
            ("SMITH", "And the forge is ours. It'll be making good steel again by morning."),
            ("CAPTAIN", "Splendid. Tonight we celebrate!"),
            ("SMITH", "After we put the tools away."),
            ("CAPTAIN", "...After we put the tools away."),
            ("THE ROAD", "The dwarves cheer as the gates close."),
        ])
        page.locator("#wave-button").click()
        self.assertEqual(page.locator("#wave").inner_text(), "21")
        self.assertFalse(page.locator("#cutscene").evaluate("element => element.open"))
        page.evaluate("""() => {
          const sim = window.testSimulation;
          Object.assign(sim.state, {lives: 1, gameState: 'playing', spawnRemaining: 0,
            enemies: [{distance: sim.totalPathLength, hp: 1, maxHp: 1, level: 1,
              radius: 12, speed: 0, burnEffects: []}]});
          sim.update(1 / 60);
        }""")
        self.scene(page, "defeat")
        self.screenshot(page, "cutscene-defeat-desktop.png")
        self.advance_all(page, [
            ("THE ROAD", "The gate gives way. The dwarves retreat as goblins pour down the road."),
            ("SCOUT", "We can't hold them, Captain!"),
            ("CAPTAIN", "Fall back! Every dwarf out, now!"),
            ("THE ROAD", "The dwarves regroup at a safe distance."),
            ("SMITH", "We've lost the road."),
            ("CAPTAIN", "Aye. But we're still here. We'll rebuild, and next time we'll be ready."),
            ("THE ROAD", "A hammer rings against an anvil. The screen fades to the retry option."),
        ])
        self.assertEqual(page.locator("#wave-title").inner_text(), "Game over")
        page.wait_for_timeout(100)
        self.assertFalse(page.locator("#cutscene").evaluate("element => element.open"))
        page.once("dialog", lambda dialog: dialog.accept())
        page.locator("#reset-button").click()
        self.assertIn("MAP 3", page.locator("#map-name").inner_text())
        self.assertEqual(page.locator("#wave").inner_text(), "0")
        self.assertEqual(page.locator("#sound-toggle").get_attribute("data-level"), "0.5")

    def test_pause_skip_keyboard_animation_and_responsive_layout(self):
        urls = ((ROOT / "index.html").as_uri(),
                f"http://127.0.0.1:{self.server.server_port}/index.html")
        for url in urls:
            for width, height in ((1366, 768), (390, 844), (320, 568)):
                with self.subTest(url=url, width=width):
                    page = self.open_game(url, width, height, "reduce")
                    self.scene(page, "opening")
                    if width == 390 and url.startswith("file:"):
                        self.screenshot(page, "cutscene-opening-mobile.png")
                    for selector in ("#cutscene-next", "#cutscene-skip", "#cutscene-text", "#cutscene-sound", "#cutscene-voice-enabled"):
                        bounds = page.locator(selector).bounding_box()
                        self.assertGreaterEqual(bounds["x"], 0)
                        self.assertGreaterEqual(bounds["y"], 0)
                        self.assertLessEqual(bounds["x"] + bounds["width"], width)
                        self.assertLessEqual(bounds["y"] + bounds["height"], height)
                    self.assertEqual(page.evaluate("document.activeElement.id"), "cutscene-next")
                    page.evaluate("window.testSimulation.startWave()")
                    before = page.evaluate("JSON.stringify(window.testSimulation.state)")
                    transform = page.locator(".scene-goblins").evaluate(
                        "element => getComputedStyle(element).transform")
                    page.wait_for_timeout(250)
                    self.assertEqual(transform, page.locator(".scene-goblins").evaluate(
                        "element => getComputedStyle(element).transform"))
                    self.assertEqual(before, page.evaluate("JSON.stringify(window.testSimulation.state)"))
                    page.keyboard.press("Escape")
                    self.assertFalse(page.locator("#cutscene").evaluate("element => element.open"))
                    page.wait_for_function("window.testSimulation.state.enemies.length > 0")
                    page.close()

    def test_shortcut_and_skipping_each_outcome(self):
        page = self.open_game((ROOT / "index.html").as_uri() + "?map=2")
        self.assertFalse(page.locator("#cutscene").evaluate("element => element.open"))
        page.locator("#sound-toggle").click()
        self.clear_wave(page)
        page.locator(".move-on-button").click()
        self.scene(page, "forge")
        self.skip_progression(page)
        self.assertIn("MAP 3", page.locator("#map-name").inner_text())
        self.clear_wave(page)
        self.scene(page, "victory")
        page.locator("#cutscene-skip").click()
        page.wait_for_timeout(100)
        self.assertFalse(page.locator("#cutscene").evaluate("element => element.open"))
        page.evaluate("Object.assign(window.testSimulation.state, {gameState: 'between', wave: 20})")
        page.wait_for_timeout(100)
        self.assertFalse(page.locator("#cutscene").evaluate("element => element.open"))
        page.evaluate("Object.assign(window.testSimulation.state, {gameState: 'over', lives: 0})")
        self.scene(page, "defeat")
        page.locator("#cutscene-skip").click()
        self.assertEqual(page.locator("#wave-title").inner_text(), "Game over")
        page.once("dialog", lambda dialog: dialog.accept())
        page.locator("#reset-button").click()
        self.assertEqual(page.locator("#sound-toggle").get_attribute("data-level"), "0.5")
        self.clear_wave(page)
        self.scene(page, "victory")
        page.locator("#cutscene-skip").click()
        page.evaluate("Object.assign(window.testSimulation.state, {gameState: 'over', lives: 0})")
        self.scene(page, "defeat")
        page.locator("#cutscene-skip").click()

    def test_mobile_all_scenes_move_and_skip(self):
        page = self.open_game((ROOT / "index.html").as_uri(), 390, 844)
        self.scene(page, "opening")
        self.assert_motion(page, ".scene-goblins")
        page.locator("#cutscene-skip").click()
        self.clear_wave(page)
        page.locator(".move-on-button").click()
        self.scene(page, "stonehold")
        self.assert_motion(page, ".scene-party")
        self.screenshot(page, "cutscene-stonehold-mobile.png")
        self.skip_progression(page)
        self.assertIn("MAP 2", page.locator("#map-name").inner_text())
        self.clear_wave(page)
        page.locator(".move-on-button").click()
        self.scene(page, "forge")
        self.assert_motion(page, ".scene-fire")
        self.screenshot(page, "cutscene-forge-mobile.png")
        self.skip_progression(page)
        self.assertIn("MAP 3", page.locator("#map-name").inner_text())
        self.clear_wave(page)
        self.scene(page, "victory")
        self.assert_motion(page, ".scene-dwarf-two")
        self.screenshot(page, "cutscene-victory-mobile.png")
        page.locator("#cutscene-skip").click()
        page.evaluate("Object.assign(window.testSimulation.state, {gameState: 'over', lives: 0})")
        self.scene(page, "defeat")
        self.assert_motion(page, ".scene-party")
        self.screenshot(page, "cutscene-defeat-mobile.png")
        page.locator("#cutscene-skip").click()
        self.assertEqual(page.locator("#wave-title").inner_text(), "Game over")

    def test_replaceable_voices_stop_and_respect_sound(self):
        page = self.browser.new_page()
        self.addCleanup(page.close)
        page.add_init_script("""(() => {
          let Simulation, voices;
          window.testClips = [];
          Object.defineProperty(window, 'TowerDefenceSimulation', {
            configurable: true,
            set(Base) { Simulation = class extends Base {
              constructor(...args) { super(...args); window.testSimulation = this; }
            }; },
            get() { return Simulation; },
          });
          Object.defineProperty(window, 'TowerDefenceVoices', {
            configurable: true,
            set(value) { voices = {...value,
              'stonehold.scout-road': 'scout.ogg',
              'stonehold.smith-forge': 'smith.ogg',
              'forge.scout-gates': 'muted.ogg',
              'opening.scout-warning': 'missing.ogg'};
            },
            get() { return voices; },
          });
          window.Audio = class {
            constructor(url) { this.url = url; this.paused = false; window.testClips.push(this); }
            addEventListener() {}
            play() { return this.url === 'missing.ogg'
              ? Promise.reject(new Error('missing recording')) : Promise.resolve(); }
            pause() { this.paused = true; }
          };
        })();""")
        page.goto((ROOT / "index.html").as_uri())
        page.locator("#start-game").click()
        page.locator("#cutscene-voice-enabled").check()
        page.locator("#cutscene-next").click()
        page.wait_for_function(
            "document.querySelector('#cutscene-audio-status').textContent.includes('unavailable')")
        self.assertIn("Captain! Goblins", page.locator("#cutscene-text").inner_text())
        page.locator("#cutscene-skip").click()
        page.locator("#sound-toggle").click()
        self.clear_wave(page)
        page.locator(".move-on-button").click()
        page.locator("#cutscene-next").click()
        self.assertEqual(page.evaluate("window.testClips.at(-1).volume"), 0.5)
        page.locator("#cutscene-next").click()
        self.assertEqual(page.evaluate("window.testClips.at(-2).paused"), True)
        self.assertEqual(page.evaluate("window.testClips.at(-1).url"), "smith.ogg")
        self.skip_progression(page)
        self.assertEqual(page.evaluate("window.testClips.at(-1).paused"), True)
        page.locator("#sound-toggle").click()
        self.clear_wave(page)
        page.locator(".move-on-button").click()
        page.locator("#cutscene-next").click()
        self.assertEqual(page.locator("#cutscene-audio-status").inner_text(), "Voice audio muted.")
        self.assertEqual(page.evaluate("window.testClips.at(-1).url"), "smith.ogg")

    def test_real_voice_files_work_over_file_and_http(self):
        with tempfile.NamedTemporaryFile(dir=ROOT, suffix=".wav", delete=False) as temporary:
            path = Path(temporary.name)
        self.addCleanup(path.unlink, missing_ok=True)
        with wave.open(str(path), "wb") as recording:
            recording.setparams((1, 2, 8000, 0, "NONE", "not compressed"))
            recording.writeframes(b"\x00\x01" * 8000)
        urls = ((ROOT / "index.html").as_uri(),
                f"http://127.0.0.1:{self.server.server_port}/index.html")
        for url in urls:
            with self.subTest(url=url):
                page = self.browser.new_page()
                self.addCleanup(page.close)
                page.add_init_script("""(() => {
                  let voices;
                  Object.defineProperty(window, 'TowerDefenceVoices', {
                    configurable: true,
                    set(value) { voices = {...value,
                      'opening.scout-warning': '%s',
                      'opening.captain-question': 'missing-cutscene-voice.wav'};
                    },
                    get() { return voices; },
                  });
                  const NativeAudio = window.Audio;
                  window.Audio = function(url) {
                    const clip = new NativeAudio(url);
                    window.lastTestClip = clip;
                    return clip;
                  };
                })();""" % path.name)
                page.goto(url)
                page.locator("#start-game").click()
                page.locator("#cutscene-voice-enabled").check()
                page.locator("#cutscene-next").click()
                page.wait_for_function("window.lastTestClip && !window.lastTestClip.paused")
                self.assertEqual(page.locator("#cutscene-audio-status").inner_text(), "")
                page.locator("#cutscene-next").click()
                page.wait_for_function(
                    "document.querySelector('#cutscene-audio-status').textContent.includes('unavailable')")
                self.assertIn("Again?", page.locator("#cutscene-text").inner_text())
                page.locator("#cutscene-skip").click()
                self.assertTrue(page.evaluate("window.lastTestClip.paused"))
                page.close()

    def test_all_recordings_load_over_file_and_http(self):
        urls = ((ROOT / "index.html").as_uri(),
                f"http://127.0.0.1:{self.server.server_port}/index.html")
        for url in urls:
            with self.subTest(url=url):
                page = self.browser.new_page()
                self.addCleanup(page.close)
                page.goto(url)
                page.locator("#start-game").click()
                results = page.evaluate("""async () => {
                  const ids = Object.values(window.TowerDefenceCutscenes)
                    .flatMap(scene => scene.beats.map(beat => beat[2]).filter(Boolean));
                  if (new Set(ids).size !== ids.length) throw new Error('Duplicate scene voice ID');
                  const entries = ids.map(id => [id, window.TowerDefenceVoices[id]]);
                  return await Promise.all(entries.map(([id, path]) => new Promise(resolve => {
                    if (!path) { resolve([id, null]); return; }
                    const clip = new Audio(path);
                    clip.addEventListener('loadedmetadata', () => resolve([id, clip.duration]), {once: true});
                    clip.addEventListener('error', () => resolve([id, null]), {once: true});
                    clip.load();
                  })));
                }""")
                self.assertEqual(len(results), 25)
                for line_id, duration in results:
                    self.assertIsNotNone(duration, line_id)
                    self.assertGreater(duration, 0)
                    if url.startswith("file:"):
                        self.assertLess(duration, 15)
                page.locator("#cutscene-voice-enabled").check()
                for _ in range(4):
                    page.locator("#cutscene-next").click()
                self.assertEqual(page.locator("#cutscene-speaker").inner_text(), "SMITH")
                self.assertEqual(page.locator("#cutscene-audio-status").inner_text(), "")
                page.locator("#cutscene-skip").click()
                page.close()

    def test_creature_and_death_clips_load_over_file_and_http_and_decode(self):
        paths = [f"audio/creatures/{name}.ogg" for name in ("laugh", "battlecry0", "battlecry1", "battlecry2")]
        paths += [f"audio/goblin-pain/slightscream-{number:02d}.flac" for number in range(1, 16)]
        urls = ((ROOT / "index.html").as_uri(),
                f"http://127.0.0.1:{self.server.server_port}/index.html")
        for url in urls:
            with self.subTest(url=url):
                page = self.browser.new_page()
                self.addCleanup(page.close)
                page.goto(url)
                results = page.evaluate("""async paths => {
                  return Promise.all(paths.map(path => new Promise(resolve => {
                    const clip = new Audio(path);
                    clip.addEventListener('canplaythrough', () => resolve(clip.duration), {once:true});
                    clip.addEventListener('error', () => resolve(null), {once:true});
                    clip.load();
                  })));
                }""", paths)
                self.assertTrue(all(duration and duration > 0 for duration in results), results)
                if url.startswith("http:"):
                    decoded = page.evaluate("""async paths => {
                      const context = new AudioContext();
                      try {
                        return await Promise.all(paths.map(async path => {
                          const response = await fetch(path);
                          if (!response.ok) throw new Error(`Could not load ${path}`);
                          return (await context.decodeAudioData(await response.arrayBuffer())).duration;
                        }));
                      } finally { await context.close(); }
                    }""", paths)
                    self.assertTrue(all(duration > 0 for duration in decoded), decoded)
                page.close()

    def test_blocked_autoplay_can_be_enabled(self):
        page = self.browser.new_page()
        self.addCleanup(page.close)
        page.add_init_script("""(() => {
          window.testClips = [];
          window.Audio = class {
            constructor(url) { this.url = url; this.paused = false; window.testClips.push(this); }
            addEventListener() {}
            play() { return window.testClips.length === 1
              ? Promise.reject(new DOMException('blocked', 'NotAllowedError')) : Promise.resolve(); }
            pause() { this.paused = true; }
          };
        })();""")
        page.goto((ROOT / "index.html").as_uri())
        page.locator("#start-game").click()
        page.locator("#cutscene-voice-enabled").check()
        page.wait_for_function("!document.querySelector('#cutscene-audio-retry').hidden")
        self.assertIn("blocked", page.locator("#cutscene-audio-status").inner_text())
        page.locator("#cutscene-audio-retry").click()
        self.assertTrue(page.locator("#cutscene-audio-retry").is_hidden())
        self.assertTrue(page.evaluate("window.testClips[0].paused"))
        self.assertEqual(page.evaluate("window.testClips.length"), 2)
        page.locator("#cutscene-sound").click()
        self.assertEqual(page.evaluate("window.testClips[1].volume"), 0.5)
        self.assertEqual(page.locator("#sound-toggle").get_attribute("data-level"), "0.5")
        page.locator("#cutscene-sound").click()
        self.assertEqual(page.evaluate("window.testClips[1].volume"), 0)
        self.assertIn("muted", page.locator("#cutscene-audio-status").inner_text())
        page.locator("#cutscene-skip").click()
        self.assertTrue(page.evaluate("window.testClips[1].paused"))

    def test_voice_checkbox_session_and_pending_playback(self):
        urls = ((ROOT / "index.html").as_uri(),
                f"http://127.0.0.1:{self.server.server_port}/index.html")
        for url in urls:
            for width, height in ((1366, 768), (390, 844)):
                with self.subTest(url=url, width=width):
                    page = self.browser.new_page(viewport={"width": width, "height": height})
                    self.addCleanup(page.close)
                    page.add_init_script("""(() => {
                      let Simulation;
                      window.testClips = [];
                      Object.defineProperty(window, 'TowerDefenceSimulation', {
                        configurable: true,
                        set(Base) { Simulation = class extends Base {
                          constructor(...args) { super(...args); window.testSimulation = this; }
                        }; },
                        get() { return Simulation; },
                      });
                      window.Audio = class {
                        constructor(url) {
                          this.url = url; this.paused = true; this.ended = false;
                          window.testClips.push(this);
                        }
                        addEventListener() {}
                        play() {
                          this.paused = false;
                          return new Promise((resolve, reject) => {
                            this.resolve = resolve; this.reject = reject;
                          });
                        }
                        pause() { this.paused = true; }
                      };
                    })();""")
                    page.goto(url)
                    page.locator("#start-game").click()
                    checkbox = page.get_by_role("checkbox", name="Enable voice acting")
                    self.assertFalse(checkbox.is_checked())
                    self.assertEqual(page.evaluate("window.testClips.length"), 0)
                    page.locator("#cutscene-next").click()
                    self.assertEqual(page.evaluate("window.testClips.length"), 0)
                    checkbox.focus()
                    page.keyboard.press("Space")
                    self.assertTrue(checkbox.is_checked())
                    self.assertEqual(page.evaluate("window.testClips.length"), 1)
                    self.assertFalse(page.evaluate("window.testClips[0].paused"))
                    checkbox.uncheck()
                    self.assertTrue(page.evaluate("window.testClips[0].paused"))
                    page.evaluate("""() => {
                      window.testClips[0].paused = false;
                      window.testClips[0].resolve();
                    }""")
                    page.wait_for_function("window.testClips[0].paused")
                    self.assertTrue(page.locator("#cutscene-audio-retry").is_hidden())
                    checkbox.check()
                    self.assertEqual(page.evaluate("window.testClips.length"), 2)
                    page.locator("#cutscene-next").click()
                    self.assertTrue(page.evaluate("window.testClips[1].paused"))
                    self.assertEqual(page.evaluate("window.testClips.length"), 3)
                    page.evaluate("window.testClips[1].reject(new DOMException('blocked', 'NotAllowedError'))")
                    page.wait_for_timeout(25)
                    self.assertTrue(page.locator("#cutscene-audio-retry").is_hidden())
                    self.assertEqual(page.locator("#cutscene-audio-status").inner_text(), "")
                    page.locator("#cutscene-sound").click()
                    self.assertEqual(page.evaluate("window.testClips[2].volume"), 0.5)
                    page.locator("#cutscene-sound").click()
                    self.assertEqual(page.evaluate("window.testClips[2].volume"), 0)
                    checkbox.uncheck()
                    count = page.evaluate("window.testClips.length")
                    checkbox.check()
                    self.assertEqual(page.evaluate("window.testClips.length"), count)
                    self.assertIn("muted", page.locator("#cutscene-audio-status").inner_text())
                    page.locator("#cutscene-sound").click()
                    self.assertEqual(page.evaluate("window.testClips.length"), count + 1)
                    page.locator("#cutscene-skip").click()
                    self.clear_wave(page)
                    page.locator(".move-on-button").click()
                    self.scene(page, "stonehold")
                    self.assertTrue(checkbox.is_checked())
                    self.assertEqual(page.evaluate("window.testClips.at(-1).url"),
                                     "audio/cutscenes/stonehold-goblins.ogg")
                    self.skip_progression(page)
                    page.once("dialog", lambda dialog: dialog.accept())
                    page.locator("#reset-button").click()
                    page.evaluate("Object.assign(window.testSimulation.state, {gameState: 'over', lives: 0})")
                    self.scene(page, "defeat")
                    self.assertTrue(checkbox.is_checked())
                    checkbox.uncheck()
                    page.reload()
                    page.locator("#start-game").click()
                    self.scene(page, "opening")
                    self.assertFalse(checkbox.is_checked())
                    self.assertEqual(page.evaluate("window.testClips.length"), 0)
                    page.close()

    def test_welcome_finishes_before_opening_without_starting_gameplay(self):
        for transport, motion, action in (("file", "no-preference", "skip"),
                                          ("http", "reduce", "complete")):
            with self.subTest(transport=transport, reduced_motion=motion, action=action):
                page = self.browser.new_page(reduced_motion=motion)
                self.addCleanup(page.close)
                page.add_init_script("""(() => {
                  let Simulation;
                  window.testUpdates = 0;
                  Object.defineProperty(window, 'TowerDefenceSimulation', {
                    configurable: true,
                    set(Base) { Simulation = class extends Base {
                      constructor(...args) { super(...args); window.testSimulation = this; }
                      update(...args) { window.testUpdates++; return super.update(...args); }
                    }; },
                    get() { return Simulation; },
                  });
                  let AudioClass;
                  window.testCues = [];
                  Object.defineProperty(window, 'TowerDefenceAudio', {
                    configurable: true,
                    set(Base) { AudioClass = class extends Base {
                      play(name, delay) {
                        window.testCues.push(name);
                        return super.play(name, delay);
                      }
                    }; },
                    get() { return AudioClass; },
                  });
                })();""")
                url = ((ROOT / "index.html").as_uri() if transport == "file"
                       else f"http://127.0.0.1:{self.server.server_port}/index.html")
                page.goto(url)
                page.locator("#start-game").click()
                announcement = page.locator("#board-announcement")
                self.assertTrue(announcement.is_visible())
                self.assertEqual(page.locator("#announcement-title").inner_text(), "Welcome to Tower Defence")
                self.assertFalse(page.locator("#cutscene").evaluate("node => node.open"))
                self.assertEqual(page.evaluate("window.testCues.filter(name => name === 'announcementSpin').length"), 1)
                page.evaluate("""() => {
                  document.querySelector('#wave-button').click();
                  document.querySelector('#board').click();
                  document.querySelector('#reset-button').click();
                }""")
                page.wait_for_timeout(500)
                self.assertEqual(page.evaluate("window.testUpdates"), 0)
                self.assertEqual(page.evaluate("window.testSimulation.state.wave"), 0)
                self.assertEqual(page.evaluate("window.testSimulation.state.towers.length"), 0)
                self.assertFalse(page.locator("#cutscene").evaluate("node => node.open"))
                self.scene(page, "opening")
                self.assertTrue(announcement.is_hidden())
                self.assertEqual(page.evaluate("window.testCues.filter(name => name === 'announcementSpin').length"), 2)
                self.assertEqual(page.evaluate("window.testUpdates"), 0)
                if action == "skip":
                    page.locator("#cutscene-skip").click()
                else:
                    while page.locator("#cutscene").evaluate("element => element.open"):
                        page.locator("#cutscene-next").click()
                self.assertTrue(announcement.is_hidden())
                page.wait_for_timeout(250)
                self.assertEqual(page.evaluate("window.testCues.filter(name => name === 'announcementSpin').length"), 2)
                self.assertGreater(page.evaluate("window.testUpdates"), 0)
                page.close()

    def test_map_shortcut_does_not_show_opening_cutscene(self):
        page = self.browser.new_page()
        self.addCleanup(page.close)
        page.goto((ROOT / "index.html").as_uri() + "?map=2")
        page.locator("#start-game").click()
        self.assertFalse(page.locator("#cutscene").evaluate("node => node.open"))
        self.assertTrue(page.locator("#board-announcement").is_visible())
        self.assertEqual(page.locator("#announcement-title").inner_text(), "Map 2: Stonehold")
        self.assertFalse(page.locator("#wave-button").evaluate("node => node.closest('[inert]') !== null"))

    def test_all_dialogue_and_controls_fit_small_screen(self):
        page = self.open_game((ROOT / "index.html").as_uri(), 320, 480)

        def finish_scene(name):
            self.scene(page, name)
            while page.locator("#cutscene").evaluate("element => element.open"):
                choosing = page.locator("#cutscene-choices").is_visible()
                actions = ("#cutscene-stay", "#cutscene-next-map") if choosing else ("#cutscene-skip", "#cutscene-next")
                for selector in ("#cutscene-text", "#cutscene-sound", "#cutscene-voice-enabled", *actions):
                    bounds = page.locator(selector).bounding_box()
                    self.assertGreaterEqual(bounds["x"], 0, (name, selector))
                    self.assertGreaterEqual(bounds["y"], 0, (name, selector))
                    self.assertLessEqual(bounds["x"] + bounds["width"], 320, (name, selector))
                    self.assertLessEqual(bounds["y"] + bounds["height"], 480, (name, selector))
                page.locator("#cutscene-next-map" if choosing else "#cutscene-next").click()

        finish_scene("opening")
        for scene in ("stonehold", "forge"):
            self.clear_wave(page)
            page.locator(".move-on-button").click()
            finish_scene(scene)
        self.clear_wave(page)
        finish_scene("victory")
        page.evaluate("Object.assign(window.testSimulation.state, {gameState: 'over', lives: 0})")
        finish_scene("defeat")
