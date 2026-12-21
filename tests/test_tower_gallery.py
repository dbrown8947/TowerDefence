import functools
import threading
import unittest
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]


class GalleryHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.startswith("/reference/"):
            self.path = self.path[len("/reference"):]
        super().do_GET()

    def log_message(self, *args):
        pass


class TowerGalleryTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.chromium.launch()
        cls.server = ThreadingHTTPServer(
            ("127.0.0.1", 0), functools.partial(GalleryHandler, directory=str(ROOT)))
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()
        cls.browser.close()
        cls.playwright.stop()

    def test_banner_link_opens_gallery(self):
        urls = [
            (ROOT / "index.html").as_uri(),
            f"http://127.0.0.1:{self.server.server_port}/reference/index.html",
        ]
        for url, width in ((urls[0], 1440), (urls[1], 320)):
            with self.subTest(url=url, width=width):
                page = self.browser.new_page(viewport={"width": width, "height": 900})
                self.addCleanup(page.close)
                page.goto(url)
                page.locator("#start-game").click()
                page.locator("#cutscene-skip").click()
                link = page.get_by_role("link", name="Tower gallery")
                self.assertTrue(link.is_visible())
                self.assertEqual(page.evaluate("document.documentElement.scrollWidth"), width)
                link.focus()
                self.assertTrue(link.evaluate("element => element === document.activeElement"))
                page.keyboard.press("Enter")
                page.wait_for_url("**/tower-gallery.html")
                self.assertTrue(page.url.endswith("/tower-gallery.html"))
                self.assertTrue(page.locator("#tower-gallery").is_visible())
                page.close()

    def test_all_variants_and_facings_render_with_relative_paths(self):
        urls = [
            (ROOT / "tower-gallery.html").as_uri(),
            f"http://127.0.0.1:{self.server.server_port}/reference/tower-gallery.html",
        ]
        for url, width in ((urls[0], 1440), (urls[1], 390)):
            with self.subTest(url=url, width=width):
                page = self.browser.new_page(viewport={"width": width, "height": 900},
                                             device_scale_factor=2)
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                try:
                    page.goto(url)
                    result = page.evaluate("""() => {
                      const expected = Object.entries(TowerDefenceDefinitions.towers).flatMap(
                        ([type, definition]) => [
                          [type, 'base', definition.name],
                          ...Object.entries(TowerDefenceDefinitions.towerUpgrades[type] ?? {})
                            .map(([upgrade, value]) => [type, upgrade, value.name])
                        ]);
                      const actual = [...document.querySelectorAll('#tower-gallery .variant')].map(article => [
                        article.dataset.tower, article.dataset.upgrade,
                        article.querySelector('h3').textContent
                      ]);
                      const images = [...document.querySelectorAll('#tower-gallery canvas')].map(canvas => {
                        const pixels = canvas.getContext('2d').getImageData(
                          0, 0, canvas.width, canvas.height).data;
                        let painted = false, clipped = false;
                        for (let y = 0; y < canvas.height; y++) {
                          for (let x = 0; x < canvas.width; x++) {
                            if (pixels[(y * canvas.width + x) * 4 + 3] > 16) {
                              painted = true;
                              if (x === 0 || y === 0 || x === canvas.width - 1 ||
                                  y === canvas.height - 1) clipped = true;
                            }
                          }
                        }
                        return {painted, clipped, label: canvas.getAttribute('aria-label')};
                      });
                      return {expected, actual, images,
                        controls: document.querySelectorAll('button, select, input').length,
                        facings: [...document.querySelectorAll('#tower-gallery .variant')].map(article =>
                          [...article.querySelectorAll('canvas')].map(c => c.dataset.facing)),
                        overflow: document.documentElement.scrollWidth >
                          document.documentElement.clientWidth,
                        scripts: [...document.scripts].map(script => script.src),
                        simulation: typeof TowerDefenceSimulation};
                    }""")
                    self.assertEqual(result["actual"], result["expected"])
                    self.assertEqual(len(result["images"]),
                                     len(result["expected"]) * 4)
                    self.assertTrue(all(image["painted"] and not image["clipped"] and
                                        image["label"] for image in result["images"]))
                    self.assertEqual(result["facings"],
                                     [["up", "down", "left", "right"]] *
                                     len(result["expected"]))
                    self.assertEqual(result["controls"], 0)
                    self.assertFalse(result["overflow"])
                    self.assertEqual(result["simulation"], "undefined")
                    self.assertFalse(any(script.endswith(("game.js", "simulation.js", "audio.js"))
                                         for script in result["scripts"]))
                    self.assertEqual(errors, [])
                finally:
                    page.close()

    def test_clean_maps_match_renderer_without_gameplay_overlays(self):
        page = self.browser.new_page(device_scale_factor=2)
        try:
            page.goto((ROOT / "tower-gallery.html").as_uri())
            result = page.evaluate("""() => {
              const canvases = [...document.querySelectorAll('#map-gallery canvas')];
              return TowerDefenceDefinitions.maps.map((map, index) => {
                const actual = canvases[index];
                const expected = document.createElement('canvas');
                expected.width = actual.width;
                expected.height = actual.height;
                const ctx = expected.getContext('2d');
                ctx.setTransform(expected.width / map.width, 0, 0,
                  expected.height / map.height, 0, 0);
                const graphics = createMapGraphics({ctx, ...map});
                graphics.setResolution(window.devicePixelRatio);
                graphics.drawBackground();
                return {matches: actual.toDataURL() === expected.toDataURL(),
                  label: actual.getAttribute('aria-label'), name: map.name};
              });
            }""")
            self.assertEqual(page.locator("#map-gallery canvas").count(), len(result))
            self.assertTrue(all(item["matches"] and item["name"] in item["label"]
                                for item in result))
            before = page.locator("#map-gallery canvas").first.evaluate(
                "canvas => canvas.toDataURL()")
            page.reload()
            self.assertEqual(before, page.locator("#map-gallery canvas").first.evaluate(
                "canvas => canvas.toDataURL()"))
        finally:
            page.close()

    def test_current_artwork_uses_the_actual_renderer_and_all_definitions(self):
        page = self.browser.new_page()
        page.add_init_script("""(() => {
          let create;
          window.galleryDraws = [];
          Object.defineProperty(window, 'createTowerGraphics', {
            configurable: true,
            get() { return create; },
            set(factory) {
              create = (ctx, options) => {
                const graphics = factory(ctx, options);
                const draw = graphics.drawTowerArt;
                graphics.drawTowerArt = (type, tower, pose) => {
                  if (!pose.layer) window.galleryDraws.push({type, upgrade: tower.upgrade,
                    facing: pose.facing, angles: pose.angles});
                  draw(type, tower, pose);
                };
                return graphics;
              };
            }
          });
          let definitions;
          Object.defineProperty(window, 'TowerDefenceDefinitions', {
            configurable: true,
            get() { return definitions; },
            set(value) {
              value.towerUpgrades.small.future = {name: 'Future Warden'};
              definitions = value;
            }
          });
        })();""")
        try:
            page.goto((ROOT / "tower-gallery.html").as_uri())
            draws = page.evaluate("window.galleryDraws")
            self.assertEqual(page.locator('[data-upgrade="future"] canvas').count(), 4)
            self.assertTrue(page.evaluate("""() => {
              const actual = document.querySelector('[data-tower="small"] canvas');
              const canvas = document.createElement('canvas');
              canvas.width = actual.width;
              canvas.height = actual.height;
              const ctx = canvas.getContext('2d');
              ctx.setTransform(canvas.width / 320 * 4, 0, 0,
                canvas.height / 320 * 4, canvas.width / 2, canvas.height / 2);
              const graphics = createTowerGraphics(ctx);
              graphics.drawTowerShadow(0, 0, 12);
              graphics.drawTowerArt('small', {type: 'small', x: 0, y: 0, upgrade: null},
                {angles: [-Math.PI / 2, -Math.PI / 2], facing: -Math.PI / 2, recoil: 0, idle: 0});
              return canvas.toDataURL() === actual.toDataURL();
            }"""))
            self.assertEqual(len(draws), page.locator("#tower-gallery canvas").count())
            self.assertTrue(all(draw["angles"] == [draw["facing"], draw["facing"]]
                                for draw in draws))
        finally:
            page.close()

    def test_goblin_levels_and_facings_use_renderer_without_health_bars(self):
        page = self.browser.new_page()
        try:
            page.goto((ROOT / "tower-gallery.html").as_uri())
            result = page.evaluate("""() => {
              const angles = {up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0};
              const articles = [...document.querySelectorAll('#goblin-gallery .variant')];
              const matches = articles.flatMap(article =>
                [...article.querySelectorAll('canvas')].map(actual => {
                  const level = Number(article.dataset.level);
                  const angle = angles[actual.dataset.facing];
                  const canvas = document.createElement('canvas');
                  canvas.width = actual.width;
                  canvas.height = actual.height;
                  const ctx = canvas.getContext('2d');
                  ctx.setTransform(canvas.width / 320 * 4, 0, 0,
                    canvas.height / 320 * 4, canvas.width / 2, canvas.height / 2);
                  const path = [{x: 0, y: 0},
                    {x: Math.cos(angle) * 100, y: Math.sin(angle) * 100}];
                  const goblinPalette = TowerDefenceDefinitions.goblinPalette;
                  const enemy = {level, radius: 11 + Math.min(level, 3),
                    distance: 0, hp: 10, maxHp: 10};
                  createGoblinGraphics({ctx, path, goblinPalette, showHealthBars: false})
                    .drawEnemy(enemy, () => ({x: 0, y: 0}));
                  const clean = canvas.toDataURL();
                  ctx.clearRect(-30, -30, 60, 60);
                  createGoblinGraphics({ctx, path, goblinPalette})
                    .drawEnemy(enemy, () => ({x: 0, y: 0}));
                  return clean === actual.toDataURL() && clean !== canvas.toDataURL();
                }));
              return {matches, levels: articles.map(article => Number(article.dataset.level)),
                count: TowerDefenceDefinitions.goblinPalette.length + 2,
                facings: articles.map(article => [...article.querySelectorAll('canvas')]
                  .map(canvas => canvas.dataset.facing)),
                unique: articles.map(article => new Set([...article.querySelectorAll('canvas')]
                  .map(canvas => canvas.toDataURL())).size)};
            }""")
            self.assertEqual(result["levels"], list(range(1, result["count"] + 1)))
            self.assertTrue(all(result["matches"]))
            self.assertEqual(result["facings"],
                             [["up", "down", "left", "right"]] * result["count"])
            self.assertEqual(result["unique"], [4] * result["count"])
        finally:
            page.close()
