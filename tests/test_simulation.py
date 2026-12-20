import unittest
from pathlib import Path

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]


class SimulationTest(unittest.TestCase):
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
        self.page.add_script_tag(path=str(ROOT / "simulation.js"))
        self.page.evaluate("""() => {
            window.makeSimulation = () => new TowerDefenceSimulation({
              width: 300, height: 300, grid: 40, roadWidth: 63,
              path: [{x: 0, y: 80}, {x: 200, y: 80}],
            });
        }""")

    def tearDown(self):
        self.page.close()

    def test_default_map_geometry(self):
        result = self.page.evaluate("""() => {
            const map = TowerDefenceDefinitions.map;
            const sim = new TowerDefenceSimulation(map);
            return {width: map.width, height: map.height, length: sim.totalPathLength,
                    start: sim.enemyPosition({distance: 0}),
                    end: sim.enemyPosition({distance: sim.totalPathLength})};
        }""")
        self.assertEqual((result["width"], result["height"], result["length"]), (900, 560, 1962))
        self.assertEqual(result["start"], {"x": -18, "y": 92})
        self.assertEqual(result["end"], {"x": 920, "y": 500})

    def test_simulation_runs_without_game_page_or_renderer_and_is_repeatable(self):
        result = self.page.evaluate("""() => {
                    function run() {
                      const sim = makeSimulation();
                      sim.startWave();
                      for (let i = 0; i < 1200; i++) sim.update(1 / 60);
                      return {state: sim.state, events: sim.drainEvents()};
                    }
                    return [run(), run()];
                }""")
        self.assertEqual(result[0], result[1])
        state = result[0]["state"]
        self.assertEqual((state["wave"], state["lives"], state["gameState"]), (1, 13, "between"))
        names = [event["name"] for event in result[0]["events"]]
        self.assertEqual((names[0], names[-1]), ("waveStart", "waveEnd"))
        self.assertEqual(names.count("goblinSpawn"), 7)
        self.assertEqual(names.count("goblinEscape"), 7)

    def test_placement_enforces_road_bounds_spacing_and_price(self):
        result = self.page.evaluate("""() => {
            const sim = makeSimulation();
            sim.addTower(0, 0, "small");
            const outside = sim.state.message;
            sim.addTower(120, 80, "small");
            const road = sim.state.message;
            sim.addTower(158, 198, "small");
            const built = {...sim.state.towers[0]};
            sim.addTower(160, 200, "small");
            const overlap = sim.state.message;
            sim.addTower(240, 200, "wide");
            return {outside, road, built, overlap, price: sim.state.message,
                    coins: sim.state.coins, count: sim.state.towers.length};
        }""")
        self.assertEqual(result["outside"], "Place towers inside the field.")
        self.assertEqual(result["road"], "Keep the tower center off the road.")
        self.assertEqual((result["built"]["x"], result["built"]["y"]), (160, 200))
        self.assertIn("overlap", result["overlap"])
        self.assertIn("115 coins", result["price"])
        self.assertEqual((result["coins"], result["count"]), (70, 1))

    def test_wide_tower_hits_two_leading_enemies_and_awards_rewards(self):
        result = self.page.evaluate("""() => {
            const sim = makeSimulation();
            Object.assign(sim.state, {
              gameState: "playing", wave: 1, spawnRemaining: 0,
              towers: [{x: 80, y: 160, type: "wide", cooldown: 0}],
              enemies: [1, 2, 3].map((level) => ({
                id: String(level), level, hp: 1, maxHp: 1, speed: 0,
                radius: 12, distance: level * 50,
              })),
            });
            sim.update(1 / 60);
            return {state: sim.state, events: sim.drainEvents()};
        }""")
        state = result["state"]
        self.assertEqual([enemy["level"] for enemy in state["enemies"]], [1])
        self.assertEqual((state["kills"], state["coins"], state["lives"]), (2, 111, 20))
        self.assertEqual(len(state["projectiles"]), 2)
        self.assertAlmostEqual(state["towers"][0]["cooldown"], 1.24 / 1.5)
        self.assertEqual(result["events"], [{"name": "towerFire", "towerType": "wide"}])

    def test_tall_tower_damage_and_cooldown(self):
        result = self.page.evaluate("""() => {
            const sim = makeSimulation();
            Object.assign(sim.state, {
              gameState: "playing", wave: 1, spawnRemaining: 0,
              towers: [{x: 80, y: 160, type: "tall", cooldown: 0}],
              enemies: [{id: "a", level: 1, hp: 5, maxHp: 5, speed: 0, radius: 12, distance: 80}],
            });
            sim.update(1 / 60);
            return sim.state;
        }""")
        self.assertEqual(result["enemies"][0]["hp"], 2)
        self.assertAlmostEqual(result["towers"][0]["cooldown"], 1.24 / 1.25)
        self.assertEqual((result["kills"], result["coins"]), (0, 100))

    def test_firing_events_identify_each_tower_type(self):
        events = self.page.evaluate("""() => ["small", "fast", "tall", "wide"].map(type => {
          const sim = makeSimulation();
          Object.assign(sim.state, {
            gameState: "playing", wave: 1, spawnRemaining: 0,
            towers: [{x: 80, y: 160, type, cooldown: 0}],
            enemies: [{id: "a", level: 1, hp: 20, maxHp: 20, speed: 0, radius: 12, distance: 80}],
          });
          sim.update(1 / 60);
          return sim.drainEvents();
        })""")
        self.assertEqual(events, [
            [{"name": "towerFire", "towerType": kind}] for kind in ("small", "fast", "tall", "wide")
        ])

    def test_fast_tower_and_capped_high_level_reward(self):
        result = self.page.evaluate("""() => {
            const sim = makeSimulation();
            Object.assign(sim.state, {
              gameState: "playing", wave: 1, spawnRemaining: 0,
              towers: [{x: 80, y: 160, type: "fast", cooldown: 0}],
              enemies: [{id: "a", level: 8, hp: 1, maxHp: 1, speed: 0, radius: 14, distance: 80}],
            });
            sim.update(1 / 60);
            return {state: sim.state, events: sim.drainEvents()};
        }""")
        self.assertEqual((result["state"]["kills"], result["state"]["coins"]), (1, 106))
        self.assertAlmostEqual(result["state"]["towers"][0]["cooldown"], 1.24 / 3)
        self.assertEqual([event["name"] for event in result["events"]], ["towerFire", "waveEnd"])

    def test_wave_milestone_emits_events_once(self):
        result = self.page.evaluate("""() => {
            const sim = makeSimulation();
            sim.state.wave = 4;
            sim.state.gameState = "between";
            sim.startWave();
            const count = sim.state.spawnRemaining;
            sim.startWave();
            sim.state.spawnRemaining = 0;
            sim.update(1 / 60);
            sim.update(1 / 60);
            return {count, state: sim.state, events: sim.drainEvents()};
        }""")
        self.assertEqual((result["count"], result["state"]["wave"]), (15, 5))
        self.assertEqual(result["state"]["gameState"], "between")
        self.assertIn("Congratulations", result["state"]["message"])
        self.assertEqual(result["events"], [
            {"name": "waveStart"}, {"name": "waveEnd"}, {"name": "milestone", "delay": 0.24},
        ])

    def test_leak_causes_game_over_and_reset_restores_state(self):
        result = self.page.evaluate("""() => {
            const sim = makeSimulation();
            Object.assign(sim.state, {
              gameState: "playing", wave: 3, lives: 1, spawnRemaining: 0,
              enemies: [{id: "escape", level: 1, hp: 4, maxHp: 4, speed: 0, radius: 12, distance: 200}],
            });
            sim.update(1 / 60);
            sim.addTower(160, 200, "small");
            sim.startWave();
            const over = {...sim.state};
            const events = sim.drainEvents();
            sim.reset();
            return {over, events, reset: sim.state, resetEvents: sim.drainEvents()};
        }""")
        self.assertEqual((result["over"]["lives"], result["over"]["gameState"], result["over"]["wave"]), (0, "over", 3))
        self.assertEqual(result["over"]["towers"], [])
        self.assertEqual(result["events"], [{"name": "gameOver"}])
        reset = result["reset"]
        self.assertEqual((reset["lives"], reset["coins"], reset["wave"], reset["gameState"]), (20, 100, 0, "ready"))
        self.assertEqual((reset["towers"], reset["enemies"], result["resetEvents"]), ([], [], []))


if __name__ == "__main__":
    unittest.main()
