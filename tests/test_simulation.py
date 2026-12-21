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

    def test_wave_health_curve_preserves_early_waves_and_hits_approved_milestones(self):
        result = self.page.evaluate("""() => {
          const rules = TowerDefenceDefinitions;
          const stats = wave => [rules.enemyStatsForWave(wave, 2).hp,
                                 rules.enemyStatsForWave(wave, 1).hp];
          return {
            early: Array.from({length: 20}, (_, i) => stats(i + 1)),
            later: Array.from({length: 80}, (_, i) => stats(i + 21)),
            unchanged: [20, 21, 30, 50, 100].map(wave => [
              rules.enemyStatsForWave(wave, 2).speed,
              rules.enemyStatsForWave(wave, 1).speed,
              rules.enemySpawnIntervalForWave(wave),
              rules.enemyCountForWave(wave),
            ]),
          };
        }""")
        self.assertEqual(result["early"], [
            [4, 4], [4, 4], [5, 6], [5, 6], [7, 8], [7, 8], [8, 9], [8, 9],
            [9, 10], [10, 11], [11, 12], [12, 13], [14, 15], [14, 16],
            [18, 19], [19, 20], [21, 23], [22, 24], [25, 27], [29, 31],
        ])
        for wave, hp in ((30, 57), (40, 84), (50, 112), (60, 140),
                         (70, 167), (80, 195), (90, 222), (100, 250)):
            self.assertEqual(result["later"][wave - 21], [hp, hp + 2])
        self.assertTrue(all(b[0] > a[0] and b[1] > a[1]
                            for a, b in zip([result["early"][-1], *result["later"]],
                                            result["later"])))
        for actual, expected in zip(result["unchanged"], [
            [159.85, 162.15, 0.46, 45], [169.25125, 171.58575, 0.45, 47],
            [249.9525, 252.5975, 0.36, 65], [481.9075, 485.2425, 0.32, 105],
            [1363.67, 1368.73, 0.32, 205],
        ]):
            for value, baseline in zip(actual, expected):
                self.assertAlmostEqual(value, baseline)

    def test_wave_one_hundred_completes_run_without_starting_another(self):
        result = self.page.evaluate("""() => {
          const sim = makeSimulation();
          sim.state.coins = 1000;
          const tower = sim.addTower(160, 200, "small");
          Object.assign(sim.state, {wave: 99, gameState: "between"});
          sim.startWave();
          const started = [sim.state.wave, sim.state.gameState, sim.state.spawnRemaining];
          sim.state.spawnRemaining = 0;
          sim.state.bossPending = false;
          sim.update(1 / 60);
          const completed = [sim.state.wave, sim.state.gameState, sim.state.message];
          sim.startWave();
          const actions = [sim.addTower(200, 200, "small"), sim.sellTower(tower),
            sim.upgradeTower(tower, "captain"), sim.setTargetPriority(tower, "last")];
          return {started, completed, wave: sim.state.wave, state: sim.state.gameState, actions,
                  events: sim.drainEvents().map(event => event.name)};
        }""")
        self.assertEqual(result["started"], [100, "playing", 205])
        self.assertEqual(result["completed"], [100, "complete", "All 100 waves cleared!"])
        self.assertEqual((result["wave"], result["state"]), (100, "complete"))
        self.assertEqual(result["actions"], [None, False, False, False])
        self.assertEqual(result["events"].count("waveEnd"), 1)

    def test_boss_wave_schedule_and_normal_sequence(self):
        result = self.page.evaluate("""() => {
          const rules = TowerDefenceDefinitions;
          return [1, 4, 5, 6, 9, 10, 11, 15, 100].map(wave => {
            const sim = makeSimulation();
            Object.assign(sim.state, {wave: wave - 1, gameState: 'between'});
            sim.startWave();
            const pending = sim.state.bossPending, count = sim.state.spawnRemaining;
            sim.update(rules.balance.initialEnemySpawnDelay);
            const first = sim.state.enemies[0];
            const remaining = sim.state.spawnRemaining;
            const expected = Array.from({length: count}, (_, i) =>
              rules.enemyStatsForWave(wave, count - i));
            const actual = [];
            if (!pending) actual.push({level:first.level, hp:first.hp, speed:first.speed});
            while (sim.state.spawnRemaining) {
              sim.spawnEnemy();
              const e = sim.state.enemies.at(-1);
              actual.push({level:e.level, hp:e.hp, speed:e.speed});
            }
            const base = rules.enemyStatsForWave(wave, 2);
            return {wave, pending, count, remaining, first,
              same: JSON.stringify(actual) === JSON.stringify(expected),
              hp: base.hp, speed: base.speed,
              unique: new Set(sim.state.enemies.map(e => e.id)).size === sim.state.enemies.length};
          });
        }""")
        for item in result:
            boss = item["wave"] in (5, 10, 15, 100)
            self.assertEqual(item["pending"], boss)
            self.assertEqual(item["remaining"], item["count"] - (not boss))
            self.assertEqual(bool(item["first"].get("isBoss")), boss)
            if boss:
                multiplier = 2 if item["wave"] == 5 else 3
                self.assertEqual(item["first"]["hp"], multiplier * item["hp"])
                self.assertEqual(item["first"]["maxHp"], multiplier * item["hp"])
                self.assertAlmostEqual(item["first"]["speed"], .75 * item["speed"])
            self.assertTrue(item["same"] and item["unique"])
        self.assertEqual(self.page.evaluate("""() =>
          Array.from({length:100}, (_, i) => i + 1).filter(TowerDefenceDefinitions.isBossWave)
        """), list(range(5, 101, 5)))

    def test_wave_lineup_matches_spawned_profiles_without_side_effects(self):
        result = self.page.evaluate("""() => {
          const rules = TowerDefenceDefinitions;
          return [1, 3, 4, 5, 6, 9, 10, 15, 20, 100].map(wave => {
            const sim = makeSimulation();
            Object.assign(sim.state, {wave: wave - 1, gameState: 'between'});
            const before = JSON.stringify(sim.state);
            const random = Math.random;
            let randomCalls = 0, preview;
            Math.random = () => { randomCalls++; return 0.5; };
            try { preview = rules.waveLineupForWave(wave); }
            finally { Math.random = random; }
            const unchanged = JSON.stringify(sim.state) === before && sim.events.length === 0;
            sim.startWave();
            if (sim.state.bossPending) sim.spawnEnemy(true);
            while (sim.state.spawnRemaining) sim.spawnEnemy();
            const boss = sim.state.enemies.find(enemy => enemy.isBoss);
            const groups = [];
            for (const enemy of sim.state.enemies.filter(enemy => !enemy.isBoss)) {
              const {level, hp, speed} = enemy;
              let group = groups.find(item => item.level === level && item.hp === hp && item.speed === speed);
              if (group) group.count++;
              else groups.push({level, hp, speed, count:1});
            }
            return {wave, preview, groups, randomCalls, unchanged,
              actualCount:sim.state.enemies.length,
              bossCount:sim.state.enemies.filter(enemy => enemy.isBoss).length,
              boss:boss ? {level:boss.level, hp:boss.hp, speed:boss.speed} : null};
          });
        }""")
        for item in result:
            preview = item["preview"]
            self.assertEqual(preview["wave"], item["wave"])
            self.assertEqual(preview["groups"], item["groups"])
            self.assertEqual(preview["boss"], item["boss"])
            self.assertEqual(preview["totalCount"], item["actualCount"])
            self.assertEqual(item["bossCount"], int(item["wave"] % 5 == 0))
            self.assertTrue(item["unchanged"])
            self.assertEqual(item["randomCalls"], 0)
        wave10 = next(item["preview"] for item in result if item["wave"] == 10)
        self.assertEqual([(group["count"], group["hp"]) for group in wave10["groups"]],
                         [(7, 11), (18, 10)])
        self.assertEqual((wave10["totalCount"], wave10["boss"]["hp"]), (26, 30))

    def test_pending_boss_blocks_completion_and_reset_clears_it(self):
        result = self.page.evaluate("""() => {
          const sim = makeSimulation();
          Object.assign(sim.state, {wave: 9, gameState: 'between'});
          sim.startWave();
          sim.state.spawnRemaining = 0;
          sim.update(0);
          const before = [sim.state.gameState, sim.state.bossPending];
          sim.reset();
          return [before, sim.state.bossPending, sim.state.spawnRemaining];
        }""")
        self.assertEqual(result, [["playing", True], False, 0])

    def test_boss_wave_announces_the_incoming_boss(self):
        messages = self.page.evaluate("""() => [4, 5, 6, 10, 11, 15].map(wave => {
          const sim = makeSimulation();
          Object.assign(sim.state, {wave:wave-1, gameState:'between'});
          sim.startWave();
          return sim.state.message;
        })""")
        self.assertNotIn("boss", messages[0])
        self.assertIn("boss", messages[1])
        self.assertNotIn("boss", messages[2])
        self.assertIn("boss", messages[3])
        self.assertNotIn("boss", messages[4])
        self.assertIn("boss", messages[5])

    def test_boss_death_snapshot_and_reward_are_recorded_once(self):
        result = self.page.evaluate("""() => {
          const sim = makeSimulation();
          Object.assign(sim.state, {wave: 9, gameState: 'between'});
          sim.startWave();
          sim.spawnEnemy(true);
          const boss = sim.state.enemies[0], coins = sim.state.coins;
          const tower = {kills:0, damageDealt:0}, hp = boss.hp;
          sim.damageEnemy(tower, boss, hp);
          sim.update(0);
          const deaths = sim.drainDeaths(), reward = sim.state.coins - coins;
          sim.update(0);
          return {deaths, reward, expected:TowerDefenceDefinitions.killRewardForLevel(boss.level),
            kills:sim.state.kills, tower, hp, repeated:sim.drainDeaths()};
        }""")
        self.assertEqual(result["reward"], result["expected"])
        self.assertEqual(result["kills"], 1)
        self.assertEqual(result["tower"], {"kills": 1, "damageDealt": result["hp"]})
        self.assertEqual(result["repeated"], [])
        self.assertTrue(result["deaths"][0]["isBoss"])
        self.assertEqual(result["deaths"][0]["visualScale"], 2.25)

    def test_boss_spawns_on_schedule_can_be_overtaken_and_takes_status_effects(self):
        result = self.page.evaluate("""() => {
          const sim = new TowerDefenceSimulation({width:20000,height:300,roadWidth:63,
            path:[{x:0,y:80},{x:20000,y:80}]});
          Object.assign(sim.state, {wave:9, gameState:'between'});
          sim.startWave();
          const delay = TowerDefenceDefinitions.balance.initialEnemySpawnDelay;
          const interval = TowerDefenceDefinitions.enemySpawnIntervalForWave(10);
          sim.update(delay - .001);
          const before = sim.state.enemies.length;
          sim.update(.002);
          const boss = sim.state.enemies[0], afterBoss = sim.state.enemies.length;
          sim.update(interval - .001);
          const beforeNext = sim.state.enemies.length;
          sim.update(.002);
          const normal = sim.state.enemies[1], afterNext = sim.state.enemies.length;
          sim.moveEnemy(boss, 10); sim.moveEnemy(normal, 10);
          const overtook = normal.distance > boss.distance;
          const distance = boss.distance, hp = boss.hp;
          sim.applySlow(boss, .5, 1);
          sim.applyBurn(boss, 2, 1);
          sim.moveEnemy(boss, 1); sim.advanceBurn(boss, 1);
          return {before,afterBoss,beforeNext,afterNext,overtook,
            moved:boss.distance-distance, speed:boss.speed, damage:hp-boss.hp};
        }""")
        self.assertEqual([result[k] for k in ("before", "afterBoss", "beforeNext", "afterNext")], [0, 1, 1, 2])
        self.assertTrue(result["overtook"])
        self.assertAlmostEqual(result["moved"], result["speed"] * .5)
        self.assertEqual(result["damage"], 2)

    def test_boss_burn_sources_credit_damage_and_lethal_kill_once(self):
        result = self.page.evaluate("""() => {
          const sim = makeSimulation();
          Object.assign(sim.state, {wave:9, gameState:'between'});
          sim.startWave();
          sim.spawnEnemy(true);
          const boss = sim.state.enemies[0], towers = [{}, {}, {}];
          boss.hp = 3;
          towers.forEach(tower => sim.applyBurn(boss, 1, 2, tower));
          sim.advanceBurn(boss, 1);
          sim.update(0);
          const deaths = sim.drainDeaths();
          sim.update(0);
          return {towers, kills:sim.state.kills, deaths:deaths.length,
                  bossDeath:deaths[0]?.isBoss, repeated:sim.drainDeaths().length};
        }""")
        self.assertEqual(result, {"towers": [{"damageDealt": 1}, {"damageDealt": 1},
                                             {"damageDealt": 1, "kills": 1}],
                                  "kills": 1, "deaths": 1, "bossDeath": True, "repeated": 0})

    def test_tower_totals_count_actual_direct_splash_and_lethal_damage(self):
        result = self.page.evaluate("""() => {
          const sim = makeSimulation();
          sim.state.coins = 1000;
          const tower = sim.addTower(160, 200, "tall");
          tower.upgrade = "shockwave";
          sim.state.enemies = [
            {distance: 80, hp: 2, level: 1},
            {distance: 60, hp: 1, level: 1},
          ];
          sim.fireTower(tower, TowerDefenceDefinitions.towers.tall);
          const totals = [tower.kills, tower.damageDealt];
          sim.fireTower(tower, TowerDefenceDefinitions.towers.tall);
          sim.state.gameState = "playing";
          sim.state.spawnRemaining = 1;
          sim.state.spawnTimer = 100;
          sim.update(1 / 60);
          return {totals, after: [tower.kills, tower.damageDealt], kills: sim.state.kills};
        }""")
        self.assertEqual(result, {"totals": [2, 3], "after": [2, 3], "kills": 2})

    def test_burn_sources_contribute_in_order_with_lethal_attribution(self):
        result = self.page.evaluate("""() => {
          const sim = makeSimulation();
          sim.state.coins = 1000;
          const a = sim.addTower(160, 200, "ember"), b = sim.addTower(200, 200, "ember");
          const enemy = {distance: 80, hp: 3, level: 1};
          sim.applyBurn(enemy, 1, 4, a);
          sim.applyBurn(enemy, 2, 1.5, b);
          sim.advanceBurn(enemy, 2);
          const refresh = {distance: 80, hp: 1, level: 1};
          sim.applyBurn(refresh, 1, 2, a);
          sim.applyBurn(refresh, 1, 2, b);
          sim.advanceBurn(refresh, 1);
          return {a: [a.kills, a.damageDealt], b: [b.kills, b.damageDealt],
                  hp: [enemy.hp, refresh.hp]};
        }""")
        self.assertEqual(result, {"a": [1, 2], "b": [1, 2], "hp": [0, 0]})

    def test_burn_source_refresh_cap_replacement_and_sale(self):
        result = self.page.evaluate("""() => {
          const sim = makeSimulation();
          sim.state.coins = 1000;
          const towers = [40, 80, 120, 160, 200].map(x => sim.addTower(x, 200, "ember"));
          const enemy = {distance: 80, hp: 100, level: 1};
          sim.applyBurn(enemy, 1, 2, towers[0]);
          sim.advanceBurn(enemy, 0.5);
          sim.applyBurn(enemy, 1, 2, towers[0]);
          sim.applyBurn(enemy, 1, 2, towers[1]);
          sim.applyBurn(enemy, 2, 2, towers[2]);
          sim.applyBurn(enemy, 1, 2, towers[3]);
          const before = enemy.burnEffects.map(effect => effect.strength);
          sim.applyBurn(enemy, 2, 2, towers[4]);
          sim.sellTower(towers[1]);
          sim.advanceBurn(enemy, 1.5);
          const after = enemy.burnEffects.map(effect => effect.strength);
          sim.advanceBurn(enemy, 0.5);
          return {before, after, hp: enemy.hp, effects: enemy.burnEffects.length,
                  totals: towers.map(tower => [tower.kills, tower.damageDealt])};
        }""")
        self.assertEqual(result, {"before": [1, 1, 2], "after": [1, 2, 2], "hp": 90,
                                  "effects": 0, "totals": [[0, 0], [0, 2], [0, 4], [0, 0], [0, 4]]})

    def test_burn_overkill_credits_only_actual_damage_and_one_kill(self):
        result = self.page.evaluate("""() => {
          const sim = makeSimulation();
          const a = {}, b = {}, c = {};
          const enemy = {distance: 80, hp: 2.5, level: 1};
          sim.applyBurn(enemy, 1, 2, a);
          sim.applyBurn(enemy, 2, 2, b);
          sim.applyBurn(enemy, 2, 2, c);
          sim.advanceBurn(enemy, 2);
          return {totals: [a, b, c], ticks: sim.state.projectiles.map(p => p.damage)};
        }""")
        self.assertEqual(result, {"totals": [{"damageDealt": 1}, {"damageDealt": 1.5, "kills": 1}, {}],
                                  "ticks": [1, 2]})

    def test_wildfire_burn_kills_credit_the_tower_that_applied_them(self):
        result = self.page.evaluate("""() => {
          const sim = makeSimulation();
          sim.state.coins = 1000;
          const tower = sim.addTower(80, 200, "ember");
          tower.upgrade = "wildfire";
          sim.state.enemies = [
            {distance: 80, hp: 2, level: 1},
            {distance: 60, hp: 1, level: 1},
          ];
          sim.fireTower(tower, TowerDefenceDefinitions.towers.ember);
          sim.state.enemies.forEach(enemy => sim.advanceBurn(enemy, 1));
          return [tower.kills, tower.damageDealt, ...sim.state.enemies.map(enemy => enemy.hp)];
        }""")
        self.assertEqual(result, [2, 3, 0, 0])

    def test_death_queue_records_kills_once_but_not_escaped_goblins(self):
        result = self.page.evaluate("""() => {
          const sim = makeSimulation();
          sim.state.coins = 1000;
          const tower = sim.addTower(80, 200, "tall");
          tower.upgrade = "shockwave";
          sim.state.enemies = [
            {distance: 80, hp: 2, level: 2, speed: 0, radius: 13},
            {distance: 60, hp: 1, level: 3, speed: 0, radius: 14},
            {distance: 10, hp: 1, level: 1, speed: 0, radius: 12},
            {distance: 200, hp: 1, level: 1, speed: 0, radius: 12},
          ];
          sim.fireTower(tower, TowerDefenceDefinitions.towers.tall);
          sim.applyBurn(sim.state.enemies[2], 1, 2, tower);
          sim.advanceBurn(sim.state.enemies[2], 1);
          Object.assign(sim.state, {gameState: "playing", spawnRemaining: 1, spawnTimer: 100});
          tower.cooldown = 100;
          sim.update(1 / 60);
          const deaths = sim.drainDeaths();
          sim.update(1 / 60);
          return {deaths, repeated: sim.drainDeaths(), kills: sim.state.kills, lives: sim.state.lives};
        }""")
        self.assertEqual(result["deaths"], [
            {"x": 80, "y": 80, "distance": 80, "level": 2, "radius": 13},
            {"x": 60, "y": 80, "distance": 60, "level": 3, "radius": 14},
            {"x": 10, "y": 80, "distance": 10, "level": 1, "radius": 12},
        ])
        self.assertEqual((result["repeated"], result["kills"], result["lives"]), ([], 3, 19))

    def test_ember_burn_tick_boundaries_refresh_and_expiration(self):
        result = self.page.evaluate("""() => {
          const sim = makeSimulation();
          const enemy = {distance: 80, hp: 20, level: 1};
          sim.applyBurn(enemy, 1, 2);
          sim.advanceBurn(enemy, 0.75);
          const before = enemy.hp;
          sim.applyBurn(enemy, 1, 2);
          sim.advanceBurn(enemy, 0.25);
          const first = enemy.hp;
          sim.advanceBurn(enemy, 1);
          const second = enemy.hp;
          sim.advanceBurn(enemy, 0.75);
          const expired = {hp: enemy.hp, effects: enemy.burnEffects.length, timer: enemy.burnTickRemaining ?? null};
          sim.applyBurn(enemy, 1, 2);
          sim.advanceBurn(enemy, 2);
          return {before, first, second, expired, reapplied: enemy.hp,
            ticks: sim.state.projectiles.map(p => p.damage)};
        }""")
        self.assertEqual(result, {"before": 20, "first": 19, "second": 18,
                                  "expired": {"hp": 18, "effects": 0, "timer": None},
                                  "reapplied": 16, "ticks": [1, 1, 1, 1]})

    def test_burn_same_source_refresh_replaces_strength(self):
        result = self.page.evaluate("""() => {
          const sim = makeSimulation();
          const enemy = {distance: 80, hp: 30, level: 1};
          sim.applyBurn(enemy, 1, 4);
          sim.applyBurn(enemy, 3, 1.5);
          sim.advanceBurn(enemy, 3);
          return {hp: enemy.hp, ticks: sim.state.projectiles.map(p => p.damage),
                  effects: enemy.burnEffects};
        }""")
        self.assertEqual(result["hp"], 27)
        self.assertEqual(result["ticks"], [3])
        self.assertEqual(result["effects"], [])

    def test_ember_targeting_speed_sale_and_burn_kill_reward(self):
        result = self.page.evaluate("""() => {
          const sim = makeSimulation();
          const definition = TowerDefenceDefinitions.towers.ember;
          sim.state.coins = 110;
          const tower = sim.addTower(160, 200, "ember");
          const start = sim.state.coins;
          const enemies = [{distance: 115, hp: 10, level: 1, speed: 0},
                           {distance: 160, hp: 2, level: 2, speed: 0}];
          sim.state.enemies = enemies;
          sim.fireTower(tower, definition);
          const first = enemies.map(e => e.hp);
          sim.setTargetPriority(tower, "last");
          sim.fireTower(tower, definition);
          const last = enemies.map(e => e.hp);
          sim.state.towers.push({type: "small", upgrade: "captain", x: 120, y: 200});
          const multiplier = sim.attackSpeedMultiplier(tower);
          Object.assign(sim.state, {gameState: "playing", spawnRemaining: 1, spawnTimer: 100});
          tower.cooldown = 100;
          sim.update(1);
          const reward = {coins: sim.state.coins, kills: sim.state.kills, enemies: sim.state.enemies.length};
          sim.sellTower(tower);
          return {definition, start, first, last, multiplier, reward, sold: sim.state.coins};
        }""")
        self.assertEqual([result["definition"][key] for key in ("price", "damage", "targets", "speed", "range")],
                         [110, 1, 1, 1, 129])
        self.assertEqual((result["start"], result["first"], result["last"]), (0, [10, 1], [9, 1]))
        self.assertAlmostEqual(result["multiplier"], 1.2)
        self.assertEqual(result["reward"], {"coins": 5, "kills": 1, "enemies": 1})
        self.assertEqual(result["sold"], 87)

    def test_ember_shots_carry_upgrade_for_visuals(self):
        result = self.page.evaluate("""() => [null, 'forgefire', 'wildfire'].map(upgrade => {
          const sim = makeSimulation(), definition = TowerDefenceDefinitions.towers.ember;
          const tower = {x: 120, y: 120, type: 'ember', upgrade};
          sim.state.enemies = [{distance: 80, hp: 100, level: 1}];
          sim.fireTower(tower, definition);
          const shot = sim.state.projectiles[0];
          return {upgrade: shot.upgrade ?? null, damage: shot.damage};
        })""")
        self.assertEqual([shot["upgrade"] for shot in result], [None, "forgefire", "wildfire"])
        self.assertEqual([shot["damage"] for shot in result], [1, 1, 1])

    def test_ember_upgrade_transactions_and_priority(self):
        results = self.page.evaluate("""() => ["forgefire", "wildfire"].map(branch => {
          const sim = makeSimulation();
          sim.state.coins = 110;
          const tower = sim.addTower(160, 200, "ember");
          sim.setTargetPriority(tower, "last");
          sim.state.coins = 164;
          const poor = sim.upgradeTower(tower, branch);
          sim.state.coins = 165;
          const bought = sim.upgradeTower(tower, branch);
          const second = sim.upgradeTower(tower, branch === "forgefire" ? "wildfire" : "forgefire");
          const priority = tower.targetPriority;
          const spent = tower.spent;
          sim.sellTower(tower);
          return {poor, bought, second, priority, spent, coins: sim.state.coins};
        })""")
        for result in results:
            self.assertEqual(result, {"poor": False, "bought": True, "second": False,
                                      "priority": "last", "spent": 275, "coins": 206})

    def test_forgefire_and_wildfire_burn_strength_and_splash(self):
        result = self.page.evaluate("""() => {
          const sim = makeSimulation();
          const definition = TowerDefenceDefinitions.towers.ember;
          const tower = {type: "ember", x: 100, y: 208, upgrade: "wildfire", targetPriority: "last"};
          const enemies = [
            {id: "primary", distance: 100, hp: 10, level: 1},
            {id: "boundary", distance: 150, hp: 10, level: 1},
            {id: "outside", distance: 150.01, hp: 10, level: 1},
            {id: "dead", distance: 110, hp: 0, level: 1},
          ];
          sim.state.enemies = enemies;
          sim.fireTower(tower, definition);
          const after = enemies.map(e => ({hp: e.hp, burn: (e.burnEffects ?? []).map(effect => ({...effect}))}));
          tower.upgrade = "forgefire";
          sim.fireTower(tower, definition);
          sim.advanceBurn(enemies[0], 1);
          const strongerTick = enemies[0].hp;
          sim.advanceBurn(enemies[0], 0.5);
          sim.applyBurn(enemies[0], 1, 2, tower);
          sim.advanceBurn(enemies[0], 1.5);
          return {after, strongerTick, finalHp: enemies[0].hp,
                  ticks: sim.state.projectiles.filter(p => p.burnTick).map(p => p.damage)};
        }""")
        self.assertEqual([entry["hp"] for entry in result["after"]], [9, 10, 10, 0])
        self.assertEqual([len(entry["burn"]) for entry in result["after"]], [1, 1, 0, 0])
        self.assertEqual(result["after"][1]["burn"][0]["strength"], 1)
        self.assertEqual(result["strongerTick"], 6)
        self.assertEqual(result["ticks"], [2, 1, 1])
        self.assertEqual(result["finalHp"], 4)

    def test_wildfire_simultaneous_burn_kills_award_once(self):
        result = self.page.evaluate("""() => {
          const sim = makeSimulation();
          const enemies = [100, 120].map((distance, i) =>
            ({distance, hp: i ? 1 : 2, level: 1, speed: 0}));
          Object.assign(sim.state, {gameState: "playing", spawnRemaining: 1, spawnTimer: 100, enemies});
          sim.fireTower({type: "ember", x: 100, y: 160, upgrade: "wildfire", targetPriority: "last"},
                        TowerDefenceDefinitions.towers.ember);
          for (let i = 0; i < 60; i++) sim.update(1 / 60);
          const ticks = sim.state.projectiles.filter(p => p.burnTick).length;
          sim.update(1 / 60);
          return {coins: sim.state.coins, kills: sim.state.kills, left: sim.state.enemies.length, ticks};
        }""")
        self.assertEqual(result, {"coins": 108, "kills": 2, "left": 0, "ticks": 2})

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
        self.assertEqual(result["road"], "Keep the tower base off the road.")
        self.assertEqual((result["built"]["x"], result["built"]["y"]), (158, 198))
        self.assertEqual(result["overlap"], "Towers need to be further apart.")
        self.assertIn("120 coins", result["price"])
        self.assertEqual((result["coins"], result["count"]), (70, 1))

    def test_free_placement_obeys_precise_footprints_and_close_spacing(self):
        result = self.page.evaluate("""() => {
          const {maps, balance} = TowerDefenceDefinitions;
          const roads = maps.map(map => {
            const sim = new TowerDefenceSimulation(map);
            const x = map.path[1].x - 55;
            const y = map.path[0].y - map.roadWidth / 2 - balance.towerFootprintRadius;
            return [sim.placementError(x, y, 'small'), sim.placementError(x, y - .01, 'small')];
          });
          const sim = new TowerDefenceSimulation(maps[0]);
          sim.state.coins = 1000;
          const first = sim.addTower(100.25, 200.75, 'small');
          const tooClose = sim.placementError(118.249, 200.75, 'small');
          const second = sim.addTower(118.25, 200.75, 'small');
          return {
            roads, first: [first.x, first.y], second: [second.x, second.y], tooClose,
            invalid: [NaN, Infinity, -Infinity].map(x => sim.placementError(x, 100, 'small')),
            bounds: [sim.placementError(27.99, 200, 'small'), sim.placementError(28, 200, 'small')],
          };
        }""")
        for boundary, outside in result["roads"]:
            self.assertIn("road", boundary)
            self.assertIsNone(outside)
        self.assertEqual(result["first"], [100.25, 200.75])
        self.assertEqual(result["second"], [118.25, 200.75])
        self.assertEqual(result["tooClose"], "Towers need to be further apart.")
        self.assertTrue(all(result["invalid"]))
        self.assertIn("inside", result["bounds"][0])
        self.assertIsNone(result["bounds"][1])

    def test_lava_outline_and_clearance_match_artwork_on_every_pool(self):
        result = self.page.evaluate("""() => {
          const sim = new TowerDefenceSimulation(TowerDefenceDefinitions.maps[2]);
          const centers = sim.lavaFootprints.map(points => {
            const center = points.reduce((v, p) => ({x: v.x + p.x / points.length,
                                                       y: v.y + p.y / points.length}), {x: 0, y: 0});
            return sim.placementError(center.x, center.y, 'small');
          });
          const [a, b] = [sim.lavaFootprints[1][5], sim.lavaFootprints[1][6]];
          const dx = b.x - a.x, dy = b.y - a.y, length = Math.hypot(dx, dy);
          const sample = distance => sim.placementError(
            (a.x + b.x) / 2 + dy / length * distance,
            (a.y + b.y) / 2 - dx / length * distance, 'small');
          return {centers, edge: sample(0), within: sample(11.99), outside: sample(12.01)};
        }""")
        self.assertTrue(all(error and "lava" in error for error in result["centers"]))
        self.assertIn("lava", result["edge"])
        self.assertIn("lava", result["within"])
        self.assertIsNone(result["outside"])

    def test_uniform_spacing_for_every_tower_type_and_existing_upgrade(self):
        pairs = self.page.evaluate("""() => {
          const {towers, towerUpgrades, maps} = TowerDefenceDefinitions;
          const results = [];
          for (const first of Object.keys(towers)) for (const upgrade of [null, ...Object.keys(towerUpgrades[first])]) {
            for (const second of Object.keys(towers)) {
              const sim = new TowerDefenceSimulation(maps[0]);
              sim.state.coins = 1000;
              const placed = sim.addTower(300, 360, first);
              placed.upgrade = upgrade;
              const tooClose = sim.placementError(317.99, 360, second);
              const allowed = sim.addTower(318, 360, second);
              results.push({first, upgrade, second, tooClose, allowed: Boolean(allowed)});
            }
          }
          return results;
        }""")
        self.assertEqual(len(pairs), 75)
        for pair in pairs:
            with self.subTest(**pair):
                self.assertEqual(pair["tooClose"], "Towers need to be further apart.")
                self.assertTrue(pair["allowed"])

    def test_map_buildings_block_tower_bases(self):
        errors = self.page.evaluate("""() => {
          const maps = TowerDefenceDefinitions.maps;
          const points = [
            [[70, 40], [70, 150], [830, 445]],
            [[55, 80], [813, 75]],
            [[640, 60], [220, 460]],
          ];
          return maps.map((map, i) => {
            const sim = new TowerDefenceSimulation(map);
            return points[i].map(([x, y]) => sim.placementError(x, y, 'small'));
          });
        }""")
        for map_errors in errors:
            self.assertTrue(all(error and "buildings" in error for error in map_errors))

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
            return ["small", "fast", "tall", "wide", "ember"].map(type => {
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
          return ["small", "fast", "tall", "wide", "ember"].map(type => {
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

    def test_unavailable_and_unplaced_upgrades_are_rejected(self):
        result = self.page.evaluate("""() => {
            const sim = makeSimulation();
            sim.state.coins = 1000;
            sim.addTower(160, 200, "fast");
            const otherType = sim.upgradeTower(sim.state.towers[0], "captain");
            const unplaced = sim.upgradeTower({type: "small"}, "trapper");
            return {otherType, unplaced, coins: sim.state.coins};
        }""")
        self.assertEqual(result, {"otherType": False, "unplaced": False, "coins": 925})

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
        self.assertEqual(result["spent"], 95)
        self.assertEqual(result["coins"], 1000 - 75 - 30 - 20 + 71)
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

    def test_gearshot_upgrade_price_exclusivity_and_refund(self):
        results = self.page.evaluate("""() => ["overclock", "ricochet"].map(branch => {
          const sim = makeSimulation();
          sim.state.coins = 1000;
          const tower = sim.addTower(160, 200, "fast");
          const price = branch === "overclock" ? 35 : 95;
          sim.state.coins = price - 1;
          const poor = sim.upgradeTower(tower, branch);
          const message = sim.state.message;
          sim.state.coins = price;
          const bought = sim.upgradeTower(tower, branch);
          const duplicate = sim.upgradeTower(tower, branch === "overclock" ? "ricochet" : "overclock");
          const spent = tower.spent;
          sim.sellTower(tower);
          return {branch, poor, message, bought, duplicate, spent, refund: sim.state.coins};
        })""")
        for result in results:
            with self.subTest(branch=result["branch"]):
                self.assertFalse(result["poor"])
                price = 35 if result["branch"] == "overclock" else 95
                self.assertIn(f"{price} coins", result["message"])
                self.assertTrue(result["bought"])
                self.assertFalse(result["duplicate"])
                self.assertEqual((result["spent"], result["refund"]), (75 + price, (75 + price) * 3 // 4))

    def test_overclock_marginal_value_exceeds_new_gearshot_at_fixed_step(self):
        result = self.page.evaluate("""() => {
          const measure = upgrade => {
            const sim = makeSimulation();
            const tower = {type:'fast', x:80, y:160, cooldown:0, upgrade};
            const enemy = {distance:80, hp:100000, maxHp:100000, level:1, speed:0};
            Object.assign(sim.state, {gameState:'playing', spawnRemaining:1, spawnTimer:100000,
              towers:[tower], enemies:[enemy]});
            let shots = 0;
            for (let i = 0; i < 4250; i++) {
              sim.update(TowerDefenceDefinitions.balance.simulationStep);
              shots += sim.drainEvents().filter(event => event.name === 'towerFire').length;
            }
            return shots;
          };
          return {base:measure(null), upgraded:measure('overclock'),
            towerPrice:TowerDefenceDefinitions.towers.fast.price,
            upgradePrice:TowerDefenceDefinitions.towerUpgrades.fast.overclock.price};
        }""")
        base = result["base"]
        added = result["upgraded"] - base
        self.assertGreater(added * result["towerPrice"], base * result["upgradePrice"])

    def test_overclock_and_captain_speed_bonuses_add(self):
        result = self.page.evaluate("""() => {
          const sim = makeSimulation();
          const fast = {type: "fast", x: 80, y: 160, upgrade: "overclock", cooldown: 0};
          const captain = {type: "small", x: 120, y: 160, upgrade: "captain", cooldown: 100};
          const enemy = {distance: 80, hp: 100, maxHp: 100, level: 1, speed: 0};
          Object.assign(sim.state, {gameState: "playing", spawnRemaining: 1, spawnTimer: 100,
            towers: [fast, captain], enemies: [enemy]});
          const multiplier = sim.attackSpeedMultiplier(fast);
          sim.update(0.01);
          const firstCooldown = fast.cooldown;
          sim.update(0.1);
          const nextCooldown = fast.cooldown;
          sim.state.towers.pop();
          return {multiplier, firstCooldown, nextCooldown, afterRemoval: sim.attackSpeedMultiplier(fast)};
        }""")
        self.assertAlmostEqual(result["multiplier"], 1.7)
        self.assertAlmostEqual(result["firstCooldown"], 1.24 / 3)
        self.assertAlmostEqual(result["nextCooldown"], 1.24 / 3 - 0.17)
        self.assertAlmostEqual(result["afterRemoval"], 1.5)

    def test_ricochet_hits_up_to_two_ordered_living_targets_in_range(self):
        results = self.page.evaluate("""() => ["first", "last"].map(priority => {
          const sim = makeSimulation();
          const tower = {type: "fast", x: 80, y: 160, upgrade: "ricochet", targetPriority: priority};
          const enemies = [
            {id: "tie-a", distance: 20, hp: 4},
            {id: "tie-b", distance: 20, hp: 4},
            {id: "middle", distance: 80, hp: 4},
            {id: "first", distance: 150, hp: 4},
            {id: "dead", distance: 160, hp: 0},
            {id: "out", distance: 199, hp: 4},
          ];
          sim.state.enemies = enemies;
          sim.fireTower(tower, TowerDefenceDefinitions.towers.fast);
          const hp = enemies.map(enemy => enemy.hp);
          const shots = sim.state.projectiles.map(shot => ({x: shot.targetX, damage: shot.damage}));
          const events = sim.drainEvents();
          sim.state.enemies = [enemies[2]];
          sim.state.projectiles = [];
          sim.fireTower(tower, TowerDefenceDefinitions.towers.fast);
          return {priority, hp, shots, events, single: sim.state.projectiles.length};
        })""")
        for result in results:
            with self.subTest(priority=result["priority"]):
                if result["priority"] == "first":
                    self.assertEqual(result["hp"], [4, 4, 3, 3, 0, 4])
                    self.assertEqual(result["shots"], [{"x": 150, "damage": 1}, {"x": 80, "damage": 1}])
                else:
                    self.assertEqual(result["hp"], [3, 3, 4, 4, 0, 4])
                    self.assertEqual(result["shots"], [{"x": 20, "damage": 1}, {"x": 20, "damage": 1}])
                self.assertEqual([(event["name"], event["towerType"]) for event in result["events"]], [("towerFire", "fast")])
                self.assertEqual(result["single"], 1)

    def test_anvil_upgrades_cost_and_refund(self):
        results = self.page.evaluate("""() => ["crusher", "shockwave"].map(branch => {
          const sim = makeSimulation();
          sim.state.coins = 1000;
          const tower = sim.addTower(160, 200, "tall");
          const price = branch === "crusher" ? 110 : 135;
          sim.state.coins = price - 1;
          const poor = sim.upgradeTower(tower, branch);
          const message = sim.state.message;
          sim.state.coins = price;
          const bought = sim.upgradeTower(tower, branch);
          const other = sim.upgradeTower(tower, branch === "crusher" ? "shockwave" : "crusher");
          const spent = tower.spent;
          sim.sellTower(tower);
          return {branch, poor, message, bought, other, spent, refund: sim.state.coins};
        })""")
        for result in results:
            with self.subTest(branch=result["branch"]):
                self.assertFalse(result["poor"])
                price = 110 if result["branch"] == "crusher" else 135
                self.assertIn(f"{price} coins", result["message"])
                self.assertTrue(result["bought"])
                self.assertFalse(result["other"])
                self.assertEqual((result["spent"], result["refund"]), (90 + price, (90 + price) * 3 // 4))

    def test_crusher_deals_six_to_only_the_selected_target(self):
        results = self.page.evaluate("""() => ["first", "last"].map(priority => {
          const sim = makeSimulation();
          const tower = {type: "tall", x: 80, y: 160, upgrade: "crusher", targetPriority: priority};
          sim.state.enemies = [{distance: 40, hp: 10}, {distance: 140, hp: 10}];
          sim.fireTower(tower, TowerDefenceDefinitions.towers.tall);
          return {priority, hp: sim.state.enemies.map(enemy => enemy.hp),
            shots: sim.state.projectiles.map(shot => shot.damage)};
        })""")
        self.assertEqual(results[0]["hp"], [10, 4])
        self.assertEqual(results[1]["hp"], [4, 10])
        self.assertTrue(all(result["shots"] == [6] for result in results))

    def test_upgraded_anvils_receive_captain_speed_bonus(self):
        results = self.page.evaluate("""() => ["crusher", "shockwave"].map(branch => {
          const sim = makeSimulation();
          const anvil = {type: "tall", x: 80, y: 160, upgrade: branch, cooldown: 0};
          const captain = {type: "small", x: 120, y: 160, upgrade: "captain", cooldown: 100};
          Object.assign(sim.state, {gameState: "playing", spawnRemaining: 1, spawnTimer: 100,
            towers: [anvil, captain], enemies: [{distance: 80, hp: 100, level: 1, speed: 0}]});
          sim.update(0.01);
          sim.update(0.1);
          return {branch, multiplier: sim.attackSpeedMultiplier(anvil), cooldown: anvil.cooldown};
        })""")
        for result in results:
            with self.subTest(branch=result["branch"]):
                self.assertAlmostEqual(result["multiplier"], 1.2)
                self.assertAlmostEqual(result["cooldown"], 1.24 / 1.25 - 0.12)

    def test_twin_furnace_base_affordability_and_refund(self):
        result = self.page.evaluate("""() => {
          const sim = makeSimulation();
          sim.state.coins = 119;
          const poor = sim.addTower(160, 200, "wide");
          sim.state.coins = 120;
          const tower = sim.addTower(160, 200, "wide");
          const spent = tower.spent;
          sim.sellTower(tower);
          return {poor, spent, refund: sim.state.coins};
        }""")
        self.assertEqual(result, {"poor": None, "spent": 120, "refund": 90})

    def test_twin_furnace_upgrade_cost_exclusivity_and_refund(self):
        results = self.page.evaluate("""() => ["fourfold", "explosive"].map(branch => {
          const sim = makeSimulation();
          sim.state.coins = 1000;
          const tower = sim.addTower(160, 200, "wide");
          const price = branch === "fourfold" ? 165 : 203;
          sim.state.coins = price - 1;
          const poor = sim.upgradeTower(tower, branch);
          const message = sim.state.message;
          sim.state.coins = price;
          const bought = sim.upgradeTower(tower, branch);
          const other = sim.upgradeTower(tower, branch === "fourfold" ? "explosive" : "fourfold");
          const spent = tower.spent;
          sim.sellTower(tower);
          return {branch, poor, message, bought, other, spent, refund: sim.state.coins};
        })""")
        for result in results:
            with self.subTest(branch=result["branch"]):
                self.assertFalse(result["poor"])
                price = 165 if result["branch"] == "fourfold" else 203
                self.assertIn(f"{price} coins", result["message"])
                self.assertTrue(result["bought"])
                self.assertFalse(result["other"])
                self.assertEqual((result["spent"], result["refund"]), (120 + price, (120 + price) * 3 // 4))

    def test_fourfold_targets_four_living_in_range_in_priority_order(self):
        results = self.page.evaluate("""() => ["first", "last"].map(priority => {
          const sim = new TowerDefenceSimulation({
            width: 500, height: 300, grid: 40, roadWidth: 63,
            path: [{x: 0, y: 80}, {x: 400, y: 80}],
          });
          const tower = {type: "wide", x: 80, y: 160, upgrade: "fourfold", targetPriority: priority};
          sim.state.enemies = [10, 40, 70, 100, 130, 160, 220].map(distance => ({distance, hp: 5}));
          sim.state.enemies.push({distance: 175, hp: 0});
          sim.fireTower(tower, TowerDefenceDefinitions.towers.wide);
          return {priority, shots: sim.state.projectiles.map(shot => ({x: shot.targetX, damage: shot.damage})),
            hp: sim.state.enemies.map(enemy => enemy.hp), events: sim.drainEvents()};
        })""")
        self.assertEqual(results[0]["shots"], [{"x": x, "damage": 1} for x in (160, 130, 100, 70)])
        self.assertEqual(results[1]["shots"], [{"x": x, "damage": 1} for x in (10, 40, 70, 100)])
        for result in results:
            self.assertEqual(result["hp"][-2:], [5, 0])
            self.assertEqual([(event["name"], event["towerType"]) for event in result["events"]], [("towerFire", "wide")])

    def test_fourfold_fires_once_for_single_target_and_not_without_targets(self):
        result = self.page.evaluate("""() => {
          const sim = makeSimulation();
          const tower = {type: "wide", x: 80, y: 160, upgrade: "fourfold"};
          const enemy = {distance: 80, hp: 1};
          sim.state.enemies = [enemy];
          const fired = sim.fireTower(tower, TowerDefenceDefinitions.towers.wide);
          const shots = sim.state.projectiles.length;
          sim.state.projectiles = [];
          const none = sim.fireTower(tower, TowerDefenceDefinitions.towers.wide);
          return {fired, shots, hp: enemy.hp, none, after: sim.state.projectiles.length};
        }""")
        self.assertEqual(result, {"fired": True, "shots": 1, "hp": 0, "none": False, "after": 0})

    def test_tower_fire_events_preserve_firing_tower_identity(self):
        result = self.page.evaluate("""() => {
          const sim = makeSimulation(), definition = TowerDefenceDefinitions.towers.wide;
          const first = {type:'wide', x:80, y:160, upgrade:'fourfold'};
          const second = {type:'wide', x:80, y:160};
          sim.state.enemies = [20, 40, 60, 80].map(distance => ({distance, hp:50}));
          sim.fireTower(first, definition);
          sim.fireTower(second, definition);
          sim.fireTower(first, definition);
          const events = sim.drainEvents();
          sim.state.enemies = [];
          const noTarget = sim.fireTower(first, definition);
          return {same:events.map(event => event.tower === first),
            types:events.map(event => event.towerType), noTarget, extra:sim.drainEvents().length};
        }""")
        self.assertEqual(result, {"same": [True, False, True], "types": ["wide"] * 3,
                                  "noTarget": False, "extra": 0})

    def test_explosive_volley_hits_each_goblin_once_with_overlapping_blasts(self):
        results = self.page.evaluate("""() => ["first", "last"].map(priority => {
          const sim = new TowerDefenceSimulation({
            width: 500, height: 300, grid: 40, roadWidth: 63,
            path: [{x: 0, y: 80}, {x: 400, y: 80}],
          });
          const tower = {type: "wide", x: 80, y: 160, upgrade: "explosive", targetPriority: priority};
          sim.state.enemies = [
            {id: "low", distance: 140, hp: 5},
            {id: "middle", distance: 160, hp: 5},
            {id: "high", distance: 180, hp: 5},
            {id: "outside-range", distance: 210, hp: 5},
            {id: "boundary", distance: 230, hp: 5},
            {id: "beyond", distance: 230.001, hp: 5},
            {id: "dead", distance: 190, hp: 0},
          ];
          sim.fireTower(tower, TowerDefenceDefinitions.towers.wide);
          return {priority, hp: sim.state.enemies.map(enemy => enemy.hp),
            shots: sim.state.projectiles.map(shot => ({x: Number(shot.targetX.toFixed(6)), damage: shot.damage,
              splash: !!shot.splash, blast: shot.blastRadius ?? 0})), events: sim.drainEvents()};
        })""")
        self.assertEqual(results[0]["hp"], [4, 4, 4, 4, 4, 5, 0])
        self.assertEqual(results[0]["shots"], [
            {"x": 180, "damage": 1, "splash": False, "blast": 50},
            {"x": 160, "damage": 1, "splash": False, "blast": 50},
            {"x": 140, "damage": 1, "splash": True, "blast": 0},
            {"x": 210, "damage": 1, "splash": True, "blast": 0},
            {"x": 230, "damage": 1, "splash": True, "blast": 0},
        ])
        self.assertEqual(results[1]["hp"], [4, 4, 4, 4, 5, 5, 0])
        self.assertEqual(results[1]["shots"], [
            {"x": 140, "damage": 1, "splash": False, "blast": 50},
            {"x": 160, "damage": 1, "splash": False, "blast": 50},
            {"x": 180, "damage": 1, "splash": True, "blast": 0},
            {"x": 210, "damage": 1, "splash": True, "blast": 0},
        ])
        for result in results:
            self.assertEqual([(event["name"], event["towerType"]) for event in result["events"]], [("towerFire", "wide")])

    def test_explosive_single_and_no_primary_targets(self):
        result = self.page.evaluate("""() => {
          const sim = new TowerDefenceSimulation({
            width: 500, height: 300, grid: 40, roadWidth: 63,
            path: [{x: 0, y: 80}, {x: 400, y: 80}],
          });
          const tower = {type: "wide", x: 80, y: 160, upgrade: "explosive"};
          sim.state.enemies = [{distance: 180, hp: 5}, {distance: 210, hp: 5}];
          const fired = sim.fireTower(tower, TowerDefenceDefinitions.towers.wide);
          const first = sim.state.projectiles.map(shot => ({x: shot.targetX, splash: !!shot.splash}));
          sim.state.enemies = [sim.state.enemies[1]];
          sim.state.projectiles = [];
          const none = sim.fireTower(tower, TowerDefenceDefinitions.towers.wide);
          return {fired, first, none, hp: sim.state.enemies[0].hp, shots: sim.state.projectiles.length};
        }""")
        self.assertEqual(result, {"fired": True, "first": [{"x": 180, "splash": False},
                                                            {"x": 210, "splash": True}],
                                  "none": False, "hp": 4, "shots": 0})

    def test_furnace_base_and_upgrades_fire_at_speed_two(self):
        results = self.page.evaluate("""() => [null, "fourfold", "explosive"].map(upgrade => {
          const sim = makeSimulation();
          const furnace = {type: "wide", x: 80, y: 160, upgrade, cooldown: 0};
          Object.assign(sim.state, {gameState: "playing", spawnRemaining: 1, spawnTimer: 100,
            towers: [furnace], enemies: [{distance: 80, hp: 100, level: 1, speed: 0}]});
          sim.update(0.01);
          const first = sim.drainEvents().length;
          const cooldown = furnace.cooldown;
          sim.update(0.619);
          const early = sim.drainEvents().length;
          sim.update(0.002);
          return {upgrade, first, cooldown, early, next: sim.drainEvents().length};
        })""")
        for result in results:
            with self.subTest(upgrade=result["upgrade"]):
                self.assertEqual((result["first"], result["early"], result["next"]), (1, 0, 1))
                self.assertAlmostEqual(result["cooldown"], 0.62)

    def test_upgraded_furnaces_receive_captain_speed_bonus(self):
        results = self.page.evaluate("""() => ["fourfold", "explosive"].map(branch => {
          const sim = makeSimulation();
          const furnace = {type: "wide", x: 80, y: 160, upgrade: branch, cooldown: 0};
          const captain = {type: "small", x: 120, y: 160, upgrade: "captain", cooldown: 100};
          Object.assign(sim.state, {gameState: "playing", spawnRemaining: 1, spawnTimer: 100,
            towers: [furnace, captain], enemies: [{distance: 80, hp: 100, level: 1, speed: 0}]});
          sim.update(0.01);
          sim.update(0.1);
          return {branch, multiplier: sim.attackSpeedMultiplier(furnace), cooldown: furnace.cooldown};
        })""")
        for result in results:
            with self.subTest(branch=result["branch"]):
                self.assertAlmostEqual(result["multiplier"], 1.2)
                self.assertAlmostEqual(result["cooldown"], 1.24 / 2 - 0.12)

    def test_shockwave_splash_boundary_and_primary_target_modes(self):
        results = self.page.evaluate("""() => ["first", "last"].map(priority => {
          const sim = new TowerDefenceSimulation({
            width: 500, height: 300, grid: 40, roadWidth: 63,
            path: [{x: 0, y: 80}, {x: 400, y: 80}],
          });
          const tower = {type: "tall", x: 80, y: 160, upgrade: "shockwave", targetPriority: priority};
          const enemies = [
            {id: "low", distance: 170, hp: 10},
            {id: "high", distance: 210, hp: 3},
            {id: "outside-range", distance: 240, hp: 10},
            {id: "boundary", distance: 260, hp: 10},
            {id: "beyond", distance: 260.001, hp: 10},
            {id: "dead", distance: 230, hp: 0},
          ];
          sim.state.enemies = enemies;
          const fired = sim.fireTower(tower, TowerDefenceDefinitions.towers.tall);
          return {priority, fired, hp: enemies.map(enemy => enemy.hp),
            shots: sim.state.projectiles.map(shot => ({x: shot.targetX, damage: shot.damage, splash: !!shot.splash})),
            events: sim.drainEvents()};
        })""")
        self.assertEqual(results[0]["hp"], [9, 0, 9, 9, 10, 0])
        self.assertEqual(results[0]["shots"], [
            {"x": 210, "damage": 3, "splash": False},
            {"x": 170, "damage": 1, "splash": True},
            {"x": 240, "damage": 1, "splash": True},
            {"x": 260, "damage": 1, "splash": True},
        ])
        self.assertEqual(results[1]["hp"], [7, 2, 10, 10, 10, 0])
        self.assertEqual(results[1]["shots"], [
            {"x": 170, "damage": 3, "splash": False},
            {"x": 210, "damage": 1, "splash": True},
        ])
        for result in results:
            self.assertTrue(result["fired"])
            self.assertEqual([(event["name"], event["towerType"]) for event in result["events"]], [("towerFire", "tall")])

    def test_shockwave_without_nearby_or_in_range_targets(self):
        result = self.page.evaluate("""() => {
          const sim = new TowerDefenceSimulation({
            width: 500, height: 300, grid: 40, roadWidth: 63,
            path: [{x: 0, y: 80}, {x: 400, y: 80}],
          });
          const tower = {type: "tall", x: 80, y: 160, upgrade: "shockwave"};
          sim.state.enemies = [{distance: 80, hp: 10}, {distance: 250, hp: 10}];
          const first = sim.fireTower(tower, TowerDefenceDefinitions.towers.tall);
          const count = sim.state.projectiles.length;
          sim.state.enemies = [sim.state.enemies[1]];
          sim.state.projectiles = [];
          const second = sim.fireTower(tower, TowerDefenceDefinitions.towers.tall);
          return {first, count, second, hp: sim.state.enemies[0].hp, shots: sim.state.projectiles.length};
        }""")
        self.assertEqual(result, {"first": True, "count": 1, "second": False, "hp": 10, "shots": 0})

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
        self.assertAlmostEqual(state["towers"][0]["cooldown"], 1.24 / 2)
        self.assertEqual([(event["name"], event["towerType"]) for event in result["events"]], [("towerFire", "wide")])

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
        events = self.page.evaluate("""() => ["small", "fast", "tall", "wide", "ember"].map(type => {
          const sim = makeSimulation();
          Object.assign(sim.state, {
            gameState: "playing", wave: 1, spawnRemaining: 0,
            towers: [{x: 80, y: 160, type, cooldown: 0}],
            enemies: [{id: "a", level: 1, hp: 20, maxHp: 20, speed: 0, radius: 12, distance: 80}],
          });
          sim.update(1 / 60);
          return sim.drainEvents();
        })""")
        self.assertEqual(
            [[(event["name"], event["towerType"]) for event in volley] for volley in events],
            [[("towerFire", kind)] for kind in ("small", "fast", "tall", "wide", "ember")],
        )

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
            sim.spawnEnemy(true);
            sim.state.enemies[0].hp = 0;
            sim.update(1 / 60);
            sim.update(1 / 60);
            return {count, state: sim.state, events: sim.drainEvents()};
        }""")
        self.assertEqual((result["count"], result["state"]["wave"]), (15, 5))
        self.assertEqual(result["state"]["gameState"], "between")
        self.assertIn("Congratulations", result["state"]["message"])
        self.assertEqual(result["events"], [
            {"name": "waveStart"}, {"name": "goblinSpawn"}, {"name": "waveEnd"},
            {"name": "milestone", "delay": 0.24},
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
        self.assertEqual(result["events"], [
            {"name": "goblinEscape", "position": {"x": 200, "y": 80}, "count": 1, "lifeLoss": 1,
             "escapes": [{"position": {"x": 200, "y": 80}, "lifeLoss": 1, "isBoss": False}]},
            {"name": "gameOver"},
        ])
        reset = result["reset"]
        self.assertEqual((reset["lives"], reset["coins"], reset["wave"], reset["gameState"]), (20, 100, 0, "ready"))
        self.assertEqual((reset["towers"], reset["enemies"], result["resetEvents"]), ([], [], []))

    def test_simultaneous_escapes_report_clamped_life_loss_and_position(self):
        result = self.page.evaluate("""() => {
          const run = lives => {
            const sim = makeSimulation();
            Object.assign(sim.state, {gameState: "playing", wave: 1, lives, spawnRemaining: 1,
              spawnTimer: 100, enemies: Array.from({length: 3}, () =>
                ({level: 1, hp: 4, speed: 0, distance: 210}))});
            sim.update(1 / 60);
            return {lives: sim.state.lives, kills: sim.state.kills, deaths: sim.drainDeaths(),
              events: sim.drainEvents()};
          };
          return [run(5), run(2)];
        }""")
        for state, remaining, loss in zip(result, (2, 0), (3, 2)):
            self.assertEqual((state["lives"], state["kills"], state["deaths"]), (remaining, 0, []))
            self.assertEqual(state["events"][0],
                             {"name": "goblinEscape", "position": {"x": 200, "y": 80},
                              "count": 3, "lifeLoss": loss,
                              "escapes": [{"position": {"x": 200, "y": 80}, "lifeLoss": 1,
                                           "isBoss": False}] * 3})
        self.assertEqual(result[1]["events"][1], {"name": "gameOver"})

    def test_boss_and_mixed_escapes_have_individual_penalties_even_when_fatal(self):
        result = self.page.evaluate("""() => {
          function run(lives, bosses) {
            const sim = makeSimulation(), coins = sim.state.coins;
            Object.assign(sim.state, {gameState:'playing', wave:10, lives,
              spawnRemaining:1, spawnTimer:100, enemies:bosses.map(isBoss =>
                ({isBoss, level:5, hp:20, speed:0, distance:200}))});
            sim.update(0);
            return {lives:sim.state.lives, kills:sim.state.kills, coins:sim.state.coins-coins,
              deaths:sim.drainDeaths(), events:sim.drainEvents()};
          }
          return [run(20, [false]), run(20, [true]), run(20, [true,false,true]),
            run(2, [true,false])];
        }""")
        for item, lives, loss, penalties in zip(result, (19, 15, 9, 0), (1, 5, 11, 2),
                                                ([1], [5], [5, 1, 5], [5, 1])):
            self.assertEqual((item["lives"], item["kills"], item["coins"], item["deaths"]),
                             (lives, 0, 0, []))
            event = item["events"][0]
            self.assertEqual(event["lifeLoss"], loss)
            self.assertEqual([escape["lifeLoss"] for escape in event["escapes"]], penalties)
            self.assertEqual([escape["isBoss"] for escape in event["escapes"]],
                             [penalty == 5 for penalty in penalties])
        self.assertEqual(result[-1]["events"][1]["name"], "gameOver")


if __name__ == "__main__":
    unittest.main()
