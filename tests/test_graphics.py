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
        self.page.add_script_tag(path=str(ROOT / "simulation.js"))
        self.page.add_script_tag(path=str(ROOT / "graphics-anvil-art.js"))
        self.page.add_script_tag(path=str(ROOT / "graphics-ember-art.js"))
        self.page.add_script_tag(path=str(ROOT / "graphics-furnace-art.js"))
        for module in ("cinderforge", "map", "towers", "goblins", "projectiles"):
            self.page.add_script_tag(path=str(ROOT / f"graphics-{module}.js"))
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

    def test_boss_art_is_large_in_each_direction_and_framed_at_entrances(self):
        result = self.page.evaluate("""() => {
          const directions = [[1,0], [-1,0], [0,1], [0,-1]];
          function measure(dx, dy, boss, entrance = false) {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 500;
            const ctx = canvas.getContext('2d');
            const path = [{x: 0, y: 0}, {x: dx * 100, y: dy * 100}];
            const art = createGoblinGraphics({ctx, path, width: 500, height: 500,
              goblinPalette: TowerDefenceDefinitions.goblinPalette, showHealthBars: false});
            const enemy = {level: 5, radius: 14, distance: 0, hp: 100, maxHp: 100,
              ...(boss ? {isBoss:true, visualScale:2.25} : {})};
            art.drawEnemy(enemy, () => entrance ? {x:-18, y:92} : {x:250, y:250});
            const pixels = ctx.getImageData(0, 0, 500, 500).data;
            let minX=500, minY=500, maxX=-1, maxY=-1;
            for (let y=0; y<500; y++) for (let x=0; x<500; x++)
              if (pixels[(y*500+x)*4+3] > 16) {
                minX=Math.min(minX,x); minY=Math.min(minY,y);
                maxX=Math.max(maxX,x); maxY=Math.max(maxY,y);
              }
            const size = 14 * .31 / 12 * (boss ? 2.25 : 1);
            const anchor = boss ? art.bossPosition(enemy, 250, 250).y : 250;
            let shoulderWidth=0;
            if (!entrance) for (let y=Math.round(anchor-20*size); y<=Math.round(anchor-12*size); y++) {
              let left=500, right=-1;
              for (let x=0;x<500;x++) if (pixels[(y*500+x)*4+3]>16) {
                left=Math.min(left,x); right=Math.max(right,x);
              }
              shoulderWidth=Math.max(shoulderWidth,right-left+1);
            }
            return {width:maxX-minX+1, height:maxY-minY+1, shoulderWidth,minX,minY,maxX,maxY};
          }
          return directions.map(([dx,dy]) => ({normal:measure(dx,dy,false),
            boss:measure(dx,dy,true), entrance:measure(dx,dy,true,true)}));
        }""")
        for item in result:
            self.assertGreaterEqual(item["boss"]["width"], 2 * item["normal"]["width"])
            self.assertGreaterEqual(item["boss"]["height"], 2 * item["normal"]["height"])
            self.assertGreaterEqual(item["boss"]["shoulderWidth"], 2 * item["normal"]["shoulderWidth"])
            self.assertGreater(item["entrance"]["minX"], 0)
            self.assertGreater(item["entrance"]["minY"], 0)

    def test_boss_corpse_and_pool_scale_settle_and_clear(self):
        result = self.page.evaluate("""() => {
          const created = [], original = document.createElement.bind(document);
          document.createElement = (...args) => {
            const element = original(...args);
            if (args[0] === 'canvas') created.push(element);
            return element;
          };
          try {
            function make(boss) {
              const start = created.length, canvas = original('canvas');
              canvas.width=900; canvas.height=560;
              const d = TowerDefenceDefinitions;
              const g = new TowerDefenceGraphics({canvas, ...d.map, towers:d.towers,
                goblinPalette:d.goblinPalette, towerCards:[]});
              const layers = created.slice(start);
              const pool = layers.find(c => c.dataset.layer === 'pools');
              const corpse = layers.find(c => c.dataset.layer === 'corpses');
              const enemy = {x:400,y:250,distance:250,level:5,radius:14,
                ...(boss ? {isBoss:true,visualScale:2.25} : {})};
              const art = createGoblinGraphics({ctx:canvas.getContext('2d'), path:d.map.path,
                width:900, height:560, goblinPalette:d.goblinPalette});
              const anchor = boss ? art.bossPosition(enemy, 400, 250, true) : enemy;
              const poolContext = pool.getContext('2d'), translate = poolContext.translate, offsets = [];
              poolContext.translate = function(x,y) {offsets.push([x-anchor.x,y-anchor.y]); return translate.apply(this, arguments);};
              g.observeDeaths([enemy]);
              g.advanceAnimations(1.24);
              const before = pool.toDataURL();
              g.advanceAnimations(.01);
              const data = pool.getContext('2d').getImageData(0,0,pool.width,pool.height).data;
              let minX=pool.width,minY=pool.height,maxX=-1,maxY=-1;
              for (let y=0;y<pool.height;y++) for (let x=0;x<pool.width;x++)
                if (data[(y*pool.width+x)*4+3]>16) {
                  minX=Math.min(minX,x); maxX=Math.max(maxX,x);
                  minY=Math.min(minY,y); maxY=Math.max(maxY,y);
                }
              const corpseVisible = corpse.getContext('2d').getImageData(0,0,corpse.width,corpse.height)
                .data.some(v => v);
              const changed = before !== pool.toDataURL();
              g.clearCorpses();
              const cleared = pool.getContext('2d').getImageData(0,0,pool.width,pool.height).data.every(v => !v)
                && corpse.getContext('2d').getImageData(0,0,corpse.width,corpse.height).data.every(v => !v);
              return {width:maxX-minX+1,height:maxY-minY+1,corpseVisible,changed,cleared,offset:offsets[0]};
            }
            return [make(false),make(true)];
          } finally { document.createElement = original; }
        }""")
        normal, boss = result
        self.assertGreaterEqual(boss["width"], 2 * normal["width"])
        self.assertGreaterEqual(boss["height"], 2 * normal["height"])
        for normal_offset, boss_offset in zip(normal["offset"], boss["offset"]):
            self.assertAlmostEqual(boss_offset, 2.25 * normal_offset)
        self.assertTrue(all(boss[key] for key in ("corpseVisible", "changed", "cleared")))

    def test_boss_and_fallen_art_stay_inside_all_board_corners(self):
        bounds = self.page.evaluate("""() => {
          const result = [];
          for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
            for (const [x,y] of [[0,0],[500,0],[0,500],[500,500]]) {
              for (const angle of [null, -1.8, 1.8]) {
                const canvas=document.createElement('canvas'); canvas.width=canvas.height=500;
                const ctx=canvas.getContext('2d');
                const art=createGoblinGraphics({ctx,width:500,height:500,
                  path:[{x:0,y:0},{x:dx*500,y:dy*500}],
                  goblinPalette:TowerDefenceDefinitions.goblinPalette});
                const boss={x,y,distance:0,level:5,radius:14,hp:30,maxHp:30,isBoss:true,visualScale:2.25};
                if (angle === null) art.drawEnemy(boss,()=>({x,y}));
                else art.drawFallenEnemy(boss,1,angle);
                const data=ctx.getImageData(0,0,500,500).data;
                let edge=false, visible=false;
                for (let i=0;i<500;i++) for (const [px,py] of [[i,0],[i,499],[0,i],[499,i]])
                  if (data[(py*500+px)*4+3]) edge=true;
                for (let i=3;i<data.length;i+=4) if (data[i]) {visible=true;break;}
                result.push({dx,dy,x,y,angle,edge,visible});
              }
            }
          }
          return result;
        }""")
        self.assertTrue(all(item["visible"] and not item["edge"] for item in bounds),
                        [item for item in bounds if not item["visible"] or item["edge"]])

    def test_boss_corpse_settles_immediately_with_reduced_motion(self):
        result = self.page.evaluate("""() => {
          const created=[], create=document.createElement.bind(document), media=window.matchMedia;
          document.createElement=(...args) => {const e=create(...args); if(args[0]==='canvas') created.push(e); return e;};
          window.matchMedia=()=>({matches:true});
          try {
            const canvas=create('canvas');canvas.width=900;canvas.height=560;
            const d=TowerDefenceDefinitions;
            const g=new TowerDefenceGraphics({canvas,...d.map,towers:d.towers,goblinPalette:d.goblinPalette,towerCards:[]});
            const corpse=created.find(c=>c.dataset.layer==='corpses');
            g.observeDeaths([{x:400,y:250,distance:250,level:5,radius:14,isBoss:true,visualScale:2.25}]);
            const immediate=corpse.toDataURL();
            const visible=corpse.getContext('2d').getImageData(0,0,corpse.width,corpse.height).data.some(v=>v);
            g.advanceAnimations(.5);
            return {visible, stable:immediate===corpse.toDataURL()};
          } finally {document.createElement=create;window.matchMedia=media;}
        }""")
        self.assertTrue(result["visible"] and result["stable"])

    def test_escape_labels_are_individual_readable_and_inside_board(self):
        labels = self.page.evaluate("""() => {
          const text = [], fillText = graphicsContext.fillText;
          graphicsContext.fillText = function(value, x, y) {
            text.push({value,x,y}); return fillText.apply(this, arguments);
          };
          try {
            testGraphics.render({towers:[], enemies:[], projectiles:[], placementPreview:null,
              enemyPosition:() => ({}), time:100,
              escapeFeedback:{position:{x:920,y:500},until:1100,
                labels:[false,true,false].map(isBoss => ({position:{x:920,y:500},
                  isBoss,start:100,until:1100}))}});
            return text.filter(item => item.value.includes('LIFE') || item.value.includes('LIVES'));
          } finally { graphicsContext.fillText = fillText; }
        }""")
        self.assertEqual([item["value"] for item in labels], ["−1 LIFE", "−5 LIVES", "−1 LIFE"])
        self.assertEqual(len({(item["x"], item["y"]) for item in labels}), 3)
        self.assertTrue(all(50 <= item["x"] <= 850 and 12 <= item["y"] <= 548 for item in labels))

    def test_blood_particles_cover_real_hits_land_accumulate_and_reset(self):
        result = self.page.evaluate("""() => {
          const created = [], original = document.createElement.bind(document), random = Math.random;
          document.createElement = (...args) => {
            const element = original(...args);
            if (args[0] === 'canvas') created.push(element);
            return element;
          };
          Math.random = () => .25;
          try {
            const canvas = original('canvas'); canvas.width = 900; canvas.height = 560;
            const definitions = TowerDefenceDefinitions;
            const graphics = new TowerDefenceGraphics({canvas, ...definitions.map, towers: definitions.towers,
              goblinPalette: definitions.goblinPalette, towerCards: []});
            const layer = created.find(c => c.width === 1800 && c.height === 1120);
            const ctx = layer.getContext('2d'), fill = ctx.fill;
            let landed = 0;
            ctx.fill = function(...args) { landed++; return fill.apply(this, args); };
            const sim = new TowerDefenceSimulation(definitions.map);
            sim.state.enemies = [100, 110, 120].map(distance => ({distance, hp:20, level:1}));
            sim.fireTower({type:'wide', x:120, y:160, upgrade:'explosive'}, definitions.towers.wide);
            sim.applyBurn(sim.state.enemies[0], 1, 2);
            sim.advanceBurn(sim.state.enemies[0], 1);
            const shots = sim.state.projectiles;
            const scene = {towers:[], enemies:[], projectiles:[], placementPreview:null, selectedTower:null,
              enemyPosition: () => ({}), time:0};
            graphics.render(scene);
            const before = canvas.toDataURL();
            graphics.observeProjectiles(shots, 1000);
            graphics.observeProjectiles(shots, 1000);
            graphics.advanceAnimations(.1);
            graphics.render(scene);
            const flying = canvas.toDataURL();
            graphics.advanceAnimations(.5);
            const first = landed, mark = ctx.getImageData(0, 0, layer.width, layer.height).data.some(v => v);
            graphics.advanceAnimations(1);
            graphics.render(scene);
            const settled = canvas.toDataURL();
            graphics.render(scene);
            const persisted = canvas.toDataURL();
            graphics.clearAnimations();
            const cleared = ctx.getImageData(0, 0, layer.width, layer.height).data.every(v => !v);
            return {shots: shots.length, splash: shots.filter(s => s.splash).length,
              burn: shots.filter(s => s.burnTick).length, first, final:landed, mark, cleared,
              visible: before !== flying, persisted: settled === persisted};
          } finally {
            document.createElement = original; Math.random = random;
          }
        }""")
        self.assertEqual((result["shots"], result["splash"], result["burn"]), (4, 2, 1))
        self.assertEqual((result["first"], result["final"]), (12, 12))
        self.assertTrue(all(result[key] for key in ("mark", "cleared", "visible", "persisted")))

    def test_blood_particles_keep_every_mark_when_active_limit_is_reached(self):
        result = self.page.evaluate("""() => {
          const created = [], original = document.createElement.bind(document), random = Math.random;
          document.createElement = (...args) => {
            const element = original(...args);
            if (args[0] === 'canvas') created.push(element);
            return element;
          };
          Math.random = () => .25;
          try {
            const canvas = original('canvas'); canvas.width = 900; canvas.height = 560;
            const definitions = TowerDefenceDefinitions;
            const graphics = new TowerDefenceGraphics({canvas, ...definitions.map, towers: definitions.towers,
              goblinPalette: definitions.goblinPalette, towerCards: []});
            const layer = created.find(c => c.width === 1800 && c.height === 1120);
            const ctx = layer.getContext('2d'), fill = ctx.fill;
            let landed = 0;
            ctx.fill = function(...args) { landed++; return fill.apply(this, args); };
            const shots = Array.from({length: 1000}, (_, i) =>
              ({type:'small', x:100, y:200, targetX:200 + i % 300, targetY:200, damage:1}));
            const start = performance.now();
            graphics.observeProjectiles(shots, 0);
            const immediate = landed;
            graphics.advanceAnimations(1);
            return {immediate, landed, elapsed:performance.now() - start};
          } finally {
            document.createElement = original; Math.random = random;
          }
        }""")
        self.assertEqual(result["immediate"], 2640)
        self.assertEqual(result["landed"], 3000)

    def test_smaller_blood_splatter_can_land_beyond_the_road(self):
        result = self.page.evaluate("""() => {
          const created = [], original = document.createElement.bind(document), random = Math.random;
          document.createElement = (...args) => {
            const element = original(...args);
            if (args[0] === 'canvas') created.push(element);
            return element;
          };
          try {
            const canvas = original('canvas'); canvas.width = 900; canvas.height = 560;
            const definitions = TowerDefenceDefinitions;
            const graphics = new TowerDefenceGraphics({canvas, ...definitions.map, towers: definitions.towers,
              goblinPalette: definitions.goblinPalette, towerCards: []});
            const layer = created.find(c => c.width === 1800 && c.height === 1120);
            const ctx = layer.getContext('2d'), ellipse = ctx.ellipse, marks = [];
            ctx.ellipse = function(...args) { marks.push(args.slice(0, 5)); return ellipse.apply(this, args); };
            const values = [.25, .99, .5, .5];
            let index = 0;
            Math.random = () => values[index++ % values.length];
            graphics.observeProjectiles([{type:'small', x:400, y:150, targetX:400, targetY:92, damage:1}], 0);
            graphics.advanceAnimations(1);
            return {marks, roadHalfWidth: definitions.map.roadWidth / 2};
          } finally {
            document.createElement = original; Math.random = random;
          }
        }""")
        self.assertEqual(len(result["marks"]), 3)
        for x, y, radius, radius_y, rotation in result["marks"]:
            self.assertAlmostEqual(x, 400)
            self.assertGreater(y - 92, result["roadHalfWidth"])
            self.assertAlmostEqual(radius, 0.675 * 1.2)
            self.assertGreaterEqual(radius_y, 0.675 * 1.2 * 0.55)
            self.assertLessEqual(radius_y, radius)
        self.assertEqual(len({tuple(mark[3:5]) for mark in result["marks"]}), 3)

    def test_reduced_motion_lands_blood_immediately(self):
        result = self.page.evaluate("""() => {
          const created = [], original = document.createElement.bind(document), media = window.matchMedia;
          document.createElement = (...args) => {
            const element = original(...args);
            if (args[0] === 'canvas') created.push(element);
            return element;
          };
          window.matchMedia = () => ({matches:true});
          try {
            const canvas = original('canvas'); canvas.width = 900; canvas.height = 560;
            const definitions = TowerDefenceDefinitions;
            const graphics = new TowerDefenceGraphics({canvas, ...definitions.map, towers: definitions.towers,
              goblinPalette: definitions.goblinPalette, towerCards: []});
            const layer = created.find(c => c.width === 1800 && c.height === 1120);
            graphics.observeProjectiles([{type:'small', x:100, y:200, targetX:300, targetY:200, damage:1}], 0);
            return layer.getContext('2d').getImageData(0, 0, layer.width, layer.height).data.some(v => v);
          } finally {
            document.createElement = original; window.matchMedia = media;
          }
        }""")
        self.assertTrue(result)

    def test_fallen_goblins_animate_settle_and_clear_without_clearing_blood(self):
        result = self.page.evaluate("""() => {
          const created = [], original = document.createElement.bind(document);
          document.createElement = (...args) => {
            const element = original(...args);
            if (args[0] === 'canvas') created.push(element);
            return element;
          };
          try {
            const canvas = original('canvas'); canvas.width = 900; canvas.height = 560;
            const definitions = TowerDefenceDefinitions;
            const graphics = new TowerDefenceGraphics({canvas, ...definitions.map, towers: definitions.towers,
              goblinPalette: definitions.goblinPalette, towerCards: []});
            const corpses = created.find(c => c.dataset.layer === 'corpses');
            const blood = created.find(c => c.dataset.layer === 'blood');
            const scene = {towers:[
              {x: 400, y: 200, type: 'small', upgrade: 'captain'},
              {x: 480, y: 200, type: 'small', upgrade: 'captain'},
            ], enemies:[], projectiles:[], placementPreview:null, selectedTower:null,
              enemyPosition: () => ({}), time:0};
            graphics.render(scene);
            const before = canvas.toDataURL();
            graphics.observeDeaths([{x:440, y:200, distance:318, level:2, radius:13}]);
            graphics.render(scene);
            const upright = canvas.toDataURL();
            graphics.advanceAnimations(.15);
            graphics.render(scene);
            const falling = canvas.toDataURL();
            graphics.observeProjectiles([{type:'small', x:200, y:150, targetX:440, targetY:200, damage:1}], 0);
            graphics.advanceAnimations(1);
            const marked = blood.toDataURL(), settled = corpses.toDataURL();
            graphics.render(scene);
            const after = canvas.toDataURL();
            graphics.clearCorpses();
            const cleared = corpses.getContext('2d').getImageData(0, 0, corpses.width, corpses.height)
              .data.every(value => !value);
            return {moved: before !== upright && upright !== falling, settled: after !== before,
              layer: settled !== corpses.toDataURL(), cleared, blood: marked === blood.toDataURL()};
          } finally {
            document.createElement = original;
          }
        }""")
        self.assertTrue(all(result.values()), result)

    def test_fallen_goblins_are_bounded_and_reduced_motion_settles_immediately(self):
        result = self.page.evaluate("""() => {
          const created = [], original = document.createElement.bind(document), media = window.matchMedia;
          document.createElement = (...args) => {
            const element = original(...args);
            if (args[0] === 'canvas') created.push(element);
            return element;
          };
          let reduced = false;
          window.matchMedia = () => ({get matches() { return reduced; }});
          try {
            const canvas = original('canvas'); canvas.width = 900; canvas.height = 560;
            const definitions = TowerDefenceDefinitions;
            const graphics = new TowerDefenceGraphics({canvas, ...definitions.map, towers: definitions.towers,
              goblinPalette: definitions.goblinPalette, towerCards: []});
            const ctx = created.find(c => c.dataset.layer === 'corpses').getContext('2d');
            const ellipse = ctx.ellipse;
            let settled = 0;
            ctx.ellipse = function(...args) { settled++; return ellipse.apply(this, args); };
            const enemy = {x:300, y:92, distance:318, level:1, radius:12};
            graphics.observeDeaths(Array.from({length: 101}, () => ({...enemy})));
            const overflow = settled;
            graphics.advanceAnimations(1);
            const all = settled;
            reduced = true;
            graphics.observeDeaths([{...enemy}]);
            return [overflow, all, settled];
          } finally {
            document.createElement = original; window.matchMedia = media;
          }
        }""")
        self.assertEqual(result, [1, 101, 102])

    def test_fallen_goblins_preserve_upright_proportions_for_all_levels_and_facings(self):
        result = self.page.evaluate("""() => {
          const definitions = TowerDefenceDefinitions;
          const cases = [];
          for (const level of [1, 2, 3]) for (const distance of [50, 260, 650, 1350]) {
            for (const angle of [-Math.PI / 2, Math.PI / 2]) {
              const upright = document.createElement('canvas'), fallen = document.createElement('canvas');
              upright.width = upright.height = fallen.width = fallen.height = 128;
              const a = upright.getContext('2d'), b = fallen.getContext('2d');
              const options = {path:definitions.map.path, goblinPalette:definitions.goblinPalette, showHealthBars:false};
              const enemy = {x:64, y:64, distance, level, radius:11 + level};
              a.translate(64, 64); a.rotate(angle); a.translate(-64, -64);
              createGoblinGraphics({ctx:a, ...options}).drawEnemy(enemy, () => enemy);
              createGoblinGraphics({ctx:b, ...options}).drawFallenEnemy(enemy, 1, angle);
              cases.push(upright.toDataURL() === fallen.toDataURL());
            }
          }
          return cases;
        }""")
        self.assertEqual(len(result), 24)
        self.assertTrue(all(result))

    def test_fall_directions_vary_and_remain_stable_when_corpses_settle(self):
        result = self.page.evaluate("""() => {
          const factory = window.createGoblinGraphics, random = Math.random, media = window.matchMedia;
          const records = [];
          let reduced = false, calls = 0;
          window.matchMedia = () => ({get matches() { return reduced; }});
          window.createGoblinGraphics = options => {
            const art = factory(options), draw = art.drawFallenEnemy;
            art.drawFallenEnemy = (enemy, progress, angle) => {
              records.push({x:enemy.x, progress, angle, layer:options.ctx.canvas.dataset.layer || 'board'});
              draw(enemy, progress, angle);
            };
            return art;
          };
          try {
            const canvas = document.createElement('canvas'); canvas.width = 900; canvas.height = 560;
            const definitions = TowerDefenceDefinitions;
            const graphics = new TowerDefenceGraphics({canvas, ...definitions.map, towers: definitions.towers,
              goblinPalette: definitions.goblinPalette, towerCards: []});
            Math.random = () => { calls++; return .5; };
            graphics.observeDeaths(Array.from({length:12}, (_, i) =>
              ({x:60 + i * 60, y:200, distance:318, level:i % 3 + 1, radius:12})));
            graphics.advanceAnimations(.15);
            graphics.render({towers:[], enemies:[], projectiles:[], placementPreview:null, selectedTower:null,
              enemyPosition: () => ({}), time:0});
            graphics.advanceAnimations(.25);
            reduced = true;
            graphics.observeDeaths([{x:850, y:200, distance:318, level:2, radius:12}]);
            const animated = records.filter(record => record.layer === 'board');
            const settled = records.filter(record => record.layer === 'corpses' && record.x !== 850);
            const immediate = records.find(record => record.layer === 'corpses' && record.x === 850);
            return {calls, animated, settled, immediate};
          } finally {
            window.createGoblinGraphics = factory; Math.random = random; window.matchMedia = media;
          }
        }""")
        self.assertEqual(result["calls"], 0)
        self.assertEqual(len(result["animated"]), 12)
        self.assertEqual(len(result["settled"]), 12)
        animated = {record["x"]: record["angle"] for record in result["animated"]}
        settled = {record["x"]: record["angle"] for record in result["settled"]}
        self.assertEqual(animated, settled)
        self.assertTrue(any(angle < 0 for angle in animated.values()))
        self.assertTrue(any(angle > 0 for angle in animated.values()))
        self.assertGreater(len(set(animated.values())), 2)
        self.assertEqual(result["immediate"]["progress"], 1)

    def test_blood_pools_grow_for_1_25_seconds_and_clear_with_corpses(self):
        result = self.page.evaluate("""() => {
          const created = [], original = document.createElement.bind(document);
          const mapFactory = window.createMapGraphics, goblinFactory = window.createGoblinGraphics;
          const media = window.matchMedia;
          document.createElement = (...args) => {
            const element = original(...args);
            if (args[0] === 'canvas') created.push(element);
            return element;
          };
          window.createMapGraphics = ({ctx}) => ({
            drawBackground: () => ctx.clearRect(0, 0, 900, 560), setResolution: () => {},
          });
          window.createGoblinGraphics = () => ({drawEnemy: () => {}, drawFallenEnemy: () => {}});
          window.matchMedia = () => ({matches: true});
          try {
            const canvas = original('canvas'); canvas.width = 900; canvas.height = 560;
            const definitions = TowerDefenceDefinitions;
            const graphics = new TowerDefenceGraphics({canvas, ...definitions.map, towers: definitions.towers,
              goblinPalette: definitions.goblinPalette, towerCards: []});
            const blood = created.find(c => c.dataset.layer === 'blood');
            const pools = created.find(c => c.dataset.layer === 'pools');
            const blank = blood.toDataURL(), blankPools = pools.toDataURL();
            const scene = {towers:[], enemies:[], projectiles:[], placementPreview:null, selectedTower:null,
              enemyPosition: () => ({}), time:0};
            const draw = () => {
              graphics.render(scene);
              const pixels = canvas.getContext('2d').getImageData(240, 150, 120, 100).data;
              let visible = 0;
              for (let i = 3; i < pixels.length; i += 4) if (pixels[i]) visible++;
              return {visible, image:canvas.toDataURL()};
            };
            const blankScene = draw().image;
            graphics.observeProjectiles([{type:'small', x:200, y:150, targetX:500, targetY:200, damage:1}], 0);
            graphics.advanceAnimations(1);
            const marked = blood.toDataURL(), emptyScene = draw().image;
            graphics.observeDeaths([{x:300, y:200, distance:318, level:2, radius:12}]);
            const initial = draw();
            scene.time = 100000;
            const paused = draw();
            graphics.advanceAnimations(.625);
            const middle = draw();
            graphics.advanceAnimations(.615);
            const near = draw(), stillGrowing = pools.toDataURL() === blankPools;
            graphics.advanceAnimations(.01);
            const complete = draw(), stored = pools.toDataURL();
            const poolContext = pools.getContext('2d');
            const poolPixels = poolContext.getImageData(2 * 270, 2 * 170, 120, 120).data;
            let outer, inner;
            for (let i = 0; i < poolPixels.length; i += 4) {
              if (poolPixels[i + 3] === 230 && poolPixels[i] >= 89 && poolPixels[i] <= 93) outer = poolPixels[i];
              if (poolPixels[i + 3] === 237 && poolPixels[i] >= 82 && poolPixels[i] <= 86) inner = poolPixels[i];
            }
            graphics.clearCorpses();
            const afterWave = draw();
            const finishedCleared = afterWave.image === emptyScene && pools.toDataURL() === blankPools;
            graphics.observeDeaths([{x:500, y:200, distance:318, level:2, radius:12}]);
            graphics.advanceAnimations(.2);
            const growingVisible = draw().image !== emptyScene;
            graphics.clearCorpses();
            graphics.advanceAnimations(2);
            const growingCleared = draw().image === emptyScene && pools.toDataURL() === blankPools;
            const bloodPreserved = marked !== blank && blood.toDataURL() === marked;
            graphics.observeDeaths([{x:300, y:200, distance:318, level:2, radius:12}]);
            graphics.clearAnimations();
            const cleared = blood.toDataURL() === blank && draw().image === blankScene;
            return {sizes:[initial.visible, middle.visible, near.visible, complete.visible],
              paused:initial.image === paused.image, stillGrowing, stored:stored !== blankPools,
              finishedCleared, growingVisible, growingCleared, bloodPreserved, cleared, outer, inner};
          } finally {
            document.createElement = original; window.createMapGraphics = mapFactory;
            window.createGoblinGraphics = goblinFactory; window.matchMedia = media;
          }
        }""")
        sizes = result["sizes"]
        self.assertTrue(0 < sizes[0] < sizes[1] < sizes[2] <= sizes[3], sizes)
        self.assertTrue(0 < result["outer"] - result["inner"] <= 10, result)
        self.assertTrue(all(result[key] for key in ("paused", "stillGrowing", "stored", "finishedCleared",
                                                   "growingVisible", "growingCleared", "bloodPreserved", "cleared")), result)

    def test_blood_pool_completes_after_75_fixed_simulation_steps(self):
        result = self.page.evaluate("""() => {
          const created = [], original = document.createElement.bind(document);
          document.createElement = (...args) => {
            const element = original(...args);
            if (args[0] === 'canvas') created.push(element);
            return element;
          };
          try {
            const canvas = original('canvas'); canvas.width = 900; canvas.height = 560;
            const definitions = TowerDefenceDefinitions;
            const graphics = new TowerDefenceGraphics({canvas, ...definitions.map, towers: definitions.towers,
              goblinPalette: definitions.goblinPalette, towerCards: []});
            const pools = created.find(c => c.dataset.layer === 'pools'), blank = pools.toDataURL();
            const ctx = pools.getContext('2d'), scale = ctx.scale, scales = [];
            ctx.scale = function(...args) { scales.push(args); return scale.apply(this, args); };
            graphics.observeDeaths([{x:300, y:200, distance:318, level:1, radius:12}]);
            for (let i = 0; i < 74; i++) graphics.advanceAnimations(1 / 60);
            const before = pools.toDataURL() === blank;
            graphics.advanceAnimations(1 / 60);
            return {before, complete:pools.toDataURL() !== blank, scales};
          } finally { document.createElement = original; }
        }""")
        self.assertTrue(result["before"])
        self.assertTrue(result["complete"])
        self.assertEqual(len(result["scales"]), 1)
        x_scale, y_scale = result["scales"][0]
        self.assertTrue(.41 <= abs(x_scale) <= .59)
        self.assertTrue(.4 <= y_scale <= .6)

    def test_blood_variation_is_stable_and_does_not_consume_game_randomness(self):
        result = self.page.evaluate("""() => {
          const created = [], original = document.createElement.bind(document), random = Math.random;
          document.createElement = (...args) => {
            const element = original(...args);
            if (args[0] === 'canvas') created.push(element);
            return element;
          };
          try {
            const canvas = original('canvas'); canvas.width = 900; canvas.height = 560;
            const definitions = TowerDefenceDefinitions;
            const graphics = new TowerDefenceGraphics({canvas, ...definitions.map, towers: definitions.towers,
              goblinPalette: definitions.goblinPalette, towerCards: []});
            let calls = 0;
            Math.random = () => { calls++; return .5; };
            const positions = [120, 320, 520, 720];
            graphics.observeDeaths(positions.map(x => ({x, y:250, distance:318, level:2, radius:12})));
            const deathCalls = calls;
            graphics.observeProjectiles([{type:'small', x:200, y:150, targetX:450, targetY:100, damage:1}], 0);
            const shotCalls = calls - deathCalls;
            const scene = {towers:[], enemies:[], projectiles:[], placementPreview:null, selectedTower:null,
              enemyPosition: () => ({}), time:0};
            graphics.advanceAnimations(.5);
            graphics.render(scene);
            const first = canvas.toDataURL();
            scene.time = 100000;
            graphics.render(scene);
            const stable = first === canvas.toDataURL();
            graphics.advanceAnimations(.75);
            const layer = created.find(c => c.dataset.layer === 'pools');
            const ctx = layer.getContext('2d');
            const masks = positions.map(x => {
              const pixels = ctx.getImageData((x - 55) * 2, 210 * 2, 110 * 2, 80 * 2).data;
              let mask = '';
              for (let i = 3; i < pixels.length; i += 4) mask += pixels[i] > 128 ? '1' : '0';
              return mask;
            });
            return {deathCalls, shotCalls, afterRenderCalls:calls, stable, unique:new Set(masks).size};
          } finally {
            document.createElement = original; Math.random = random;
          }
        }""")
        self.assertEqual((result["deathCalls"], result["shotCalls"], result["afterRenderCalls"]), (0, 12, 12))
        self.assertTrue(result["stable"])
        self.assertEqual(result["unique"], 4)

    def test_details_portraits_include_each_upgrade_without_cropping(self):
        portraits = self.page.evaluate("""() => {
          const result = {};
          for (const [type, upgrades] of Object.entries(TowerDefenceDefinitions.towerUpgrades)) {
            result[type] = [null, ...Object.keys(upgrades)].map(upgrade => {
              const canvas = document.createElement('canvas');
              canvas.width = canvas.height = 192;
              testGraphics.drawTowerPortrait(canvas, type, upgrade);
              const pixels = canvas.getContext('2d').getImageData(0, 0, 192, 192).data;
              let cropped = false, opaque = 0;
              for (let y = 0; y < 192; y++) for (let x = 0; x < 192; x++) {
                const alpha = pixels[(y * 192 + x) * 4 + 3];
                if (alpha > 16) opaque++;
                if (alpha && (x === 0 || y === 0 || x === 191 || y === 191)) cropped = true;
              }
              return {image: canvas.toDataURL(), cropped, opaque};
            });
          }
          return result;
        }""")
        for tower_type, variants in portraits.items():
            with self.subTest(tower_type=tower_type):
                self.assertEqual(len({variant["image"] for variant in variants}), 3)
                self.assertTrue(all(not variant["cropped"] and variant["opaque"] > 1000 for variant in variants))

    def test_only_selected_attack_range_and_captain_buff_aura_are_rendered(self):
        result = self.page.evaluate("""() => {
          const ctx = graphicsContext;
          const beginPath = ctx.beginPath, arc = ctx.arc, fill = ctx.fill, stroke = ctx.stroke;
          let current, records = [];
          ctx.beginPath = function() {
            current = null;
            return beginPath.call(this);
          };
          ctx.arc = function(x, y, radius, ...rest) {
            current = {x, y, radius};
            return arc.call(this, x, y, radius, ...rest);
          };
          ctx.fill = function(...args) {
            if (current) records.push({...current, action: 'fill', color: this.fillStyle});
            return fill.apply(this, args);
          };
          ctx.stroke = function(...args) {
            if (current) records.push({...current, action: 'stroke', color: this.strokeStyle});
            return stroke.apply(this, args);
          };
          const normal = {x: 300, y: 200, type: 'small'};
          const captain = {x: 600, y: 200, type: 'small', upgrade: 'captain'};
          function ranges(selectedTower, hoveredTower = null) {
            records = [];
            testGraphics.render({towers: [normal, captain], enemies: [], projectiles: [],
              placementPreview: null, selectedTower, hoveredTower, enemyPosition: () => ({}), time: 0});
            return records.filter(r => r.y === 200 &&
              (r.radius === TowerDefenceDefinitions.towers.small.range || r.radius === 20) &&
              (r.x === 300 || r.x === 600));
          }
          return {unselected: ranges(null), normal: ranges(normal).filter(r => r.radius !== 20),
            captain: ranges(captain).filter(r => r.radius !== 20), hover: ranges(null, normal),
            selectedHover: ranges(normal, normal)};
        }""")
        self.assertEqual(len(result["unselected"]), 2)
        self.assertTrue(all(record["x"] == 600 for record in result["unselected"]))
        self.assertEqual({record["action"] for record in result["unselected"]}, {"fill", "stroke"})
        self.assertIn("187, 120, 255", result["unselected"][0]["color"])
        self.assertEqual(len(result["normal"]), 3)
        self.assertEqual(len(result["captain"]), 3)
        self.assertTrue(any(record["x"] == 300 and record["action"] == "stroke" for record in result["normal"]))
        self.assertTrue(all(record["x"] == 600 for record in result["captain"]))
        self.assertEqual(len([record for record in result["hover"] if record["x"] == 300 and record["radius"] == 20]), 2)
        self.assertFalse(any(record["x"] == 300 and record["radius"] != 20 for record in result["hover"]))
        self.assertEqual(len([record for record in result["selectedHover"] if record["x"] == 300 and record["radius"] == 20]), 1)

    def test_captain_aura_union_and_simulation_animation(self):
        result = self.page.evaluate("""() => {
          const mapFactory = window.createMapGraphics, towerFactory = window.createTowerGraphics;
          const media = window.matchMedia;
          window.createMapGraphics = ({ctx}) => ({
            drawBackground: () => ctx.clearRect(0, 0, 900, 560), setResolution: () => {},
          });
          window.createTowerGraphics = () => ({drawTowerShadow: () => {}, drawTowerArt: () => {}});
          function capture(reduced) {
            window.matchMedia = () => ({matches: reduced});
            const canvas = document.createElement('canvas');
            canvas.width = 900; canvas.height = 560;
            const definitions = TowerDefenceDefinitions;
            const graphics = new TowerDefenceGraphics({canvas, ...definitions.map, towers: definitions.towers,
              goblinPalette: definitions.goblinPalette, towerCards: []});
            const ctx = canvas.getContext('2d');
            const captains = [260, 260, 360, 700].map(x => ({x, y: 230, type: 'small', upgrade: 'captain'}));
            const scene = {towers: captains, enemies: [], projectiles: [], placementPreview: null,
              selectedTower: null, enemyPosition: () => ({}), time: 0};
            function render(time) {
              scene.time = time;
              graphics.render(scene);
              return canvas.toDataURL();
            }
            const first = render(0);
            const pixel = (x, y) => Array.from(ctx.getImageData(x, y, 1, 1).data);
            const samples = [pixel(180, 230), pixel(310, 230), pixel(700, 230), pixel(850, 230)];
            const innerPerimeters = [pixel(231, 230), pixel(389, 230)];
            const paused = render(50000);
            graphics.advanceAnimations(.45);
            const advanced = render(50000);
            graphics.clearAnimations();
            const reset = render(50000);
            return {samples, innerPerimeters, paused: first === paused, animated: first !== advanced,
              reset: first === reset};
          }
          try { return {normal: capture(false), reduced: capture(true)}; }
          finally {
            window.createMapGraphics = mapFactory; window.createTowerGraphics = towerFactory;
            window.matchMedia = media;
          }
        }""")
        for mode in ("normal", "reduced"):
            with self.subTest(mode=mode):
                samples = result[mode]["samples"]
                self.assertEqual(samples[0], samples[1])
                self.assertEqual(samples[0], samples[2])
                self.assertEqual(samples[0][3], 20)
                self.assertEqual(samples[3][3], 0)
                self.assertTrue(all(pixel[3] > samples[0][3] for pixel in result[mode]["innerPerimeters"]))
                self.assertTrue(result[mode]["paused"])
                self.assertTrue(result[mode]["reset"])
        self.assertTrue(result["normal"]["animated"])
        self.assertFalse(result["reduced"]["animated"])

    def test_captain_pulses_radiate_visibly_within_buff_radius(self):
        result = self.page.evaluate("""() => {
          const mapFactory = window.createMapGraphics, towerFactory = window.createTowerGraphics;
          window.createMapGraphics = ({ctx}) => ({
            drawBackground: () => ctx.clearRect(0, 0, 900, 560), setResolution: () => {},
          });
          window.createTowerGraphics = () => ({drawTowerShadow: () => {}, drawTowerArt: () => {}});
          try {
            const canvas = document.createElement('canvas');
            canvas.width = 900; canvas.height = 560;
            const definitions = TowerDefenceDefinitions;
            const graphics = new TowerDefenceGraphics({canvas, ...definitions.map, towers: definitions.towers,
              goblinPalette: definitions.goblinPalette, towerCards: []});
            const ctx = canvas.getContext('2d'), arc = ctx.arc, stroke = ctx.stroke;
            let radius, records = [];
            ctx.arc = function(x, y, r, ...args) {
              radius = r;
              return arc.call(this, x, y, r, ...args);
            };
            ctx.stroke = function(...args) {
              if (this.strokeStyle.includes('187, 120, 255')) {
                records.push({radius, color: this.strokeStyle, width: this.lineWidth});
              }
              return stroke.apply(this, args);
            };
            const scene = {towers: [{x: 400, y: 200, type: 'small', upgrade: 'captain'}],
              enemies: [], projectiles: [], placementPreview: null, selectedTower: null,
              enemyPosition: () => ({}), time: 0};
            const frames = Array.from({length: 3}, () => {
              graphics.advanceAnimations(.225);
              records = [];
              graphics.render(scene);
              return records;
            });
            return {frames, range: definitions.towers.small.range};
          } finally {
            window.createMapGraphics = mapFactory; window.createTowerGraphics = towerFactory;
          }
        }""")
        frames = result["frames"]
        for frame in frames:
            self.assertEqual(len(frame), 3)
            self.assertEqual(frame[0]["radius"], result["range"])
            for pulse in frame[1:]:
                self.assertGreater(pulse["radius"], 0)
                self.assertLess(pulse["radius"], frame[0]["radius"])
                self.assertGreaterEqual(pulse["width"], 2.5)
                self.assertGreater(float(pulse["color"].rsplit(",", 1)[1][:-1]), 0.18)
        for pulse_index in (1, 2):
            radii = [frame[pulse_index]["radius"] for frame in frames]
            self.assertGreater(radii[1], radii[0])
            self.assertGreater(radii[2], radii[1])
            self.assertGreater(radii[2] - radii[0], 20)

    def test_warden_art_and_portraits_match_across_maps(self):
        result = self.page.evaluate("""() => {
          const original = globalThis.createTowerGraphics;
          let frames = [];
          globalThis.createTowerGraphics = (ctx, options) => {
            const art = original(ctx, options), draw = art.drawTowerArt;
            art.drawTowerArt = (type, tower, pose) => {
              if (type === 'small') {
                const probe = document.createElement('canvas');
                probe.width = probe.height = 64;
                original(probe.getContext('2d')).drawTowerArt(type, {...tower, x: 32, y: 32}, pose);
                frames.push(probe.toDataURL());
              }
              draw(type, tower, pose);
            };
            return art;
          };
          try {
            return TowerDefenceDefinitions.maps.map(map => {
              const canvas = document.createElement('canvas');
              canvas.width = map.width; canvas.height = map.height;
              const card = document.createElement('div');
              card.dataset.tower = 'small';
              card.innerHTML = '<canvas width="40" height="40" data-tower-icon></canvas>';
              frames = [];
              const graphics = new TowerDefenceGraphics({
                canvas, ...map, towers: TowerDefenceDefinitions.towers,
                goblinPalette: TowerDefenceDefinitions.goblinPalette, towerCards: [card],
              });
              const portrait = card.querySelector('canvas').toDataURL();
              frames = [];
              for (const upgrade of [null, 'captain', 'trapper']) {
                for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
                  const tower = {x: 400, y: 200, type: 'small', upgrade};
                  graphics.observeProjectiles([{x: 400, y: 200, type: 'small',
                    targetX: 400 + Math.cos(angle) * 50, targetY: 200 + Math.sin(angle) * 50}], 1000);
                  graphics.render({towers: [tower], enemies: [], projectiles: [], placementPreview: null,
                    enemyPosition: () => ({x: 400, y: 200}), time: 1000});
                }
              }
              return {portrait, frames};
            });
          } finally {
            globalThis.createTowerGraphics = original;
          }
        }""")
        self.assertEqual(len(result), 3)
        self.assertEqual(len(result[0]["frames"]), 12)
        self.assertEqual(len(set(result[0]["frames"])), 12)
        self.assertEqual(result[0], result[1])
        self.assertEqual(result[0], result[2])

    def test_grassland_keeps_road_distinct_from_ground(self):
        colors = self.page.evaluate("""() => {
          drawScene([], [], 1000);
          return [[50, 300], [100, 92]].map(([x, y]) =>
            Array.from(graphicsContext.getImageData(x, y, 1, 1).data));
        }""")
        ground, road = colors
        self.assertGreater(ground[1], ground[0])
        self.assertGreater(road[0], road[1])
        self.assertGreater(road[1], road[2])

    def test_grassland_details_stay_in_place_after_resolution_changes(self):
        unchanged = self.page.evaluate("""() => {
          const canvas = document.createElement('canvas');
          canvas.width = 900;
          canvas.height = 560;
          const map = createMapGraphics({ctx: canvas.getContext('2d'), ...TowerDefenceDefinitions.map});
          map.setResolution(1);
          map.drawBackground();
          const original = canvas.toDataURL();
          map.setResolution(2);
          map.setResolution(1);
          map.drawBackground();
          return canvas.toDataURL() === original;
        }""")
        self.assertTrue(unchanged)

    def test_warden_variants_do_not_overlap_at_32_unit_spacing(self):
        overlap = self.page.evaluate("""() => {
          const shapes = [];
          for (const upgrade of [null, 'captain', 'trapper']) {
            for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
              for (const recoil of [0, 1]) {
                const canvas = document.createElement('canvas');
                canvas.width = canvas.height = 96;
                const ctx = canvas.getContext('2d');
                createTowerGraphics(ctx).drawTowerArt('small',
                  {x: 48, y: 48, upgrade}, {angles: [angle], facing: angle, recoil});
                const pixels = ctx.getImageData(0, 0, 96, 96).data;
                const points = [];
                for (let y = 0; y < 96; y++) {
                  for (let x = 0; x < 96; x++) {
                    if (pixels[(y * 96 + x) * 4 + 3] > 16) points.push([x - 48, y - 48]);
                  }
                }
                shapes.push(points);
              }
            }
          }
          let worst = 0;
          for (const first of shapes) {
            const occupied = new Set(first.map(([x, y]) => `${x},${y}`));
            for (const second of shapes) {
              for (const [dx, dy] of [[32, 0], [0, 32]]) {
                const count = second.filter(([x, y]) => occupied.has(`${x + dx},${y + dy}`)).length;
                worst = Math.max(worst, count);
              }
            }
          }
          return worst;
        }""")
        self.assertEqual(overlap, 0)

    def test_all_warden_variants_face_the_target_not_just_the_weapon(self):
        results = self.page.evaluate("""() => [null, 'captain', 'trapper'].map(upgrade => {
          const images = [], eyeStrokes = [];
          for (const facing of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 64;
            const ctx = canvas.getContext('2d');
            let eyes = 0;
            const stroke = ctx.stroke.bind(ctx);
            ctx.stroke = () => { if (ctx.strokeStyle === '#ead5ad') eyes++; stroke(); };
            ctx.rotate = () => {};
            createTowerGraphics(ctx).drawTowerArt('small',
              {x: 32, y: 32, upgrade}, {angles: [facing], facing, recoil: 0});
            images.push(canvas.toDataURL());
            eyeStrokes.push(eyes);
          }
          return {distinct: new Set(images).size, eyeStrokes};
        })""")
        for result in results:
            self.assertEqual(result["distinct"], 4)
            self.assertEqual(result["eyeStrokes"], [1, 1, 1, 0])

    def test_rear_facing_warden_is_drawn_in_front_of_crossbow(self):
        order = self.page.evaluate("""() => [null, 'captain', 'trapper'].map(upgrade =>
          [-Math.PI / 2, Math.PI / 2].map(facing => {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 64;
            const ctx = canvas.getContext('2d');
            const events = [];
            const fill = ctx.fill.bind(ctx), stroke = ctx.stroke.bind(ctx);
            ctx.fill = () => { if (ctx.fillStyle === '#47352a') events.push('body'); fill(); };
            ctx.stroke = () => { if (ctx.strokeStyle === '#f3dfaa') events.push('weapon'); stroke(); };
            createTowerGraphics(ctx).drawTowerArt('small',
              {x: 32, y: 32, upgrade}, {angles: [facing], facing, recoil: 0});
            return events.includes('weapon') && events.includes('body')
              ? events.indexOf('weapon') < events.indexOf('body') : null;
          }))""")
        self.assertEqual(order, [[True, False]] * 3)

    def test_warden_variants_breathe_and_react_to_recoil(self):
        changes = self.page.evaluate("""() => [null, 'captain', 'trapper'].map(upgrade => {
          function frame(idle, recoil) {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 64;
            const ctx = canvas.getContext('2d');
            createTowerGraphics(ctx).drawTowerArt('small',
              {x: 32, y: 32, upgrade}, {angles: [-Math.PI / 2], facing: -Math.PI / 2, idle, recoil});
            return canvas.toDataURL();
          }
          return [frame(-0.6, 0) !== frame(0.6, 0), frame(0, 0) !== frame(0, 1)];
        })""")
        self.assertEqual(changes, [[True, True]] * 3)

    def test_gearshot_facings_variants_aim_and_animate(self):
        results = self.page.evaluate("""() => [null, 'overclock', 'ricochet'].map(upgrade => {
          function frame(facing, idle, recoil, isolateBody = false) {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 80;
            const ctx = canvas.getContext('2d');
            if (isolateBody) ctx.rotate = () => {};
            createTowerGraphics(ctx).drawTowerArt('fast', {x: 40, y: 40, upgrade},
              {angles: [facing], facing, idle, recoil});
            return canvas.toDataURL();
          }
          const facings = [0, Math.PI, Math.PI / 2, -Math.PI / 2];
          const images = facings.map(facing => frame(facing, 0, 0, true));
          const motions = facings.map(facing => [
            frame(facing, -0.6, 0) !== frame(facing, 0.6, 0),
            frame(facing, 0, 0) !== frame(facing, 0, 1),
          ]);
          const layers = facings.map(facing => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d'), events = [], aim = [];
            const fill = ctx.fill.bind(ctx), rotate = ctx.rotate.bind(ctx), translate = ctx.translate.bind(ctx);
            let last;
            ctx.fill = (...args) => {
              if (ctx.fillStyle === '#303a38') events.push('weapon');
              if (ctx.fillStyle === '#3d5961') events.push('body');
              fill(...args);
            };
            ctx.translate = (x, y) => { last = [x, y]; translate(x, y); };
            ctx.rotate = angle => {
              if (last[0] === 160 && last[1] === 170) aim.push(angle);
              rotate(angle);
            };
            createTowerGraphics(ctx).drawTowerArt('fast', {x: 40, y: 40, upgrade},
              {angles: [facing, 0.7], facing, idle: 0, recoil: 0});
            return {rearFirst: events.indexOf('weapon') < events.indexOf('body'), events, aim};
          });
          return {distinct: new Set(images).size, motions, layers};
        })""")
        for upgrade, result in zip((None, "overclock", "ricochet"), results):
            with self.subTest(upgrade=upgrade):
                self.assertEqual(result["distinct"], 4)
                self.assertEqual(result["motions"], [[True, True]] * 4)
                for facing, layer in zip((0, 3.141592653589793, 3.141592653589793 / 2,
                                          -3.141592653589793 / 2), result["layers"]):
                    self.assertIn("weapon", layer["events"])
                    self.assertIn("body", layer["events"])
                    self.assertEqual(layer["rearFirst"], facing < 0)
                    self.assertEqual(len(layer["aim"]), 2 if upgrade == "ricochet" else 1)
                    self.assertAlmostEqual(layer["aim"][-1], facing)
                    if upgrade == "ricochet":
                        self.assertAlmostEqual(layer["aim"][0], 0.7)

    def test_gearshot_upgrade_effects_in_all_facings(self):
        results = self.page.evaluate("""() => {
          function measure(upgrade, angle, spin) {
            const canvas = document.createElement('canvas'), weapon = document.createElement('canvas');
            const spark = document.createElement('canvas');
            canvas.width = canvas.height = weapon.width = weapon.height = spark.width = spark.height = 120;
            const ctx = canvas.getContext('2d'), weaponCtx = weapon.getContext('2d');
            const sparkCtx = spark.getContext('2d');
            const fill = ctx.fill.bind(ctx);
            let lightning = 0;
            ctx.fill = path => {
              if (ctx.fillStyle === '#83e5ff') {
                lightning++;
                sparkCtx.setTransform(ctx.getTransform());
                sparkCtx.fillStyle = '#fff';
                sparkCtx.fill(path);
              }
              if (ctx.fillStyle === '#303a38') {
                weaponCtx.setTransform(ctx.getTransform());
                weaponCtx.fillStyle = '#fff';
                weaponCtx.fill(path);
              }
              fill(path);
            };
            createTowerGraphics(ctx).drawTowerArt('fast', {x: 60, y: 60, upgrade},
              {angles: [angle], facing: angle, recoil: 0, idle: 0, spin});
            const pixels = weaponCtx.getImageData(0, 0, 120, 120).data;
            let area = 0;
            for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 16) area++;
            return {lightning, area, spark: spark.toDataURL()};
          }
          return [0, Math.PI / 2, Math.PI, -Math.PI / 2].map(angle => {
            const base = measure(null, angle, 0);
            const overclock = measure('overclock', angle, 0);
            const otherSpark = measure('overclock', angle, 0.6);
            const ricochet = measure('ricochet', angle, 0);
            return {base, overclock, otherSpark, ricochet};
          });
        }""")
        for result in results:
            self.assertEqual(result["base"]["lightning"], 0)
            self.assertEqual(result["overclock"]["lightning"], 1)
            self.assertNotEqual(result["overclock"]["spark"], result["otherSpark"]["spark"])
            self.assertGreater(result["ricochet"]["area"], result["base"]["area"] * 1.5)

    def test_gearshot_size_is_comparable_to_warden_in_all_facings(self):
        sizes = self.page.evaluate("""() => {
          function area(type, upgrade, angle) {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 96;
            const ctx = canvas.getContext('2d');
            createTowerGraphics(ctx).drawTowerArt(type, {x: 48, y: 48, upgrade},
              {angles: [angle], facing: angle, recoil: 0, idle: 0});
            const pixels = ctx.getImageData(0, 0, 96, 96).data;
            let count = 0;
            for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 16) count++;
            return count;
          }
          return [0, Math.PI / 2, Math.PI, -Math.PI / 2].map(angle => ({
            warden: area('small', null, angle),
            gearshots: [null, 'overclock', 'ricochet'].map(upgrade => area('fast', upgrade, angle)),
          }));
        }""")
        for result in sizes:
            for gearshot in result["gearshots"]:
                self.assertGreaterEqual(gearshot / result["warden"], 0.73)

    def test_gearshot_overlap_at_32_unit_spacing_matches_warden(self):
        overlap = self.page.evaluate("""() => {
          const shapes = {small: [], fast: []};
          for (const [type, upgrades] of [['small', [null, 'captain', 'trapper']],
                                           ['fast', [null, 'overclock', 'ricochet']]]) {
            for (const upgrade of upgrades) for (let direction = 0; direction < 8; direction++) {
              const angle = direction * Math.PI / 4;
              for (const recoil of [0, 1]) for (const idle of [-0.6, 0.6]) {
                const canvas = document.createElement('canvas');
                canvas.width = canvas.height = 96;
                const ctx = canvas.getContext('2d');
                ctx.translate(0, type === 'fast' ? idle * 0.25 + recoil * 0.15 : idle + recoil * 0.8);
                createTowerGraphics(ctx).drawTowerArt(type, {x: 48, y: 48, upgrade},
                  {angles: upgrade === 'ricochet' ? [angle, angle + Math.PI / 2] : [angle],
                    facing: angle, recoil, idle});
                const pixels = ctx.getImageData(0, 0, 96, 96).data, points = [];
                for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) {
                  if (pixels[(y * 96 + x) * 4 + 3] > 16) points.push([x - 48, y - 48]);
                }
                shapes[type].push({points, upgrade, direction, recoil, idle});
              }
            }
          }
          function worstOverlap(firstShapes, secondShapes) {
            let worst = 0;
            for (const first of firstShapes) {
              const occupied = new Set(first.points.map(([x, y]) => `${x},${y}`));
              for (const second of secondShapes) {
                for (const [dx, dy] of [[32, 0], [0, 32], [-32, 0], [0, -32]]) {
                  worst = Math.max(worst, second.points.filter(
                    ([x, y]) => occupied.has(`${x + dx},${y + dy}`)).length);
                }
              }
            }
            return worst;
          }
          return {
            gearshot: worstOverlap(shapes.fast, [...shapes.small, ...shapes.fast]),
            warden: worstOverlap(shapes.small, shapes.small),
          };
        }""")
        self.assertLessEqual(overlap["gearshot"], overlap["warden"], overlap)

    def test_gearshot_variants_do_not_overlap_at_32_unit_spacing(self):
        overlap = self.page.evaluate("""() => {
          const shapes = [];
          for (const upgrade of [null, 'overclock', 'ricochet']) {
            for (let direction = 0; direction < 8; direction++) {
              const angle = direction * Math.PI / 4;
              for (const recoil of [0, 1]) {
                const canvas = document.createElement('canvas');
                canvas.width = canvas.height = 96;
                const ctx = canvas.getContext('2d');
                createTowerGraphics(ctx).drawTowerArt('fast', {x: 48, y: 48, upgrade},
                  {angles: upgrade === 'ricochet' ? [angle, angle + Math.PI / 2] : [angle],
                    facing: angle, recoil, idle: 0});
                const pixels = ctx.getImageData(0, 0, 96, 96).data, points = [];
                for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) {
                  if (pixels[(y * 96 + x) * 4 + 3] > 16) points.push([x - 48, y - 48]);
                }
                shapes.push(points);
              }
            }
          }
          let worst = 0;
          for (const first of shapes) {
            const occupied = new Set(first.map(([x, y]) => `${x},${y}`));
            for (const second of shapes) for (const [dx, dy] of [[32, 0], [0, 32]]) {
              worst = Math.max(worst, second.filter(([x, y]) => occupied.has(`${x + dx},${y + dy}`)).length);
            }
          }
          return worst;
        }""")
        self.assertEqual(overlap, 0)

    def test_map_gates_mark_route_edges_and_leave_road_open(self):
        result = self.page.evaluate("""() => {
          const canvas = document.createElement("canvas");
          canvas.width = 900; canvas.height = 560;
          const ctx = canvas.getContext("2d");
          const original = CanvasRenderingContext2D.prototype.fillText;
          const labels = [];
          CanvasRenderingContext2D.prototype.fillText = function(text, x, y, ...rest) {
            if (text === "IN" || text === "OUT") labels.push({text, x, y, scale: this.getTransform().a});
            return original.call(this, text, x, y, ...rest);
          };
          try {
            const map = createMapGraphics({ctx, ...TowerDefenceDefinitions.map});
            map.setResolution(2);
            map.drawBackground();
          } finally {
            CanvasRenderingContext2D.prototype.fillText = original;
          }
          return {labels, road: [[20, 92], [880, 500]].map(([x, y]) =>
            Array.from(ctx.getImageData(x, y, 1, 1).data))};
        }""")
        self.assertEqual(result["labels"], [
            {"text": "IN", "x": 19, "y": 49, "scale": 2},
            {"text": "OUT", "x": 881, "y": 457, "scale": 2},
        ])
        for red, green, blue, alpha in result["road"]:
            self.assertGreater(red, green)
            self.assertGreater(green, blue)
            self.assertEqual(alpha, 255)

    def test_gate_bastions_leave_room_for_enemies_on_all_maps(self):
        roads = self.page.evaluate("""() => TowerDefenceDefinitions.maps.map(map => {
          const canvas = document.createElement('canvas');
          canvas.width = map.width;
          canvas.height = map.height;
          const ctx = canvas.getContext('2d');
          const art = createMapGraphics({ctx, ...map});
          art.setResolution(1);
          art.drawBackground();
          return [map.path[0].y, map.path[map.path.length - 1].y].flatMap((y, end) =>
            [10, 35, 65, 100, 125].flatMap(distance => [-15, 0, 15].map(offset =>
              Array.from(ctx.getImageData(end ? map.width - distance : distance, y + offset, 1, 1).data))));
        })""")
        for road in roads:
            for red, green, blue, alpha in road:
                self.assertGreater(red, green)
                self.assertGreater(green, blue)
                self.assertEqual(alpha, 255)

    def test_ember_upgrades_burn_cue_and_damage_tick(self):
        result = self.page.evaluate("""() => {
          const tower = {x: 400, y: 200, type: "ember"};
          const samples = [null, "forgefire", "wildfire"].map(upgrade => {
            tower.upgrade = upgrade;
            drawScene([tower], [], 1000);
            return pixels(380, 180, 40, 40);
          });
          const enemy = {level: 1, hp: 5, maxHp: 5, radius: 12, distance: 80};
          drawScene([], [enemy], 1000);
          const normal = pixels(380, 175, 45, 50);
          enemy.burnEffects = [{strength: 1, remaining: 1}];
          drawScene([], [enemy], 1000);
          const burning = pixels(380, 175, 45, 50);
          const context = graphicsContext;
          const originalFillText = context.fillText.bind(context), texts = [];
          context.fillText = (text, x, y) => { texts.push(text); originalFillText(text, x, y); };
          testGraphics.observeProjectiles([{type: "ember", targetX: 400, targetY: 200,
            splash: true, burnTick: true, damage: 2}], 1000);
          drawScene([], [enemy], 1000);
          return {forgefire: difference(samples[0], samples[1]), wildfire: difference(samples[0], samples[2]),
                  branches: difference(samples[1], samples[2]), burn: difference(normal, burning), texts};
        }""")
        for key in ("forgefire", "wildfire", "branches", "burn"):
            self.assertGreater(result[key], 500)
        self.assertIn("-2", result["texts"])

    def test_ember_views_upgrades_sway_and_aim(self):
        results = self.page.evaluate("""() => {
          const ids = new WeakMap(); let nextId = 0;
          function frame(upgrade, angle, sway, recoil) {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 96;
            const ctx = canvas.getContext('2d'), marks = [], rotations = [];
            const drawImage = ctx.drawImage.bind(ctx), rotate = ctx.rotate.bind(ctx);
            ctx.drawImage = (image, ...args) => {
              if (!ids.has(image)) ids.set(image, ++nextId);
              marks.push(ids.get(image));
              drawImage(image, ...args);
            };
            ctx.rotate = value => { rotations.push(value); rotate(value); };
            createTowerGraphics(ctx).drawTowerArt('ember', {x: 48, y: 48, upgrade},
              {angles: [angle], facing: angle, sway, idle: 0, recoil});
            return {marks, rotations, pixels: Array.from(ctx.getImageData(24, 24, 48, 48).data)};
          }
          return [0, Math.PI / 2, Math.PI, -Math.PI / 2].map(angle => {
            const still = [null, 'forgefire', 'wildfire'].map(upgrade => frame(upgrade, angle, 0, 0));
            const tilted = [null, 'forgefire', 'wildfire'].map(upgrade => frame(upgrade, angle, 0.9, 1));
            const opposite = [null, 'forgefire', 'wildfire'].map(upgrade => frame(upgrade, angle, -0.9, 0));
            return {angle, still: still.map(frame => frame.marks),
              rotations: tilted.map(frame => frame.rotations),
              variants: [difference(still[0].pixels, still[1].pixels),
                difference(still[0].pixels, still[2].pixels), difference(still[1].pixels, still[2].pixels)],
              motion: tilted.map((frame, i) => difference(frame.pixels, opposite[i].pixels))};
          });
        }""")
        for result in results:
            with self.subTest(angle=result["angle"]):
                self.assertTrue(all(value > 100 for value in result["variants"]))
                self.assertTrue(all(value > 1000 for value in result["motion"]))
                for rotations in result["rotations"]:
                    self.assertAlmostEqual(rotations[0], result["angle"])
                nozzle_index = 0 if result["angle"] < 0 else 1
                self.assertEqual(len({marks[nozzle_index] for marks in result["still"]}), 3)
                self.assertEqual(len({marks[1 - nozzle_index] for marks in result["still"]}), 3)

    def test_ember_projectiles_use_upgrade_fire_colors(self):
        samples = self.page.evaluate("""() => [null, 'forgefire', 'wildfire'].map(upgrade => {
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 40;
          const ctx = canvas.getContext('2d');
          createProjectileGraphics(ctx).drawProjectiles([{x: 10, y: 20, targetX: 30, targetY: 20,
            type: 'ember', upgrade, life: 1, maxLife: 1}]);
          return Array.from(ctx.getImageData(7, 17, 7, 6).data);
        })""")
        for i in range(len(samples)):
            for j in range(i):
                self.assertNotEqual(samples[i], samples[j])

    def test_ember_body_height_matches_gearshot_and_anvil(self):
        heights = self.page.evaluate("""() => {
          function height(type, angle, upgrade = null) {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 96;
            const ctx = canvas.getContext('2d');
            createTowerGraphics(ctx).drawTowerArt(type, {x: 48, y: 48, upgrade},
              {angles: [angle], facing: angle, recoil: 0, idle: 0, sway: 0});
            const pixels = ctx.getImageData(0, 0, 96, 96).data, ys = [];
            for (let y = 0; y < 96; y++) for (let x = 45; x <= 51; x++) {
              if (pixels[(y * 96 + x) * 4 + 3] > 16) ys.push(y);
            }
            return Math.max(...ys) - Math.min(...ys) + 1;
          }
          return [0, Math.PI / 2, Math.PI, -Math.PI / 2].map(angle => ({
            warden: [null, 'captain', 'trapper'].map(upgrade => height('small', angle, upgrade)),
            gearshot: height('fast', angle),
            anvil: height('tall', angle), ember: height('ember', angle),
          }));
        }""")
        for result in heights:
            self.assertLessEqual(abs(result["ember"] - result["gearshot"]), 4, result)
            self.assertLessEqual(abs(result["ember"] - result["anvil"]), 4, result)
            for warden in result["warden"]:
                self.assertLessEqual(abs(warden - result["gearshot"]), 4, result)
                self.assertLessEqual(abs(warden - result["anvil"]), 4, result)

    def test_ember_spacing_with_adjacent_dwarves(self):
        worst = self.page.evaluate("""() => {
          const shapes = {ember: [], fast: [], tall: []};
          for (const [type, upgrades] of [
            ['ember', [null, 'forgefire', 'wildfire']],
            ['fast', [null, 'overclock', 'ricochet']],
            ['tall', [null, 'shockwave']],
          ]) for (const upgrade of upgrades) for (let direction = 0; direction < 8; direction++) {
            const angle = direction * Math.PI / 4;
            for (const recoil of [0, 1]) for (const motion of [-0.9, 0.9]) {
              const canvas = document.createElement('canvas');
              canvas.width = canvas.height = 96;
              const ctx = canvas.getContext('2d');
              const idle = motion * 2 / 3;
              ctx.translate(0, idle * 0.25 + recoil * 0.15);
              createTowerGraphics(ctx).drawTowerArt(type, {x: 48, y: 48, upgrade},
                {angles: upgrade === 'ricochet' ? [angle, angle + Math.PI / 2] : [angle],
                  facing: angle, recoil, idle, sway: motion});
              const pixels = ctx.getImageData(0, 0, 96, 96).data;
              const points = [], occupied = new Uint8Array(96 * 96);
              for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) {
                if (pixels[(y * 96 + x) * 4 + 3] > 16) {
                  points.push([x, y]); occupied[y * 96 + x] = 1;
                }
              }
              shapes[type].push({points, occupied, type, upgrade, direction, recoil, motion});
            }
          }
          function measure(firstShapes, secondShapes) {
            let worst = {count: 0};
            for (const first of firstShapes) for (const second of secondShapes) {
            for (const [dx, dy] of [[32, 0], [23, 23], [0, 32], [-23, 23],
                                    [-32, 0], [-23, -23], [0, -32], [23, -23]]) {
              let count = 0;
              for (const [x, y] of second.points) {
                const xx = x + dx, yy = y + dy;
                if (xx >= 0 && xx < 96 && yy >= 0 && yy < 96) count += first.occupied[yy * 96 + xx];
              }
              if (count > worst.count) {
                const describe = ({type, upgrade, direction, recoil, motion}) =>
                  ({type, upgrade, direction, recoil, motion});
                worst = {count, first: describe(first), second: describe(second), dx, dy};
              }
            }
            }
            return worst;
          }
          return measure(shapes.ember, [...shapes.ember, ...shapes.fast, ...shapes.tall]);
        }""")
        self.assertLessEqual(worst["count"], 20, worst)

    def test_goblin_stride_follows_distance_and_preserves_health_bars(self):
        results = self.page.evaluate("""() => {
          return Array.from({length: 11}, (_, i) => {
            const enemy = {level: i + 1, hp: 3, maxHp: 4, radius: 14, distance: 6};
            const cycle = 2 * Math.PI * 95 / 13;
            function sample(distance) {
              enemy.distance = distance;
              drawScene([], [enemy], 1000);
              return {
                body: pixels(380, 180, 40, 35),
                health: pixels(387, 168, 26, 5),
              };
            }
            const left = sample(6), right = sample(6 + cycle / 2), repeated = sample(6 + cycle);
            return {
              stride: difference(left.body, right.body),
              repeated: difference(left.body, repeated.body),
              health: difference(left.health, right.health),
            };
          });
        }""")
        for level, result in enumerate(results, 1):
            with self.subTest(level=level):
                self.assertGreater(result["stride"], 1000)
                self.assertEqual((result["repeated"], result["health"]), (0, 0))

    def test_goblins_face_the_current_segment_through_turns(self):
        result = self.page.evaluate("""() => {
          const context = graphicsContext;
          const originalScale = context.scale.bind(context);
          const originalFill = context.fill.bind(context);
          const scales = [];
          let eyes = 0;
          context.scale = (x, y) => { scales.push([x, y]); originalScale(x, y); };
          context.fill = (...args) => {
            if (context.fillStyle === "#e8d8a7") eyes++;
            originalFill(...args);
          };
          const distances = [0, 235.99, 236, 236.01, 380, 380.01, 616.01,
                             740.01, 990.01, 1286, 1286.01, 1470,
                             1470.01, 1562.01, 1962, 2000];
          const enemy = {level: 7, hp: 3, maxHp: 4, radius: 14, distance: 0};
          const facings = distances.map(distance => {
            enemy.distance = distance;
            scales.length = 0;
            eyes = 0;
            drawScene([], [enemy], 1000);
            return eyes === 1 ? (scales.some(([x, y]) => x === -1 && y === 1) ? -1 : 1) : 0;
          });
          function sample(distance) {
            enemy.distance = distance;
            drawScene([], [enemy], 1000);
            return {body: pixels(380, 180, 40, 35), health: pixels(387, 168, 26, 5)};
          }
          const cycle = 2 * Math.PI * 95 / 13;
          const right = sample(6), down = sample(6 + 6 * cycle), up = sample(6 + 14 * cycle);
          const left = sample(6 + 28 * cycle);
          const otherDown = sample(6 + 22 * cycle), otherUp = sample(6 + 15 * cycle);
          return {
            facings, sideDifference: difference(right.body, left.body),
            frontDifference: difference(right.body, down.body),
            verticalDifference: difference(down.body, up.body),
            matchingDown: difference(down.body, otherDown.body),
            matchingUp: difference(up.body, otherUp.body),
            healthDifferences: [down, up, left].map(image => difference(right.health, image.health)),
          };
        }""")
        self.assertEqual(result["facings"], [1, 1, 1, 0, 0, 1, 0, 1, 0, 0, -1, -1, 0, 1, 1, 1])
        self.assertGreater(result["sideDifference"], 1000)
        self.assertGreater(result["frontDifference"], 1000)
        self.assertGreater(result["verticalDifference"], 1000)
        self.assertEqual((result["matchingDown"], result["matchingUp"]), (0, 0))
        self.assertEqual(result["healthDifferences"], [0, 0, 0])

    def test_running_feet_alternate_on_both_horizontal_segments(self):
        differences = self.page.evaluate("""() => {
          return [6, 1302].map(distance => {
            const enemy = {level: 3, hp: 3, maxHp: 4, radius: 14, distance};
            drawScene([], [enemy], 1000);
            const first = pixels(385, 210, 30, 7);
            enemy.distance += Math.PI * 95 / 13;
            drawScene([], [enemy], 1000);
            return difference(first, pixels(385, 210, 30, 7));
          });
        }""")
        self.assertTrue(all(change > 500 for change in differences))

    def test_upward_turns_show_rear_without_eyes(self):
        counts = self.page.evaluate("""() => {
          const context = graphicsContext;
          const original = context.fill.bind(context);
          let eyes = 0;
          context.fill = (...args) => {
            if (context.fillStyle === "#e8d8a7") eyes++;
            original(...args);
          };
          return [236, 236.01, 616, 616.01, 740, 740.01,
                  1470, 1470.01, 1562, 1562.01].map(distance => {
            eyes = 0;
            drawScene([], [{level: 3, hp: 3, maxHp: 4, radius: 14, distance}], 1000);
            return eyes;
          });
        }""")
        self.assertEqual(counts, [1, 2, 1, 0, 0, 1, 1, 2, 2, 1])

    def test_front_has_nose_and_buckle_but_rear_does_not(self):
        results = self.page.evaluate("""() => [1, 2, 3].map(level =>
          ['down', 'up'].map(direction => {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 200;
            const ctx = canvas.getContext('2d');
            const dark = TowerDefenceDefinitions.goblinPalette[level - 1].dark;
            const fills = [];
            const fill = ctx.fill.bind(ctx);
            ctx.fill = (...args) => { fills.push(ctx.fillStyle); fill(...args); };
            const dy = direction === 'up' ? -1000 : 1000;
            createGoblinGraphics({ctx, path: [{x: 0, y: 0}, {x: 0, y: dy}],
              goblinPalette: TowerDefenceDefinitions.goblinPalette}).drawEnemy(
                {level, hp: 3, maxHp: 4, radius: 12, distance: 6}, () => ({x: 100, y: 100}));
            return {nose: fills.filter(color => color === dark).length,
                    buckle: fills.filter(color => color === '#bc9a67').length};
          }))""")
        for front, rear in results:
            self.assertGreater(front["nose"], 0)
            self.assertEqual(front["buckle"], 1)
            self.assertEqual(rear, {"nose": 0, "buckle": 0})

    def test_front_and_rear_arms_pump_in_opposition(self):
        results = self.page.evaluate("""() => ['down', 'up'].map(direction => {
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 200;
          const ctx = canvas.getContext('2d');
          const points = [];
          const moveTo = ctx.moveTo.bind(ctx), lineTo = ctx.lineTo.bind(ctx), fill = ctx.fill.bind(ctx);
          let arms = [];
          ctx.moveTo = (x, y) => { points.length = 0; points.push([x, y]); moveTo(x, y); };
          ctx.lineTo = (x, y) => { points.push([x, y]); lineTo(x, y); };
          ctx.fill = (...args) => {
            if (ctx.fillStyle === TowerDefenceDefinitions.goblinPalette[0].body &&
                points.length >= 3 && points[0][0] === -7 && points[0][1] === 0 &&
                points[1][0] === 7 && points[1][1] === 0 && points[2][0] === 7) {
              arms.push({x: ctx.getTransform().e, handY: points[2][1]});
            }
            fill(...args);
          };
          const dy = direction === 'up' ? -1000 : 1000;
          const graphics = createGoblinGraphics({ctx, path: [{x: 0, y: 0}, {x: 0, y: dy}],
            goblinPalette: TowerDefenceDefinitions.goblinPalette});
          return [Math.PI / 2, 3 * Math.PI / 2].map(phase => {
            arms = [];
            graphics.drawEnemy({level: 1, hp: 3, maxHp: 4, radius: 12, distance: phase * 95 / 13},
              () => ({x: 100, y: 100}));
            return arms;
          });
        })""")
        for first, second in results:
            self.assertEqual(len(first), 2)
            self.assertEqual(len(second), 2)
            self.assertEqual([arm["x"] for arm in first], [arm["x"] for arm in second])
            self.assertLess(first[0]["handY"], second[0]["handY"])
            self.assertGreater(first[1]["handY"], second[1]["handY"])

    def test_every_level_retains_its_distinct_body_color(self):
        colors = self.page.evaluate("""() => TowerDefenceDefinitions.goblinPalette.map((palette, i) => {
          const canvas = document.createElement('canvas');
          canvas.width = canvas.height = 100;
          const ctx = canvas.getContext('2d');
          const fills = [];
          const fill = ctx.fill.bind(ctx);
          ctx.fill = (...args) => { fills.push(ctx.fillStyle); fill(...args); };
          createGoblinGraphics({ctx, path: [{x: 0, y: 0}, {x: 0, y: 1000}],
            goblinPalette: TowerDefenceDefinitions.goblinPalette}).drawEnemy(
              {level: i + 1, hp: 3, maxHp: 4, radius: 12, distance: 6}, () => ({x: 50, y: 50}));
          return fills.includes(palette.body) ? palette.body : null;
        })""")
        self.assertNotIn(None, colors)
        self.assertEqual(len(set(colors)), len(colors))

    def test_rear_running_animation_preserves_all_appearances(self):
        results = self.page.evaluate("""() => Array.from({length: 11}, (_, i) => {
          const enemy = {level: i + 1, hp: 3, maxHp: 4, radius: 14, distance: 630};
          const cycle = 2 * Math.PI * 95 / 13;
          function sample(distance) {
            enemy.distance = distance;
            drawScene([], [enemy], 1000);
            return {body: pixels(380, 180, 40, 35), health: pixels(387, 168, 26, 5)};
          }
          const first = sample(630), second = sample(630 + cycle / 2), repeated = sample(630 + cycle);
          return {stride: difference(first.body, second.body),
                  repeated: difference(first.body, repeated.body),
                  health: difference(first.health, second.health)};
        })""")
        for level, result in enumerate(results, 1):
            with self.subTest(level=level):
                self.assertGreater(result["stride"], 1000)
                self.assertEqual((result["repeated"], result["health"]), (0, 0))

    def test_levels_are_not_drawn_on_goblins(self):
        labels = self.page.evaluate("""() => {
          const text = [];
          const original = graphicsContext.fillText.bind(graphicsContext);
          graphicsContext.fillText = (value, ...args) => { text.push(value); original(value, ...args); };
          for (const distance of [6, 246, 630, 1302]) {
            drawScene([], [{level: 11, hp: 3, maxHp: 4, radius: 14, distance}], 1000);
          }
          return text;
        }""")
        self.assertEqual(labels, [])

    def test_damage_text_covers_lethal_and_multi_target_hits_and_expires(self):
        result = self.page.evaluate("""() => {
          const sim = new TowerDefenceSimulation({
            width: 300, height: 300, grid: 40, roadWidth: 63,
            path: [{x: 0, y: 80}, {x: 200, y: 80}],
          });
          Object.assign(sim.state, {
            gameState: "playing", wave: 1, spawnRemaining: 0,
            towers: [{x: 80, y: 160, type: "tall", cooldown: 0},
                     {x: 80, y: 160, type: "wide", cooldown: 0}],
            enemies: [50, 80, 100].map((distance, i) => ({
              id: String(i), level: 1, hp: i === 2 ? 1 : 4, maxHp: 4, speed: 0,
              radius: 12, distance,
            })),
          });
          sim.update(1 / 60);
          const shots = sim.state.projectiles;
          testGraphics.observeProjectiles(shots, 1000);
          testGraphics.observeProjectiles(shots, 1000);
          const texts = [];
          const original = graphicsContext.fillText.bind(graphicsContext);
          graphicsContext.fillText = (value, x, y) => {
            if (value.startsWith("-")) texts.push({value, x, y, alpha: graphicsContext.globalAlpha});
            original(value, x, y);
          };
          function sample() {
            texts.length = 0;
            drawScene([], [], 1000);
            return texts.slice();
          }
          const initial = sample();
          testGraphics.advanceAnimations(0.3);
          const rising = sample();
          testGraphics.advanceAnimations(0.36);
          const expired = sample();
          const another = {x: 80, y: 160, type: "small", damage: 1, targetX: 100, targetY: 80};
          testGraphics.observeProjectiles([another], 1000);
          const beforeReset = sample();
          testGraphics.clearAnimations();
          return {
            initial, rising, expired, beforeReset, afterReset: sample(),
            enemies: sim.state.enemies.map(enemy => ({id: enemy.id, hp: enemy.hp})),
            kills: sim.state.kills, damages: shots.map(shot => shot.damage),
          };
        }""")
        self.assertEqual(result["damages"], [3, 1, 1])
        self.assertEqual(result["enemies"], [{"id": "0", "hp": 3}, {"id": "1", "hp": 3}])
        self.assertEqual(result["kills"], 1)
        self.assertEqual([item["value"] for item in result["initial"]], ["-3", "-1", "-1"])
        self.assertEqual([item["x"] for item in result["initial"]], [100, 58, 28])
        for start, later in zip(result["initial"], result["rising"]):
            self.assertLess(later["y"], start["y"])
            self.assertLess(later["alpha"], start["alpha"])
        self.assertEqual(result["expired"], [])
        self.assertEqual(len(result["beforeReset"]), 1)
        self.assertEqual(result["afterReset"], [])

    def test_tower_reactions_aim_at_actual_projectile_targets(self):
        results = self.page.evaluate("""() => {
          const context = graphicsContext;
          const originalRotate = context.rotate.bind(context);
          const originalTranslate = context.translate.bind(context);
          const rotations = [];
          let lastTranslation = [], currentType;
          context.translate = (x, y) => { lastTranslation = [x, y]; originalTranslate(x, y); };
          context.rotate = angle => {
            if (currentType !== "fast" || (lastTranslation[0] === 160 && lastTranslation[1] === 170)) {
              rotations.push(angle);
            }
            originalRotate(angle);
          };
          const portraitBefore = portraits.map(canvas => canvas.toDataURL());
          const results = [];
          for (const type of ["small", "fast", "tall", "wide", "ember"]) {
            currentType = type;
            testGraphics.clearAnimations();
            const tower = {x: 400, y: 200, type, cooldown: 0};
            const projectiles = [{x: 400, y: 200, type, damage: 1, targetX: 400, targetY: 100}];
            if (type === "wide") projectiles.push({x: 400, y: 200, type, damage: 1, targetX: 300, targetY: 200});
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

    def test_tower_heads_face_primary_target_and_reset(self):
        results = self.page.evaluate("""() => {
          // Keep the weapons in the same position so the comparison isolates the dwarf.
          graphicsContext.rotate = () => {};
          const directions = [[-100, 0], [100, 0], [0, -100], [0, 100]];
          return ["small", "fast", "tall", "ember"].map(type => {
            const tower = {x: 400, y: 200, type};
            testGraphics.clearAnimations();
            drawScene([tower], [], 1260);
            const initial = pixels(380, 180, 40, 35);
            function sample(direction, secondary) {
              testGraphics.clearAnimations();
              const shot = ([dx, dy]) => ({
                x: 400, y: 200, type, damage: 1, targetX: 400 + dx, targetY: 200 + dy,
              });
              testGraphics.observeProjectiles([shot(direction), ...(secondary ? [shot(secondary)] : [])], 1000);
              drawScene([tower], [], 1260);
              return pixels(380, 180, 40, 35);
            }
            const views = directions.map(direction => sample(direction));
            const first = sample(directions[0], directions[1]);
            const otherSecond = sample(directions[0], directions[2]);
            testGraphics.clearAnimations();
            drawScene([tower], [], 1260);
            const reset = pixels(380, 180, 40, 35);
            return {
              type,
              differences: views.flatMap((view, i) => views.slice(i + 1).map(other => difference(view, other))),
              secondary: difference(first, otherSecond),
              reset: difference(reset, initial),
            };
          });
        }""")
        for result in results:
            with self.subTest(tower=result["type"]):
                self.assertTrue(all(value > 0 for value in result["differences"]))
                self.assertEqual(result["secondary"], 0)
                self.assertEqual(result["reset"], 0)

    def test_anvil_facing_and_hammer_layering(self):
        result = self.page.evaluate("""() => {
          const ids = new WeakMap(); let nextId = 0;
          return [Math.PI / 2, 0, Math.PI, -Math.PI / 2].map(angle => {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 96;
            const ctx = canvas.getContext('2d');
            const drawImage = ctx.drawImage.bind(ctx), rotate = ctx.rotate.bind(ctx);
            const marks = [], rotations = [];
            ctx.drawImage = (image, ...args) => {
              if (!ids.has(image)) ids.set(image, ++nextId);
              marks.push(ids.get(image));
              drawImage(image, ...args);
            };
            ctx.rotate = value => { rotations.push(value); rotate(value); };
            createTowerGraphics(ctx).drawTowerArt('tall', {x: 48, y: 48},
              {angles: [angle], facing: angle, recoil: 0.5, idle: 0});
            return {marks, rotations,
                    pixels: Array.from(ctx.getImageData(28, 28, 40, 40).data)};
          });
        }""")
        for index, view in enumerate(result):
            self.assertAlmostEqual(view["rotations"][0], [1.57079632679, 0, 3.14159265359, -1.57079632679][index])
        self.assertTrue(all(len(view["marks"]) == 3 for view in result[:3]))
        self.assertEqual(len(result[3]["marks"]), 2)
        self.assertTrue(all(view["marks"][1] == result[3]["marks"][0] for view in result[:3]))
        self.assertNotEqual(result[1]["pixels"], result[2]["pixels"])
        self.assertNotEqual(result[0]["pixels"], result[3]["pixels"])

    def test_furnace_mounts_aim_independently_and_layer_behind_the_forge(self):
        result = self.page.evaluate("""() => {
          return [null, 'fourfold', 'explosive'].map(upgrade => {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 96;
            const ctx = canvas.getContext('2d');
            const rotate = ctx.rotate.bind(ctx), drawImage = ctx.drawImage.bind(ctx);
            const events = [];
            ctx.rotate = angle => { events.push(angle); rotate(angle); };
            ctx.drawImage = (...args) => { events.push('body'); drawImage(...args); };
            const art = createTowerGraphics(ctx);
            art.drawTowerArt('wide', {x: 48, y: 48, upgrade},
              {angles: [0, -Math.PI / 2, Math.PI, Math.PI / 2], recoil: 0.5, idle: 0});
            const fired = events.slice();
            events.length = 0;
            art.drawTowerArt('wide', {x: 48, y: 48, upgrade},
              {angles: [0], recoil: 0, idle: 0});
            return {upgrade, fired, idle: events};
          });
        }""")
        for variant in result:
            count = 4 if variant["upgrade"] == "fourfold" else 2
            expected = [-1.5707963267948966, "body", 0]
            if count == 4:
                expected += [3.141592653589793, 1.5707963267948966]
            self.assertEqual(variant["fired"], expected)
            self.assertEqual(variant["idle"], ["body"] + [0] * count)

    def test_furnace_variants_do_not_overlap_at_32_unit_spacing(self):
        overlap = self.page.evaluate("""() => {
          const shapes = [];
          for (const upgrade of [null, 'fourfold', 'explosive']) {
            for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
              for (const recoil of [0, 1]) {
                const canvas = document.createElement('canvas');
                canvas.width = canvas.height = 96;
                const ctx = canvas.getContext('2d');
                createTowerGraphics(ctx).drawTowerArt('wide', {x: 48, y: 48, upgrade},
                  {angles: [angle, angle, angle, angle], recoil, idle: 0});
                const pixels = ctx.getImageData(0, 0, 96, 96).data;
                const points = [];
                for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) {
                  if (pixels[(y * 96 + x) * 4 + 3] > 16) points.push([x - 48, y - 48]);
                }
                shapes.push(points);
              }
            }
          }
          let worst = 0;
          for (const first of shapes) {
            const occupied = new Set(first.map(([x, y]) => `${x},${y}`));
            for (const second of shapes) for (const [dx, dy] of [[32, 0], [0, 32]]) {
              worst = Math.max(worst, second.filter(([x, y]) => occupied.has(`${x + dx},${y + dy}`)).length);
            }
          }
          return worst;
        }""")
        self.assertEqual(overlap, 0)

    def test_furnace_directions_and_upgrades_remain_visible(self):
        samples = self.page.evaluate("""() => [null, 'fourfold', 'explosive'].map(upgrade =>
          [0, Math.PI / 2, Math.PI, -Math.PI / 2].map(angle => {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 64;
            createTowerGraphics(canvas.getContext('2d')).drawTowerArt('wide',
              {x: 32, y: 32, upgrade}, {angles: [angle, angle, angle, angle], recoil: 0, idle: 0});
            return canvas.toDataURL();
          }));
        """)
        for variant in samples:
            self.assertEqual(len(set(variant)), 4)
        for direction in zip(*samples):
            self.assertEqual(len(set(direction)), 3)

    def test_furnace_upgrade_markers_are_visible_at_board_resolution(self):
        counts = self.page.evaluate("""() => ['fourfold', 'explosive'].map(upgrade =>
          [0, Math.PI / 2, Math.PI, -Math.PI / 2].flatMap(angle => [0, 1].map(recoil => {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 64;
            const ctx = canvas.getContext('2d');
            createTowerGraphics(ctx).drawTowerArt('wide', {x: 32, y: 32, upgrade},
              {angles: [angle, angle, angle, angle], recoil, idle: 0});
            const pixels = ctx.getImageData(0, 0, 64, 64).data;
            function count(left, top, right, bottom, matches) {
              let found = 0;
              for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
                const i = (y * 64 + x) * 4;
                if (matches(...pixels.slice(i, i + 4))) found++;
              }
              return found;
            }
            if (upgrade === 'fourfold') {
              return [[25.5, 35], [38.5, 35], [25.5, 28.8], [38.5, 28.8]].map(([x, y]) =>
                count(Math.floor(x - 2), Math.floor(y - 2), Math.ceil(x + 2), Math.ceil(y + 2),
                  (r, g, b, a) => g > r * 1.1 && g > b * 1.05 && a > 180));
            }
            return [[17, 19, 23, 35], [41, 19, 47, 35]].map(box =>
              count(...box, (r, g, b, a) => r > 130 && r > g * 1.35 && g > b * 1.15 && a > 180));
          })));
        """)
        for variant in counts:
            for direction in variant:
                self.assertTrue(all(count >= 6 for count in direction), direction)

    def test_fourfold_crown_and_forks_are_visible_at_board_resolution(self):
        counts = self.page.evaluate("""() =>
          [0, Math.PI / 2, Math.PI, -Math.PI / 2].flatMap(angle => [0, 1].map(recoil => {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 96;
            const ctx = canvas.getContext('2d');
            createTowerGraphics(ctx).drawTowerArt('wide', {x: 48, y: 48, upgrade: 'fourfold'},
              {angles: [angle, angle, angle, angle], recoil, idle: 0});
            const pixels = ctx.getImageData(0, 0, 96, 96).data;
            return [[41, 28, 55, 36], [33, 31, 40, 43], [56, 31, 63, 43]].map(
              ([left, top, right, bottom]) => {
                let count = 0;
                for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
                  const i = (y * 96 + x) * 4;
                  if (pixels[i + 1] > pixels[i] * 1.1 &&
                      pixels[i + 1] > pixels[i + 2] * 1.05 && pixels[i + 3] > 180) count++;
                }
                return count;
              });
          }));
        """)
        for crown, left, right in counts:
            self.assertGreaterEqual(crown, 40)
            self.assertGreaterEqual(min(left, right), 20)

    def test_upgrades_and_slow_have_distinct_visual_cues(self):
        result = self.page.evaluate("""() => {
          const tower = {x: 400, y: 200, type: "small"};
          const samples = [null, "captain", "trapper"].map(upgrade => {
            tower.upgrade = upgrade;
            drawScene([tower], [], 1000);
            return pixels(380, 180, 40, 35);
          });
          const enemy = {level: 1, hp: 4, maxHp: 4, radius: 12, distance: 6};
          drawScene([], [enemy], 1000);
          const normal = pixels(380, 180, 40, 35);
          enemy.slowEffects = [{strength: 0.5, remaining: 1}];
          drawScene([], [enemy], 1000);
          const slowed = pixels(380, 180, 40, 35);
          return {
            captain: difference(samples[0], samples[1]),
            trapper: difference(samples[0], samples[2]),
            branches: difference(samples[1], samples[2]),
            slow: difference(normal, slowed),
          };
        }""")
        for value in result.values():
            self.assertGreater(value, 500)

    def test_tower_upgrades_have_distinct_colors_and_stable_portraits(self):
        cases = (
            ("fast", 1, "overclock", "ricochet"),
            ("tall", 2, "crusher", "shockwave"),
            ("wide", 3, "fourfold", "explosive"),
        )
        for case in cases:
            with self.subTest(tower=case[0]):
                result = self.page.evaluate("""([type, portraitIndex, first, second]) => {
                  const tower = {x: 400, y: 200, type};
                  const portrait = portraits[portraitIndex].toDataURL();
                  const samples = [null, first, second].map(upgrade => {
                    tower.upgrade = upgrade;
                    drawScene([tower], [], 1000);
                    return pixels(380, 180, 40, 35);
                  });
                  return {
                    differences: [difference(samples[0], samples[1]),
                      difference(samples[0], samples[2]), difference(samples[1], samples[2])],
                    portraitStable: portraits[portraitIndex].toDataURL() === portrait,
                  };
                }""", case)
                self.assertTrue(result["portraitStable"])
                for difference in result["differences"]:
                    self.assertGreater(difference, 500)

    def test_anvil_has_boots_but_no_stone_platform_in_any_view(self):
        results = self.page.evaluate("""() => {
          return [null, 'crusher', 'shockwave'].flatMap(upgrade =>
            [0, Math.PI / 2, Math.PI, -Math.PI / 2].map(angle => {
              const canvas = document.createElement('canvas');
              canvas.width = canvas.height = 96;
              const ctx = canvas.getContext('2d'), images = [];
              const drawImage = ctx.drawImage.bind(ctx);
              ctx.drawImage = (image, ...args) => { images.push(image); drawImage(image, ...args); };
              createTowerGraphics(ctx).drawTowerArt('tall', {x: 48, y: 48, upgrade},
                {angles: [angle], facing: angle, recoil: 0, idle: 0});
              const smith = images[angle === -Math.PI / 2 ? 1 : 0];
              const pixels = smith.getContext('2d').getImageData(0, 0, 192, 192).data;
              function count(left, right, top, bottom) {
                let result = 0;
                for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
                  if (pixels[(y * 192 + x) * 4 + 3] > 16) result++;
                }
                return result;
              }
              return {upgrade, angle,
                edges: count(24, 44, 128, 148) + count(148, 168, 128, 148),
                boots: count(64, 128, 128, 140)};
            }));
        }""")
        for result in results:
            self.assertEqual(result["edges"], 0, result)
            self.assertGreater(result["boots"], 0, result)

    def test_anvil_upgrade_appearance_and_swing_in_every_facing(self):
        results = self.page.evaluate("""() => {
          function frame(upgrade, angle, recoil) {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 64;
            const ctx = canvas.getContext('2d');
            createTowerGraphics(ctx).drawTowerArt('tall', {x: 32, y: 32, upgrade},
              {angles: [angle], facing: angle, recoil, idle: 0});
            return Array.from(ctx.getImageData(0, 0, 64, 64).data);
          }
          return [0, Math.PI / 2, Math.PI, -Math.PI / 2].map(angle => {
            const frames = [null, 'crusher', 'shockwave'].map(upgrade => frame(upgrade, angle, 0));
            return {
              upgrades: [difference(frames[0], frames[1]), difference(frames[0], frames[2]),
                difference(frames[1], frames[2])],
              swings: [null, 'crusher', 'shockwave'].map((upgrade, i) =>
                difference(frames[i], frame(upgrade, angle, 1))),
            };
          });
        }""")
        for result in results:
            self.assertTrue(all(value > 100 for value in result["upgrades"]), result)
            self.assertTrue(all(value > 100 for value in result["swings"]), result)

    def test_crusher_hammer_is_oversized_and_cache_does_not_clip(self):
        result = self.page.evaluate("""() => {
          function hammer(upgrade) {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 120;
            const ctx = canvas.getContext('2d'), images = [];
            const drawImage = ctx.drawImage.bind(ctx);
            ctx.drawImage = (image, ...args) => { images.push(image); drawImage(image, ...args); };
            createTowerGraphics(ctx).drawTowerArt('tall', {x: 60, y: 60, upgrade},
              {angles: [0], facing: 0, recoil: 0, idle: 0});
            const sprite = images[1], size = sprite.width;
            const pixels = sprite.getContext('2d').getImageData(0, 0, size, size).data;
            let count = 0, border = 0;
            for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
              if (pixels[(y * size + x) * 4 + 3] > 16) {
                count++;
                if (x < 2 || y < 2 || x >= size - 2 || y >= size - 2) border++;
              }
            }
            return {count, border, size};
          }
          return {base: hammer(null), crusher: hammer('crusher'), shockwave: hammer('shockwave')};
        }""")
        self.assertGreater(result["crusher"]["count"], result["base"]["count"] * 3)
        self.assertEqual(result["crusher"]["border"], 0)
        self.assertEqual(result["base"]["size"], result["shockwave"]["size"])

    def test_anvil_variants_fit_among_existing_towers(self):
        result = self.page.evaluate("""() => {
          const shapes = {small: [], fast: [], tall: []}, sizes = {};
          for (const [type, upgrades] of [
            ['small', [null, 'captain', 'trapper']], ['fast', [null, 'overclock', 'ricochet']],
            ['tall', [null, 'shockwave']],
          ]) for (const upgrade of upgrades) for (let direction = 0; direction < 8; direction++) {
            const angle = direction * Math.PI / 4;
            for (const recoil of [0, 1]) for (const idle of [-0.6, 0.6]) {
              const canvas = document.createElement('canvas');
              canvas.width = canvas.height = 96;
              const ctx = canvas.getContext('2d');
              ctx.translate(0, ['fast', 'tall'].includes(type) ? idle * 0.25 + recoil * 0.15 : idle + recoil * 0.8);
              createTowerGraphics(ctx).drawTowerArt(type, {x: 48, y: 48, upgrade},
                {angles: upgrade === 'ricochet' ? [angle, angle + Math.PI / 2] : [angle],
                 facing: angle, recoil, idle});
              const pixels = ctx.getImageData(0, 0, 96, 96).data, points = [];
              for (let y = 0; y < 96; y++) for (let x = 0; x < 96; x++) {
                if (pixels[(y * 96 + x) * 4 + 3] > 16) points.push([x - 48, y - 48]);
              }
              shapes[type].push({points, type, upgrade, direction, recoil, idle});
              if (!upgrade && direction % 2 === 0 && !recoil && idle < 0) {
                (sizes[type] ??= []).push(points.filter(([, y]) => y < 7).length);
              }
            }
          }
          function worst(firstShapes, secondShapes) {
            let max = 0, detail;
            for (const first of firstShapes) {
              const occupied = new Set(first.points.map(([x, y]) => `${x},${y}`));
              for (const second of secondShapes) for (const [dx, dy] of [[32, 0], [0, 32], [-32, 0], [0, -32]]) {
                const count = second.points.filter(([x, y]) => occupied.has(`${x + dx},${y + dy}`)).length;
                if (count > max) {
                  max = count;
                  detail = {first: {...first, points: undefined}, second: {...second, points: undefined}, dx, dy};
                }
              }
            }
            return {max, detail};
          }
          return {sizes, anvil: worst(shapes.tall, [...shapes.tall, ...shapes.small, ...shapes.fast]),
                  warden: worst(shapes.small, shapes.small)};
        }""")
        for anvil, warden in zip(result["sizes"]["tall"], result["sizes"]["small"]):
            self.assertGreaterEqual(anvil / warden, 0.65, result)
        self.assertLessEqual(result["anvil"]["max"], result["warden"]["max"], result)

    def test_explosive_blasts_preserve_primary_aim_and_show_each_hit(self):
        result = self.page.evaluate("""() => {
          const ctx = graphicsContext;
          const oldRotate = ctx.rotate.bind(ctx), oldFillText = ctx.fillText.bind(ctx), oldArc = ctx.arc.bind(ctx);
          const rotations = [], texts = [], circles = [];
          ctx.rotate = angle => { rotations.push(angle); oldRotate(angle); };
          ctx.fillText = (text, x, y) => { texts.push(text); oldFillText(text, x, y); };
          ctx.arc = (x, y, radius, ...rest) => { circles.push({x, y, radius}); oldArc(x, y, radius, ...rest); };
          const tower = {x: 400, y: 200, type: "wide", upgrade: "explosive"};
          const shots = [
            {...tower, targetX: 450, targetY: 200, damage: 1, blastRadius: 40, life: 0.08, maxLife: 0.16},
            {...tower, targetX: 400, targetY: 100, damage: 1, blastRadius: 40, life: 0.08, maxLife: 0.16},
            {...tower, targetX: 360, targetY: 100, damage: 1, splash: true, life: 0.08, maxLife: 0.16},
          ];
          testGraphics.observeProjectiles(shots, 1000);
          testGraphics.render({towers: [tower], enemies: [], projectiles: shots, placementPreview: null,
            enemyPosition: () => ({x: 0, y: 0}), time: 1130});
          return {rotations: rotations.slice(0, 2), texts: texts.filter(text => text.startsWith("-")),
            blasts: circles.filter(circle => Math.abs(circle.radius - 28) < 1e-8).map(circle => [circle.x, circle.y]),
            splash: circles.some(circle => circle.x === 360 && circle.y === 100 && circle.radius === 7.5)};
        }""")
        self.assertAlmostEqual(result["rotations"][0], -1.57079632679, places=5)
        self.assertAlmostEqual(result["rotations"][1], 0)
        self.assertEqual(result["texts"], ["-1", "-1", "-1"])
        self.assertEqual(result["blasts"], [[450, 200], [400, 100]])
        self.assertTrue(result["splash"])

    def test_shockwave_splash_keeps_primary_aim_and_displays_each_hit(self):
        result = self.page.evaluate("""() => {
          const ctx = graphicsContext;
          const oldRotate = ctx.rotate.bind(ctx), oldFillText = ctx.fillText.bind(ctx), oldArc = ctx.arc.bind(ctx);
          const rotations = [], texts = [], circles = [];
          ctx.rotate = angle => { rotations.push(angle); oldRotate(angle); };
          ctx.fillText = (text, x, y) => { texts.push(text); oldFillText(text, x, y); };
          ctx.arc = (x, y, radius, ...rest) => { circles.push({x, y, radius}); oldArc(x, y, radius, ...rest); };
          const tower = {x: 400, y: 200, type: "tall", upgrade: "shockwave"};
          const shots = [
            {...tower, targetX: 400, targetY: 100, damage: 3, life: 0.08, maxLife: 0.16},
            {...tower, targetX: 360, targetY: 100, damage: 1, splash: true, life: 0.08, maxLife: 0.16},
          ];
          testGraphics.observeProjectiles(shots, 1000);
          testGraphics.render({towers: [tower], enemies: [], projectiles: shots, placementPreview: null,
            enemyPosition: () => ({x: 0, y: 0}), time: 1130});
          return {rotation: rotations[0], texts: texts.filter(text => text.startsWith("-")),
            splash: circles.some(circle => circle.x === 360 && circle.y === 100 && circle.radius === 7.5)};
        }""")
        self.assertAlmostEqual(result["rotation"], -1.57079632679 + 0.45, places=5)
        self.assertEqual(result["texts"], ["-3", "-1"])
        self.assertTrue(result["splash"])

    def test_sold_tower_does_not_leave_its_aim_on_a_replacement(self):
        result = self.page.evaluate("""() => {
          const tower = {x: 400, y: 200, type: "small"};
          drawScene([tower], [], 1260);
          const initial = pixels(380, 180, 40, 35);
          testGraphics.observeProjectiles([{
            ...tower, damage: 1, targetX: 300, targetY: 200,
          }], 1000);
          drawScene([tower], [], 1260);
          const aimed = pixels(380, 180, 40, 35);
          testGraphics.forgetTower(tower);
          drawScene([{...tower}], [], 1260);
          return {changed: difference(initial, aimed), cleared: difference(initial, pixels(380, 180, 40, 35))};
        }""")
        self.assertGreater(result["changed"], 0)
        self.assertEqual(result["cleared"], 0)


if __name__ == "__main__":
    unittest.main()
