import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]


class GraphicsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.chromium.launch()

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.playwright.stop()

    def setUp(self):
        self.page = self.browser.new_page()
        self.page.add_script_tag(path=str(ROOT / "definitions.js"))
        self.page.add_script_tag(path=str(ROOT / "graphics.js"))
        self.page.evaluate("""() => {
          const canvas = document.createElement("canvas");
          canvas.width = 900;
          canvas.height = 560;
          const context = canvas.getContext("2d");
          const definitions = TowerDefenceDefinitions;
          const cards = Object.keys(definitions.towers).map(type => {
            const card = document.createElement("div");
            card.dataset.tower = type;
            card.innerHTML = '<canvas width="40" height="40" data-tower-icon></canvas>';
            return card;
          });
          window.testGraphics = new TowerDefenceGraphics({
            canvas, ...definitions.map, towers: definitions.towers,
            goblinPalette: definitions.goblinPalette, towerCards: cards,
          });
          window.graphicsCanvas = canvas;
          window.graphicsContext = context;
          window.portraits = cards.map(card => card.querySelector("canvas"));
          window.drawScene = (towers, enemies, time) => testGraphics.render({
            towers, enemies, projectiles: [], placementPreview: null,
            enemyPosition: () => ({x: 400, y: 200}), time,
          });
          window.pixels = (x, y, width, height) =>
            Array.from(context.getImageData(x, y, width, height).data);
          window.difference = (a, b) => a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0);
        }""")

    def tearDown(self):
        self.page.close()

    def test_goblin_stride_follows_distance_and_preserves_labels(self):
        results = self.page.evaluate("""() => {
          return Array.from({length: 11}, (_, i) => {
            const enemy = {level: i + 1, hp: 3, maxHp: 4, radius: 14, distance: 6};
            function sample(distance) {
              enemy.distance = distance;
              drawScene([], [enemy], 1000);
              return {
                body: pixels(380, 180, 40, 35),
                health: pixels(387, 177, 26, 4),
                label: pixels(395, 202, 10, 8),
              };
            }
            const left = sample(6), right = sample(18), repeated = sample(30);
            return {
              stride: difference(left.body, right.body),
              repeated: difference(left.body, repeated.body),
              health: difference(left.health, right.health),
              label: difference(left.label, right.label),
            };
          });
        }""")
        for level, result in enumerate(results, 1):
            with self.subTest(level=level):
                self.assertGreater(result["stride"], 1000)
                self.assertEqual((result["repeated"], result["health"], result["label"]), (0, 0, 0))

    def test_goblins_face_the_current_segment_through_turns(self):
        result = self.page.evaluate("""() => {
          const context = graphicsContext;
          const originalScale = context.scale.bind(context);
          const scales = [];
          context.scale = (x, y) => { scales.push([x, y]); originalScale(x, y); };
          const distances = [0, 235.99, 236, 236.01, 380, 380.01, 616.01,
                             740.01, 990.01, 1286, 1286.01, 1470,
                             1470.01, 1562.01, 1962, 2000];
          const enemy = {level: 7, hp: 3, maxHp: 4, radius: 14, distance: 0};
          const facings = distances.map(distance => {
            enemy.distance = distance;
            scales.length = 0;
            drawScene([], [enemy], 1000);
            return scales.length ? scales[0][0] : 0;
          });
          function sample(distance) {
            enemy.distance = distance;
            drawScene([], [enemy], 1000);
            return {body: pixels(380, 180, 40, 35),
                    health: pixels(387, 177, 26, 4), label: pixels(395, 202, 10, 8)};
          }
          const right = sample(6), down = sample(246), up = sample(630), left = sample(1302);
          return {
            facings, sideDifference: difference(right.body, left.body),
            frontDifference: difference(right.body, down.body),
            verticalDifference: difference(down.body, up.body),
            healthDifferences: [down, up, left].map(image => difference(right.health, image.health)),
            labelDifferences: [down, up, left].map(image => difference(right.label, image.label)),
          };
        }""")
        self.assertEqual(result["facings"], [1, 1, 1, 0, 0, 1, 0, 1, 0, 0, -1, -1, 0, 1, 1, 1])
        self.assertGreater(result["sideDifference"], 1000)
        self.assertGreater(result["frontDifference"], 1000)
        self.assertEqual(result["verticalDifference"], 0)
        self.assertEqual(result["healthDifferences"], [0, 0, 0])
        self.assertEqual(result["labelDifferences"], [0, 0, 0])

    def test_running_feet_alternate_on_both_horizontal_segments(self):
        differences = self.page.evaluate("""() => {
          return [6, 1302].map(distance => {
            const enemy = {level: 3, hp: 3, maxHp: 4, radius: 14, distance};
            drawScene([], [enemy], 1000);
            const first = pixels(385, 210, 30, 7);
            enemy.distance += 12;
            drawScene([], [enemy], 1000);
            return difference(first, pixels(385, 210, 30, 7));
          });
        }""")
        self.assertTrue(all(change > 500 for change in differences))

    def test_tower_reactions_aim_at_actual_projectile_targets(self):
        results = self.page.evaluate("""() => {
          const context = graphicsContext;
          const originalRotate = context.rotate.bind(context);
          const rotations = [];
          context.rotate = angle => { rotations.push(angle); originalRotate(angle); };
          const portraitBefore = portraits.map(canvas => canvas.toDataURL());
          const results = [];
          for (const type of ["small", "fast", "tall", "wide"]) {
            testGraphics.clearAnimations();
            const tower = {x: 400, y: 200, type, cooldown: 0};
            const projectiles = [{x: 400, y: 200, type, targetX: 400, targetY: 100}];
            if (type === "wide") projectiles.push({x: 400, y: 200, type, targetX: 300, targetY: 200});
            drawScene([tower], [], 1000);
            const before = pixels(375, 175, 50, 50);
            drawScene([tower], [], 1600);
            const idle = pixels(375, 175, 50, 50);
            testGraphics.observeProjectiles(projectiles, 1000);
            rotations.length = 0;
            drawScene([tower], [], 1130);
            const during = pixels(375, 175, 50, 50);
            const attackRotations = rotations.slice();
            testGraphics.observeProjectiles(projectiles, 1200);
            drawScene([tower], [], 1260);
            const after = pixels(375, 175, 50, 50);
            testGraphics.observeProjectiles(projectiles, 1500);
            drawScene([tower], [], 1260);
            const afterDuplicate = pixels(375, 175, 50, 50);
            testGraphics.clearAnimations();
            rotations.length = 0;
            drawScene([tower], [], 1260);
            results.push({type, attackRotations, resetRotation: rotations[0],
                          idle: difference(before, idle), changed: difference(before, during),
                          settled: difference(during, after), duplicate: difference(after, afterDuplicate)});
          }
          return {results, portraitsStable: portraits.every((canvas, i) => canvas.toDataURL() === portraitBefore[i])};
        }""")
        self.assertTrue(results["portraitsStable"])
        for result in results["results"]:
            with self.subTest(tower=result["type"]):
                self.assertGreater(result["changed"], 1000)
                self.assertGreater(result["settled"], 1000)
                self.assertGreater(result["idle"], 100)
                self.assertEqual(result["duplicate"], 0)
                self.assertAlmostEqual(result["resetRotation"], -0.45 if result["type"] == "tall" else 0)
                if result["type"] == "tall":
                    self.assertAlmostEqual(result["attackRotations"][0], -1.57079632679 + 0.45, places=5)
                else:
                    self.assertAlmostEqual(result["attackRotations"][0], -1.57079632679, places=5)
                if result["type"] == "wide":
                    self.assertAlmostEqual(result["attackRotations"][1], 3.14159265359, places=5)


if __name__ == "__main__":
    unittest.main()
