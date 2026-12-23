import functools
import hashlib
import http.server
import tempfile
import threading
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
SNAPSHOT = ROOT / "history" / "first"
PROTOTYPE = ROOT / "history" / "playable-prototype"
PROTOTYPE_DIGEST = "71c4cc5f2c0954ed058508a6c29c80bd7155a27d98e62aee52d3cd2476850ae4"
IMPROVED_VECTOR_GRAPHICS = ROOT / "history" / "improved-vector-graphics"
IMPROVED_VECTOR_GRAPHICS_DIGEST = "6101be91c71f073d71bd63701c54d457206aa10452285645af1a431b646e497d"
ORIGINAL_FILES = {
    "README.md": "07e4ff7795f407439f8e78f6a9f410b5f7c42ac5a95a10964fb15b811bfb4af7",
    "balance-sim.css": "b435d3eb46c5f4b58357a3c71a8d7bcba107e5f21a9d085f63b97a6f1b052866",
    "balance-sim.html": "cdee9a8aa1a9a4998f72c4793fcf35c966dcf5f5f76e874a8e48b973ab16fe47",
    "balance-sim.js": "e6f5ed3aa3c881a95f18cc93572d183347e21dc58478b1fe8bce5e9ee050c262",
    "game.js": "91dc28d9355d6054f12e22fc16f918d345850fefdbc298c0938f060d0de9ba41",
    "index.html": "75f3d27af91682584850fe2acd9ec4238f95cc04b51f95ecd4b66d350c21d31d",
    "style.css": "78b5bc71b2a7c4e12bfd220742ccc12cea316fe3df09703aab18661d2b522c9e",
}


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


