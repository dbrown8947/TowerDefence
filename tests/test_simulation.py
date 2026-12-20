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

    def test_selling_refunds_a_rounded_down_share_once(self):
        result = self.page.evaluate("""() => {
            const sim = makeSimulation();
            sim.addTower(160, 200, "small");
            const tower = sim.state.towers[0];
            const sold = sim.sellTower(tower);
            const again = sim.sellTower(tower);
            return {sold, again, coins: sim.state.coins, towers: sim.state.towers.length};
        }""")
        self.assertEqual(result, {"sold": True, "again": False, "coins": 92, "towers": 0})

    def test_all_tower_types_can_be_sold_and_removed_from_combat(self):
        result = self.page.evaluate("""() => {
            return ["small", "fast", "tall", "wide"].map(type => {
              const sim = makeSimulation();
              sim.state.coins = 1000;
              sim.addTower(160, 200, type);
              const tower = sim.state.towers[0];
              const price = TowerDefenceDefinitions.towers[type].price;
              sim.sellTower(tower);
              const afterSale = sim.state.coins;
              Object.assign(sim.state, {gameState: "playing", spawnRemaining: 1, spawnTimer: 100,
                enemies: [{distance: 160, hp: 100, maxHp: 100, speed: 0, level: 1}]});
              sim.update(1);
              return {type, price, afterSale, hp: sim.state.enemies[0].hp};
            });
        }""")
        for item in result:
            with self.subTest(tower=item["type"]):
                self.assertEqual(item["afterSale"], 1000 - item["price"] + item["price"] * 3 // 4)
                self.assertEqual(item["hp"], 100)

    def test_upgrades_are_exclusive_and_refund_total_spent(self):
        result = self.page.evaluate("""() => {
            const sim = makeSimulation();
            sim.addTower(160, 200, "small");
            const tower = sim.state.towers[0];
            sim.state.coins = 44;
            const poor = sim.upgradeTower(tower, "captain");
            const message = sim.state.message;
            sim.state.coins = 45;
            const bought = sim.upgradeTower(tower, "captain");
            const other = sim.upgradeTower(tower, "trapper");
            const spent = tower.spent;
            sim.sellTower(tower);
            return {poor, message, bought, other, spent, coins: sim.state.coins};
        }""")
        self.assertFalse(result["poor"])
        self.assertIn("45 coins", result["message"])
        self.assertTrue(result["bought"])
        self.assertFalse(result["other"])
        self.assertEqual((result["spent"], result["coins"]), (75, 56))

    def test_target_priority_selects_only_eligible_enemies_for_all_towers(self):
        results = self.page.evaluate("""() => {
          return ["small", "fast", "tall", "wide"].map(type => {
            const sim = makeSimulation();
            const tower = {x: 80, y: 160, type, cooldown: 0};
            const enemies = [
              {id: "tie-a", distance: 20, hp: 20},
              {id: "tie-b", distance: 20, hp: 20},
              {id: "middle", distance: 80, hp: 20},
              {id: "first", distance: 150, hp: 20},
              {id: "dead", distance: 160, hp: 0},
              {id: "outside", distance: 199, hp: 20},
            ];
            // Use one range for every type so eligibility is identical.
            const definition = {...TowerDefenceDefinitions.towers[type], range: 129};
            sim.state.towers = [tower];
            sim.state.enemies = enemies;
            function shoot() {
              const before = enemies.map(enemy => enemy.hp);
              sim.fireTower(tower, definition);
              return enemies.filter((enemy, index) => enemy.hp < before[index]).map(enemy => enemy.id);
            }
            const first = shoot();
            const changed = sim.setTargetPriority(tower, "last");
            const last = shoot();
            return {type, first, changed, last};
          });
        }""")
        for result in results:
            with self.subTest(tower=result["type"]):
                self.assertTrue(result["changed"])
                self.assertEqual(result["first"], ["middle", "first"] if result["type"] == "wide" else ["first"])
                self.assertEqual(result["last"], ["tie-a", "tie-b"] if result["type"] == "wide" else ["tie-a"])

    def test_target_priority_is_independent_and_survives_upgrade(self):
        result = self.page.evaluate("""() => {
          const sim = makeSimulation();
          sim.state.coins = 1000;
          const a = sim.addTower(160, 200, "small");
          const b = sim.addTower(240, 200, "small");
          const defaults = [a.targetPriority, b.targetPriority];
          sim.setTargetPriority(a, "last");
          sim.upgradeTower(a, "trapper");
          const upgradedPriority = a.targetPriority;
          const enemy = {distance: 160, hp: 20, speed: 0};
          sim.state.enemies = [enemy];
          sim.fireTower(a, TowerDefenceDefinitions.towers.small);
          const effectsBefore = JSON.stringify(enemy.slowEffects);
          sim.setTargetPriority(a, "first");
          const effectsUnchanged = effectsBefore === JSON.stringify(enemy.slowEffects);
          return {defaults, upgraded: a.upgrade, upgradedPriority, preserved: b.targetPriority,
                  afterSwitch: a.targetPriority, effectsUnchanged,
                  rejected: sim.setTargetPriority(b, "invalid"),
                  detached: sim.setTargetPriority({}, "last")};
        }""")
        self.assertEqual(result["defaults"], ["first", "first"])
        self.assertEqual(result["upgraded"], "trapper")
        self.assertEqual(result["upgradedPriority"], "last")
        self.assertEqual(result["preserved"], "first")
        self.assertEqual(result["afterSwitch"], "first")
        self.assertTrue(result["effectsUnchanged"])
        self.assertFalse(result["rejected"])
        self.assertFalse(result["detached"])

    def test_only_placed_trail_wardens_can_upgrade(self):
        result = self.page.evaluate("""() => {
            const sim = makeSimulation();
            sim.state.coins = 1000;
            sim.addTower(160, 200, "fast");
            const otherType = sim.upgradeTower(sim.state.towers[0], "captain");
            const unplaced = sim.upgradeTower({type: "small"}, "trapper");
            return {otherType, unplaced, coins: sim.state.coins};
        }""")
        self.assertEqual(result, {"otherType": False, "unplaced": False, "coins": 915})

    def test_tower_specific_definitions_control_upgrade_transactions(self):
        result = self.page.evaluate("""() => {
          const upgrades = TowerDefenceDefinitions.towerUpgrades;
          upgrades.fast.captain = {name: "Test Gearshot", price: 20};
          upgrades.fast.trapper = {name: "Test Trapper", price: 30};
          const sim = makeSimulation();
          sim.state.coins = 1000;
          const fast = sim.addTower(160, 200, "fast");
          const small = sim.addTower(240, 200, "small");
          sim.setTargetPriority(fast, "last");
          const unavailable = sim.upgradeTower(small, "toString");
          const purchased = sim.upgradeTower(fast, "captain");
          const speed = sim.attackSpeedMultiplier(small);
          const priority = fast.targetPriority;
          const spent = fast.spent;
          sim.sellTower(fast);
          const coins = sim.state.coins;
          const second = sim.addTower(160, 200, "fast");
          sim.upgradeTower(second, "trapper");
          const enemy = {distance: 160, hp: 100, speed: 0};
          sim.state.enemies = [enemy];
          sim.fireTower(second, TowerDefenceDefinitions.towers.fast);
          return {unavailable, purchased, speed, priority, spent, coins, slowed: !!enemy.slowEffects};
        }""")
        self.assertFalse(result["unavailable"])
        self.assertTrue(result["purchased"])
        self.assertEqual(result["speed"], 1)
        self.assertEqual(result["priority"], "last")
        self.assertEqual(result["spent"], 105)
        self.assertEqual(result["coins"], 1000 - 85 - 30 - 20 + 78)
        self.assertFalse(result["slowed"])

    def test_captain_bonuses_stack_additively_and_exclude_self(self):
        result = self.page.evaluate("""() => {
            const sim = makeSimulation();
            const first = {x: 0, y: 0, type: "small", upgrade: "captain", cooldown: 10};
            const second = {x: 100, y: 0, type: "small", upgrade: "captain", cooldown: 10};
            const target = {x: 50, y: 0, type: "fast", cooldown: 10};
            const outside = {x: 230, y: 0, type: "tall", cooldown: 10};
            Object.assign(sim.state, {gameState: "playing", spawnRemaining: 1, spawnTimer: 100,
                towers: [first, second, target, outside]});
            const multipliers = sim.state.towers.map(tower => sim.attackSpeedMultiplier(tower));
            sim.update(1);
            const cooldowns = sim.state.towers.map(tower => tower.cooldown);
            sim.state.towers.splice(1, 1);
            return {multipliers, cooldowns, afterRemoval: sim.attackSpeedMultiplier(target)};
        }""")
        self.assertEqual(result["multipliers"], [1.2, 1.2, 1.4, 1])
        for actual, expected in zip(result["cooldowns"], [8.8, 8.8, 8.6, 9]):
            self.assertAlmostEqual(actual, expected)
        self.assertAlmostEqual(result["afterRemoval"], 1.2)

    def test_trapper_hits_refresh_slow_and_stronger_effects_expire_independently(self):
        result = self.page.evaluate("""() => {
            const sim = makeSimulation();
            const enemy = {distance: 40, speed: 10, hp: 100, maxHp: 100, level: 1};
            const tower = {x: 40, y: 140, type: "small", upgrade: "trapper", cooldown: 0};
            Object.assign(sim.state, {gameState: "playing", spawnRemaining: 1, spawnTimer: 100,
              towers: [tower], enemies: [enemy]});
            sim.fireTower(tower, TowerDefenceDefinitions.towers.small);
            sim.moveEnemy(enemy, 1);
            sim.fireTower(tower, TowerDefenceDefinitions.towers.small);
            const refreshed = enemy.slowEffects.map(effect => ({...effect}));
            sim.applySlow(enemy, 0.75, 0.5);
            sim.moveEnemy(enemy, 1);
            const afterStrong = {distance: enemy.distance, effects: enemy.slowEffects.map(effect => ({...effect}))};
            sim.moveEnemy(enemy, 2.5);
            return {refreshed, afterStrong, finalDistance: enemy.distance, effects: enemy.slowEffects};
        }""")
        self.assertEqual(result["refreshed"], [{"strength": 0.5, "remaining": 3}])
        self.assertAlmostEqual(result["afterStrong"]["distance"], 48.75)
        self.assertEqual(result["afterStrong"]["effects"], [{"strength": 0.5, "remaining": 2}])
        self.assertAlmostEqual(result["finalDistance"], 63.75)
        self.assertEqual(result["effects"], [])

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
