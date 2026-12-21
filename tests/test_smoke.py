import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]

CAPTURE_SIMULATION = """(() => {
  let Simulation;
  Object.defineProperty(window, "TowerDefenceSimulation", {
    configurable: true,
    set(Base) {
      Simulation = class extends Base {
        constructor(...args) { super(...args); window.testSimulation = this; }
      };
    },
    get() { return Simulation; },
  });
})();"""


class GameSmokeTest(unittest.TestCase):
    def test_pause_and_coalesced_escape_feedback(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page(viewport={"width": 390, "height": 900}, has_touch=True,
                                        reduced_motion="reduce")
                page.on("dialog", lambda dialog: dialog.accept())
                page.add_init_script(CAPTURE_SIMULATION)
                page.add_init_script("""(() => {
                  window.clock = 1000;
                  performance.now = () => clock;
                  window.requestAnimationFrame = cb => { window.nextFrame = cb; return 1; };
                  window.advance = ms => { clock += ms; nextFrame(clock); };
                  window.cues = [];
                  let Audio, Graphics;
                  Object.defineProperty(window, 'TowerDefenceAudio', {configurable:true,
                    set(Base) { Audio = class extends Base {
                      play(name, delay) { cues.push(name); return super.play(name, delay); }
                    }; }, get() { return Audio; }});
                  Object.defineProperty(window, 'TowerDefenceGraphics', {configurable:true,
                    set(Base) { Graphics = class extends Base {
                      constructor(...args) { super(...args); const render = this.render;
                        this.render = scene => { window.feedbackScene = scene; render(scene); };
                      }
                    }; }, get() { return Graphics; }});
                })();""")
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.locator("#cutscene-skip").click()
                page.evaluate("advance(50)")
                page.locator('[data-speed="5"]').click()
                page.locator("#pause-button").click()
                self.assertEqual(page.locator("#speed-indicator").inner_text(), "Paused")
                self.assertEqual(page.locator("#pause-button").get_attribute("aria-pressed"), "true")
                page.evaluate("""() => {
                  Object.assign(testSimulation.state, {gameState:'playing', wave:1, spawnRemaining:1,
                    spawnTimer:100, enemies:[{distance:100, hp:4, speed:100, level:1}]});
                  window.distanceBeforePause = testSimulation.state.enemies[0].distance;
                  advance(1000);
                }""")
                self.assertEqual(page.evaluate("testSimulation.state.enemies[0].distance"),
                                 page.evaluate("distanceBeforePause"))
                self.assertFalse(page.locator("#speed-indicator").evaluate("el => el.classList.contains('is-changed')"))
                page.locator("#pause-button").click()
                self.assertEqual(page.locator("#speed-indicator").inner_text(), "Speed: 5×")
                page.evaluate("advance(800)")
                page.locator('[data-speed="5"]').click()
                self.assertFalse(page.locator("#speed-indicator").evaluate("el => el.classList.contains('is-changed')"))
                page.evaluate("""() => {
                  Object.assign(testSimulation.state, {lives: 5, enemies: Array.from({length:3}, (_, i) =>
                    ({distance:testSimulation.totalPathLength - i * 2, hp:4, speed:100, level:1}))});
                  cues.length = 0;
                  advance(50);
                }""")
                self.assertEqual(page.locator("#lives").inner_text(), "2")
                self.assertEqual(page.locator("#lives-feedback").text_content(), "−3")
                self.assertEqual(page.evaluate("feedbackScene.escapeFeedback.lifeLoss"), 3)
                self.assertEqual(page.evaluate("cues.filter(c => c === 'goblinEscape').length"), 1)
                page.locator("#pause-button").click()
                page.evaluate("advance(1100)")
                self.assertEqual(page.locator("#lives-feedback").text_content(), "")
                self.assertIsNone(page.evaluate("feedbackScene.escapeFeedback"))
                page.locator("#reset-button").click()
                self.assertEqual(page.locator("#speed-indicator").inner_text(), "Speed: 1×")
                self.assertEqual(page.locator("#lives-feedback").text_content(), "")
                page.evaluate("""() => {
                  Object.assign(testSimulation.state, {gameState:'playing', wave:1, lives:1,
                    spawnRemaining:1, spawnTimer:100, enemies:[true, false].map(isBoss =>
                      ({distance:testSimulation.totalPathLength, hp:4, speed:0, level:1, isBoss}))});
                  cues.length = 0; advance(50); advance(50);
                }""")
                self.assertEqual(page.evaluate("feedbackScene.escapeFeedback.labels.length"), 2)
                self.assertEqual(page.evaluate("feedbackScene.escapeFeedback.labels.map(label => label.lifeLoss)"), [5, 1])
                self.assertEqual(page.evaluate("testSimulation.state.lives"), 0)
                self.assertFalse(page.locator("#cutscene").evaluate("el => el.open"))
                page.evaluate("advance(900)")
                self.assertTrue(page.locator("#cutscene").evaluate("el => el.open"))
                self.assertEqual(page.locator("#cutscene-title").inner_text(), "The Road Is Lost")
                self.assertEqual(page.locator("#cutscene-text").inner_text(),
                                 "The gate gives way. The dwarves retreat as goblins pour down the road.")
                self.assertNotIn("Gate breached:", page.locator("#cutscene").inner_text())
                self.assertEqual(page.evaluate("cues.filter(c => c === 'goblinEscape').length"), 1)
                self.assertEqual(page.evaluate("testSimulation.state.kills"), 0)
                page.locator("#cutscene-skip").click()
                page.locator("#reset-button").click()
                self.assertEqual(page.locator("#lives-feedback").text_content(), "")
                page.evaluate("""() => {
                  Object.assign(testSimulation.state, {gameState:'playing', wave:10, lives:3,
                    spawnRemaining:1, spawnTimer:100, enemies:[
                      {distance:testSimulation.totalPathLength, hp:4, speed:0, level:5, isBoss:true}]});
                  advance(50); advance(50);
                }""")
                self.assertEqual(page.evaluate("feedbackScene.escapeFeedback.labels.map(label => label.lifeLoss)"), [5])
                self.assertEqual(page.evaluate("testSimulation.state.lives"), 0)
                page.evaluate("advance(1200)")
                self.assertTrue(page.locator("#cutscene").evaluate("el => el.open"))
                self.assertEqual(page.locator("#cutscene-text").inner_text(),
                                 "The gate gives way. The dwarves retreat as goblins pour down the road.")
                self.assertNotIn("Gate breached:", page.locator("#cutscene").inner_text())
                page.evaluate("advance(50)")
                self.assertEqual(page.locator("#cutscene-text").inner_text(),
                                 "The gate gives way. The dwarves retreat as goblins pour down the road.")
                page.locator("#cutscene-skip").click()
                page.locator("#reset-button").click()
                page.evaluate("""() => {
                  Object.assign(testSimulation.state, {gameState:'playing', wave:1, lives:1,
                    spawnRemaining:1, spawnTimer:100, enemies:[
                      {distance:testSimulation.totalPathLength, hp:4, speed:0, level:1}]});
                  advance(50); advance(50);
                }""")
                self.assertEqual(page.evaluate("feedbackScene.escapeFeedback.labels.map(label => label.lifeLoss)"), [1])
                self.assertEqual(page.evaluate("testSimulation.state.lives"), 0)
                page.evaluate("advance(1200)")
                self.assertTrue(page.locator("#cutscene").evaluate("el => el.open"))
                self.assertEqual(page.locator("#cutscene-text").inner_text(),
                                 "The gate gives way. The dwarves retreat as goblins pour down the road.")
                self.assertNotIn("Gate breached:", page.locator("#cutscene").inner_text())
                page.locator("#cutscene-skip").click()
                page.locator("#reset-button").click()
                page.locator("#pause-button").click()
                page.evaluate("testSimulation.state.gameState = 'over'; advance(50)")
                self.assertEqual(page.evaluate("testSimulation.state.simulationSpeed"), 0)
                self.assertIn("Paused for story", page.locator("#speed-indicator").text_content())
                page.locator("#cutscene-skip").click()
                page.evaluate("advance(50)")
                self.assertEqual(page.locator("#speed-indicator").inner_text(), "Paused")
                self.assertEqual(page.evaluate("testSimulation.state.simulationSpeed"), 0)
            finally:
                browser.close()

    def test_preview_and_rejection_share_placement_rules(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page(reduced_motion="reduce")
                page.add_init_script(CAPTURE_SIMULATION)
                page.add_init_script("""(() => {
                  let Graphics;
                  Object.defineProperty(window, 'TowerDefenceGraphics', {configurable:true,
                    set(Base) { Graphics = class extends Base {
                      constructor(...args) {
                        super(...args);
                        const render = this.render;
                        this.render = scene => { window.feedbackScene = scene; render(scene); };
                      }
                    }; }, get() { return Graphics; }});
                })();""")
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.locator("#cutscene-skip").click()
                result = page.evaluate("""async () => {
                  const sim = testSimulation, board = document.querySelector('#board');
                  sim.state.coins = 1000;
                  sim.addTower(100, 200, 'small');
                  const rect = board.getBoundingClientRect();
                  async function check(x, y) {
                    const clientX = rect.left + rect.width * x / 900;
                    const clientY = rect.top + rect.height * y / 560;
                    board.dispatchEvent(new PointerEvent('pointermove', {clientX, clientY, bubbles:true}));
                    await new Promise(requestAnimationFrame);
                    await new Promise(requestAnimationFrame);
                    const preview = feedbackScene.placementPreview;
                    const before = sim.state.coins;
                    board.dispatchEvent(new MouseEvent('click', {clientX, clientY, bubbles:true}));
                    return {expected:sim.placementError(x, y, 'small'), actual:preview?.reason,
                      message:document.querySelector('#selection-note').textContent,
                      unchanged:before === sim.state.coins && sim.state.towers.length === 1};
                  }
                  const results = [];
                  for (const point of [[0, 0], [120, 80], [70, 40], [115, 200]]) {
                    results.push(await check(...point));
                  }
                  sim.state.coins = 5;
                  results.push(await check(240, 200));
                  return results;
                }""")
                for entry in result:
                    self.assertTrue(entry["unchanged"])
                    self.assertEqual(entry["actual"], entry["expected"])
                    self.assertEqual(entry["message"], entry["expected"])
                self.assertIn("inside", result[0]["expected"])
                self.assertIn("road", result[1]["expected"])
                self.assertIn("buildings", result[2]["expected"])
                self.assertEqual(result[3]["expected"], "Towers need to be further apart.")
                self.assertIn("25 more coins", result[4]["expected"])
            finally:
                browser.close()

    def test_target_feedback_uses_combat_selection_without_firing(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page(reduced_motion="reduce")
                page.add_init_script(CAPTURE_SIMULATION)
                page.add_init_script("""(() => {
                  let Graphics;
                  Object.defineProperty(window, 'TowerDefenceGraphics', {configurable:true,
                    set(Base) { Graphics = class extends Base {
                      constructor(...args) {
                        super(...args);
                        const render = this.render;
                        this.render = scene => { window.feedbackScene = scene; render(scene); };
                      }
                    }; }, get() { return Graphics; }});
                })();""")
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.locator("#cutscene-skip").click()
                board = page.locator("#board")
                box = board.bounding_box()
                board.click(position={"x": box["width"] * 120 / 900, "y": box["height"] * 200 / 560})
                page.evaluate("""() => {
                  const sim = testSimulation, tower = sim.state.towers[0];
                  const pos = sim.enemyPosition({distance: 200});
                  tower.x = pos.x; tower.y = pos.y; tower.cooldown = 9;
                  sim.state.enemies = [180, 220].map(distance =>
                    ({distance, hp:10, maxHp:10, speed:0, level:1, radius:12}));
                }""")
                page.locator('[data-priority="last"]').click()
                self.assertEqual(page.evaluate("feedbackScene.targetFeedback.distance"), 180)
                self.assertEqual(page.evaluate("testSimulation.state.towers[0].cooldown"), 9)
                self.assertEqual(page.evaluate("testSimulation.state.projectiles.length"), 0)
                page.locator('[data-priority="first"]').click()
                self.assertEqual(page.evaluate("feedbackScene.targetFeedback.distance"), 220)
                page.evaluate("testSimulation.state.enemies[1].hp = 0")
                page.wait_for_function("!feedbackScene.targetFeedback")
                page.evaluate("testSimulation.state.enemies = []")
                page.locator('[data-priority="last"]').click()
                self.assertIsNone(page.evaluate("feedbackScene.targetFeedback"))
                self.assertIn("No enemy in range", page.locator("#selection-note").text_content())
                page.locator("#sell-button").click()
                self.assertIsNone(page.evaluate("feedbackScene.targetFeedback"))
            finally:
                browser.close()

    def test_upgrade_feedback_uses_real_changes_and_rejects_stale_funds(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page(reduced_motion="reduce")
                page.add_init_script(CAPTURE_SIMULATION)
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.locator("#cutscene-skip").click()
                page.evaluate("testSimulation.state.coins = 1000")
                page.locator('[data-tower="fast"]').click()
                board = page.locator("#board")
                box = board.bounding_box()
                board.click(position={"x": box["width"] * 120 / 900, "y": box["height"] * 200 / 560})
                option = page.locator('[data-upgrade="overclock"]')
                option.wait_for(state="visible")
                page.evaluate("""() => {
                  testSimulation.state.coins = 1;
                  document.querySelector('[data-upgrade="overclock"]').click();
                }""")
                self.assertEqual(page.evaluate("testSimulation.state.coins"), 1)
                self.assertIsNone(page.evaluate("testSimulation.state.towers[0].upgrade"))
                self.assertIn("Need", page.locator("#selected-instruction").text_content())
                self.assertIn("Need", option.locator(".upgrade-action").text_content())
                page.evaluate("testSimulation.state.coins = 1000")
                page.wait_for_function("!document.querySelector('[data-upgrade=\"overclock\"]').disabled")
                option.focus()
                option.press("Enter")
                self.assertEqual(page.evaluate("testSimulation.state.towers[0].upgrade"), "overclock")
                self.assertEqual(page.locator("#coin-feedback").text_content(),
                                 "−" + str(1000 - page.evaluate("testSimulation.state.coins")))
                self.assertIn("feedback-highlight", page.locator('[data-stat="speed"]').last.get_attribute("class"))
                self.assertEqual(page.evaluate("document.activeElement.id"), "selected-title")
            finally:
                browser.close()

    def test_placement_feedback_reports_rejection_and_real_purchase(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page(viewport={"width": 390, "height": 900}, has_touch=True,
                                        reduced_motion="reduce")
                page.add_init_script(CAPTURE_SIMULATION)
                page.add_init_script("""(() => {
                  let Graphics;
                  Object.defineProperty(window, 'TowerDefenceGraphics', {configurable:true,
                    set(Base) { Graphics = class extends Base {
                      constructor(...args) {
                        super(...args);
                        const render = this.render;
                        this.render = scene => { window.feedbackScene = scene; render(scene); };
                      }
                    }; }, get() { return Graphics; }});
                })();""")
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.locator("#cutscene-skip").click()
                board = page.locator("#board")
                box = board.bounding_box()
                def tap(x, y):
                    page.touchscreen.tap(box["x"] + box["width"] * x / 900,
                                         box["y"] + box["height"] * y / 560)
                before = page.evaluate("testSimulation.state.coins")
                tap(10, 10)
                self.assertEqual(page.evaluate("testSimulation.state.coins"), before)
                self.assertEqual(page.locator('[data-tower="small"]').get_attribute("aria-pressed"), "true")
                self.assertIn("inside the field", page.locator("#selection-note").inner_text())
                self.assertIn("inside the field", page.evaluate("feedbackScene.placementPreview.reason"))
                tap(120, 200)
                spent = before - page.evaluate("testSimulation.state.coins")
                self.assertEqual(spent, 30)
                self.assertEqual(page.locator("#coin-feedback").text_content(), f"−{spent}")
                self.assertEqual(page.evaluate("testSimulation.state.towers.length"), 1)
                self.assertEqual(page.locator("#selected-mode").text_content(), "Placed defence")
            finally:
                browser.close()

    def test_firing_audio_uses_one_alternating_cue_per_tower_volley(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page(reduced_motion="reduce")
                page.add_init_script(CAPTURE_SIMULATION)
                page.add_init_script("""(() => {
                  const NativeAudio = window.Audio;
                  window.towerSounds = [];
                  window.Audio = function(url) {
                    if (!url.startsWith('audio/towers/')) return new NativeAudio(url);
                    return {
                      volume: 1, addEventListener() {},
                      play() { towerSounds.push(url); return Promise.resolve(); },
                      pause() {},
                    };
                  };
                  window.requestAnimationFrame = callback => { window.nextFrame = callback; return 1; };
                  window.clock = 1000;
                  window.advance = () => { nextFrame(clock); clock += 50; };
                })();""")
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.locator("#cutscene-skip").click()
                result = page.evaluate("""() => {
                  const sim = testSimulation, defs = TowerDefenceDefinitions.towers;
                  const first = {type:'wide', x:100, y:100, upgrade:'fourfold'};
                  const second = {type:'wide', x:100, y:100};
                  sim.state.enemies = [20, 40, 60, 80].map(distance => ({distance, hp:50}));
                  const fired = [
                    sim.fireTower(first, defs.wide), sim.fireTower(second, defs.wide),
                    sim.fireTower(first, defs.wide), sim.fireTower(first, defs.wide),
                  ];
                  const projectiles = sim.state.projectiles.length;
                  sim.state.enemies = [];
                  const noTarget = sim.fireTower(first, defs.wide);
                  advance(); advance();
                  return {fired, projectiles, noTarget, sounds:towerSounds};
                }""")
                self.assertEqual(result["fired"], [True] * 4)
                self.assertGreater(result["projectiles"], 4)
                self.assertFalse(result["noTarget"])
                self.assertEqual(result["sounds"], [
                    "audio/towers/furnace-a.ogg", "audio/towers/furnace-a.ogg",
                    "audio/towers/furnace-b.ogg", "audio/towers/furnace-a.ogg",
                ])
            finally:
                browser.close()

    def test_tower_audio_stops_on_mute_sell_reset_and_map_change(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
                page.add_init_script(CAPTURE_SIMULATION)
                page.add_init_script("""(() => {
                  const NativeAudio = window.Audio;
                  window.towerClips = [];
                  window.Audio = function(url) {
                    if (!url.startsWith('audio/towers/')) return new NativeAudio(url);
                    const clip = {url, paused:false, addEventListener() {},
                      play() { return Promise.resolve(); }, pause() { this.paused = true; }};
                    towerClips.push(clip);
                    return clip;
                  };
                  window.requestAnimationFrame = callback => { window.nextFrame = callback; return 1; };
                  window.clock = 1000;
                  window.advance = () => { nextFrame(clock); clock += 50; };
                  window.fire = () => {
                    const sim = testSimulation, tower = sim.state.towers[0];
                    sim.state.enemies = [{distance:110, hp:50}];
                    sim.fireTower(tower, TowerDefenceDefinitions.towers[tower.type]);
                    advance(); advance();
                  };
                })();""")
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.locator("#cutscene-skip").click()
                board = page.locator("#board")
                box = board.bounding_box()

                def place_tower():
                    page.locator('[data-tower="small"]').click()
                    board.click(position={"x": box["width"] * 160 / 900, "y": box["height"] * 200 / 560})

                place_tower()
                page.evaluate("fire()")
                page.locator("#sound-toggle").click()
                self.assertEqual(page.evaluate("towerClips.at(-1).volume"), .06)
                page.locator("#sound-toggle").click()
                self.assertTrue(page.evaluate("towerClips.at(-1).paused"))
                page.evaluate("fire()")
                self.assertEqual(page.evaluate("towerClips.length"), 1)
                page.locator("#sound-toggle").click()
                page.evaluate("fire()")
                self.assertEqual(page.evaluate("towerClips.at(-1).url"), "audio/towers/warden-a.ogg")
                page.locator("#sell-button").click()
                self.assertTrue(page.evaluate("towerClips.at(-1).paused"))
                place_tower()
                page.evaluate("fire()")
                page.once("dialog", lambda dialog: dialog.accept())
                page.locator("#reset-button").click()
                self.assertTrue(page.evaluate("towerClips.at(-1).paused"))
                place_tower()
                page.evaluate("fire()")
                page.evaluate("Object.assign(testSimulation.state, {gameState:'between', wave:20}); advance()")
                page.locator(".move-on-button").click()
                page.locator("#cutscene-skip").click()
                page.locator("#cutscene-next-map").click()
                self.assertTrue(page.evaluate("towerClips.at(-1).paused"))
            finally:
                browser.close()

    def test_captain_aura_advances_in_play_and_intermission_but_not_when_paused(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page(reduced_motion="no-preference")
                page.add_init_script(CAPTURE_SIMULATION)
                page.add_init_script("""(() => {
                  window.requestAnimationFrame = callback => { window.nextFrame = callback; return 1; };
                  const arc = CanvasRenderingContext2D.prototype.arc;
                  const stroke = CanvasRenderingContext2D.prototype.stroke;
                  CanvasRenderingContext2D.prototype.arc = function(x, y, radius, ...rest) {
                    this.testArc = {x, y, radius};
                    return arc.call(this, x, y, radius, ...rest);
                  };
                  CanvasRenderingContext2D.prototype.stroke = function(...args) {
                    if (this.canvas.id === 'board' && this.strokeStyle.includes('187, 120, 255')
                        && this.lineWidth >= 2.5) {
                      window.pulses.push(this.testArc.radius);
                    }
                    return stroke.apply(this, args);
                  };
                  window.clock = 1000;
                  window.advance = frames => {
                    for (let i = 0; i < frames; i++) {
                      window.pulses = [];
                      nextFrame(clock);
                      clock += 50;
                    }
                    return pulses.slice();
                  };
                })();""")
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.evaluate("""() => {
                  testSimulation.state.towers = [{type:'small', upgrade:'captain',
                    x:360, y:280, cooldown:10, spent:75, kills:0, damageDealt:0}];
                }""")
                scene = page.evaluate("advance(1)")
                self.assertEqual(len(scene), 2)
                self.assertEqual(page.evaluate("advance(10)"), scene)
                page.locator("#cutscene-skip").click()
                ready = page.evaluate("advance(10)")
                self.assertNotEqual(ready, scene)
                page.evaluate("Object.assign(testSimulation.state, {gameState:'between', wave:1})")
                between = page.evaluate("advance(5)")
                self.assertNotEqual(between, ready)
                page.evaluate("""Object.assign(testSimulation.state, {gameState:'playing',
                  spawnRemaining:1, spawnTimer:100})""")
                playing = page.evaluate("advance(5)")
                self.assertNotEqual(playing, between)
                page.evaluate("testSimulation.state.simulationSpeed = 0")
                self.assertEqual(page.evaluate("advance(10)"), playing)
            finally:
                browser.close()

    def test_death_voices_fire_once_for_real_kills_not_hits_or_escapes(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page(reduced_motion="reduce")
                page.add_init_script(CAPTURE_SIMULATION)
                page.add_init_script("""(() => {
                  window.deathPlays = [];
                  const NativeAudio = window.Audio;
                  window.Audio = function(url) {
                    const clip = new NativeAudio(url);
                    if (url.startsWith('audio/goblin-pain/')) {
                      clip.play = () => { deathPlays.push(url); return Promise.resolve(); };
                    }
                    return clip;
                  };
                  window.requestAnimationFrame = callback => { window.nextFrame = callback; return 1; };
                  window.tick = timestamp => nextFrame(timestamp);
                })();""")
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.locator("#cutscene-skip").click()
                page.evaluate("""() => {
                  window.clock = 1000;
                  tick(clock);
                  window.advance = () => { clock += 50; tick(clock); };
                  const sim = testSimulation;
                  Object.assign(sim.state, {gameState:'playing', wave:1, spawnRemaining:1,
                    spawnTimer:100, towers:[], enemies:[]});
                  window.enemy = (distance, hp) => ({distance, hp, maxHp:hp, level:1, speed:0, radius:12});
                }""")
                page.evaluate("""() => {
                  const sim = testSimulation, target = enemy(150, 2);
                  sim.state.enemies = [target];
                  sim.hitEnemy({type:'small', x:120, y:160}, TowerDefenceDefinitions.towers.small,
                    target, sim.enemyPosition(target), 1);
                  advance();
                }""")
                self.assertEqual(page.evaluate("deathPlays.length"), 0)
                page.evaluate("""() => {
                  const sim = testSimulation, target = sim.state.enemies[0];
                  sim.hitEnemy({type:'small', x:120, y:160}, TowerDefenceDefinitions.towers.small,
                    target, sim.enemyPosition(target), 1);
                  advance(); advance();
                }""")
                self.assertEqual(page.evaluate("deathPlays.length"), 1)
                page.evaluate("""() => {
                  const sim = testSimulation, target = enemy(150, 1);
                  sim.state.enemies = [target];
                  sim.applyBurn(target, 1, 2);
                  sim.update(1);
                  advance(); advance();
                }""")
                self.assertEqual(page.evaluate("deathPlays.length"), 2)
                splash = page.evaluate("""() => {
                  const sim = testSimulation;
                  sim.state.enemies = [enemy(150, 1), enemy(165, 1)];
                  sim.state.projectiles = [];
                  sim.fireTower({type:'tall', x:120, y:160, upgrade:'shockwave'},
                    TowerDefenceDefinitions.towers.tall);
                  const splash = sim.state.projectiles.some(shot => shot.splash);
                  advance(); advance();
                  return splash;
                }""")
                self.assertTrue(splash)
                self.assertEqual(page.evaluate("deathPlays.length"), 4)
                page.evaluate("""() => {
                  testSimulation.state.enemies = [enemy(testSimulation.totalPathLength + 1, 1)];
                  advance(); advance();
                }""")
                self.assertEqual(page.evaluate("deathPlays.length"), 4)
                page.locator("#sound-toggle").click()
                page.locator("#sound-toggle").click()
                page.evaluate("""() => {
                  testSimulation.state.enemies = [enemy(150, 0)];
                  advance(); advance();
                }""")
                self.assertEqual(page.evaluate("deathPlays.length"), 4)
            finally:
                browser.close()

    def test_blood_pool_follows_game_frame_speed_and_pause(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page(viewport={"width": 1440, "height": 900})
                page.add_init_script(CAPTURE_SIMULATION)
                page.add_init_script("""(() => {
                  const create = document.createElement.bind(document);
                  window.testCanvases = [];
                  document.createElement = (...args) => {
                    const element = create(...args);
                    if (args[0] === 'canvas') testCanvases.push(element);
                    return element;
                  };
                  let Graphics;
                  Object.defineProperty(window, 'TowerDefenceGraphics', {configurable:true,
                    set(Base) { Graphics = class extends Base {
                      constructor(...args) { super(...args); window.testGraphics = this; }
                    }; }, get() { return Graphics; }});
                  window.requestAnimationFrame = callback => { window.nextFrame = callback; return 1; };
                  window.tick = timestamp => nextFrame(timestamp);
                })();""")
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.locator("#cutscene-skip").click()
                page.evaluate("""() => {
                  window.bloodLayer = () => testCanvases.filter(c => c.dataset.layer === 'blood').at(-1);
                  window.poolLayer = () => testCanvases.filter(c => c.dataset.layer === 'pools').at(-1);
                  window.clock = 1000;
                  tick(clock);
                  testGraphics.observeDeaths([{x:300, y:200, distance:318, level:2, radius:12}]);
                  window.advance = count => {
                    for (let i = 0; i < count; i++) { clock += 50; tick(clock); }
                  };
                }""")
                blank = page.evaluate("poolLayer().toDataURL()")
                page.evaluate("advance(12)")
                self.assertEqual(page.evaluate("poolLayer().toDataURL()"), blank)
                page.evaluate("testSimulation.state.simulationSpeed = 0; advance(40)")
                self.assertEqual(page.evaluate("poolLayer().toDataURL()"), blank)
                page.locator('.speed-button[data-speed="2.5"]').click()
                page.evaluate("advance(4)")
                self.assertEqual(page.evaluate("poolLayer().toDataURL()"), blank)
                page.evaluate("advance(2)")
                completed = page.evaluate("poolLayer().toDataURL()")
                self.assertNotEqual(completed, blank)
                page.evaluate("""() => {
                  testGraphics.observeProjectiles([{type:'small', x:200, y:150,
                    targetX:450, targetY:200, damage:1}], 0);
                  testGraphics.advanceAnimations(1);
                }""")
                blood = page.evaluate("bloodLayer().toDataURL()")
                page.locator("#wave-button").click()
                self.assertEqual(page.evaluate("poolLayer().toDataURL()"), blank)
                self.assertEqual(page.evaluate("bloodLayer().toDataURL()"), blood)
                page.evaluate("""() => {
                  testGraphics.observeDeaths([{x:300, y:200, distance:318, level:2, radius:12}]);
                  testGraphics.advanceAnimations(.2);
                  Object.assign(testSimulation.state, {gameState:'between', wave:1});
                  advance(1);
                }""")
                page.locator("#wave-button").click()
                page.evaluate("advance(12)")
                self.assertEqual(page.evaluate("poolLayer().toDataURL()"), blank)
                self.assertEqual(page.evaluate("bloodLayer().toDataURL()"), blood)
                page.once("dialog", lambda dialog: dialog.accept())
                page.locator("#reset-button").click()
                self.assertEqual(page.evaluate("poolLayer().toDataURL()"), blank)
                self.assertNotEqual(page.evaluate("bloodLayer().toDataURL()"), blood)
                page.evaluate("""() => {
                  testGraphics.observeDeaths([{x:300, y:200, distance:318, level:2, radius:12}]);
                  testGraphics.advanceAnimations(1.25);
                  Object.assign(testSimulation.state, {gameState:'between', wave:20});
                  advance(1);
                }""")
                self.assertNotEqual(page.evaluate("poolLayer().toDataURL()"), blank)
                page.locator(".move-on-button").click()
                page.locator("#cutscene-skip").click()
                page.locator("#cutscene-next-map").click()
                self.assertEqual(page.evaluate("poolLayer().toDataURL()"), blank)
            finally:
                browser.close()

    def test_fallen_goblins_clear_next_wave_reset_and_map_without_clearing_blood(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
                page.add_init_script(CAPTURE_SIMULATION)
                page.add_init_script("""(() => {
                  const create = document.createElement.bind(document);
                  window.testCanvases = [];
                  document.createElement = (...args) => {
                    const element = create(...args);
                    if (args[0] === 'canvas') testCanvases.push(element);
                    return element;
                  };
                })();""")
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.locator("#cutscene-skip").click()
                page.evaluate("""() => {
                  window.layer = name => testCanvases.filter(c => c.dataset.layer === name).at(-1);
                  window.makeDeath = () => {
                    const sim = testSimulation;
                    const enemy = {distance: 320, hp: 1, maxHp: 1, level: 2, speed: 0, radius: 13};
                    Object.assign(sim.state, {gameState:'playing', wave:1, spawnRemaining:0, enemies:[enemy]});
                    sim.hitEnemy({type:'small', x:200, y:200}, TowerDefenceDefinitions.towers.small,
                      enemy, sim.enemyPosition(enemy), 1);
                    sim.update(1 / 60);
                  };
                }""")
                blank_corpse = page.evaluate("layer('corpses').toDataURL()")
                blank_blood = page.evaluate("layer('blood').toDataURL()")
                page.evaluate("makeDeath()")
                page.wait_for_function("blank => layer('corpses').toDataURL() !== blank", arg=blank_corpse)
                page.wait_for_function("blank => layer('blood').toDataURL() !== blank", arg=blank_blood)
                corpse = page.evaluate("layer('corpses').toDataURL()")
                blood = page.evaluate("layer('blood').toDataURL()")
                page.wait_for_timeout(100)
                self.assertEqual(page.evaluate("layer('corpses').toDataURL()"), corpse)
                page.locator("#wave-button").click()
                self.assertEqual(page.evaluate("layer('corpses').toDataURL()"), blank_corpse)
                self.assertEqual(page.evaluate("layer('blood').toDataURL()"), blood)
                page.evaluate("makeDeath()")
                page.wait_for_function("blank => layer('corpses').toDataURL() !== blank", arg=blank_corpse)
                page.once("dialog", lambda dialog: dialog.accept())
                page.locator("#reset-button").click()
                self.assertEqual(page.evaluate("layer('corpses').toDataURL()"), blank_corpse)
                page.evaluate("makeDeath()")
                page.wait_for_function("blank => layer('corpses').toDataURL() !== blank", arg=blank_corpse)
                page.evaluate("Object.assign(testSimulation.state, {gameState:'between', wave:20})")
                page.wait_for_function("!document.querySelector('#move-on-option').hidden")
                page.locator(".move-on-button").click()
                page.locator("#cutscene-skip").click()
                page.locator("#cutscene-next-map").click()
                self.assertEqual(page.evaluate("layer('corpses').toDataURL()"), blank_corpse)
            finally:
                browser.close()

    def test_blood_marks_survive_waves_and_clear_on_reset_and_new_map(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page(viewport={"width": 1440, "height": 900})
                page.add_init_script(CAPTURE_SIMULATION)
                page.add_init_script("""(() => {
                  const create = document.createElement.bind(document);
                  window.testCanvases = [];
                  document.createElement = (...args) => {
                    const element = create(...args);
                    if (args[0] === 'canvas') testCanvases.push(element);
                    return element;
                  };
                  let Graphics;
                  Object.defineProperty(window, 'TowerDefenceGraphics', {configurable:true,
                    set(Base) { Graphics = class extends Base {
                      constructor(...args) { super(...args); window.testGraphics = this; }
                    }; }, get() { return Graphics; }});
                })();""")
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.locator("#cutscene-skip").click()
                page.evaluate("""() => {
                  window.bloodLayer = () => testCanvases.filter(c => c.dataset.layer === 'blood').at(-1);
                  window.makeMarks = () => {
                    const sim = testSimulation, enemy = {distance: 80, hp:10, level:1};
                    sim.hitEnemy({type:'small', x:100, y:200}, TowerDefenceDefinitions.towers.small,
                      enemy, sim.enemyPosition(enemy), 1);
                    testGraphics.observeProjectiles(sim.state.projectiles, 0);
                    testGraphics.advanceAnimations(1);
                  };
                  makeMarks();
                }""")
                before = page.evaluate("bloodLayer().toDataURL()")
                page.locator("#wave-button").click()
                self.assertEqual(page.evaluate("bloodLayer().toDataURL()"), before)
                page.once("dialog", lambda dialog: dialog.accept())
                page.locator("#reset-button").click()
                blank = page.evaluate("bloodLayer().toDataURL()")
                self.assertNotEqual(blank, before)
                page.evaluate("makeMarks()")
                self.assertNotEqual(page.evaluate("bloodLayer().toDataURL()"), blank)
                page.evaluate("Object.assign(testSimulation.state, {gameState:'between', wave:20})")
                page.wait_for_function("!document.querySelector('#move-on-option').hidden")
                page.locator(".move-on-button").click()
                page.locator("#cutscene-skip").click()
                page.locator("#cutscene-next-map").click()
                self.assertEqual(page.locator("body").get_attribute("data-map"), "1")
                self.assertEqual(page.evaluate("bloodLayer().toDataURL()"), blank)
            finally:
                browser.close()

    def test_shared_details_preview_and_placed_state(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for width in (1440, 390):
                    with self.subTest(width=width):
                        page = browser.new_page(viewport={"width": width, "height": 900})
                        page.add_init_script(CAPTURE_SIMULATION)
                        page.goto((ROOT / "index.html").as_uri())
                        page.locator("#start-game").click()
                        page.locator("#cutscene-skip").click()
                        page.evaluate("testSimulation.state.coins = 0")
                        for tower_type in ("small", "fast", "tall", "ember", "wide"):
                            page.locator(f'[data-tower="{tower_type}"]').click()
                            definition = page.evaluate("type => TowerDefenceDefinitions.towers[type]", tower_type)
                            self.assertEqual(page.locator("#selected-title").inner_text(), definition["name"])
                            self.assertEqual(page.locator("#selected-mode").text_content(), "Placement preview")
                            self.assertEqual(page.locator("#selected-flavor").text_content(), definition["flavor"])
                            self.assertIn(f'Need {definition["price"]} more coins', page.locator("#selected-instruction").inner_text())
                            self.assertIn(f'Damage {definition["damage"]}', page.locator("#selected-stats").inner_text())
                            self.assertNotIn("Kills", page.locator("#selected-stats").inner_text())
                            self.assertTrue(page.locator("#selected-totals").is_hidden())
                            self.assertEqual(page.locator("#upgrade-options [data-upgrade]").count(), 2)
                            self.assertEqual(page.locator("#upgrade-options [data-upgrade]:disabled").count(), 2)
                            self.assertEqual(page.locator(".upgrade-action").all_text_contents(), ["Preview", "Preview"])
                            self.assertTrue(page.locator(".target-control").is_hidden())
                            self.assertTrue(page.locator("#sell-button").is_hidden())
                        page.evaluate("testSimulation.state.coins = 1000")
                        page.locator('[data-tower="small"]').click()
                        preview_portrait = page.locator("#selected-portrait").evaluate("canvas => canvas.toDataURL()")
                        board = page.locator("#board")
                        box = board.bounding_box()
                        board.click(position={"x": box["width"] * 100 / 900, "y": box["height"] * 200 / 560})
                        self.assertEqual(page.locator("#selected-mode").text_content(), "Placed defence")
                        self.assertIn("Kills 0 · Damage dealt 0", page.locator("#selected-stats").inner_text())
                        totals = page.locator("#selected-totals")
                        self.assertTrue(totals.is_visible())
                        self.assertGreaterEqual(
                            totals.bounding_box()["y"],
                            page.locator("#selected-stats-base").bounding_box()["y"]
                            + page.locator("#selected-stats-base").bounding_box()["height"],
                        )
                        self.assertGreaterEqual(int(totals.evaluate("el => getComputedStyle(el).fontWeight")), 700)
                        self.assertEqual(page.locator('[data-tower="small"]').get_attribute("aria-pressed"), "false")
                        self.assertTrue(page.locator('[data-upgrade="captain"]').is_enabled())
                        page.evaluate("""() => testSimulation.state.towers.push({
                          type:'small', upgrade:'captain', x:120, y:200, spent:75, cooldown:1
                        })""")
                        page.wait_for_function("document.querySelector('#selected-stats').textContent.includes('Speed 1.2')")
                        self.assertIn("Attack speed bonus: +20%", page.locator("#selected-effect").inner_text())
                        page.evaluate("testSimulation.state.coins = 0")
                        page.wait_for_function("document.querySelector('[data-upgrade=\"captain\"]').disabled")
                        self.assertEqual(page.locator('[data-upgrade="captain"] .upgrade-action').text_content(), "Need 45 coins")
                        page.evaluate("testSimulation.state.coins = 1000")
                        page.wait_for_function("!document.querySelector('[data-upgrade=\"captain\"]').disabled")
                        page.locator('[data-upgrade="captain"]').click()
                        self.assertEqual(page.locator("#selected-title").inner_text(), "Trail Captain")
                        self.assertNotEqual(preview_portrait, page.locator("#selected-portrait").evaluate("canvas => canvas.toDataURL()"))
                        self.assert_upgrade_locked(page, "captain")
                        self.assertTrue(page.locator(".target-control").is_visible())
                        self.assertTrue(page.locator("#sell-button").is_visible())
                        page.close()
            finally:
                browser.close()

    def test_selected_tower_displays_its_own_combat_totals(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page(viewport={"width": 1440, "height": 900})
                page.add_init_script(CAPTURE_SIMULATION)
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.locator("#cutscene-skip").click()
                page.evaluate("testSimulation.state.coins = 1000")
                board = page.locator("#board")
                box = board.bounding_box()
                def click_board(x, y):
                    board.click(position={"x": box["width"] * x / 900, "y": box["height"] * y / 560})
                click_board(160, 200)
                page.evaluate("""() => {
                  const sim = testSimulation, tower = sim.state.towers[0];
                  const enemy = {distance: 80, hp: 2, level: 1};
                  sim.hitEnemy(tower, TowerDefenceDefinitions.towers.small, enemy, sim.enemyPosition(enemy), 3);
                }""")
                page.wait_for_function("document.querySelector('#selected-stats').textContent.includes('Kills 1 · Damage dealt 2')")
                page.locator('[data-upgrade="captain"]').click()
                self.assertIn("Kills 1 · Damage dealt 2", page.locator("#selected-stats").inner_text())
                page.locator('[data-tower="fast"]').click()
                self.assertNotIn("Kills", page.locator("#selected-stats").inner_text())
                click_board(120, 200)
                self.assertIn("Kills 0 · Damage dealt 0", page.locator("#selected-stats").inner_text())
                click_board(160, 200)
                self.assertIn("Kills 1 · Damage dealt 2", page.locator("#selected-stats").inner_text())
                page.close()
            finally:
                browser.close()

    def test_exact_minimum_spacing_is_placeable_and_both_towers_remain_selectable(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page(viewport={"width": 1440, "height": 900})
                page.add_init_script(CAPTURE_SIMULATION)
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.locator("#cutscene-skip").click()
                page.evaluate("""() => {
                  const board = document.querySelector('#board');
                  board.style.width = '900px';
                  board.style.height = '560px';
                  window.clickExactBoardPoint = (x, y) => {
                    const rect = board.getBoundingClientRect();
                    board.dispatchEvent(new MouseEvent('click', {bubbles: true,
                      clientX: rect.left + x, clientY: rect.top + y}));
                  };
                }""")
                page.evaluate("clickExactBoardPoint(100, 200)")
                page.locator('[data-tower="small"]').click()
                page.evaluate("clickExactBoardPoint(118, 200)")
                self.assertEqual(page.evaluate("testSimulation.state.towers.map(t => [t.x, t.y])"),
                                 [[100, 200], [118, 200]])
                page.evaluate("clickExactBoardPoint(100, 200)")
                self.assertEqual(page.locator("#selected-title").inner_text(), "Trail Warden")
                page.locator("#sell-button").click()
                self.assertEqual(page.evaluate("testSimulation.state.towers.map(t => [t.x, t.y])"), [[118, 200]])
                page.evaluate("clickExactBoardPoint(118, 200)")
                self.assertEqual(page.locator("#selected-title").inner_text(), "Trail Warden")
            finally:
                browser.close()

    def test_hover_highlights_towers_without_selecting_and_clears_after_leave_sell_reset(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for width in (1440, 390):
                    with self.subTest(width=width):
                        page = browser.new_page(viewport={"width":width, "height":900}, reduced_motion="reduce")
                        page.add_init_script(CAPTURE_SIMULATION)
                        page.add_init_script("""(() => {
                          let Graphics;
                          Object.defineProperty(window, 'TowerDefenceGraphics', {configurable:true,
                            set(Base) { Graphics = class extends Base {
                              constructor(...args) {
                                super(...args);
                                const render = this.render;
                                this.render = scene => { window.lastScene = scene; render(scene); };
                              }
                            }; }, get() { return Graphics; }});
                        })();""")
                        page.goto((ROOT / "index.html").as_uri())
                        page.locator("#start-game").click()
                        page.locator("#cutscene-skip").click()
                        page.evaluate("testSimulation.state.coins = 1000")
                        board = page.locator("#board")
                        box = board.bounding_box()
                        point = {"x":box["width"] * 160 / 900, "y":box["height"] * 200 / 560}
                        board.click(position=point)
                        page.locator('[data-tower="fast"]').click()
                        title = page.locator("#selected-title").inner_text()
                        board.hover(position=point)
                        page.wait_for_function("lastScene.hoveredTower === testSimulation.state.towers[0]")
                        self.assertEqual(page.locator("#selected-title").inner_text(), title)
                        self.assertEqual(page.locator("#selected-mode").text_content(), "Placement preview")
                        self.assertIsNone(page.evaluate("lastScene.selectedTower"))
                        self.assertIsNone(page.evaluate("lastScene.placementPreview"))
                        self.assertEqual(board.evaluate("el => el.style.cursor"), "pointer")
                        page.mouse.move(1, 1)
                        page.wait_for_function("!lastScene.hoveredTower")
                        board.click(position=point)
                        page.wait_for_function("lastScene.selectedTower === testSimulation.state.towers[0]")
                        board.hover(position=point)
                        page.evaluate("document.querySelector('#sell-button').click()")
                        page.wait_for_function("!lastScene.hoveredTower")
                        self.assertEqual(page.evaluate("testSimulation.state.towers.length"), 0)
                        page.locator('[data-tower="small"]').click()
                        board.click(position=point)
                        board.hover(position=point)
                        page.once("dialog", lambda dialog: dialog.accept())
                        page.evaluate("document.querySelector('#reset-button').click()")
                        page.wait_for_function("!lastScene.hoveredTower")
                        self.assertEqual(page.evaluate("testSimulation.state.towers.length"), 0)
                        page.close()
            finally:
                browser.close()

    def test_hover_and_keyboard_focus_feedback_respect_disabled_and_pressed_upgrades(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page(viewport={"width":1440, "height":900}, reduced_motion="reduce")
                page.add_init_script(CAPTURE_SIMULATION)
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.locator("#cutscene-skip").click()
                sound = page.locator("#sound-toggle")
                sound.hover()
                self.assertIn("brightness", sound.evaluate("el => getComputedStyle(el).filter"))
                page.keyboard.press("Tab")
                sound.focus()
                self.assertTrue(sound.evaluate("el => el.matches(':focus-visible')"))
                self.assertNotEqual(sound.evaluate("el => getComputedStyle(el).outlineStyle"), "none")
                page.evaluate("testSimulation.state.coins = 1000")
                page.locator('[data-tower="small"]').click()
                board = page.locator("#board")
                box = board.bounding_box()
                board.click(position={"x":box["width"] * 160 / 900, "y":box["height"] * 200 / 560})
                upgrade = page.locator('[data-upgrade="captain"]')
                upgrade.hover()
                self.assertIn("brightness", upgrade.evaluate("el => getComputedStyle(el).filter"))
                upgrade.click()
                self.assertTrue(upgrade.is_disabled())
                self.assertEqual(upgrade.get_attribute("aria-pressed"), "true")
                page.mouse.move(1, 1)
                before = upgrade.evaluate("el => [getComputedStyle(el).filter, getComputedStyle(el).backgroundImage]")
                upgrade.hover()
                after = upgrade.evaluate("el => [getComputedStyle(el).filter, getComputedStyle(el).backgroundImage]")
                self.assertEqual(after, before)
            finally:
                browser.close()

    def test_free_placement_tracks_pointer_and_selects_nearest_on_mouse_and_touch(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for width, touch in ((1440, False), (390, True)):
                    with self.subTest(width=width, touch=touch):
                        page = browser.new_page(viewport={"width": width, "height": 900}, has_touch=touch)
                        page.add_init_script(CAPTURE_SIMULATION)
                        page.add_init_script("""(() => {
                          let Graphics;
                          Object.defineProperty(window, 'TowerDefenceGraphics', {
                            configurable: true,
                            set(Base) { Graphics = class extends Base {
                              constructor(...args) {
                                super(...args);
                                const render = this.render;
                                this.render = scene => { window.testPreview = scene.placementPreview; render(scene); };
                              }
                            }; },
                            get() { return Graphics; },
                          });
                          window.addEventListener('click', event => {
                            if (event.target.id !== 'board') return;
                            const rect = event.target.getBoundingClientRect();
                            window.lastBoardClick = [(event.clientX - rect.left) * 900 / rect.width,
                                                     (event.clientY - rect.top) * 560 / rect.height];
                          }, true);
                        })();""")
                        page.goto((ROOT / "index.html").as_uri())
                        page.locator("#start-game").click()
                        page.locator("#cutscene-skip").click()
                        page.evaluate("window.testSimulation.state.coins = 1000")
                        board = page.locator("#board")
                        box = board.bounding_box()

                        def point(x, y):
                            return (box["x"] + box["width"] * x / 900,
                                    box["y"] + box["height"] * y / 560)

                        def click(x, y):
                            coords = point(x, y)
                            if touch:
                                page.touchscreen.tap(*coords)
                            else:
                                page.mouse.click(*coords)

                        if not touch:
                            page.mouse.move(*point(121.5, 200.5))
                            page.wait_for_function("window.testPreview?.valid === true")
                            preview = page.evaluate("window.testPreview")
                            self.assertAlmostEqual(preview["x"], 121.5, delta=2)
                            self.assertAlmostEqual(preview["y"], 200.5, delta=2)
                            self.assertNotEqual(preview["x"] % 40, 0)
                        click(121.5, 200.5)
                        first = page.evaluate("window.testSimulation.state.towers[0]")
                        self.assertEqual(page.locator('[data-tower="small"]').get_attribute("aria-pressed"), "false")
                        actual_click = page.evaluate("window.lastBoardClick")
                        self.assertAlmostEqual(first["x"], actual_click[0])
                        self.assertAlmostEqual(first["y"], actual_click[1])
                        page.locator('[data-tower="fast"]').click()
                        click(121.5, 80)
                        self.assertEqual(page.locator('[data-tower="fast"]').get_attribute("aria-pressed"), "true")
                        self.assertEqual(page.evaluate("window.testSimulation.state.towers.length"), 1)
                        click(142.5, 200.5)
                        self.assertEqual(page.evaluate("window.testSimulation.state.towers.length"), 2)
                        self.assertEqual(page.locator('[data-tower="fast"]').get_attribute("aria-pressed"), "false")
                        second = page.evaluate("window.testSimulation.state.towers[1]")
                        actual_click = page.evaluate("window.lastBoardClick")
                        self.assertAlmostEqual(second["x"], actual_click[0])
                        self.assertAlmostEqual(second["y"], actual_click[1])
                        click(139.5, 200.5)
                        self.assertEqual(page.locator("#selected-title").inner_text(), "Gearshot")
                        self.assertEqual(page.evaluate("window.testSimulation.state.towers.length"), 2)
                        click(240, 200)
                        self.assertTrue(page.locator("#selected-panel").is_hidden())
                        self.assertTrue(page.locator("#selected-empty").is_visible())
                        self.assertEqual(page.evaluate("window.testSimulation.state.towers.length"), 2)
                        click(121.5, 200.5)
                        self.assertEqual(page.locator("#selected-title").inner_text(), "Trail Warden")
                        page.close()
            finally:
                browser.close()

    def assert_upgrade_locked(self, page, branch):
        chosen = page.locator(f'[data-upgrade="{branch}"]')
        self.assertTrue(page.locator("#upgrade-options").is_visible())
        self.assertEqual(chosen.get_attribute("aria-pressed"), "true")
        self.assertTrue(chosen.is_disabled())
        self.assertEqual(chosen.locator(".upgrade-action").text_content(), "Selected")
        self.assertTrue(page.locator('[data-upgrade][aria-pressed="false"]').first.is_disabled())

    def test_upgraded_branch_stays_selected_when_switching_towers(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for width in (1440, 390):
                    with self.subTest(width=width):
                        page = browser.new_page(viewport={"width": width, "height": 900})
                        page.add_init_script(CAPTURE_SIMULATION)
                        page.goto((ROOT / "index.html").as_uri())
                        page.locator("#start-game").click()
                        page.locator("#cutscene-skip").click()
                        page.evaluate("window.testSimulation.state.coins = 1000")
                        board = page.locator("#board")
                        box = board.bounding_box()
                        point = lambda x, y: {"x": box["width"] * x / 900, "y": box["height"] * y / 560}
                        board.click(position=point(160, 200))
                        self.assertEqual(page.locator('[data-upgrade="captain"] .upgrade-action').text_content(), "Upgrade")
                        page.locator('[data-upgrade="captain"]').click()
                        self.assert_upgrade_locked(page, "captain")
                        after_upgrade = page.evaluate("window.testSimulation.state.coins")
                        page.locator('[data-tower="small"]').click()
                        other = page.evaluate("""() => {
                          const sim = window.testSimulation;
                          for (let y = 40; y < 520; y += 16) {
                            for (let x = 40; x < 860; x += 16) {
                              if (!sim.placementError(x, y, 'small')) return {x, y};
                            }
                          }
                        }""")
                        board.click(position=point(other["x"], other["y"]))
                        self.assertEqual(page.locator('[data-upgrade="captain"]').get_attribute("aria-pressed"), "false")
                        self.assertTrue(page.locator('[data-upgrade="captain"]').is_enabled())
                        board.click(position=point(160, 200))
                        self.assert_upgrade_locked(page, "captain")
                        page.evaluate("document.querySelector('[data-upgrade=\"trapper\"]').click()")
                        self.assertEqual(page.evaluate("window.testSimulation.state.coins"), after_upgrade - 30)
                        self.assertEqual(page.evaluate("window.testSimulation.state.towers[0].upgrade"), "captain")
                        page.close()
            finally:
                browser.close()

    def test_grassland_warden_places_and_fires_on_desktop_and_mobile(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for width, upgrade in ((1440, "captain"), (390, "trapper")):
                    with self.subTest(width=width, upgrade=upgrade):
                        page = browser.new_page(viewport={"width": width, "height": 900})
                        page.add_init_script(CAPTURE_SIMULATION)
                        page.goto((ROOT / "index.html").as_uri())
                        page.locator("#start-game").click()
                        page.locator("#cutscene-skip").click()
                        board = page.locator("#board")
                        box = board.bounding_box()
                        board.click(position={"x": box["width"] * 160 / 900,
                                              "y": box["height"] * 200 / 560})
                        self.assertEqual(page.locator("#selected-title").inner_text(), "Trail Warden")
                        self.assertEqual(page.locator("#coins").inner_text(), "70")
                        page.locator(f'[data-upgrade="{upgrade}"]').click()
                        self.assertEqual(page.locator("#selected-title").inner_text(),
                                         "Trail Captain" if upgrade == "captain" else "Trail Trapper")
                        self.assertEqual(page.locator("#coins").inner_text(), "25")
                        page.locator('[data-speed="5"]').click()
                        page.locator("#wave-button").click()
                        page.wait_for_function("""window.testSimulation.state.enemies.some(
                          enemy => enemy.hp < enemy.maxHp)""", timeout=15000)
                        self.assertEqual(page.locator("#wave").inner_text(), "1")
                        self.assertEqual(page.evaluate("window.testSimulation.state.towers.length"), 1)
                        self.assertEqual(page.evaluate("document.documentElement.scrollWidth"), width)
                        page.close()
            finally:
                browser.close()

    def test_tower_list_is_stably_sorted_by_price(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for width in (1440, 390):
                    with self.subTest(width=width):
                        page = browser.new_page(viewport={"width": width, "height": 900})
                        page.add_init_script("""(() => {
                          let definitions;
                          Object.defineProperty(window, "TowerDefenceDefinitions", {
                            configurable: true,
                            set(value) {
                              const {wide, ember, fast, small, tall} = value.towers;
                              wide.price = fast.price = 40;
                              ember.price = tall.price = 50;
                              small.price = 200;
                              value.towers = {wide, ember, fast, small, tall};
                              definitions = value;
                            },
                            get() { return definitions; },
                          });
                        })();""")
                        page.goto((ROOT / "index.html").as_uri())
                        page.locator("#start-game").click()
                        page.wait_for_function("document.body.dataset.map !== '0' || document.querySelector('#cutscene').open")
                        page.evaluate("document.querySelector('#cutscene-skip').click()")
                        self.assertEqual(page.locator(".tower-card").evaluate_all(
                            "cards => cards.map(card => card.dataset.tower)"),
                            ["wide", "fast", "ember", "tall", "small"])
                        portraits = page.locator("canvas.tower-icon").evaluate_all("""icons => icons.map(icon => {
                          const data = icon.getContext('2d').getImageData(0, 0, icon.width, icon.height).data;
                          return data.some((value, index) => index % 4 === 3 && value > 0);
                        })""")
                        self.assertEqual(portraits, [True] * 5)
                        page.locator('[data-tower="fast"]').click()
                        board = page.locator("#board")
                        box = board.bounding_box()
                        board.click(position={"x": box["width"] * 160 / 900, "y": box["height"] * 200 / 560})
                        self.assertEqual(page.locator("#selected-title").inner_text(), "Gearshot")
                        self.assertEqual(page.locator("#coins").inner_text(), "60")
                        self.assertEqual(page.evaluate("document.documentElement.scrollWidth"),
                                         page.evaluate("document.documentElement.clientWidth"))
                        page.close()
            finally:
                browser.close()

    def test_ember_brewer_lifecycle_desktop_and_mobile(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for width, branch in [(1440, "forgefire"), (390, "wildfire")]:
                    with self.subTest(width=width, branch=branch):
                        page = browser.new_page(viewport={"width": width, "height": 900})
                        page.add_init_script("""(() => {
                          let Simulation, Graphics;
                          Object.defineProperty(window, "TowerDefenceSimulation", {
                            configurable: true,
                            set(Base) { Simulation = class extends Base {
                              constructor(...args) { super(...args); window.testSimulation = this; }
                            }; }, get() { return Simulation; },
                          });
                          Object.defineProperty(window, "TowerDefenceGraphics", {
                            configurable: true,
                            set(Base) { Graphics = class extends Base {
                              constructor(...args) {
                                super(...args);
                                const render = this.render;
                                this.render = state => { window.lastScene = state; render(state); };
                              }
                            }; }, get() { return Graphics; },
                          });
                        })();""")
                        page.goto((ROOT / "index.html").as_uri())
                        page.locator("#start-game").click()
                        page.wait_for_function("document.body.dataset.map !== '0' || document.querySelector('#cutscene').open")
                        page.evaluate("document.querySelector('#cutscene-skip').click()")
                        self.assertEqual(page.locator(".tower-card").count(), 5)
                        page.evaluate("window.testSimulation.state.coins = 110")
                        page.locator('[data-tower="ember"]').click()
                        board = page.locator("#board")
                        box = board.bounding_box()
                        point = {"x": box["width"] * 160 / 900, "y": box["height"] * 200 / 560}
                        board.hover(position=point)
                        page.wait_for_function("() => window.lastScene.placementPreview?.towerType === 'ember'")
                        self.assertTrue(page.evaluate("window.lastScene.placementPreview.valid"))
                        board.click(position=point)
                        self.assertEqual(page.locator("#selected-title").inner_text(), "Ember Brewer")
                        self.assertIn("Speed 1 · Range 129", page.locator("#selected-stats").inner_text())
                        self.assertIn("burn", page.locator("#selected-effect").inner_text())
                        self.assertEqual(page.locator("#sell-button").inner_text(), "Sell for 82 coins")
                        self.assertTrue(page.locator(f'[data-upgrade="{branch}"]').is_disabled())
                        page.locator('[data-priority="last"]').click()
                        page.evaluate("window.testSimulation.state.coins = 165")
                        page.wait_for_function("branch => !document.querySelector(`[data-upgrade=\"${branch}\"]`).disabled",
                                               arg=branch)
                        page.locator(f'[data-upgrade="{branch}"]').click()
                        self.assertEqual(page.locator("#selected-title").inner_text(),
                                         "Forgefire Brewer" if branch == "forgefire" else "Wildfire Brewer")
                        self.assertEqual(page.locator('[data-priority="last"]').get_attribute("aria-pressed"), "true")
                        self.assertEqual(page.locator("#sell-button").inner_text(), "Sell for 206 coins")
                        self.assert_upgrade_locked(page, branch)
                        page.locator("#sell-button").click()
                        self.assertEqual(page.locator("#coins").inner_text(), "206")
                        self.assertEqual(page.evaluate("document.documentElement.scrollWidth"),
                                         page.evaluate("document.documentElement.clientWidth"))
                        page.locator('[data-tower="ember"]').click()
                        board.click(position=point)
                        page.evaluate("window.testSimulation.state.gameState = 'over'")
                        page.wait_for_function("() => document.querySelector('#sell-button').disabled")
                        self.assertTrue(page.locator('[data-priority="first"]').is_disabled())
                        page.locator("#cutscene-skip").click()
                        page.once("dialog", lambda dialog: dialog.accept())
                        page.locator("#reset-button").click()
                        self.assertEqual(page.locator("#coins").inner_text(), "100")
                        self.assertEqual(page.locator("#selected-mode").text_content(), "Placement preview")
                        self.assertEqual(page.evaluate("window.testSimulation.state.towers.length"), 0)
                        page.close()
            finally:
                browser.close()

    def test_twin_furnace_upgrades_on_desktop_and_mobile(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for width, branch in [(1440, "fourfold"), (390, "explosive")]:
                    with self.subTest(width=width, branch=branch):
                        price = 165 if branch == "fourfold" else 203
                        refund = (120 + price) * 3 // 4
                        page = browser.new_page(viewport={"width": width, "height": 900})
                        page.add_init_script(CAPTURE_SIMULATION)
                        page.goto((ROOT / "index.html").as_uri())
                        page.locator("#start-game").click()
                        page.wait_for_function("document.body.dataset.map !== '0' || document.querySelector('#cutscene').open")
                        page.evaluate("document.querySelector('#cutscene-skip').click()")
                        page.evaluate("window.testSimulation.state.coins = 200")
                        page.locator('[data-tower="wide"]').click()
                        board = page.locator("#board")
                        box = board.bounding_box()
                        board.click(position={"x": box["width"] * 160 / 900, "y": box["height"] * 200 / 560})
                        self.assertEqual(page.locator('[data-upgrade]').count(), 2)
                        self.assertIn(f"{price} coins", page.locator(f'[data-upgrade="{branch}"]').inner_text())
                        self.assertIn("50 board units", page.locator('[data-upgrade="explosive"]').inner_text())
                        self.assertTrue(page.locator(f'[data-upgrade="{branch}"]').is_disabled())
                        page.evaluate("price => window.testSimulation.state.coins = price", price)
                        page.wait_for_function(
                            "branch => !document.querySelector(`[data-upgrade=\"${branch}\"]`).disabled",
                            arg=branch,
                        )
                        page.locator('[data-priority="last"]').click()
                        page.locator(f'[data-upgrade="{branch}"]').click()
                        self.assertEqual(page.locator("#selected-title").inner_text(),
                                         "Fourfold Forge" if branch == "fourfold" else "Explosive Furnace")
                        self.assertEqual(page.locator('[data-priority="last"]').get_attribute("aria-pressed"), "true")
                        self.assertIn("Targets 4" if branch == "fourfold" else "Targets 2",
                                      page.locator("#selected-stats").inner_text())
                        self.assertIn("Speed 2", page.locator("#selected-stats").inner_text())
                        self.assert_upgrade_locked(page, branch)
                        self.assertEqual(page.locator("#sell-button").inner_text(), f"Sell for {refund} coins")
                        page.locator("#sell-button").click()
                        self.assertEqual(page.locator("#coins").inner_text(), str(refund))
                        self.assertEqual(page.evaluate("document.documentElement.scrollWidth"),
                                         page.evaluate("document.documentElement.clientWidth"))
                        page.close()
            finally:
                browser.close()

    def test_anvil_upgrades_on_desktop_and_mobile(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for width, branch in [(1440, "crusher"), (390, "shockwave")]:
                    with self.subTest(width=width, branch=branch):
                        price = 110 if branch == "crusher" else 135
                        refund = (90 + price) * 3 // 4
                        page = browser.new_page(viewport={"width": width, "height": 900})
                        page.add_init_script(CAPTURE_SIMULATION)
                        page.goto((ROOT / "index.html").as_uri())
                        page.locator("#start-game").click()
                        page.wait_for_function("document.body.dataset.map !== '0' || document.querySelector('#cutscene').open")
                        page.evaluate("document.querySelector('#cutscene-skip').click()")
                        page.locator('[data-tower="tall"]').click()
                        board = page.locator("#board")
                        box = board.bounding_box()
                        board.click(position={"x": box["width"] * 160 / 900, "y": box["height"] * 200 / 560})
                        self.assertEqual(page.locator('[data-upgrade]').count(), 2)
                        self.assertIn(f"{price} coins", page.locator(f'[data-upgrade="{branch}"]').inner_text())
                        self.assertIn("50 board units", page.locator('[data-upgrade="shockwave"]').inner_text())
                        self.assertTrue(page.locator(f'[data-upgrade="{branch}"]').is_disabled())
                        page.evaluate("price => window.testSimulation.state.coins = price", price)
                        page.wait_for_function(
                            "branch => !document.querySelector(`[data-upgrade=\"${branch}\"]`).disabled",
                            arg=branch,
                        )
                        page.locator('[data-priority="last"]').click()
                        page.locator(f'[data-upgrade="{branch}"]').click()
                        self.assertEqual(page.locator("#selected-title").inner_text(),
                                         "Anvil Crusher" if branch == "crusher" else "Anvil Shockwave")
                        self.assertEqual(page.locator('[data-priority="last"]').get_attribute("aria-pressed"), "true")
                        self.assertIn("Damage 6" if branch == "crusher" else "Damage 3",
                                      page.locator("#selected-stats").inner_text())
                        self.assertIn("6 damage" if branch == "crusher" else "50 board units",
                                      page.locator("#selected-effect").inner_text())
                        self.assert_upgrade_locked(page, branch)
                        self.assertEqual(page.locator("#sell-button").inner_text(), f"Sell for {refund} coins")
                        page.locator("#sell-button").click()
                        self.assertEqual(page.locator("#coins").inner_text(), str(refund))
                        self.assertEqual(page.evaluate("document.documentElement.scrollWidth"),
                                         page.evaluate("document.documentElement.clientWidth"))
                        page.close()
            finally:
                browser.close()

    def test_gearshot_upgrades_on_desktop_and_mobile(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for width, branch in [(1440, "overclock"), (390, "ricochet")]:
                    with self.subTest(width=width, branch=branch):
                        price = 90 if branch == "overclock" else 95
                        refund = (75 + price) * 3 // 4
                        page = browser.new_page(viewport={"width": width, "height": 900})
                        page.add_init_script(CAPTURE_SIMULATION)
                        page.goto((ROOT / "index.html").as_uri())
                        page.locator("#start-game").click()
                        page.wait_for_function("document.body.dataset.map !== '0' || document.querySelector('#cutscene').open")
                        page.evaluate("document.querySelector('#cutscene-skip').click()")
                        page.locator('[data-tower="fast"]').click()
                        board = page.locator("#board")
                        box = board.bounding_box()
                        board.click(position={"x": box["width"] * 160 / 900, "y": box["height"] * 200 / 560})
                        self.assertEqual(page.locator('[data-upgrade]').count(), 2)
                        self.assertIn(f"{price} coins", page.locator(f'[data-upgrade="{branch}"]').inner_text())
                        self.assertTrue(page.locator(f'[data-upgrade="{branch}"]').is_disabled())
                        page.evaluate("price => window.testSimulation.state.coins = price", price)
                        page.locator(f'[data-upgrade="{branch}"]').wait_for(state="visible")
                        page.wait_for_function(
                            "branch => !document.querySelector(`[data-upgrade=\"${branch}\"]`).disabled",
                            arg=branch,
                        )
                        page.locator('[data-priority="last"]').click()
                        page.locator(f'[data-upgrade="{branch}"]').click()
                        self.assertEqual(page.locator("#selected-title").inner_text(),
                                         "Gearshot Overclock" if branch == "overclock" else "Gearshot Ricochet")
                        self.assertEqual(page.locator('[data-priority="last"]').get_attribute("aria-pressed"), "true")
                        self.assert_upgrade_locked(page, branch)
                        self.assertIn("Speed 4.5" if branch == "overclock" else "Targets 2",
                                      page.locator("#selected-stats").inner_text())
                        if branch == "overclock":
                            self.assertIn("+50%", page.locator("#selected-effect").inner_text())
                            page.evaluate("""() => window.testSimulation.state.towers.push({
                              type: "small", x: 120, y: 200, upgrade: "captain", cooldown: 0, spent: 75,
                            })""")
                            page.wait_for_function(
                                "() => document.querySelector('#selected-effect').textContent.includes('+70%')"
                            )
                            self.assertIn("Speed 5.1", page.locator("#selected-stats").inner_text())
                        self.assertEqual(page.locator("#sell-button").inner_text(), f"Sell for {refund} coins")
                        page.locator("#sell-button").click()
                        self.assertEqual(page.locator("#coins").inner_text(), str(refund))
                        self.assertEqual(page.evaluate("document.documentElement.scrollWidth"),
                                         page.evaluate("document.documentElement.clientWidth"))
                        page.close()
            finally:
                browser.close()

    def test_upgraded_gearshot_fires_on_desktop_and_mobile(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for width, branch in ((1440, "overclock"), (390, "ricochet")):
                    with self.subTest(width=width, branch=branch):
                        page = browser.new_page(viewport={"width": width, "height": 900})
                        page.add_init_script(CAPTURE_SIMULATION)
                        errors = []
                        page.on("pageerror", lambda error: errors.append(str(error)))
                        page.goto((ROOT / "index.html").as_uri())
                        page.locator("#start-game").click()
                        page.locator("#cutscene-skip").click()
                        page.locator('[data-tower="fast"]').click()
                        board = page.locator("#board")
                        box = board.bounding_box()
                        board.click(position={"x": box["width"] * 160 / 900,
                                              "y": box["height"] * 200 / 560})
                        page.evaluate("window.testSimulation.state.coins = 113")
                        page.wait_for_function(
                            "branch => !document.querySelector(`[data-upgrade=\"${branch}\"]`).disabled",
                            arg=branch)
                        page.locator(f'[data-upgrade="{branch}"]').click()
                        page.locator('[data-speed="5"]').click()
                        page.locator("#wave-button").click()
                        page.wait_for_function("""window.testSimulation.state.enemies.some(
                          enemy => enemy.hp < enemy.maxHp)""", timeout=15000)
                        self.assertEqual(page.evaluate("window.testSimulation.state.towers[0].upgrade"), branch)
                        self.assertEqual(errors, [])
                        page.close()
            finally:
                browser.close()

    def test_tower_specific_upgrade_definitions_drive_controls(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page()
                page.add_init_script("""(() => {
                  let definitions;
                  Object.defineProperty(window, "TowerDefenceDefinitions", {
                    configurable: true,
                    set(value) {
                      value.towerUpgrades.fast = {rivet: {
                        name: "Test Gearshot", price: 15, description: "Test-only upgrade.",
                      }};
                      definitions = value;
                    },
                    get() { return definitions; },
                  });
                })();""")
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.wait_for_function("document.body.dataset.map !== '0' || document.querySelector('#cutscene').open")
                page.evaluate("document.querySelector('#cutscene-skip').click()")
                page.locator('[data-tower="fast"]').click()
                board = page.locator("#board")
                box = board.bounding_box()
                board.click(position={"x": box["width"] * 160 / 900, "y": box["height"] * 200 / 560})
                self.assertEqual(page.locator('[data-upgrade]').count(), 1)
                self.assertEqual(page.locator('[data-upgrade="rivet"] strong').inner_text(), "Test Gearshot · 15 coins")
                page.locator('[data-priority="last"]').click()
                page.locator('[data-upgrade="rivet"]').click()
                self.assertEqual(page.locator("#selected-title").inner_text(), "Test Gearshot")
                self.assertEqual(page.locator('[data-priority="last"]').get_attribute("aria-pressed"), "true")
                self.assertEqual(page.locator("#sell-button").inner_text(), "Sell for 67 coins")
                page.locator("#sell-button").click()
                page.locator('[data-tower="small"]').click()
                board.click(position={"x": box["width"] * 160 / 900, "y": box["height"] * 200 / 560})
                self.assertEqual(page.locator('[data-upgrade]').count(), 2)
                self.assertEqual(page.locator('[data-upgrade="rivet"]').count(), 0)
                self.assertTrue(page.locator('[data-upgrade="captain"]').is_enabled())
            finally:
                browser.close()

    def test_target_priority_controls_are_per_tower_and_survive_upgrade(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for width in (1440, 390):
                    with self.subTest(width=width):
                        page = browser.new_page(viewport={"width": width, "height": 900})
                        page.add_init_script(CAPTURE_SIMULATION)
                        page.goto((ROOT / "index.html").as_uri())
                        page.locator("#start-game").click()
                        page.wait_for_function("document.body.dataset.map !== '0' || document.querySelector('#cutscene').open")
                        page.evaluate("document.querySelector('#cutscene-skip').click()")
                        page.evaluate("window.testSimulation.state.coins = 1000")
                        board = page.locator("#board")
                        def click_board(x, y):
                            box = board.bounding_box()
                            board.click(position={"x": box["width"] * x / 900, "y": box["height"] * y / 560})
                        first = page.locator('[data-priority="first"]')
                        last = page.locator('[data-priority="last"]')
                        click_board(160, 200)
                        self.assertEqual(first.get_attribute("aria-pressed"), "true")
                        last.click()
                        page.locator('[data-upgrade="trapper"]').click()
                        self.assertEqual(last.get_attribute("aria-pressed"), "true")
                        page.locator('[data-tower="fast"]').click()
                        click_board(320, 160)
                        self.assertEqual(first.get_attribute("aria-pressed"), "true")
                        last.click()
                        click_board(160, 200)
                        self.assertEqual(last.get_attribute("aria-pressed"), "true")
                        first.click()
                        click_board(320, 160)
                        self.assertEqual(last.get_attribute("aria-pressed"), "true")
                        self.assertEqual(
                            page.evaluate("window.testSimulation.state.towers.map(t => t.targetPriority)"),
                            ["first", "last"],
                        )
                        self.assertEqual(page.evaluate("document.documentElement.scrollWidth"),
                                         page.evaluate("document.documentElement.clientWidth"))
                        page.close()
            finally:
                browser.close()

    def test_upgrades_are_exclusive_and_refunds_include_upgrade(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for width, branch in [(1440, "captain"), (390, "trapper")]:
                    with self.subTest(width=width, branch=branch):
                        page = browser.new_page(viewport={"width": width, "height": 900})
                        page.goto((ROOT / "index.html").as_uri())
                        page.locator("#start-game").click()
                        page.wait_for_function("document.body.dataset.map !== '0' || document.querySelector('#cutscene').open")
                        page.evaluate("document.querySelector('#cutscene-skip').click()")
                        board = page.locator("#board")
                        def click_board(x, y):
                            box = board.bounding_box()
                            board.click(position={"x": box["width"] * x / 900, "y": box["height"] * y / 560})
                        click_board(160, 200)
                        page.locator('[data-tower="small"]').click()
                        click_board(320, 160)
                        click_board(160, 200)
                        self.assertTrue(page.locator('[data-upgrade="captain"]').is_disabled())
                        self.assertTrue(page.locator('[data-upgrade="trapper"]').is_disabled())
                        self.assertIn("20% attack speed", page.locator('[data-upgrade="captain"]').inner_text())
                        self.assertIn("50% for 3 game seconds", page.locator('[data-upgrade="trapper"]').inner_text())
                        click_board(320, 160)
                        page.locator("#sell-button").click()
                        click_board(160, 200)
                        page.locator(f'[data-upgrade="{branch}"]').click()
                        self.assertEqual(page.locator("#selected-title").inner_text(),
                                         "Trail Captain" if branch == "captain" else "Trail Trapper")
                        self.assertIn("20% attack speed" if branch == "captain" else "50% for 3 game seconds",
                                      page.locator("#selected-effect").inner_text())
                        self.assert_upgrade_locked(page, branch)
                        self.assertEqual(page.locator("#sell-button").inner_text(), "Sell for 56 coins")
                        self.assertEqual(page.locator("#coins").inner_text(), "17")
                        page.locator("#sell-button").click()
                        self.assertEqual(page.locator("#coins").inner_text(), "73")
                        self.assertEqual(page.evaluate("document.documentElement.scrollWidth"),
                                         page.evaluate("document.documentElement.clientWidth"))
                        page.close()
            finally:
                browser.close()

    def test_select_sell_and_keep_building_on_desktop_and_mobile(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for width, height in [(1440, 900), (390, 844)]:
                    with self.subTest(width=width):
                        page = browser.new_page(viewport={"width": width, "height": height})
                        page.add_init_script("""(() => {
                          let Simulation;
                          Object.defineProperty(window, "TowerDefenceSimulation", {
                            configurable: true,
                            set(Base) {
                              Simulation = class extends Base {
                                constructor(...args) { super(...args); window.testSimulation = this; }
                              };
                            },
                            get() { return Simulation; },
                          });
                          let Graphics;
                          Object.defineProperty(window, "TowerDefenceGraphics", {
                            configurable: true,
                            set(Base) {
                              Graphics = class extends Base {
                                constructor(...args) {
                                  super(...args);
                                  const render = this.render;
                                  this.render = scene => {
                                    window.selectedPosition = scene.selectedTower
                                      ? [scene.selectedTower.x, scene.selectedTower.y] : null;
                                    render(scene);
                                  };
                                }
                              };
                            },
                            get() { return Graphics; },
                          });
                        })();""")
                        page.goto((ROOT / "index.html").as_uri())
                        page.locator("#start-game").click()
                        page.wait_for_function("document.body.dataset.map !== '0' || document.querySelector('#cutscene').open")
                        page.evaluate("document.querySelector('#cutscene-skip').click()")
                        board = page.locator("#board")
                        def click_board(x, y):
                            box = board.bounding_box()
                            board.click(position={"x": box["width"] * x / 900, "y": box["height"] * y / 560})
                        click_board(120, 92)
                        self.assertEqual(page.locator("#selected-mode").text_content(), "Placement preview")
                        self.assertIsNone(page.evaluate("window.selectedPosition"))
                        click_board(160, 200)
                        self.assertEqual(page.locator("#selected-title").inner_text(), "Trail Warden")
                        first_position = page.evaluate("window.selectedPosition")
                        self.assertEqual(first_position, page.evaluate(
                            "window.testSimulation.state.towers.map(t => [t.x, t.y])[0]"))
                        self.assertGreater(page.locator("#selected-panel").bounding_box()["y"],
                                           page.locator(".tower-panel").bounding_box()["y"])
                        self.assertIn("Damage 1", page.locator("#selected-stats").inner_text())
                        self.assertEqual(page.locator("#sell-button").inner_text(), "Sell for 22 coins")
                        page.locator('[data-tower="small"]').click()
                        click_board(320, 160)
                        self.assertTrue(page.locator("#selected-panel").is_visible())
                        second_position = page.evaluate("window.selectedPosition")
                        self.assertEqual(second_position, page.evaluate(
                            "window.testSimulation.state.towers.map(t => [t.x, t.y])[1]"))
                        self.assertEqual(page.locator("#coins").inner_text(), "40")
                        click_board(120, 92)
                        self.assertTrue(page.locator("#selected-panel").is_hidden())
                        self.assertIsNone(page.evaluate("window.selectedPosition"))
                        click_board(320, 160)
                        self.assertEqual(page.evaluate("window.selectedPosition"), second_position)
                        page.locator("#sell-button").click()
                        self.assertTrue(page.locator("#selected-panel").is_hidden())
                        self.assertEqual(page.locator("#coins").inner_text(), "62")
                        self.assertEqual(page.evaluate("window.testSimulation.state.towers.map(t => [t.x, t.y])"),
                                         [first_position])
                        click_board(160, 200)
                        page.once("dialog", lambda dialog: dialog.accept())
                        page.locator("#reset-button").click()
                        self.assertEqual(page.locator("#selected-mode").text_content(), "Placement preview")
                        page.close()
            finally:
                browser.close()

    def test_tower_without_upgrades_shows_sell_option(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page()
                page.add_init_script("""(() => {
                  let definitions;
                  Object.defineProperty(window, "TowerDefenceDefinitions", {
                    configurable: true,
                    set(value) { value.towerUpgrades.wide = {}; definitions = value; },
                    get() { return definitions; },
                  });
                  let Simulation;
                  Object.defineProperty(window, "TowerDefenceSimulation", {
                    configurable: true,
                    set(Base) {
                      Simulation = class extends Base {
                        constructor(...args) { super(...args); window.testSimulation = this; }
                      };
                    },
                    get() { return Simulation; },
                  });
                })();""")
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.wait_for_function("document.body.dataset.map !== '0' || document.querySelector('#cutscene').open")
                page.evaluate("document.querySelector('#cutscene-skip').click()")
                page.evaluate("window.testSimulation.state.coins = 200")
                page.locator('[data-tower="wide"]').click()
                board = page.locator("#board")
                box = board.bounding_box()
                point = {"x": box["width"] * 160 / 900, "y": box["height"] * 200 / 560}
                board.click(position=point)
                board.click(position=point)
                self.assertEqual(page.locator("#selected-title").inner_text(), "Twin-Furnace")
                self.assertTrue(page.locator("#upgrade-options").is_hidden())
                self.assertIn("No upgrades", page.locator("#selected-effect").inner_text())
                self.assertEqual(page.locator("#sell-button").inner_text(), "Sell for 90 coins")
                page.locator("#sell-button").click()
                self.assertEqual(page.locator("#coins").inner_text(), "170")
            finally:
                browser.close()

    def test_board_expands_when_viewport_allows_and_preserves_placement(self):
        sizes = [
            (320, 844, 280), (390, 844, 350), (768, 1024, 440),
            (1024, 768, 630), (1280, 720, 700), (1440, 900, 850),
            (1920, 1080, 1300), (2560, 1440, 1750), (2560, 720, 750),
        ]
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for width, height, minimum_board_width in sizes:
                    with self.subTest(width=width, height=height):
                        page = browser.new_page(viewport={"width": width, "height": height})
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
                        })();""")
                        page.goto((ROOT / "index.html").as_uri())
                        page.locator("#start-game").click()
                        page.wait_for_function("document.body.dataset.map !== '0' || document.querySelector('#cutscene').open")
                        page.evaluate("document.querySelector('#cutscene-skip').click()")
                        board = page.locator("#board")
                        size = board.bounding_box()
                        self.assertGreaterEqual(size["width"], minimum_board_width)
                        if width == 2560 and height == 720:
                            self.assertLess(size["width"], 980)
                        self.assertLessEqual(size["y"] + size["height"], height)
                        self.assertEqual(
                            page.evaluate("document.documentElement.scrollWidth"),
                            page.evaluate("document.documentElement.clientWidth"),
                        )
                        dimensions = board.evaluate("el => [el.width, el.height]")
                        scale = dimensions[0] / 900
                        self.assertGreaterEqual(scale, 1)
                        self.assertLessEqual(scale, 2)
                        self.assertEqual(dimensions[1], 560 * scale)
                        self.assertGreaterEqual(dimensions[0], min(size["width"], 1800))
                        page.locator('[data-tower="small"]').click()
                        board.click(position={
                            "x": size["width"] * 160 / 900,
                            "y": size["height"] * 200 / 560,
                        })
                        tower = page.evaluate("window.testSimulation.state.towers[0]")
                        self.assertEqual(tower["type"], "small")
                        self.assertAlmostEqual(tower["x"], 160, delta=900 / size["width"])
                        self.assertAlmostEqual(tower["y"], 200, delta=560 / size["height"])
                        self.assertEqual(page.locator("#coins").inner_text(), "70")
                        self.assertTrue(page.locator("#wave-button").is_visible())
                        page.close()
            finally:
                browser.close()

    def test_board_and_terrain_resolution_follow_display_and_dpr(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for width, height, dpr in ((1920, 1080, 1), (390, 844, 3)):
                    with self.subTest(width=width, dpr=dpr):
                        page = browser.new_page(viewport={"width": width, "height": height},
                                                device_scale_factor=dpr)
                        page.add_init_script("""(() => {
                          const drawImage = CanvasRenderingContext2D.prototype.drawImage;
                          const gradient = CanvasRenderingContext2D.prototype.createLinearGradient;
                          window.terrainGenerations = 0;
                          CanvasRenderingContext2D.prototype.createLinearGradient = function(...args) {
                            if (!this.canvas.id && args[2] === 900 && args[3] === 560) {
                              window.terrainGenerations++;
                              window.terrainCanvas = this.canvas;
                            }
                            return gradient.apply(this, args);
                          };
                          CanvasRenderingContext2D.prototype.drawImage = function(image, ...args) {
                            if (this.canvas.id === "board" && image === window.terrainCanvas) {
                              window.terrainDraw = {width: image.width, height: image.height,
                                boardWidth: this.canvas.width, boardHeight: this.canvas.height,
                                transform: this.getTransform().a, args};
                            }
                            return drawImage.call(this, image, ...args);
                          };
                        })();""")
                        page.goto((ROOT / "index.html").as_uri())
                        page.locator("#start-game").click()
                        page.wait_for_function("document.body.dataset.map !== '0' || document.querySelector('#cutscene').open")
                        page.evaluate("document.querySelector('#cutscene-skip').click()")
                        page.wait_for_function("() => window.terrainDraw !== undefined")
                        board = page.locator("#board")
                        size = board.bounding_box()
                        data = page.evaluate("window.terrainDraw")
                        self.assertEqual((data["width"], data["height"]),
                                         (data["boardWidth"], data["boardHeight"]))
                        self.assertGreater(data["boardWidth"], 900)
                        self.assertGreaterEqual(data["boardWidth"], min(size["width"] * dpr, 1800))
                        self.assertLessEqual(data["boardWidth"], 1800)
                        self.assertEqual(data["transform"], data["boardWidth"] / 900)
                        self.assertEqual(data["args"], [0, 0, 900, 560])
                        initial = page.evaluate("window.terrainGenerations")
                        page.wait_for_timeout(150)
                        self.assertEqual(page.evaluate("window.terrainGenerations"), initial)
                        page.set_viewport_size({"width": 1920 if width == 390 else 390, "height": 900})
                        page.wait_for_function("old => window.terrainDraw.boardWidth !== old", arg=data["boardWidth"])
                        resized = page.evaluate("window.terrainDraw")
                        self.assertEqual((resized["width"], resized["height"]),
                                         (resized["boardWidth"], resized["boardHeight"]))
                        self.assertLessEqual(resized["boardWidth"], 1800)
                        after_resize = page.evaluate("window.terrainGenerations")
                        self.assertEqual(after_resize, initial + 1)
                        page.wait_for_timeout(150)
                        self.assertEqual(page.evaluate("window.terrainGenerations"), after_resize)
                        board.click(position={"x": board.bounding_box()["width"] * 160 / 900,
                                              "y": board.bounding_box()["height"] * 200 / 560})
                        self.assertEqual(page.locator("#coins").inner_text(), "70")
                        page.close()
            finally:
                browser.close()

    def test_device_pixel_ratio_change_keeps_placed_tower_aligned(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page(viewport={"width": 1440, "height": 900}, device_scale_factor=1)
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.wait_for_function("document.body.dataset.map !== '0' || document.querySelector('#cutscene').open")
                page.evaluate("document.querySelector('#cutscene-skip').click()")
                board = page.locator("#board")
                box = board.bounding_box()
                point = {"x": box["width"] * 160 / 900, "y": box["height"] * 200 / 560}
                board.click(position=point)
                self.assertEqual(page.locator("#selected-title").inner_text(), "Trail Warden")
                original_width = board.evaluate("el => el.width")
                page.evaluate("""() => {
                  Object.defineProperty(window, "devicePixelRatio", {configurable: true, value: 2});
                  window.dispatchEvent(new Event("resize"));
                }""")
                page.wait_for_function("old => document.querySelector('#board').width > old", arg=original_width)
                self.assertEqual(board.evaluate("el => [el.width, el.height]"), [1800, 1120])
                board.click(position=point)
                self.assertEqual(page.locator("#selected-title").inner_text(), "Trail Warden")
                self.assertEqual(page.locator("#coins").inner_text(), "70")
            finally:
                browser.close()

    def test_narrow_layout_and_controls(self):
        errors = []
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page(viewport={"width": 390, "height": 844})
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.wait_for_function("document.body.dataset.map !== '0' || document.querySelector('#cutscene').open")
                page.evaluate("document.querySelector('#cutscene-skip').click()")
                page.locator('[data-tower="fast"]').click()
                self.assertEqual(page.locator('[data-tower="fast"]').get_attribute("aria-pressed"), "true")
                self.assertIn("Gearshot", page.locator("#selection-note").inner_text())
                page.locator('[data-speed="5"]').click()
                self.assertEqual(page.locator('[data-speed="5"]').get_attribute("aria-pressed"), "true")
                page.once("dialog", lambda dialog: dialog.accept())
                page.locator("#reset-button").click()
                self.assertEqual(page.locator('[data-speed="1"]').get_attribute("aria-pressed"), "true")
                self.assertEqual(page.locator('[data-tower="small"]').get_attribute("aria-pressed"), "true")
                self.assertEqual(errors, [])
            finally:
                browser.close()

    def test_tower_cards_and_wave_rules_match_expected_values(self):
        expected = {
            "small": ("Trail Warden", "30", "Damage 1, Targets 1, Speed 1, Range 129"),
            "fast": ("Gearshot", "75", "Damage 1, Targets 1, Speed 3, Range 129"),
            "tall": ("Anvil Spire", "90", "Damage 3, Targets 1, Speed 1.25, Range 159"),
            "wide": ("Twin-Furnace", "120", "Damage 1, Targets 2, Speed 2, Range 137"),
            "ember": ("Ember Brewer", "110", "Damage 1, Targets 1, Speed 1, Range 129"),
        }
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page()
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.wait_for_function("document.body.dataset.map !== '0' || document.querySelector('#cutscene').open")
                page.evaluate("document.querySelector('#cutscene-skip').click()")
                self.assertEqual(page.locator(".tower-card").evaluate_all(
                    "cards => cards.map(card => card.dataset.tower)"),
                    ["small", "fast", "tall", "ember", "wide"])
                for kind, (name, price, label) in expected.items():
                    card = page.locator(f'[data-tower="{kind}"]')
                    self.assertEqual(card.locator(".tower-name").inner_text(), name)
                    self.assertEqual(card.locator(".price-value").inner_text(), price)
                    metrics = card.locator(".tower-metrics")
                    self.assertEqual(metrics.get_attribute("aria-label"), label)
                    self.assertEqual(
                        metrics.locator(".metric-value").all_inner_texts(),
                        [item.split()[-1] for item in label.split(", ")],
                    )
                stats = page.evaluate("""() => {
                    const r = window.TowerDefenceRules;
                    return [r.enemyStatsForWave(1, 7), r.enemyStatsForWave(5, 1),
                            r.enemyStatsForWave(20, 1), r.enemyStatsForWave(21, 2)];
                }""")
                self.assertEqual([(s["level"], s["hp"]) for s in stats], [(1, 4), (4, 8), (11, 31), (11, 32)])
            finally:
                browser.close()

    def test_game_can_be_played_from_a_local_file(self):
        errors = []
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page(viewport={"width": 1440, "height": 900})
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto((ROOT / "index.html").as_uri())
                page.locator("#start-game").click()
                page.wait_for_function("document.body.dataset.map !== '0' || document.querySelector('#cutscene').open")
                page.evaluate("document.querySelector('#cutscene-skip').click()")
                self.assertEqual(page.title(), "Tower Defence")
                self.assertEqual(page.locator("#lives").inner_text(), "20")
                self.assertEqual(page.locator("#coins").inner_text(), "100")
                self.assertEqual(page.locator("#wave").inner_text(), "0")

                board = page.locator("#board")
                size = board.bounding_box()
                board.click(position={
                    "x": size["width"] * 160 / 900,
                    "y": size["height"] * 200 / 560,
                })
                self.assertEqual(page.locator("#coins").inner_text(), "70")
                self.assertEqual(page.locator("#board-message").count(), 0)
                self.assertIn("Trail Warden tower built", page.locator("#game-announcer").inner_text())

                page.evaluate("""() => {
                    window.playedCues = [];
                    window.playedTowers = [];
                    const play = TowerDefenceAudio.prototype.play;
                    const playTower = TowerDefenceAudio.prototype.playTower;
                    TowerDefenceAudio.prototype.play = function(name, delay) {
                      window.playedCues.push(name);
                      return play.call(this, name, delay);
                    };
                    TowerDefenceAudio.prototype.playTower = function(tower) {
                      window.playedTowers.push(tower.type);
                      return playTower.call(this, tower);
                    };
                }""")
                page.locator('[data-speed="5"]').click()
                page.locator("#wave-button").click()
                self.assertEqual(page.locator("#wave").inner_text(), "1")
                self.assertTrue(page.locator("#wave-button").is_disabled())
                page.wait_for_function('window.playedTowers.includes("small")', timeout=10000)
                self.assertIn("waveStart", page.evaluate("window.playedCues"))

                page.once("dialog", lambda dialog: dialog.accept())
                page.locator("#reset-button").click()
                self.assertEqual(page.locator("#wave").inner_text(), "0")
                self.assertEqual(page.locator("#coins").inner_text(), "100")
                self.assertTrue(page.locator("#wave-button").is_enabled())
                self.assertEqual(errors, [])
            finally:
                browser.close()


if __name__ == "__main__":
    unittest.main()
