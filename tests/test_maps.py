import base64
import functools
import http.server
import threading
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


class MapsTest(unittest.TestCase):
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

    def open_game(self, url, width, height):
        page = self.browser.new_page(viewport={"width": width, "height": height},
                                     device_scale_factor=3 if width == 390 else 1)
        page.add_init_script("""(() => {
          let Simulation, Graphics;
          window.testEvents = [];
          Object.defineProperty(window, "TowerDefenceSimulation", {
            configurable: true,
            set(Base) { Simulation = class extends Base {
              constructor(...args) { super(...args); window.testSimulation = this; }
              drainEvents() {
                const events = super.drainEvents();
                window.testEvents.push(...events);
                return events;
              }
            }; },
            get() { return Simulation; },
          });
          Object.defineProperty(window, "TowerDefenceGraphics", {
            configurable: true,
            set(Base) { Graphics = class extends Base {
              constructor(...args) {
                super(...args);
                const render = this.render;
                this.render = state => { window.testScene = state; render(state); };
              }
            }; },
            get() { return Graphics; },
          });
        })();""")
        page.goto(url)
        page.locator("#start-game").click()
        page.wait_for_function("document.body.dataset.map !== '0' || document.querySelector('#cutscene').open")
        page.evaluate("document.querySelector('#cutscene-skip').click()")
        self.addCleanup(page.close)
        return page

    def test_grassland_details_are_visible_deterministic_and_buildable(self):
        page = self.open_game((ROOT / "index.html").as_uri(), 1366, 768)
        result = page.evaluate("""() => {
          const map = TowerDefenceDefinitions.maps[0];
          const canvas = document.createElement('canvas');
          canvas.width = map.width; canvas.height = map.height;
          const ctx = canvas.getContext('2d');
          const artwork = createMapGraphics({ctx, ...map});
          artwork.setResolution(1); artwork.drawBackground();
          const initial = canvas.toDataURL();
          const pixels = ctx.getImageData(270, 42, 145, 110).data;
          let dark = 0, light = 0;
          for (let i = 0; i < pixels.length; i += 4) {
            if (pixels[i] < 70 && pixels[i + 1] < 100) dark++;
            if (pixels[i] > 130 && pixels[i + 1] > 130) light++;
          }
          artwork.setResolution(2); artwork.setResolution(1); artwork.drawBackground();
          return {
            stable: canvas.toDataURL() === initial, dark, light,
            placement: new TowerDefenceSimulation(map).placementError(320, 80, 'small'),
          };
        }""")
        self.assertTrue(result["stable"])
        self.assertGreater(result["dark"], 120)
        self.assertGreater(result["light"], 60)
        self.assertIsNone(result["placement"])

    def test_map_two_route_and_placement(self):
        page = self.open_game((ROOT / "index.html").as_uri(), 1366, 768)
        result = page.evaluate("""() => {
          const [first, second] = TowerDefenceDefinitions.maps;
          const sim = new TowerDefenceSimulation(second);
          const canvas = document.createElement('canvas');
          canvas.width = second.width;
          canvas.height = second.height;
          const ctx = canvas.getContext('2d');
          const art = createMapGraphics({ctx, ...second});
          art.setResolution(1);
          art.drawBackground();
          const segments = second.path.slice(1).map((end, i) => {
            const start = second.path[i];
            return {start, end, length: Math.hypot(end.x - start.x, end.y - start.y)};
          });
          let distance = 0;
          const corners = segments.map(segment => {
            distance += segment.length;
            return sim.enemyPosition({distance});
          });
          return {
            firstPath: first.path, secondPath: second.path, segments, corners,
            roadColors: segments.map(({start, end}) => [...ctx.getImageData(
              Math.min(second.width - 1, Math.max(0, Math.round((start.x + end.x) / 2))),
              Math.round((start.y + end.y) / 2), 1, 1).data]),
            groundColor: [...ctx.getImageData(200, 60, 1, 1).data],
            length: sim.totalPathLength,
            road: sim.placementError(160, 180, 'small'),
            ground: sim.placementError(200, 80, 'small'),
            place: sim.addTower(200, 80, 'small'),
          };
        }""")
        self.assertNotEqual(result["firstPath"], result["secondPath"])
        self.assertEqual(result["secondPath"], [
            {"x": -18, "y": 180}, {"x": 160, "y": 180}, {"x": 160, "y": 400},
            {"x": 360, "y": 400}, {"x": 360, "y": 120}, {"x": 560, "y": 120},
            {"x": 560, "y": 320}, {"x": 760, "y": 320}, {"x": 760, "y": 420},
            {"x": 920, "y": 420},
        ])
        self.assertLess(result["secondPath"][0]["x"], 0)
        self.assertGreater(result["secondPath"][-1]["x"], 900)
        for segment, corner in zip(result["segments"], result["corners"]):
            self.assertGreater(segment["length"], 0)
            self.assertTrue(segment["start"]["x"] == segment["end"]["x"] or
                            segment["start"]["y"] == segment["end"]["y"])
            self.assertAlmostEqual(corner["x"], segment["end"]["x"])
            self.assertAlmostEqual(corner["y"], segment["end"]["y"])
        for color in result["roadColors"]:
            self.assertGreater(color[0] - color[1], 4)
        self.assertLess(abs(result["groundColor"][0] - result["groundColor"][1]), 10)
        for index, first in enumerate(result["segments"]):
            for second in result["segments"][index + 2:]:
                a, b = first["start"], first["end"]
                c, d = second["start"], second["end"]
                overlaps_x = max(min(a["x"], b["x"]), min(c["x"], d["x"])) <= min(
                    max(a["x"], b["x"]), max(c["x"], d["x"]))
                overlaps_y = max(min(a["y"], b["y"]), min(c["y"], d["y"])) <= min(
                    max(a["y"], b["y"]), max(c["y"], d["y"]))
                self.assertFalse(overlaps_x and overlaps_y)
        self.assertGreater(result["length"], 1000)
        self.assertIn("road", result["road"])
        self.assertIsNone(result["ground"])
        self.assertEqual((result["place"]["x"], result["place"]["y"]), (200, 80))

    def test_stonehold_artwork_is_deterministic_and_keeps_details_buildable(self):
        page = self.open_game((ROOT / "index.html").as_uri(), 1366, 768)
        result = page.evaluate("""() => {
          const map = TowerDefenceDefinitions.maps[1];
          const canvas = document.createElement('canvas');
          canvas.width = map.width; canvas.height = map.height;
          const ctx = canvas.getContext('2d');
          const artwork = createMapGraphics({ctx, ...map});
          artwork.setResolution(1); artwork.drawBackground();
          const initial = canvas.toDataURL();
          const lightPixels = (x, y, w, h) => {
            const pixels = ctx.getImageData(x, y, w, h).data;
            let count = 0;
            for (let i = 0; i < pixels.length; i += 4) {
              if (pixels[i] > 170 && pixels[i + 1] > 165 && pixels[i + 2] > 140) count++;
            }
            return count;
          };
          const skeleton = lightPixels(245, 337, 35, 27);
          const sign = lightPixels(803, 360, 70, 20);
          artwork.setResolution(2); artwork.setResolution(1); artwork.drawBackground();
          const sim = new TowerDefenceSimulation(map);
          return {
            stable: canvas.toDataURL() === initial, skeleton, sign,
            skeletonPlacement: sim.placementError(240, 360, 'small'),
            signPlacement: sim.placementError(840, 360, 'small'),
          };
        }""")
        self.assertTrue(result["stable"])
        self.assertGreater(result["skeleton"], 30)
        self.assertGreater(result["sign"], 10)
        self.assertIn("road", result["skeletonPlacement"])
        self.assertIsNone(result["signPlacement"])

    def test_stonehold_matches_approved_vector_concept(self):
        page = self.open_game((ROOT / "index.html").as_uri(), 1366, 768)
        reference = base64.b64encode(
            (ROOT / "tests" / "fixtures" / "stonehold-reference.svg").read_bytes()
        ).decode("ascii")
        result = page.evaluate("""async encoded => {
          const map = TowerDefenceDefinitions.maps[1];
          const image = new Image();
          image.src = `data:image/svg+xml;base64,${encoded}`;
          await image.decode();
          const results = [];
          for (const scale of [1, 2]) {
            const actual = document.createElement('canvas');
            const reference = document.createElement('canvas');
            actual.width = reference.width = map.width * scale;
            actual.height = reference.height = map.height * scale;
            const ctx = actual.getContext('2d');
            ctx.scale(scale, scale);
            const art = createMapGraphics({ctx, ...map});
            art.setResolution(scale); art.drawBackground();
            const expected = reference.getContext('2d');
            expected.drawImage(image, 0, 0, reference.width, reference.height);
            const a = ctx.getImageData(0, 0, actual.width, actual.height).data;
            const b = expected.getImageData(0, 0, actual.width, actual.height).data;
            let difference = 0, visiblyDifferentPixels = 0;
            for (let i = 0; i < a.length; i += 4) {
              const delta = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1])
                + Math.abs(a[i + 2] - b[i + 2]);
              difference += delta;
              if (delta > 30) visiblyDifferentPixels++;
            }
            results.push({scale, mean: difference / (actual.width * actual.height * 3),
              visiblyDifferentPixels});
          }
          return results;
        }""", reference)
        for comparison in result:
            with self.subTest(scale=comparison["scale"]):
                self.assertLess(comparison["mean"], 0.1)
                self.assertLess(comparison["visiblyDifferentPixels"], 150 * comparison["scale"] ** 2)

    def test_temporary_map_two_shortcut(self):
        urls = ((ROOT / "index.html").as_uri(),
                f"http://127.0.0.1:{self.server.server_port}/index.html")
        for url in urls:
            for width, height in ((1366, 768), (390, 844)):
                with self.subTest(url=url, width=width):
                    page = self.open_game(f"{url}?map=2", width, height)
                    self.assertEqual(page.locator("#map-name").inner_text(), "MAP 2 · STONEHOLD")
                    self.assertEqual(page.evaluate("""() => {
                      const state = window.testSimulation.state;
                      return [state.gameState, state.wave, state.coins, state.lives,
                        state.towers.length, state.enemies.length, state.simulationSpeed];
                    }"""), ["ready", 0, 100, 20, 0, 0, 1])
                    self.assertTrue(page.locator("#move-on-option").is_hidden())
                    page.locator("#sound-toggle").click()
                    board = page.locator("#board")
                    box = board.bounding_box()
                    board.click(position={"x": box["width"] * 200 / 900, "y": box["height"] * 80 / 560})
                    self.assertEqual(page.locator("#selected-title").inner_text(), "Trail Warden")
                    page.locator("#wave-button").click()
                    self.assertEqual(page.locator("#wave").inner_text(), "1")
                    page.once("dialog", lambda dialog: dialog.accept())
                    page.locator("#reset-button").click()
                    self.assertEqual(page.locator("#map-name").inner_text(), "MAP 2 · STONEHOLD")
                    self.assertEqual(page.locator("#sound-toggle").get_attribute("data-level"), "0.5")
                    self.assertEqual(page.evaluate("""() => [window.testSimulation.state.wave,
                      window.testSimulation.state.coins, window.testSimulation.state.towers.length]"""),
                                     [0, 100, 0])
                    page.close()
            for suffix in ("", "?map=1", "?map=3"):
                with self.subTest(url=url, suffix=suffix):
                    page = self.open_game(f"{url}{suffix}", 1366, 768)
                    self.assertEqual(page.locator("#map-name").inner_text(), "MAP 1 · GRASSLAND")
                    self.assertTrue(page.locator("#move-on-option").is_hidden())
                    page.close()

    def test_map_three_route_is_shortest_and_lava_blocks_placement(self):
        page = self.open_game((ROOT / "index.html").as_uri(), 1366, 768)
        result = page.evaluate("""() => {
          const maps = TowerDefenceDefinitions.maps;
          const sims = maps.map(map => new TowerDefenceSimulation(map));
          const map = maps[2], sim = sims[2];
          const segments = map.path.slice(1).map((end, i) => {
            const start = map.path[i];
            return {start, end, length: Math.hypot(end.x - start.x, end.y - start.y)};
          });
          let distance = 0;
          const corners = segments.map(segment => {
            distance += segment.length;
            return sim.enemyPosition({distance});
          });
          let buildable = 0;
          for (let x = 40; x <= 840; x += 40) {
            for (let y = 40; y <= 520; y += 40) {
              if (!sim.placementError(x, y, 'small')) buildable++;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = map.width;
          canvas.height = map.height;
          const ctx = canvas.getContext('2d');
          const artwork = createMapGraphics({ctx, ...map});
          artwork.setResolution(1);
          artwork.drawBackground();
          return {
            lengths: sims.map(item => item.totalPathLength), segments, corners, buildable,
            road: sim.placementError(240, 200, 'small'),
            lava: sim.placementError(80, 440, 'small'),
            lavaPixel: [...ctx.getImageData(72, 462, 1, 1).data],
            roadPixels: segments.map(({start, end}) => [...ctx.getImageData(
              Math.min(map.width - 1, Math.max(0, Math.round((start.x + end.x) / 2))),
              Math.round((start.y + end.y) / 2), 1, 1).data]),
          };
        }""")
        self.assertEqual(result["lengths"], [1962, 1738, 1378])
        self.assertLess(result["lengths"][2], min(result["lengths"][:2]))
        self.assertGreater(result["buildable"], 100)
        self.assertIn("road", result["road"])
        self.assertIn("lava", result["lava"])
        self.assertGreater(result["lavaPixel"][0], result["lavaPixel"][1] + 30)
        for color in result["roadPixels"]:
            self.assertGreater(color[0] - color[1], 4)
        for segment, corner in zip(result["segments"], result["corners"]):
            self.assertGreater(segment["length"], 0)
            self.assertTrue(segment["start"]["x"] == segment["end"]["x"] or
                            segment["start"]["y"] == segment["end"]["y"])
            self.assertAlmostEqual(corner["x"], segment["end"]["x"])
            self.assertAlmostEqual(corner["y"], segment["end"]["y"])
        for index, first in enumerate(result["segments"]):
            for second in result["segments"][index + 2:]:
                a, b = first["start"], first["end"]
                c, d = second["start"], second["end"]
                overlaps_x = max(min(a["x"], b["x"]), min(c["x"], d["x"])) <= min(
                    max(a["x"], b["x"]), max(c["x"], d["x"]))
                overlaps_y = max(min(a["y"], b["y"]), min(c["y"], d["y"])) <= min(
                    max(a["y"], b["y"]), max(c["y"], d["y"]))
                self.assertFalse(overlaps_x and overlaps_y)

    def test_cinderforge_building_footprints_block_tower_bases(self):
        page = self.open_game((ROOT / "index.html").as_uri(), 1366, 768)
        result = page.evaluate("""() => {
          const [grassland, stonehold, cinderforge] = TowerDefenceDefinitions.maps;
          const cinderforgeSimulation = new TowerDefenceSimulation({...cinderforge, lavaPools: []});
          const {buildingFootprints, ...withoutBuildings} = cinderforge;
          const baselineSimulation = new TowerDefenceSimulation({...withoutBuildings, lavaPools: []});
          const blockedCenters = [];
          const changedCenters = [];
          for (let x = 40; x <= 840; x += 40) {
            for (let y = 40; y <= 520; y += 40) {
              const previousError = baselineSimulation.placementError(x, y, "small");
              const newError = cinderforgeSimulation.placementError(x, y, "small");
              if (!previousError && newError) changedCenters.push({x, y, error: newError});
              if (buildingFootprints.some(({minX, maxX, minY, maxY}) =>
                x >= minX && x <= maxX && y >= minY && y <= maxY)) {
                blockedCenters.push({x, y});
              }
            }
          }
          const bounds = [
            [566, 28], [716, 28], [566, 112], [716, 112],
            [163, 420], [291, 420], [163, 498], [291, 498],
          ];
          const justOutside = [
            [555.99, 60], [726.01, 60], [640, 122.01],
            [152.99, 460], [301.01, 460], [220, 409.99], [220, 508.01],
          ];
          return {
            changedCenters: changedCenters.map(({x, y}) => [x, y]).sort((a, b) => a[0] - b[0] || a[1] - b[1]),
            changedErrors: [...new Set(changedCenters.map(({error}) => error))],
            blockedCenters: blockedCenters.map(({x, y}) => [x, y]).sort((a, b) => a[0] - b[0] || a[1] - b[1]),
            boundaryErrors: bounds.map(([x, y]) => cinderforgeSimulation.placementError(x, y, "small")),
            outsideErrors: justOutside.map(([x, y]) => cinderforgeSimulation.placementError(x, y, "small")),
            otherMapErrors: [grassland, stonehold].map(map =>
              new TowerDefenceSimulation(map).placementError(600, 40, "small")),
            lavaError: new TowerDefenceSimulation(cinderforge).placementError(80, 440, "small"),
          };
        }""")
        expected = sorted(
            [[x, y] for x in (600, 640, 680) for y in (40, 80)] +
            [[x, y] for x in (200, 240, 280) for y in (440, 480)])
        expected.sort(key=lambda point: (point[0], point[1]))
        expected_expanded = expected + [[x, y] for x in (560, 720) for y in (40, 80, 120)] + [
            [160, 440], [160, 480], [600, 120], [640, 120], [680, 120]]
        self.assertEqual(result["changedCenters"], sorted(expected_expanded))
        self.assertEqual(result["blockedCenters"], expected)
        self.assertEqual(result["changedErrors"], ["Keep tower bases clear of buildings."])
        self.assertTrue(all(result["boundaryErrors"]))
        self.assertTrue(all("buildings" in error for error in result["boundaryErrors"]))
        self.assertEqual(result["outsideErrors"], [None] * 7)
        self.assertEqual(result["otherMapErrors"], [None, None])
        self.assertIn("lava", result["lavaError"])

    def test_cinderforge_lava_animation_stays_inside_pools(self):
        page = self.open_game((ROOT / "index.html").as_uri(), 1366, 768)
        result = page.evaluate("""() => {
          const map = TowerDefenceDefinitions.maps[2];
          const canvas = document.createElement('canvas');
          canvas.width = map.width; canvas.height = map.height;
          const ctx = canvas.getContext('2d');
          const artwork = createMapGraphics({ctx, ...map});
          artwork.setResolution(1);
          artwork.drawBackground(0);
          const first = ctx.getImageData(0, 0, 900, 560).data;
          artwork.drawBackground(1500);
          const second = ctx.getImageData(0, 0, 900, 560).data;
          const pools = [[-26,380,210,137], [264,22,205,133], [474,382,225,146], [710,379,208,135]];
          let changed = 0, outside = 0;
          const perPool = [0, 0, 0, 0];
          for (let y = 0; y < 560; y++) for (let x = 0; x < 900; x++) {
            const i = (y * 900 + x) * 4;
            if (first[i] === second[i] && first[i+1] === second[i+1] && first[i+2] === second[i+2]) continue;
            changed++;
            const pool = pools.findIndex(([px,py,w,h]) => x >= px && x < px+w && y >= py && y < py+h);
            if (pool < 0) outside++; else perPool[pool]++;
          }
          artwork.drawBackground(0);
          return {changed, outside, perPool, stable: ctx.getImageData(0, 0, 900, 560).data.every((v,i) => v === first[i])};
        }""")
        self.assertGreater(result["changed"], 20)
        self.assertEqual(result["outside"], 0)
        self.assertTrue(all(count > 0 for count in result["perPool"]))
        self.assertTrue(result["stable"])

    def test_cinderforge_game_renderer_respects_reduced_motion(self):
        page = self.open_game((ROOT / "index.html").as_uri(), 1366, 768)
        page.emulate_media(reduced_motion="reduce")
        page.evaluate("""() => {
          const map = TowerDefenceDefinitions.maps[2], defs = TowerDefenceDefinitions;
          const canvas = document.createElement('canvas');
          canvas.width = map.width; canvas.height = map.height;
          const graphics = new TowerDefenceGraphics({
            canvas, ...map, towers: defs.towers, goblinPalette: defs.goblinPalette, towerCards: []
          });
          window.renderLava = time => {
            graphics.render({towers: [], enemies: [], projectiles: [], selectedTower: null,
              placementPreview: null, enemyPosition: () => ({}), time});
            return canvas.toDataURL();
          };
        }""")
        self.assertTrue(page.evaluate("renderLava(0) === renderLava(1500)"))
        page.emulate_media(reduced_motion="no-preference")
        self.assertTrue(page.evaluate("renderLava(0) !== renderLava(1500)"))

    def test_cinderforge_gameplay_and_placement_on_desktop_and_mobile(self):
        for width, height in ((1366, 768), (390, 844)):
            with self.subTest(width=width):
                page = self.open_game(f"{(ROOT / 'index.html').as_uri()}?map=2", width, height)
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.evaluate("""() => Object.assign(window.testSimulation.state, {
                  wave: 20, gameState: 'between', spawnRemaining: 0, enemies: []
                })""")
                page.wait_for_function("!document.querySelector('#move-on-option').hidden")
                page.locator(".move-on-button").click()
                page.locator("#cutscene-skip").click()
                page.locator("#cutscene-next-map").click()
                self.assertIn("CINDERFORGE", page.locator("#map-name").inner_text())
                board = page.locator("#board")
                box = board.bounding_box()
                def click_board(x, y):
                    board.click(position={"x": box["width"] * x / 900, "y": box["height"] * y / 560})
                click_board(600, 80)
                self.assertIn("buildings", page.locator("#game-announcer").inner_text())
                click_board(80, 440)
                self.assertIn("lava", page.locator("#game-announcer").inner_text())
                click_board(80, 120)
                self.assertEqual(page.locator("#selected-title").inner_text(), "Trail Warden")
                self.assertEqual(page.locator("#coins").inner_text(), "70")
                page.locator("#wave-button").click()
                self.assertEqual(page.locator("#wave").inner_text(), "1")
                self.assertEqual(errors, [])
                page.close()

    def test_progression_and_fresh_map_over_file_and_http(self):
        urls = ((ROOT / "index.html").as_uri(),
                f"http://127.0.0.1:{self.server.server_port}/index.html")
        for url in urls:
            for width, height in ((1366, 768), (390, 844)):
                with self.subTest(url=url, width=width):
                    page = self.open_game(url, width, height)
                    errors = []
                    page.on("pageerror", lambda error: errors.append(str(error)))
                    board = page.locator("#board")

                    def click_board(x, y):
                        box = board.bounding_box()
                        board.click(position={"x": box["width"] * x / 900,
                                              "y": box["height"] * y / 560})

                    page.locator("#sound-toggle").click()
                    page.locator('[data-speed="5"]').click()
                    click_board(160, 200)
                    self.assertTrue(page.locator("#selected-panel").is_visible())
                    page.evaluate("""() => {
                      const sim = window.testSimulation;
                      Object.assign(sim.state, {wave: 19, gameState: 'between'});
                      document.querySelector('.move-on-button').click();
                    }""")
                    self.assertIn("MAP 1", page.locator("#map-name").inner_text())
                    page.evaluate("""() => {
                      const sim = window.testSimulation;
                      Object.assign(sim.state, {wave: 20, gameState: 'playing', spawnRemaining: 0, enemies: []});
                      sim.update(1 / 60);
                    }""")
                    page.wait_for_function("!document.querySelector('#move-on-option').hidden")
                    self.assertTrue(page.locator(".move-on-button").is_enabled())
                    self.assertIn("fresh", page.locator("#move-on-note").inner_text())
                    if width == 1366:
                        page.locator("#wave-button").click()
                        self.assertEqual(page.locator("#wave").inner_text(), "21")
                        self.assertIn("MAP 1", page.locator("#map-name").inner_text())
                        page.evaluate("""() => {
                          const sim = window.testSimulation;
                          Object.assign(sim.state, {gameState: 'playing', spawnRemaining: 0, enemies: []});
                          sim.update(1 / 60);
                        }""")
                        page.wait_for_function("!document.querySelector('#move-on-option').hidden")
                    page.evaluate("""() => Object.assign(window.testSimulation.state, {
                      coins: 345, lives: 3, enemies: [{distance: 100, hp: 3, maxHp: 3, level: 1, radius: 12, speed: 0,
                        burnEffects: [{strength: 1, remaining: 1}]}],
                      projectiles: [{x: 160, y: 200, targetX: 100, targetY: 100, type: 'small',
                        damage: 1, life: 0.1, maxLife: 0.1}]
                    })""")
                    page.locator(".move-on-button").click()
                    page.locator("#cutscene-skip").click()
                    page.locator("#cutscene-next-map").click()
                    self.assertEqual(page.locator("#map-name").inner_text(), "MAP 2 · STONEHOLD")
                    self.assertEqual((page.locator("#lives").inner_text(), page.locator("#coins").inner_text(),
                                      page.locator("#wave").inner_text()), ("20", "100", "0"))
                    self.assertEqual(page.evaluate("""() => {
                      const state = window.testSimulation.state;
                      return [state.gameState, state.towers.length, state.enemies.length, state.projectiles.length,
                        state.simulationSpeed, window.testScene.selectedTower, window.TowerDefenceRules.pathLength];
                    }"""), ["ready", 0, 0, 0, 1, None,
                            page.evaluate("window.testSimulation.totalPathLength")])
                    self.assertEqual(page.locator("#sound-toggle").get_attribute("data-level"), "0.5")
                    self.assertEqual(page.locator("#selected-mode").text_content(), "Placement preview")
                    self.assertTrue(page.locator("#move-on-option").is_hidden())
                    self.assertEqual(page.locator('[data-tower="small"]').get_attribute("aria-pressed"), "true")
                    self.assertEqual(board.evaluate("e => [e.width, e.height]"),
                                     [1125, 700] if width == 390 else [900, 560])

                    click_board(160, 180)
                    self.assertIn("road", page.locator("#game-announcer").inner_text())
                    click_board(200, 80)
                    self.assertEqual(page.locator("#selected-title").inner_text(), "Trail Warden")
                    self.assertEqual(page.locator("#coins").inner_text(), "70")
                    page.locator('[data-speed="5"]').click()
                    page.locator("#wave-button").click()
                    self.assertEqual(page.locator("#wave").inner_text(), "1")
                    page.wait_for_function("window.testEvents.some(event => event.name === 'towerFire')")
                    page.once("dialog", lambda dialog: dialog.accept())
                    page.locator("#reset-button").click()
                    self.assertIn("MAP 2", page.locator("#map-name").inner_text())
                    self.assertEqual(page.evaluate("""() => [window.testSimulation.state.wave,
                      window.testSimulation.state.towers.length, window.testSimulation.state.coins]"""),
                                     [0, 0, 100])
                    self.assertEqual(page.locator("#sound-toggle").get_attribute("data-level"), "0.5")
                    page.set_viewport_size({"width": 1920 if width == 390 else 1440, "height": 900})
                    click_board(200, 80)
                    self.assertEqual(page.locator("#selected-title").inner_text(), "Trail Warden")
                    position = page.evaluate("""() => {
                      const tower = window.testSimulation.state.towers[0];
                      return [tower.x, tower.y];
                    }""")
                    self.assertAlmostEqual(position[0], 200, delta=2)
                    self.assertAlmostEqual(position[1], 80, delta=2)
                    page.evaluate("""() => Object.assign(window.testSimulation.state,
                      {wave: 20, gameState: 'between'})""")
                    page.wait_for_function("!document.querySelector('#move-on-option').hidden")
                    self.assertTrue(page.locator(".move-on-button").is_enabled())
                    self.assertIn("Map 3", page.locator("#move-on-note").inner_text())
                    self.assertEqual(errors, [])
                    page.close()

    def test_progression_to_map_three(self):
        urls = ((ROOT / "index.html").as_uri(),
                f"http://127.0.0.1:{self.server.server_port}/index.html")
        for url in urls:
            for width, height in ((1366, 768), (390, 844)):
                with self.subTest(url=url, width=width):
                    page = self.open_game(f"{url}?map=2", width, height)
                    errors = []
                    page.on("pageerror", lambda error: errors.append(str(error)))
                    board = page.locator("#board")

                    def click_board(x, y):
                        box = board.bounding_box()
                        board.click(position={"x": box["width"] * x / 900,
                                              "y": box["height"] * y / 560})

                    page.locator("#sound-toggle").click()
                    page.locator('[data-speed="5"]').click()
                    click_board(200, 80)
                    page.evaluate("""() => {
                      const sim = window.testSimulation;
                      Object.assign(sim.state, {wave: 19, gameState: 'between'});
                      document.querySelector('.move-on-button').click();
                    }""")
                    self.assertIn("MAP 2", page.locator("#map-name").inner_text())
                    page.evaluate("""() => {
                      const sim = window.testSimulation;
                      Object.assign(sim.state, {wave: 20, gameState: 'playing', spawnRemaining: 0, enemies: []});
                      sim.update(1 / 60);
                    }""")
                    page.wait_for_function("!document.querySelector('#move-on-option').hidden")
                    self.assertTrue(page.locator(".move-on-button").is_enabled())
                    if width == 1366:
                        page.locator("#wave-button").click()
                        self.assertEqual(page.locator("#wave").inner_text(), "21")
                        self.assertIn("MAP 2", page.locator("#map-name").inner_text())
                        page.evaluate("""() => {
                          const sim = window.testSimulation;
                          Object.assign(sim.state, {gameState: 'playing', spawnRemaining: 0, enemies: []});
                          sim.update(1 / 60);
                        }""")
                        page.wait_for_function("!document.querySelector('#move-on-option').hidden")
                    page.evaluate("""() => Object.assign(window.testSimulation.state, {
                      coins: 345, lives: 3, enemies: [{distance: 100, hp: 3, maxHp: 3, level: 1,
                        radius: 12, speed: 0, burnEffects: [{strength: 1, remaining: 1}]}],
                      projectiles: [{x: 80, y: 80, targetX: 100, targetY: 180, type: 'small',
                        damage: 1, life: 0.1, maxLife: 0.1}]
                    })""")
                    page.locator(".move-on-button").click()
                    page.locator("#cutscene-skip").click()
                    page.locator("#cutscene-next-map").click()
                    self.assertEqual(page.locator("#map-name").inner_text(), "MAP 3 · CINDERFORGE")
                    self.assertEqual(page.evaluate("""() => {
                      const state = window.testSimulation.state;
                      return [state.gameState, state.wave, state.coins, state.lives, state.simulationSpeed,
                        state.towers.length, state.enemies.length, state.projectiles.length,
                        window.testScene.selectedTower, window.TowerDefenceRules.pathLength];
                    }"""), ["ready", 0, 100, 20, 1, 0, 0, 0, None, 1378])
                    self.assertEqual(page.locator("#sound-toggle").get_attribute("data-level"), "0.5")
                    self.assertEqual(page.locator("#selected-mode").text_content(), "Placement preview")
                    self.assertTrue(page.locator("#move-on-option").is_hidden())
                    self.assertEqual(board.evaluate("e => [e.width, e.height]"),
                                     [1125, 700] if width == 390 else [900, 560])
                    click_board(240, 200)
                    self.assertIn("road", page.locator("#game-announcer").inner_text())
                    click_board(80, 120)
                    self.assertEqual(page.locator("#selected-title").inner_text(), "Trail Warden")
                    self.assertEqual(page.locator("#coins").inner_text(), "70")
                    page.evaluate("window.testEvents = []")
                    page.locator('[data-speed="5"]').click()
                    page.locator("#wave-button").click()
                    self.assertEqual(page.locator("#wave").inner_text(), "1")
                    page.wait_for_function("window.testEvents.some(event => event.name === 'towerFire')")
                    page.once("dialog", lambda dialog: dialog.accept())
                    page.locator("#reset-button").click()
                    self.assertIn("MAP 3", page.locator("#map-name").inner_text())
                    self.assertEqual(page.evaluate("""() => [window.testSimulation.state.wave,
                      window.testSimulation.state.towers.length, window.testSimulation.state.coins]"""),
                                     [0, 0, 100])
                    self.assertEqual(page.locator("#sound-toggle").get_attribute("data-level"), "0.5")
                    page.set_viewport_size({"width": 1920 if width == 390 else 1440, "height": 900})
                    click_board(80, 120)
                    position = page.evaluate("""() => {
                      const tower = window.testSimulation.state.towers[0];
                      return [tower.x, tower.y];
                    }""")
                    self.assertAlmostEqual(position[0], 80, delta=2)
                    self.assertAlmostEqual(position[1], 120, delta=2)
                    page.evaluate("""() => Object.assign(window.testSimulation.state,
                      {wave: 20, gameState: 'between'})""")
                    page.wait_for_function("!document.querySelector('#move-on-option').hidden")
                    self.assertTrue(page.locator(".move-on-button").is_disabled())
                    self.assertIn("not available", page.locator("#move-on-note").inner_text())
                    self.assertEqual(errors, [])
                    page.close()
