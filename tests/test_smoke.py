import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]


class GameSmokeTest(unittest.TestCase):
    def test_narrow_layout_and_controls(self):
        errors = []
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page(viewport={"width": 390, "height": 844})
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto((ROOT / "index.html").as_uri())
                page.locator('[data-tower="fast"]').click()
                self.assertEqual(page.locator('[data-tower="fast"]').get_attribute("aria-pressed"), "true")
                self.assertIn("Gearshot", page.locator("#selection-note").inner_text())
                page.locator('[data-speed="5"]').click()
                self.assertEqual(page.locator('[data-speed="5"]').get_attribute("aria-pressed"), "true")
                page.locator("#reset-button").click()
                self.assertEqual(page.locator('[data-speed="1"]').get_attribute("aria-pressed"), "true")
                self.assertEqual(page.locator('[data-tower="small"]').get_attribute("aria-pressed"), "true")
                self.assertEqual(errors, [])
            finally:
                browser.close()

    def test_tower_cards_and_wave_rules_match_expected_values(self):
        expected = {
            "small": ("Trail Warden", "30", "Damage 1, Targets 1, Speed 1, Range 129"),
            "fast": ("Gearshot", "85", "Damage 1, Targets 1, Speed 3, Range 129"),
            "tall": ("Anvil Spire", "100", "Damage 3, Targets 1, Speed 1.25, Range 159"),
            "wide": ("Twin-Furnace", "115", "Damage 1, Targets 2, Speed 1.5, Range 137"),
        }
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            try:
                page = browser.new_page()
                page.goto((ROOT / "index.html").as_uri())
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
                self.assertEqual([(s["level"], s["hp"]) for s in stats], [(1, 4), (4, 8), (11, 31), (11, 38)])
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
                self.assertIn("Trail Warden tower built", page.locator("#board-message").inner_text())

                page.evaluate("""() => {
                    window.playedCues = [];
                    const play = TowerDefenceAudio.prototype.play;
                    TowerDefenceAudio.prototype.play = function(name, delay) {
                      window.playedCues.push(name);
                      return play.call(this, name, delay);
                    };
                }""")
                page.locator('[data-speed="5"]').click()
                page.locator("#wave-button").click()
                self.assertEqual(page.locator("#wave").inner_text(), "1")
                self.assertTrue(page.locator("#wave-button").is_disabled())
                page.wait_for_function('window.playedCues.includes("towerFire")', timeout=10000)
                self.assertIn("waveStart", page.evaluate("window.playedCues"))

                page.locator("#reset-button").click()
                self.assertEqual(page.locator("#wave").inner_text(), "0")
                self.assertEqual(page.locator("#coins").inner_text(), "100")
                self.assertTrue(page.locator("#wave-button").is_enabled())
                self.assertEqual(errors, [])
            finally:
                browser.close()


if __name__ == "__main__":
    unittest.main()
