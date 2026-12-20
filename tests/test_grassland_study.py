import functools
import http.server
import threading
import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
STUDY = ROOT / "experiments" / "grassland-study" / "index.html"


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


class GrasslandStudyTest(unittest.TestCase):
    def test_animation_tiers_and_controls(self):
        server = http.server.ThreadingHTTPServer(
            ("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(ROOT)))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch()
                try:
                    urls = (STUDY.as_uri(),
                            f"http://127.0.0.1:{server.server_port}/experiments/grassland-study/")
                    for url, size in ((urls[0], (1366, 768)), (urls[1], (390, 844))):
                        with self.subTest(url=url, size=size):
                            page = browser.new_page(viewport={"width": size[0], "height": size[1]})
                            errors = []
                            page.on("pageerror", lambda error: errors.append(str(error)))
                            page.on("response", lambda response: errors.append(
                                f"{response.status} {response.url}") if response.status >= 400 else None)
                            page.goto(url)
                            goblin = page.locator("#goblin")
                            initial = goblin.get_attribute("transform")
                            page.wait_for_function(
                                "start => document.querySelector('#goblin').getAttribute('transform') !== start",
                                arg=initial)
                            page.wait_for_function("document.querySelector('#bolt').getAttribute('opacity') === '1'")
                            page.wait_for_function(
                                "Number(document.querySelector('#impact').getAttribute('opacity')) > 0.3")
                            page.locator("#playback").click()
                            paused = goblin.get_attribute("transform")
                            page.wait_for_timeout(200)
                            self.assertEqual(goblin.get_attribute("transform"), paused)
                            self.assertEqual(page.locator("#playback").get_attribute("aria-pressed"), "true")
                            images = []
                            for tier in ("1", "2", "3"):
                                page.locator("#tier").select_option(tier)
                                self.assertEqual(goblin.get_attribute("class"), f"tier-{tier}")
                                images.append(page.locator("#study").screenshot())
                            self.assertEqual(len(set(images)), 3)
                            page.locator("#playback").click()
                            page.wait_for_function(
                                "start => document.querySelector('#goblin').getAttribute('transform') !== start",
                                arg=paused)
                            self.assertEqual(page.evaluate("document.documentElement.scrollWidth"), size[0])
                            self.assertEqual(errors, [])
                            page.close()
                finally:
                    browser.close()
        finally:
            server.shutdown()
            server.server_close()
            thread.join()
