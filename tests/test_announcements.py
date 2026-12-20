import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]


class AnnouncementTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.chromium.launch()

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.playwright.stop()

    def open_game(self, **options):
        page = self.browser.new_page(**options)
        page.add_init_script("""(() => {
          let Simulation;
          Object.defineProperty(window, "TowerDefenceSimulation", {
            configurable: true,
            set(Base) {
              Simulation = class extends Base {
                constructor(...args) {
                  super(...args);
                  window.testSimulation = this;
                }
              };
            },
            get() { return Simulation; },
          });
          let Audio;
          window.testCues = [];
          window.testSpinTimes = [];
          Object.defineProperty(window, "TowerDefenceAudio", {
            configurable: true,
            set(Base) {
              Audio = class extends Base {
                constructor(...args) {
                  super(...args);
                  window.testAudio = this;
                }
                play(name, delay) {
                  window.testCues.push({name, delay: delay ?? null});
                  if (name === "announcementSpin") window.testSpinTimes.push(performance.now());
                  return super.play(name, delay);
                }
              };
            },
            get() { return Audio; },
          });
        })();""")
        page.goto((ROOT / "index.html").as_uri())
        self.addCleanup(page.close)
        return page

    def clear_wave(self, page, wave):
        page.evaluate("""wave => {
          const sim = window.testSimulation;
          Object.assign(sim.state, {
            wave, gameState: "playing", spawnRemaining: 0, enemies: [], towers: [],
          });
          window.testCues = [];
          sim.update(1 / 60);
        }""", wave)
        page.wait_for_function(
            "count => window.testCues.filter(cue => cue.name !== 'announcementSpin').length === count",
            arg=2 if wave % 5 == 0 else 1,
        )

    def assert_announcement(self, page, title, subtitle=""):
        page.wait_for_function(
            "expected => document.querySelector('#announcement-title').textContent === expected",
            arg=title,
        )
        self.assertTrue(page.locator("#board-announcement").is_visible())
        self.assertEqual(page.locator("#announcement-title").inner_text(), title)
        self.assertEqual(page.locator("#game-announcer").inner_text(), f"{title} {subtitle}".strip())
        self.assertEqual(page.locator("#announcement-subtitle").is_visible(), bool(subtitle))
        if subtitle:
            self.assertEqual(page.locator("#announcement-subtitle").inner_text(), subtitle)

    def test_wave_transitions_level_precedence_game_over_and_reset(self):
        page = self.open_game(viewport={"width": 1440, "height": 900})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        self.assert_announcement(page, "Welcome to Tower Defence")
        self.assertEqual(page.locator('[role="status"]').count(), 1)
        self.assertTrue(page.locator("#move-on-option").is_hidden())
        self.assertEqual(
            page.locator("#board-announcement").evaluate("el => getComputedStyle(el).animationName"),
            "forge-announcement",
        )
        page.evaluate("""() => {
          window.announcedMessages = [];
          const region = document.querySelector("#game-announcer");
          new MutationObserver(() => window.announcedMessages.push(region.textContent))
            .observe(region, {childList: true, characterData: true, subtree: true});
        }""")

        page.locator("#wave-button").click()
        self.assert_announcement(page, "Wave 1")
        self.clear_wave(page, 1)
        self.assert_announcement(page, "Wave Cleared")

        self.clear_wave(page, 5)
        self.assert_announcement(page, "5 Waves Cleared!")
        cues = page.evaluate("window.testCues")
        self.assertEqual([cue for cue in cues if cue["name"] != "announcementSpin"], [
            {"name": "waveEnd", "delay": None}, {"name": "milestone", "delay": 0.24},
        ])
        self.assertEqual(sum(cue["name"] == "announcementSpin" for cue in cues), 1)

        self.clear_wave(page, 20)
        self.assert_announcement(page, "Level Cleared!", "Continue or move on!")
        move_on = page.get_by_role("button", name="Move on")
        self.assertTrue(move_on.is_visible())
        self.assertTrue(move_on.is_disabled())
        self.assertEqual(move_on.get_attribute("aria-describedby"), "move-on-note")
        cues = page.evaluate("window.testCues")
        self.assertEqual([cue for cue in cues if cue["name"] != "announcementSpin"], [
            {"name": "waveEnd", "delay": None}, {"name": "milestone", "delay": 0.24},
        ])
        self.assertEqual(sum(cue["name"] == "announcementSpin" for cue in cues), 1)
        self.assertEqual(page.locator("#wave-button").inner_text(), "Start wave 21")
        page.locator("#wave-button").click()
        self.assert_announcement(page, "Wave 21")
        self.assertEqual(page.locator("#wave").inner_text(), "21")
        self.assertTrue(page.locator("#move-on-option").is_hidden())

        self.clear_wave(page, 25)
        self.assert_announcement(page, "25 Waves Cleared!")
        page.evaluate("""() => {
          const sim = window.testSimulation;
          Object.assign(sim.state, {
            gameState: "playing", lives: 1, spawnRemaining: 0,
            enemies: [{id: "leak", level: 1, hp: 4, maxHp: 4, speed: 0,
                       radius: 12, distance: sim.totalPathLength}],
          });
          sim.update(1 / 60);
        }""")
        self.assert_announcement(page, "Game Over")
        self.assertTrue(page.locator("#wave-button").is_disabled())
        page.locator("#reset-button").click()
        self.assert_announcement(page, "Welcome to Tower Defence")
        self.assertEqual(page.locator("#wave").inner_text(), "0")
        self.assertEqual(page.evaluate("window.announcedMessages"), [
            "Wave 1", "Wave Cleared", "5 Waves Cleared!",
            "Level Cleared! Continue or move on!", "Wave 21",
            "25 Waves Cleared!", "Game Over", "Welcome to Tower Defence",
        ])
        self.assertEqual(errors, [])

    def test_mobile_reduced_motion_and_nonblocking_board(self):
        page = self.open_game(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
        self.assert_announcement(page, "Welcome to Tower Defence")
        self.assertEqual(
            page.locator("#board-announcement").evaluate("el => getComputedStyle(el).animationName"),
            "forge-announcement",
        )
        page.wait_for_timeout(800)
        board = page.locator("#board")
        size = board.bounding_box()
        board.click(position={"x": size["width"] * 440 / 900, "y": size["height"] * 280 / 560})
        self.assertEqual(page.locator("#coins").inner_text(), "70")
        self.assertIn("Trail Warden tower built", page.locator("#game-announcer").inner_text())
        plaque = page.locator(".announcement-plaque").bounding_box()
        self.assertGreaterEqual(plaque["x"], size["x"])
        self.assertLessEqual(plaque["x"] + plaque["width"], size["x"] + size["width"])
        page.wait_for_timeout(2900)
        self.assertTrue(page.locator("#board-announcement").is_hidden())

    def test_slide_crosses_board_and_replacement_restarts_timer(self):
        for viewport in ({"width": 1440, "height": 900}, {"width": 390, "height": 844}):
            with self.subTest(viewport=viewport):
                page = self.open_game(viewport=viewport)
                self.assert_announcement(page, "Welcome to Tower Defence")
                positions = page.evaluate("""() => {
                  const board = document.querySelector(".board-wrap");
                  const banner = document.querySelector("#board-announcement");
                  const plaque = document.querySelector(".announcement-plaque");
                  const animation = banner.getAnimations()[0];
                  animation.pause();
                  const boardRect = board.getBoundingClientRect();
                  const sample = (time) => {
                    animation.currentTime = time;
                    const rect = plaque.getBoundingClientRect();
                    return {left: rect.left, right: rect.right,
                            documentWidth: document.documentElement.scrollWidth};
                  };
                  const result = {
                    boardLeft: boardRect.left, boardRight: boardRect.right,
                    viewportWidth: document.documentElement.clientWidth,
                    start: sample(0), hold: sample(900), end: sample(2700),
                    duration: animation.effect.getTiming().duration,
                  };
                  animation.play();
                  return result;
                }""")
                self.assertEqual(positions["duration"], 2700)
                self.assertLessEqual(positions["start"]["right"], positions["boardLeft"] + 2)
                self.assertGreaterEqual(positions["end"]["left"], positions["boardRight"] - 2)
                self.assertGreater(positions["hold"]["left"], positions["boardLeft"])
                self.assertLess(positions["hold"]["right"], positions["boardRight"])
                for phase in ("start", "hold", "end"):
                    self.assertLessEqual(positions[phase]["documentWidth"], positions["viewportWidth"])

                page.locator("#wave-button").click()
                self.assert_announcement(page, "Wave 1")
                self.assertEqual(
                    page.locator("#board-announcement").evaluate(
                        "el => el.getAnimations()[0].effect.getTiming().duration"
                    ), 2300,
                )
                page.wait_for_timeout(1200)
                board = page.locator("#board")
                size = board.bounding_box()
                board.click(position={"x": size["width"] * 440 / 900, "y": size["height"] * 280 / 560})
                self.assertEqual(page.locator("#coins").inner_text(), "70")
                page.locator("#reset-button").click()
                self.assert_announcement(page, "Welcome to Tower Defence")
                page.wait_for_timeout(1400)
                self.assertTrue(page.locator("#board-announcement").is_visible())
                page.wait_for_timeout(1500)
                self.assertTrue(page.locator("#board-announcement").is_hidden())

    def test_slide_moves_visibly_in_real_time(self):
        for viewport, preference in (
            ({"width": 1440, "height": 900}, "no-preference"),
            ({"width": 390, "height": 844}, "no-preference"),
            ({"width": 1440, "height": 900}, "reduce"),
            ({"width": 390, "height": 844}, "reduce"),
        ):
            with self.subTest(viewport=viewport, reduced_motion=preference):
                page = self.open_game(viewport=viewport, reduced_motion=preference)
                samples = page.evaluate("""() => new Promise(resolve => {
                  const board = document.querySelector(".board-wrap");
                  const plaque = document.querySelector(".announcement-plaque");
                  const frames = [];
                  let start;
                  document.querySelector("#wave-button").click();
                  function sample(now) {
                    if (start === undefined) start = now;
                    const bounds = board.getBoundingClientRect();
                    const rect = plaque.getBoundingClientRect();
                    const matrix = new DOMMatrixReadOnly(getComputedStyle(plaque).transform);
                    frames.push({
                      time: now - start, left: rect.left - bounds.left,
                      right: rect.right - bounds.left, boardWidth: bounds.width,
                      centeredLeft: (bounds.width - rect.width) / 2,
                      rotation: matrix.b,
                    });
                    if (now - start < 2280) requestAnimationFrame(sample);
                    else resolve(frames);
                  }
                  requestAnimationFrame(sample);
                })""")
                entry = [f for f in samples if f["time"] < 414 and f["right"] > 2
                         and f["left"] < f["centeredLeft"] - 4]
                hold = [f for f in samples if 520 <= f["time"] <= 1780]
                exit_frames = [f for f in samples if f["time"] > 1886
                               and f["left"] > f["centeredLeft"] + 4
                               and f["left"] < f["boardWidth"] - 2]
                self.assertGreaterEqual(len(entry), 2)
                self.assertGreaterEqual(len(hold), 2)
                self.assertGreaterEqual(len(exit_frames), 2)
                self.assertGreater(entry[-1]["time"] - entry[0]["time"], 150)
                self.assertGreater(exit_frames[-1]["time"] - exit_frames[0]["time"], 150)
                self.assertGreater(entry[-1]["left"], entry[0]["left"])
                self.assertGreater(exit_frames[-1]["left"], exit_frames[0]["left"])
                self.assertLess(max(f["left"] for f in hold) - min(f["left"] for f in hold), 2)
                self.assertGreater(max(abs(f["rotation"]) for f in entry), 0.3)
                self.assertGreater(max(abs(f["rotation"]) for f in exit_frames), 0.3)
                self.assertLess(max(abs(f["rotation"]) for f in hold), 0.01)

    def test_level_clear_controls_remain_after_announcement(self):
        page = self.open_game(reduced_motion="reduce")
        self.clear_wave(page, 20)
        self.assert_announcement(page, "Level Cleared!", "Continue or move on!")
        self.assertEqual(page.locator("#board-announcement").evaluate(
            "el => getComputedStyle(el).getPropertyValue('--announcement-duration').trim()"
        ), "3000ms")
        page.wait_for_timeout(3200)
        self.assertTrue(page.locator("#board-announcement").is_hidden())
        self.assertTrue(page.get_by_role("button", name="Move on").is_disabled())
        self.assertTrue(page.locator("#wave-button").is_enabled())
        page.locator("#wave-button").click()
        self.assert_announcement(page, "Wave 21")

    def test_replacement_and_reset_cancel_previous_exit_sound(self):
        page = self.open_game()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.evaluate("window.testSpinTimes = []")
        page.locator("#wave-button").click()
        self.assert_announcement(page, "Wave 1")
        page.wait_for_function("window.testAudio.context && window.testAudio.context.state === 'running'")
        page.wait_for_timeout(650)
        page.locator("#reset-button").click()
        self.assert_announcement(page, "Welcome to Tower Defence")
        page.wait_for_timeout(1400)
        self.assertEqual(len(page.evaluate("window.testSpinTimes")), 2)
        page.wait_for_function("window.testSpinTimes.length === 3", timeout=2500)
        times = page.evaluate("window.testSpinTimes")
        self.assertGreater(times[2] - times[1], 2000)
        self.assertLess(times[2] - times[1], 2600)
        page.wait_for_function("window.testAudio.spinSources.size === 0")
        self.assertFalse(page.evaluate("window.testAudio.unavailable"))
        self.assertEqual(errors, [])


if __name__ == "__main__":
    unittest.main()
