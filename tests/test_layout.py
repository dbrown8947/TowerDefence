import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]


class LayoutTest(unittest.TestCase):
    def open_game(self, browser, width, height):
        page = browser.new_page(viewport={"width": width, "height": height})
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
        page.goto((ROOT / "index.html").as_uri())
        page.locator("#start-game").click()
        page.wait_for_function("document.body.dataset.map !== '0' || document.querySelector('#cutscene').open")
        page.evaluate("document.querySelector('#cutscene-skip').click()")
        return page

    def test_title_ribbon_spans_wide_viewports_without_horizontal_overflow(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for width, height in ((1440, 900), (1920, 1080), (390, 844)):
                    with self.subTest(width=width):
                        page = self.open_game(browser, width, height)
                        self.assertEqual(page.evaluate("document.documentElement.scrollWidth"), width)
                        if width >= 1100:
                            ribbon = page.locator(".topbar").evaluate("""node => {
                              const box = node.getBoundingClientRect();
                              const style = getComputedStyle(node, '::before');
                              return {left: box.left + parseFloat(style.left),
                                      width: parseFloat(style.width)};
                            }""")
                            self.assertAlmostEqual(ribbon["left"], 0, delta=1)
                            self.assertAlmostEqual(ribbon["width"], width, delta=1)
                        page.close()
            finally:
                browser.close()

    def test_map_palette_tracks_progression_and_reset(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = self.open_game(browser, 1440, 900)
                colours = []
                for index in range(3):
                    self.assertEqual(page.locator("body").get_attribute("data-map"), str(index))
                    colours.append(page.locator(".panel").first.evaluate(
                        "node => getComputedStyle(node).getPropertyValue('--iron-edge').trim()"))
                    if index < 2:
                        page.evaluate("""() => {
                          const sim = window.testSimulation;
                          Object.assign(sim.state, {wave: 20, gameState: 'playing', spawnRemaining: 0, enemies: []});
                          sim.update(1 / 60);
                        }""")
                        page.wait_for_function("!document.querySelector('#move-on-option').hidden")
                        page.locator(".move-on-button").click()
                        page.locator("#cutscene-skip").click()
                self.assertEqual(len(set(colours)), 3)
                page.once("dialog", lambda dialog: dialog.accept())
                page.locator("#reset-button").click()
                self.assertEqual(page.locator("body").get_attribute("data-map"), "2")
                page.close()
            finally:
                browser.close()

    def test_layout_is_stable_and_content_fits(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for width, height in ((1366, 768), (1440, 900), (1920, 1080),
                                      (320, 844), (390, 844), (768, 1024)):
                    with self.subTest(width=width, height=height):
                        page = self.open_game(browser, width, height)
                        layout = """() => {
                          const box = selector => {
                            const {x, y, width, height} = document.querySelector(selector).getBoundingClientRect();
                            return [x + scrollX, y + scrollY, width, height];
                          };
                          return [".tower-panel", ".selected-slot", ".board-wrap", ".wave-panel"]
                            .map(box);
                        }"""
                        baseline = page.evaluate(layout)
                        self.assertLess(baseline[0][1] + baseline[0][3], baseline[1][1])
                        if width >= 1100:
                            self.assertEqual(page.evaluate("document.documentElement.scrollHeight"), height)
                        page.evaluate("window.testSimulation.state.coins = 10000")
                        page.evaluate("window.testSimulation.attackSpeedMultiplier = () => 1.8")
                        board = page.locator("#board")
                        controls = None
                        for tower_type in ("small", "fast", "tall", "wide", "ember"):
                            page.locator(f'[data-tower="{tower_type}"]').click()
                            page.evaluate("window.testSimulation.state.towers = []")
                            box = board.bounding_box()
                            board.click(position={"x": box["width"] * 160 / 900,
                                                  "y": box["height"] * 200 / 560})
                            self.assertTrue(page.locator("#selected-panel").is_visible())
                            control_boxes = """() => [".target-control", "#sell-button"].map(selector => {
                              const {x, y, width, height} = document.querySelector(selector).getBoundingClientRect();
                              return [x + scrollX, y + scrollY, width, height];
                            })"""
                            if controls is None:
                                controls = page.evaluate(control_boxes)
                            branches = page.locator("[data-upgrade]").evaluate_all(
                                "buttons => buttons.map(button => button.dataset.upgrade)")
                            for branch in [None, *branches]:
                                page.evaluate("""branch => {
                                  const tower = window.testSimulation.state.towers[0];
                                  tower.upgrade = branch;
                                }""", branch)
                                page.wait_for_timeout(60)
                                page.locator('[data-priority="last"]').click()
                                self.assertEqual(page.evaluate(layout), baseline)
                                self.assertEqual(page.evaluate(control_boxes), controls)
                                if width >= 1100:
                                    self.assertEqual(page.evaluate("document.documentElement.scrollHeight"), height)
                                self.assertEqual(page.evaluate("document.documentElement.scrollWidth"), width)
                                overflow = page.evaluate("""() => [...document.querySelectorAll(
                                  '.panel, .panel button, .selected-stats, .selected-effect, .wave-copy'
                                )].filter(el => el.getClientRects().length &&
                                  (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1))
                                  .map(el => el.outerHTML.slice(0, 120))""")
                                self.assertEqual(overflow, [], (tower_type, branch))
                            page.evaluate("""() => {
                              window.testSimulation.state.towers[0].upgrade = null;
                              window.testSimulation.state.coins = 0;
                            }""")
                            page.wait_for_function("""() => [...document.querySelectorAll('[data-upgrade]')]
                              .every(button => button.disabled)""")
                            self.assertEqual(page.evaluate(layout), baseline)
                            page.evaluate("window.testSimulation.state.coins = 10000")
                            page.locator(f'[data-tower="{tower_type}"]').click()
                            page.wait_for_function("document.querySelector('#selected-panel').hidden")
                            self.assertEqual(page.evaluate(layout), baseline)
                        if width >= 1100:
                            page.evaluate("""() => Object.assign(window.testSimulation.state,
                              {gameState: 'between', wave: 20})""")
                            page.wait_for_function("!document.querySelector('#move-on-option').hidden")
                            self.assertEqual(page.evaluate(layout), baseline)
                            self.assertEqual(page.evaluate("document.documentElement.scrollHeight"), height)
                            self.assertLessEqual(page.locator("#move-on-option").bounding_box()["y"] +
                                                 page.locator("#move-on-option").bounding_box()["height"], height)
                        page.close()
            finally:
                browser.close()

    def test_wave_panel_position_and_wave_twenty_controls(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for width, height, beside in ((1920, 1080, True), (2560, 1440, True),
                                               (1366, 768, False), (390, 844, False)):
                    with self.subTest(width=width, height=height):
                        page = self.open_game(browser, width, height)
                        page.wait_for_function(
                            "expected => document.querySelector('.game-layout').classList.contains('wave-in-sidebar') === expected",
                            arg=beside)
                        for wave in (0, 20):
                            if wave:
                                page.evaluate("""() => Object.assign(window.testSimulation.state,
                                  {gameState: 'between', wave: 20})""")
                                page.wait_for_function("!document.querySelector('#move-on-option').hidden")
                            board = page.locator(".board-wrap").bounding_box()
                            selected = page.locator(".selected-slot").bounding_box()
                            panel = page.locator(".wave-panel").bounding_box()
                            if beside:
                                self.assertAlmostEqual(panel["x"], selected["x"], delta=1)
                                self.assertGreaterEqual(panel["y"], selected["y"] + selected["height"])
                                self.assertLessEqual(panel["y"] + panel["height"], height)
                            else:
                                self.assertGreaterEqual(panel["y"], board["y"] + board["height"])
                            if width >= 1100:
                                self.assertEqual(page.evaluate("document.documentElement.scrollHeight"), height)
                            self.assertEqual(page.evaluate("document.documentElement.scrollWidth"), width)
                            self.assertEqual(page.evaluate("""() => [...document.querySelectorAll(
                              '.wave-panel, .wave-panel button, .wave-copy, .move-on-note'
                            )].filter(el => el.getClientRects().length &&
                              (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1))
                              .map(el => el.outerHTML.slice(0, 120))"""), [])
                        page.close()
            finally:
                browser.close()

    def test_wave_panel_reacts_to_resize_and_larger_text_without_losing_focus(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = self.open_game(browser, 1440, 1000)
                page.wait_for_function("document.querySelector('.game-layout').classList.contains('wave-in-sidebar')")
                page.locator("#reset-button").focus()
                style = page.add_style_tag(content="""
                  .tower-panel .tower-copy strong, .tower-panel .metric-label,
                  .tower-panel .metric-value { font-size: 18px !important; }
                """)
                page.wait_for_function("!document.querySelector('.game-layout').classList.contains('wave-in-sidebar')")
                self.assertEqual(page.evaluate("document.activeElement.id"), "reset-button")
                self.assertEqual(page.evaluate("document.documentElement.scrollHeight"), 1000)
                style.evaluate("element => element.remove()")
                page.wait_for_function("document.querySelector('.game-layout').classList.contains('wave-in-sidebar')")
                page.set_viewport_size({"width": 1440, "height": 768})
                page.wait_for_function("!document.querySelector('.game-layout').classList.contains('wave-in-sidebar')")
                self.assertEqual(page.evaluate("document.activeElement.id"), "reset-button")
                page.set_viewport_size({"width": 1440, "height": 1000})
                page.wait_for_function("document.querySelector('.game-layout').classList.contains('wave-in-sidebar')")
                self.assertEqual(page.evaluate("document.activeElement.id"), "reset-button")
                page.close()
            finally:
                browser.close()

    def test_reset_confirmation_preserves_or_resets_game(self):
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                for width, height in ((1366, 768), (390, 844)):
                    with self.subTest(width=width):
                        page = self.open_game(browser, width, height)
                        board = page.locator("#board")
                        box = board.bounding_box()
                        board.click(position={"x": box["width"] * 160 / 900,
                                              "y": box["height"] * 200 / 560})
                        page.locator('[data-priority="last"]').click()
                        page.locator('[data-speed="5"]').click()
                        page.locator("#sound-toggle").click()
                        before = page.evaluate("""() => ({
                          state: window.testSimulation.state,
                          title: document.querySelector('#selected-title').textContent,
                          priority: document.querySelector('[data-priority=last]').getAttribute('aria-pressed'),
                          speed: document.querySelector('[data-speed="5"]').getAttribute('aria-pressed'),
                          sound: document.querySelector('#sound-toggle').dataset.level
                        })""")
                        for action in ("cancel", "dismiss"):
                            prompts = []
                            def decline(dialog):
                                prompts.append((dialog.type, dialog.message))
                                dialog.dismiss()
                            page.once("dialog", decline)
                            if action == "cancel":
                                page.locator("#reset-button").click()
                            else:
                                page.locator("#reset-button").focus()
                                page.keyboard.press("Enter")
                            self.assertEqual(prompts, [("confirm", "Reset the game? All current progress will be lost.")])
                            self.assertEqual(page.evaluate("""() => ({
                              state: window.testSimulation.state,
                              title: document.querySelector('#selected-title').textContent,
                              priority: document.querySelector('[data-priority=last]').getAttribute('aria-pressed'),
                              speed: document.querySelector('[data-speed="5"]').getAttribute('aria-pressed'),
                              sound: document.querySelector('#sound-toggle').dataset.level
                            })"""), before)
                        page.once("dialog", lambda dialog: dialog.accept())
                        page.locator("#reset-button").click()
                        self.assertEqual(page.locator("#coins").inner_text(), "100")
                        self.assertEqual(page.evaluate("window.testSimulation.state.towers.length"), 0)
                        self.assertTrue(page.locator("#selected-panel").is_hidden())
                        self.assertEqual(page.locator('[data-speed="1"]').get_attribute("aria-pressed"), "true")
                        self.assertEqual(page.locator("#sound-toggle").get_attribute("data-level"), "0.5")
                        page.close()
            finally:
                browser.close()