class HistorySnapshotTest(unittest.TestCase):
    def test_snapshot_matches_initial_commit(self):
        self.assertEqual({path.name for path in SNAPSHOT.iterdir()}, set(ORIGINAL_FILES))
        for name, digest in ORIGINAL_FILES.items():
            with self.subTest(file=name):
                self.assertEqual(hashlib.sha256((SNAPSHOT / name).read_bytes()).hexdigest(), digest)

    def test_playable_prototype_matches_source_commit(self):
        digest = hashlib.sha256()
        files = sorted(path for path in PROTOTYPE.rglob("*") if path.is_file())
        self.assertEqual(len(files), 38)
        for path in files:
            data = path.read_bytes()
            name = path.relative_to(PROTOTYPE).as_posix()
            digest.update(name.encode() + b"\0" + len(data).to_bytes(8, "big") + data)
        self.assertEqual(digest.hexdigest(), PROTOTYPE_DIGEST)

    def test_improved_vector_graphics_snapshot_is_frozen(self):
        digest = hashlib.sha256()
        files = sorted(path for path in IMPROVED_VECTOR_GRAPHICS.rglob("*") if path.is_file())
        self.assertEqual(len(files), 84)
        for path in files:
            data = path.read_bytes()
            name = path.relative_to(IMPROVED_VECTOR_GRAPHICS).as_posix()
            digest.update(name.encode() + b"\0" + len(data).to_bytes(8, "big") + data)
        self.assertEqual(digest.hexdigest(), IMPROVED_VECTOR_GRAPHICS_DIGEST)

    def test_root_and_snapshot_play_under_pages_subpath(self):
        with tempfile.TemporaryDirectory() as temporary:
            Path(temporary, "TowerDefence").symlink_to(ROOT, target_is_directory=True)
            server = http.server.ThreadingHTTPServer(
                ("127.0.0.1", 0), functools.partial(QuietHandler, directory=temporary))
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                with sync_playwright() as playwright:
                    browser = playwright.chromium.launch()
                    try:
                        base = f"http://127.0.0.1:{server.server_port}/TowerDefence/"
                        for path in ("", "history/first/", "history/playable-prototype/",
                                     "history/improved-vector-graphics/"):
                            with self.subTest(path=path):
                                page = browser.new_page(viewport={"width": 1366, "height": 768})
                                errors = []
                                page.on("pageerror", lambda error: errors.append(str(error)))
                                page.on("response", lambda response: errors.append(
                                    f"{response.status} {response.url}") if response.status >= 400 else None)
                                page.goto(base + path)
                                if path in ("", "history/improved-vector-graphics/"):
                                    page.locator("#start-game").click()
                                if path != "history/first/":
                                    page.locator("#cutscene-skip").click()
                                self.assertEqual(page.locator("#coins").inner_text(), "100")
                                board = page.locator("#board")
                                box = board.bounding_box()
                                board.click(position={"x": box["width"] * 160 / 900,
                                                      "y": box["height"] * 200 / 560})
                                self.assertEqual(page.locator("#coins").inner_text(), "70")
                                page.locator("#wave-button").click()
                                self.assertEqual(page.locator("#wave").inner_text(), "1")
                                self.assertTrue(page.locator("#wave-button").is_disabled())
                                self.assertTrue(board.evaluate("""canvas => {
                                  const ctx = canvas.getContext('2d');
                                  return ctx.getImageData(10, 10, 1, 1).data[3] > 0;
                                }"""))
                                self.assertEqual(errors, [])
                                page.close()
                        page = browser.new_page()
                        errors = []
                        page.on("pageerror", lambda error: errors.append(str(error)))
                        page.on("response", lambda response: errors.append(
                            f"{response.status} {response.url}") if response.status >= 400 else None)
                        page.goto(base + "history/improved-vector-graphics/tower-gallery.html")
                        self.assertGreater(page.locator("#tower-gallery canvas").count(), 0)
                        self.assertGreater(page.locator("#map-gallery canvas").count(), 0)
                        self.assertEqual(errors, [])
                        page.close()
                        page = browser.new_page(viewport={"width": 1366, "height": 768})
                        page.add_init_script("""(() => {
                          const NativeAudio = window.Audio;
                          window.testClips = [];
                          window.Audio = function(...args) {
                            const clip = new NativeAudio(...args);
                            window.testClips.push(clip);
                            return clip;
                          };
                          let Simulation;
                          Object.defineProperty(window, 'TowerDefenceSimulation', {
                            configurable: true,
                            set(Base) { Simulation = class extends Base {
                              constructor(...args) { super(...args); window.testSimulation = this; }
                            }; },
                            get() { return Simulation; },
                          });
                        })();""")
                        errors = []
                        page.on("pageerror", lambda error: errors.append(str(error)))
                        page.on("response", lambda response: errors.append(
                            f"{response.status} {response.url}") if response.status >= 400 else None)
                        page.goto(base + "history/playable-prototype/")
                        self.assertEqual(page.locator("#cutscene").get_attribute("data-scene"), "opening")
                        self.assertFalse(page.locator("#cutscene-voice-enabled").is_checked())
                        page.locator("#cutscene-voice-enabled").check()
                        page.wait_for_function(
                            "window.testClips.length && window.testClips[0].currentTime > 0")
                        self.assertTrue(page.evaluate(
                            "window.testClips[0].currentSrc.includes('/history/playable-prototype/audio/')"))
                        assets = page.evaluate("""async () => Promise.all(
                          Object.values(window.TowerDefenceVoices).map(async url => {
                            const response = await fetch(url);
                            return [url, response.status, (await response.arrayBuffer()).byteLength];
                          }))""")
                        self.assertEqual(len(assets), 25)
                        self.assertTrue(all(status == 200 and size > 0 for _, status, size in assets), assets)
                        page.locator("#cutscene-skip").click()
                        for map_number, scene in ((2, "stonehold"), (3, "forge")):
                            page.evaluate("""() => {
                              const sim = window.testSimulation;
                              Object.assign(sim.state, {wave: 20, gameState: 'playing',
                                spawnRemaining: 0, enemies: []});
                              sim.update(1 / 60);
                            }""")
                            page.wait_for_function("!document.querySelector('#move-on-option').hidden")
                            page.locator(".move-on-button").click()
                            self.assertEqual(page.locator("#cutscene").get_attribute("data-scene"), scene)
                            page.locator("#cutscene-skip").click()
                            self.assertIn(f"MAP {map_number}", page.locator("#map-name").inner_text())
                            page.locator("#wave-button").click()
                            self.assertEqual(page.locator("#wave").inner_text(), "1")
                        self.assertEqual(errors, [])
                        page.close()
                        page = browser.new_page()
                        page.goto(base + "history/first/balance-sim.html")
                        page.wait_for_function(
                            "!document.querySelector('#live-stats-body').textContent.includes('Loading')")
                        self.assertGreater(page.locator("#live-stats-body tr").count(), 0)
                        self.assertTrue(page.frame_locator("#game-frame").locator("#board").is_visible())
                        page.close()
                    finally:
                        browser.close()
            finally:
                server.shutdown()
                server.server_close()
                thread.join()
