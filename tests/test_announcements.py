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

    def open_game(self, manual_frames=False, **options):
        page = self.browser.new_page(**options)
        page.on("dialog", lambda dialog: dialog.accept())
        if manual_frames:
            page.add_init_script("window.requestAnimationFrame = callback => { window.nextFrame = callback; return 1; };")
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
          window.testTowerSounds = [];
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
                playTower(tower) {
                  window.testTowerSounds.push(tower.type);
                  return super.playTower(tower);
                }
              };
            },
            get() { return Audio; },
          });
          let Graphics;
          window.testShots = [];
          Object.defineProperty(window, "TowerDefenceGraphics", {
            configurable: true,
            set(Base) {
              Graphics = class extends Base {
                constructor(...args) {
                  super(...args);
                  const observe = this.observeProjectiles;
                  const seen = new WeakSet();
                  this.observeProjectiles = (projectiles, time) => {
                    for (const shot of projectiles) {
                      if (!seen.has(shot)) {
                        seen.add(shot);
                        window.testShots.push({type: shot.type, targetX: shot.targetX, targetY: shot.targetY});
                      }
                    }
                    observe(projectiles, time);
                  };
                }
              };
            },
            get() { return Graphics; },
          });
        })();""")
        page.goto((ROOT / "index.html").as_uri())
        page.locator("#start-game").click()
        page.wait_for_function("document.body.dataset.map !== '0' || document.querySelector('#cutscene').open", polling=100)
        page.evaluate("document.querySelector('#cutscene-skip').click()")
        page.locator("#reset-button").click()
        self.addCleanup(page.close)
        return page

    def test_boss_wave_announcement_and_pending_enemy_count(self):
        page = self.open_game(manual_frames=True)
        page.evaluate("""() => {
          Object.assign(testSimulation.state, {wave:9, gameState:'between'});
          testSimulation.startWave();
          nextFrame(performance.now());
        }""")
        self.assertEqual(page.locator("#announcement-title").text_content(), "Wave 10")
        self.assertEqual(page.locator("#announcement-subtitle").text_content(), "Goblin boss incoming!")
        self.assertIn("26 enemies", page.locator("#wave-copy").text_content())
        page.evaluate("""() => {
          Object.assign(testSimulation.state, {wave:10, gameState:'between', enemies:[]});
          testSimulation.startWave();
          nextFrame(performance.now());
        }""")
        self.assertEqual(page.locator("#announcement-title").text_content(), "Wave 11")
        self.assertTrue(page.locator("#announcement-subtitle").is_hidden())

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
        self.assertTrue(move_on.is_enabled())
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
          window.testCues = [];
          Object.assign(sim.state, {
            gameState: "playing", lives: 1, spawnRemaining: 0,
            enemies: [{id: "leak", level: 1, hp: 4, maxHp: 4, speed: 0,
                       radius: 12, distance: sim.totalPathLength}],
          });
          sim.update(1 / 60);
        }""")
        self.assert_announcement(page, "Game Over")
        page.wait_for_function("window.testCues.some(cue => cue.name === 'gameOver')")
        self.assertNotIn("waveEnd", [cue["name"] for cue in page.evaluate("window.testCues")])
        self.assertTrue(page.locator("#wave-button").is_disabled())
        page.locator("#cutscene-skip").click()
        page.locator("#reset-button").click()
        self.assert_announcement(page, "Welcome to Tower Defence")
        self.assertEqual(page.locator("#wave").inner_text(), "0")
        self.assertEqual(page.evaluate("window.announcedMessages"), [
            "Wave 1", "Wave Cleared", "5 Waves Cleared!",
            "Level Cleared! Continue or move on!", "Wave 21",
            "25 Waves Cleared!", "Game Over", "Welcome to Tower Defence",
        ])
        self.assertEqual(errors, [])

    def test_tower_combat_dispatches_each_sound(self):
        page = self.open_game()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.locator("#wave-button").click()
        page.evaluate("""() => {
          const sim = window.testSimulation;
          window.testCues = [];
          Object.assign(sim.state, {
            gameState: "playing", spawnRemaining: 0,
            towers: ["small", "fast", "tall", "wide", "ember"]
              .map(type => ({type, x: 160, y: 200, cooldown: 0})),
            enemies: [{id: "target", level: 1, hp: 100, maxHp: 100,
                       speed: 0, radius: 12, distance: 180}],
          });
          sim.update(1 / 60);
        }""")
        page.wait_for_function("""() => ["small", "fast", "tall", "wide", "ember"]
          .every(type => window.testTowerSounds.includes(type))""")
        self.assertFalse(page.evaluate("window.testAudio.unavailable"))
        self.assertEqual(errors, [])

    def test_attacks_reach_animation_at_every_game_speed(self):
        for speed in (1, 2.5, 5):
            with self.subTest(speed=speed):
                page = self.open_game()
                page.locator(f'[data-speed="{speed}"]').click()
                page.evaluate("""() => {
                  const sim = window.testSimulation;
                  Object.assign(sim.state, {
                    gameState: "playing", spawnRemaining: 1, spawnTimer: 100,
                    towers: ["small", "fast", "tall", "wide", "ember"]
                      .map(type => ({type, x: 160, y: 200, cooldown: 0})),
                    enemies: [180, 190].map((distance, i) => ({
                      id: String(i), level: 1, hp: 100, maxHp: 100,
                      speed: 0, radius: 12, distance,
                    })),
                  });
                }""")
                page.wait_for_function("""() => ["small", "fast", "tall", "wide", "ember"]
                  .every(type => window.testShots.some(shot => shot.type === type))""")
                wide_shots = [shot for shot in page.evaluate("window.testShots") if shot["type"] == "wide"]
                self.assertGreaterEqual(len(wide_shots), 2)
                self.assertNotEqual(wide_shots[0]["targetX"], wide_shots[1]["targetX"])
                self.assertFalse(page.evaluate("window.testAudio.unavailable"))

    def test_goblin_distance_advances_with_game_speed(self):
        advances = []
        for speed in (1, 2.5, 5):
            page = self.open_game(manual_frames=True)
            distance = page.evaluate("""speed => {
              const sim = window.testSimulation;
              Object.assign(sim.state, {
                gameState: "playing", spawnRemaining: 1, spawnTimer: 100, simulationSpeed: speed,
                enemies: [{id: "walker", level: 1, hp: 4, maxHp: 4, speed: 48, radius: 12, distance: 100}],
              });
              window.nextFrame(1000);
              window.nextFrame(1050);
              return sim.state.enemies[0].distance - 100;
            }""", speed)
            self.assertAlmostEqual(distance, 48 * 0.05 * speed, delta=0.81)
            advances.append(distance)
        self.assertLess(advances[0], advances[1])
        self.assertLess(advances[1], advances[2])

    def test_burn_ticks_track_game_time_at_each_speed(self):
        for speed in (1, 2.5, 5):
            with self.subTest(speed=speed):
                page = self.open_game(manual_frames=True)
                result = page.evaluate("""speed => {
                  const sim = window.testSimulation;
                  const enemy = {id: "burned", level: 1, hp: 20, maxHp: 20,
                                 speed: 0, radius: 12, distance: 100};
                  sim.applyBurn(enemy, 1, 2);
                  Object.assign(sim.state, {
                    gameState: "playing", spawnRemaining: 1, spawnTimer: 100,
                    simulationSpeed: speed, enemies: [enemy],
                  });
                  window.nextFrame(1000);
                  for (let i = 1; i <= 20; i++) window.nextFrame(1000 + i * 50);
                  return {hp: enemy.hp, effects: enemy.burnEffects.length};
                }""", speed)
                self.assertEqual(result["hp"], 19 if speed == 1 else 18)
                self.assertEqual(result["effects"], 1 if speed == 1 else 0)

    def test_slow_duration_tracks_game_time_at_each_speed(self):
        for speed in (1, 2.5, 5):
            with self.subTest(speed=speed):
                page = self.open_game(manual_frames=True)
                result = page.evaluate("""speed => {
                  const sim = window.testSimulation;
                  const enemy = {id: "slowed", level: 1, hp: 20, maxHp: 20,
                                 speed: 20, radius: 12, distance: 100};
                  sim.applySlow(enemy, 0.5, 3);
                  Object.assign(sim.state, {
                    gameState: "playing", spawnRemaining: 1, spawnTimer: 100,
                    simulationSpeed: speed, enemies: [enemy],
                  });
                  window.nextFrame(1000);
                  for (let i = 1; i <= 20; i++) window.nextFrame(1000 + i * 50);
                  return {distance: enemy.distance - 100, effects: enemy.slowEffects.length};
                }""", speed)
                expected = 20 * (min(speed, 3) * 0.5 + max(speed - 3, 0))
                self.assertAlmostEqual(result["distance"], expected, delta=0.34)
                self.assertEqual(result["effects"], 1 if speed < 3 else 0)

    def test_lethal_damage_text_fades_at_each_game_speed_and_reset_clears_it(self):
        counts = []
        for speed in (1, 2.5, 5):
            with self.subTest(speed=speed):
                page = self.open_game(manual_frames=True)
                result = page.evaluate("""speed => {
                  const context = document.querySelector("#board").getContext("2d");
                  const original = context.fillText.bind(context);
                  let texts = [];
                  context.fillText = (value, x, y) => {
                    if (value.startsWith("-")) texts.push({value, y, alpha: context.globalAlpha});
                    original(value, x, y);
                  };
                  const sim = window.testSimulation;
                  Object.assign(sim.state, {
                    gameState: "playing", spawnRemaining: 1, spawnTimer: 100, simulationSpeed: speed,
                    towers: [{x: 160, y: 200, type: "small", cooldown: 0}],
                    enemies: [{id: "lethal", level: 1, hp: 1, maxHp: 1, speed: 0, radius: 12, distance: 180}],
                  });
                  window.nextFrame(1000);
                  const frames = [];
                  for (let i = 1; i <= 16; i++) {
                    texts = [];
                    window.nextFrame(1000 + i * 50);
                    frames.push(texts.slice());
                  }
                  sim.state.towers[0].cooldown = 0;
                  sim.state.enemies = [
                    {id: "again", level: 1, hp: 1, maxHp: 1, speed: 0, radius: 12, distance: 180},
                  ];
                  texts = [];
                  window.nextFrame(1850);
                  const beforeReset = texts.slice();
                  texts = [];
                  document.querySelector("#reset-button").click();
                  return {frames, beforeReset, afterReset: texts};
                }""", speed)
                visible = [frame[0] for frame in result["frames"] if frame]
                self.assertGreater(len(visible), 1)
                self.assertTrue(all(item["value"] == "-1" for item in visible))
                self.assertLess(visible[-1]["y"], visible[0]["y"])
                self.assertLess(visible[-1]["alpha"], visible[0]["alpha"])
                self.assertEqual(result["frames"][-1], [])
                self.assertEqual([item["value"] for item in result["beforeReset"]], ["-1"])
                self.assertEqual(result["afterReset"], [])
                counts.append(len(visible))
        self.assertGreater(counts[0], counts[1])
        self.assertGreater(counts[1], counts[2])

    def test_simultaneous_damage_text_is_readable_at_desktop_and_mobile_sizes(self):
        for width, height in ((320, 844), (1440, 900)):
            with self.subTest(width=width):
                page = self.open_game(manual_frames=True, viewport={"width": width, "height": height})
                result = page.evaluate("""() => {
                  const board = document.querySelector("#board");
                  const context = board.getContext("2d");
                  const original = context.fillText.bind(context);
                  const texts = [];
                  context.fillText = (value, x, y) => {
                    if (value.startsWith("-")) texts.push({
                      value, x, width: context.measureText(value).width, lineWidth: context.lineWidth,
                      fontSize: parseFloat(context.font.match(/[\\d.]+px/)[0]),
                    });
                    original(value, x, y);
                  };
                  Object.assign(window.testSimulation.state, {
                    gameState: "playing", spawnRemaining: 1, spawnTimer: 100,
                    towers: [{x: 160, y: 200, type: "small", cooldown: 0},
                             {x: 160, y: 200, type: "tall", cooldown: 0}],
                    enemies: [{id: "target", level: 3, hp: 10, maxHp: 10,
                               speed: 0, radius: 14, distance: 180}],
                  });
                  window.nextFrame(1000);
                  window.nextFrame(1050);
                  return {texts, scale: board.getBoundingClientRect().width / TowerDefenceDefinitions.map.width};
                }""")
                self.assertEqual([text["value"] for text in result["texts"]], ["-1", "-3"])
                self.assertGreaterEqual(result["texts"][0]["fontSize"] * result["scale"], 10.99)
                first, second = result["texts"]
                self.assertGreaterEqual(
                    abs(first["x"] - second["x"]),
                    (first["width"] + second["width"]) / 2 + first["lineWidth"],
                )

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
        for viewport in (
            {"width": 1920, "height": 1080},
            {"width": 1440, "height": 900},
            {"width": 390, "height": 844},
        ):
            with self.subTest(viewport=viewport):
                page = self.open_game(viewport=viewport)
                self.assert_announcement(page, "Welcome to Tower Defence")
                positions = page.evaluate("""() => {
                  const board = document.querySelector(".board-wrap");
                  const banner = document.querySelector("#board-announcement");
                  const plaque = document.querySelector(".announcement-plaque");
                  const animation = banner.getAnimations()[0];
                  const spin = plaque.getAnimations()[0];
                  animation.pause();
                  spin.pause();
                  const boardRect = board.getBoundingClientRect();
                  const sample = (time) => {
                    animation.currentTime = time;
                    spin.currentTime = time;
                    const rect = plaque.getBoundingClientRect();
                    return {left: rect.left, right: rect.right,
                            center: (rect.left + rect.right) / 2,
                            rotation: new DOMMatrixReadOnly(getComputedStyle(plaque).transform).b,
                            documentWidth: document.documentElement.scrollWidth};
                  };
                  const result = {
                    boardLeft: boardRect.left, boardRight: boardRect.right,
                    viewportWidth: document.documentElement.clientWidth,
                    start: sample(0), entry: sample(200), hold: sample(900),
                    holdEnd: sample(2100), exit: sample(2500), end: sample(2700),
                    duration: animation.effect.getTiming().duration,
                  };
                  animation.play();
                  spin.play();
                  return result;
                }""")
                self.assertEqual(positions["duration"], 2700)
                self.assertLessEqual(positions["start"]["right"], positions["boardLeft"] + 2)
                self.assertGreaterEqual(positions["end"]["left"], positions["boardRight"] - 2)
                self.assertGreater(positions["hold"]["left"], positions["boardLeft"])
                self.assertLess(positions["hold"]["right"], positions["boardRight"])
                self.assertAlmostEqual(
                    positions["hold"]["center"], (positions["boardLeft"] + positions["boardRight"]) / 2, delta=1,
                )
                self.assertAlmostEqual(positions["hold"]["center"], positions["holdEnd"]["center"], delta=0.1)
                self.assertLess(positions["start"]["center"], positions["entry"]["center"])
                self.assertLess(positions["entry"]["center"], positions["hold"]["center"])
                self.assertLess(positions["hold"]["center"], positions["exit"]["center"])
                self.assertLess(positions["exit"]["center"], positions["end"]["center"])
                self.assertGreater(abs(positions["entry"]["rotation"]), 0.3)
                self.assertGreater(abs(positions["exit"]["rotation"]), 0.3)
                self.assertAlmostEqual(positions["hold"]["rotation"], 0, delta=0.01)
                self.assertAlmostEqual(positions["holdEnd"]["rotation"], 0, delta=0.01)
                for phase in ("start", "entry", "hold", "holdEnd", "exit", "end"):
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

    def test_announcement_travel_updates_when_board_resizes(self):
        page = self.open_game(viewport={"width": 1280, "height": 720})
        page.set_viewport_size({"width": 1920, "height": 1080})
        page.wait_for_function("""() => {
          const banner = document.querySelector("#board-announcement");
          const plaque = banner.querySelector(".announcement-plaque");
          return document.querySelector("#board").getBoundingClientRect().width > 1300 &&
            Math.abs(parseFloat(banner.style.getPropertyValue("--announcement-travel")) -
              (banner.offsetWidth + plaque.offsetWidth) / 2 - 2) < 0.01;
        }""")
        positions = page.evaluate("""() => {
          const board = document.querySelector(".board-wrap").getBoundingClientRect();
          const banner = document.querySelector("#board-announcement");
          const plaque = banner.querySelector(".announcement-plaque");
          const slide = banner.getAnimations()[0];
          const spin = plaque.getAnimations()[0];
          slide.pause();
          spin.pause();
          function position(time) {
            slide.currentTime = time;
            spin.currentTime = time;
            const rect = plaque.getBoundingClientRect();
            return {left: rect.left, right: rect.right};
          }
          return {left: board.left, right: board.right, start: position(0), end: position(2700)};
        }""")
        self.assertLessEqual(positions["start"]["right"], positions["left"] + 2)
        self.assertGreaterEqual(positions["end"]["left"], positions["right"] - 2)

    def test_level_clear_controls_remain_after_announcement(self):
        page = self.open_game(reduced_motion="reduce")
        self.clear_wave(page, 20)
        self.assert_announcement(page, "Level Cleared!", "Continue or move on!")
        self.assertEqual(page.locator("#board-announcement").evaluate(
            "el => getComputedStyle(el).getPropertyValue('--announcement-duration').trim()"
        ), "3000ms")
        page.wait_for_timeout(3200)
        self.assertTrue(page.locator("#board-announcement").is_hidden())
        self.assertTrue(page.get_by_role("button", name="Move on").is_enabled())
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

    def test_sound_button_layout_and_keyboard_at_desktop_and_mobile_widths(self):
        for width in (320, 1280):
            with self.subTest(width=width):
                page = self.open_game(viewport={"width": width, "height": 844})
                self.assertEqual(page.get_by_role("button", name="Sound: 100%").count(), 1)
                sound = page.locator("#sound-toggle")
                sound.focus()
                page.keyboard.press("Space")
                self.assertEqual(sound.get_attribute("aria-label"), "Sound: 50%")
                self.assertEqual(sound.inner_text(), "Sound\n50%")
                self.assertEqual(
                    page.evaluate("document.documentElement.scrollWidth"),
                    page.evaluate("document.documentElement.clientWidth"),
                )
                self.assertTrue(sound.is_visible())

    def test_sound_levels_cycle_cancel_cues_and_persist_through_reset(self):
        page = self.open_game(viewport={"width": 390, "height": 844})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        sound = page.locator("#sound-toggle")
        self.assertEqual(sound.get_attribute("aria-label"), "Sound: 100%")
        self.assertEqual(sound.inner_text(), "Sound\n100%")
        self.assertIsNone(sound.get_attribute("aria-pressed"))
        sound.click()
        self.assertEqual(sound.get_attribute("aria-label"), "Sound: 50%")
        self.assertEqual(sound.inner_text(), "Sound\n50%")
        page.wait_for_function("window.testAudio.context && window.testAudio.context.state === 'running'")
        page.locator("#reset-button").click()
        self.assertEqual(sound.inner_text(), "Sound\n50%")
        sound.click()
        self.assertEqual(sound.get_attribute("aria-label"), "Sound: 0%")
        self.assertEqual(sound.inner_text(), "Sound\n0%")
        page.locator("#wave-button").click()
        self.assertEqual(page.evaluate("window.testAudio.sources.size"), 0)
        page.locator("#reset-button").click()
        self.assertEqual(sound.inner_text(), "Sound\n0%")
        sound.click()
        page.wait_for_function("window.testAudio.context && window.testAudio.context.state === 'running'")
        self.assertEqual(sound.get_attribute("aria-label"), "Sound: 100%")
        self.assertEqual(sound.inner_text(), "Sound\n100%")
        self.clear_wave(page, 5)
        self.assert_announcement(page, "5 Waves Cleared!")
        page.wait_for_function("window.testAudio.sources.size > 0")
        sound.click()
        page.wait_for_function("window.testAudio.volumeOutput.gain.value === 0.5")
        sound.click()
        self.assertEqual(page.evaluate("window.testAudio.sources.size"), 0)
        page.wait_for_function("window.testAudio.volumeOutput.gain.value === 0")
        sound.click()
        page.wait_for_function("window.testAudio.volumeOutput.gain.value === 1")
        spins = len(page.evaluate("window.testSpinTimes"))
        page.wait_for_timeout(2100)
        self.assertEqual(len(page.evaluate("window.testSpinTimes")), spins)
        self.assertEqual(page.evaluate("window.testAudio.sources.size"), 0)
        self.assertEqual(
            page.evaluate("document.documentElement.scrollWidth"),
            page.evaluate("document.documentElement.clientWidth"),
        )
        self.assertEqual(errors, [])


if __name__ == "__main__":
    unittest.main()
