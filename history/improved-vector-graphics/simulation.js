"use strict";

(() => {
  const {
    balance, towers, towerUpgrades, enemyCountForWave, enemyStatsForWave, bossStatsForWave, isBossWave,
    enemySpawnIntervalForWave, killRewardForLevel, lavaPoolOutline,
  } = globalThis.TowerDefenceDefinitions;
  const splashBoundaryTolerance = 1e-9;
  const burnSources = new WeakMap();

  function distanceToSegment(x, y, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / lengthSquared)) : 0;
    return Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy));
  }

  function touchesPolygon(x, y, polygon, radius) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const a = polygon[i], b = polygon[j];
      if (distanceToSegment(x, y, a, b) <= radius) return true;
      if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) {
        inside = !inside;
      }
    }
    return inside;
  }

  function refreshStatusEffect(effects, strength, duration) {
    const existing = effects.find((effect) => effect.strength === strength);
    if (existing) {
      existing.remaining = duration;
      return existing;
    }
    const effect = { strength, remaining: duration };
    effects.push(effect);
    return effect;
  }

  class TowerDefenceSimulation {
    constructor({ width, height, path, roadWidth, buildingFootprints = [], lavaPools = [] }) {
      this.width = width;
      this.height = height;
      this.path = path;
      this.roadHalfWidth = roadWidth / 2;
      this.buildingFootprints = buildingFootprints;
      this.lavaFootprints = lavaPools.map(pool => lavaPoolOutline.map(([x, y]) => ({
        x: pool.x + x * pool.width / 200,
        y: pool.y + y * pool.height / 130,
      })));
      this.pathLengths = [];
      this.totalPathLength = 0;
      for (let i = 1; i < path.length; i += 1) {
        const length = Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
        this.pathLengths.push(length);
        this.totalPathLength += length;
      }
      this.reset();
    }

    reset() {
      this.state = {
        lives: balance.startingLives,
        coins: balance.startingCoins,
        wave: 0,
        simulationSpeed: 1,
        towers: [],
        enemies: [],
        projectiles: [],
        spawnRemaining: 0,
        bossPending: false,
        spawnTimer: 0,
        gameState: "ready",
        message: "Choose a tower, place your defences, then start the first wave.",
        kills: 0,
      };
      this.events = [];
      this.deaths = [];
    }

    drainEvents() {
      return this.events.splice(0);
    }

    drainDeaths() {
      return this.deaths.splice(0);
    }

    startWave() {
      const game = this.state;
      if ((game.gameState !== "ready" && game.gameState !== "between") || game.wave >= balance.maxWave) return;
      game.wave += 1;
      game.spawnRemaining = enemyCountForWave(game.wave);
      game.bossPending = isBossWave(game.wave);
      game.spawnTimer = balance.initialEnemySpawnDelay;
      game.gameState = "playing";
      game.message = game.bossPending
        ? `Wave ${game.wave} incoming — a goblin boss leads the attack!`
        : `Wave ${game.wave} incoming — keep the trail clear!`;
      this.events.push({ name: "waveStart" });
    }

    distanceToPath(x, y) {
      let minDistance = Infinity;
      for (let i = 1; i < this.path.length; i += 1) {
        const a = this.path[i - 1];
        const b = this.path[i];
        minDistance = Math.min(minDistance, distanceToSegment(x, y, a, b));
      }
      return minDistance;
    }

    placementError(x, y, type) {
      const game = this.state;
      const definition = towers[type];
      if (game.coins < definition.price) {
        return `Need ${definition.price - game.coins} more coins (${definition.price} coins total).`;
      }
      if (!Number.isFinite(x) || !Number.isFinite(y) || x < 28 || x > this.width - 28 || y < 28 || y > this.height - 28) {
        return "Place towers inside the field.";
      }
      if (this.distanceToPath(x, y) <= this.roadHalfWidth + balance.towerFootprintRadius) {
        return "Keep the tower base off the road.";
      }
      if (this.buildingFootprints.some(({ minX, maxX, minY, maxY }) => Math.hypot(
        x - Math.max(minX, Math.min(x, maxX)),
        y - Math.max(minY, Math.min(y, maxY)),
      ) <= balance.towerFootprintRadius)) {
        return "Keep tower bases clear of buildings.";
      }
      if (this.lavaFootprints.some(polygon => touchesPolygon(x, y, polygon, balance.towerFootprintRadius + 2))) {
        return "Keep tower bases clear of lava pools.";
      }
      if (game.towers.some((tower) => Math.hypot(tower.x - x, tower.y - y) < balance.minimumTowerSpacing)) {
        return "Towers need to be further apart.";
      }
      return null;
    }

    addTower(x, y, type) {
      const game = this.state;
      if (game.gameState === "over" || game.gameState === "complete") return null;
      const definition = towers[type];
      const error = this.placementError(x, y, type);
      if (error) {
        game.message = error;
        return null;
      }
      game.coins -= definition.price;
      const tower = { x, y, type, cooldown: 0.15, spent: definition.price, targetPriority: "first",
        kills: 0, damageDealt: 0 };
      game.towers.push(tower);
      game.message = `${definition.name} tower built. It will fire automatically when enemies enter range.`;
      return tower;
    }

    sellTower(tower) {
      const game = this.state;
      const index = game.towers.indexOf(tower);
      if (game.gameState === "over" || game.gameState === "complete" || index < 0) return false;
      const refund = Math.floor(tower.spent * 0.75);
      game.towers.splice(index, 1);
      game.coins += refund;
      game.message = `${towers[tower.type].name} sold for ${refund} coins.`;
      return true;
    }

    upgradeTower(tower, branch) {
      const game = this.state;
      const options = towerUpgrades[tower.type];
      const upgrade = options && Object.hasOwn(options, branch) ? options[branch] : null;
      if (game.gameState === "over" || game.gameState === "complete" || !game.towers.includes(tower) ||
          !upgrade || tower.upgrade) {
        game.message = "That upgrade is not available.";
        return false;
      }
      if (game.coins < upgrade.price) {
        game.message = `You need ${upgrade.price} coins for ${upgrade.name}.`;
        return false;
      }
      game.coins -= upgrade.price;
      tower.spent += upgrade.price;
      tower.upgrade = branch;
      game.message = `${upgrade.name} upgrade complete.`;
      return true;
    }

    setTargetPriority(tower, priority) {
      if (this.state.gameState === "over" || this.state.gameState === "complete" || !this.state.towers.includes(tower) ||
          !["first", "last"].includes(priority)) return false;
      tower.targetPriority = priority;
      return true;
    }

    attackSpeedMultiplier(tower) {
      const overclock = tower.type === "fast" && tower.upgrade === "overclock"
        ? towerUpgrades.fast.overclock.speedBonus : 0;
      return 1 + overclock + this.state.towers.reduce((bonus, captain) => {
        if (captain === tower || captain.type !== "small" || captain.upgrade !== "captain") return bonus;
        return Math.hypot(captain.x - tower.x, captain.y - tower.y) <= towers[captain.type].range
          ? bonus + towerUpgrades.small.captain.speedBonus : bonus;
      }, 0);
    }

    targetCount(tower, definition = towers[tower.type]) {
      if (tower.type === "fast" && tower.upgrade === "ricochet") return towerUpgrades.fast.ricochet.targets;
      if (tower.type === "wide" && tower.upgrade === "fourfold") return towerUpgrades.wide.fourfold.targets;
      return definition.targets;
    }

    towerDamage(tower, definition = towers[tower.type]) {
      return tower.type === "tall" && tower.upgrade === "crusher"
        ? towerUpgrades.tall.crusher.damage : definition.damage;
    }

    applySlow(enemy, strength, duration) {
      const effects = enemy.slowEffects ?? (enemy.slowEffects = []);
      refreshStatusEffect(effects, strength, duration);
    }

    applyBurn(enemy, strength, duration, tower) {
      const effects = enemy.burnEffects ?? (enemy.burnEffects = []);
      let effect = effects.find((candidate) => burnSources.get(candidate) === tower);
      if (!effect) {
        if (effects.length >= 3) {
          effect = effects.reduce((weakest, candidate) =>
            candidate.strength < weakest.strength ? candidate : weakest);
          if (strength <= effect.strength) return;
          effects.splice(effects.indexOf(effect), 1);
        }
        effect = { strength, remaining: duration };
        effects.push(effect);
      } else {
        effect.strength = strength;
        effect.remaining = duration;
      }
      if (tower) burnSources.set(effect, tower);
      enemy.burnTickRemaining ??= 1;
    }

    damageEnemy(tower, enemy, damage) {
      const previousHp = Math.max(0, enemy.hp);
      enemy.hp -= damage;
      if (!tower || previousHp === 0) return;
      tower.damageDealt = (tower.damageDealt ?? 0) + Math.min(previousHp, damage);
      if (enemy.hp <= 0) tower.kills = (tower.kills ?? 0) + 1;
    }

    advanceBurn(enemy, delta) {
      let effects = enemy.burnEffects ?? [];
      let remaining = delta;
      const epsilon = 1e-9;
      while (effects.length && remaining > epsilon && enemy.hp > 0) {
        const step = Math.min(remaining, enemy.burnTickRemaining, ...effects.map((effect) => effect.remaining));
        remaining -= step;
        enemy.burnTickRemaining -= step;
        effects.forEach((effect) => { effect.remaining -= step; });
        if (enemy.burnTickRemaining <= epsilon) {
          effects.forEach((effect) => {
            if (enemy.hp <= 0) return;
            const damage = effect.strength;
            this.damageEnemy(burnSources.get(effect), enemy, damage);
            const position = this.enemyPosition(enemy);
            this.state.projectiles.push({
              targetX: position.x, targetY: position.y, type: "ember", damage,
              splash: true, burnTick: true, life: 0.16, maxLife: 0.16,
            });
          });
          enemy.burnTickRemaining = 1;
        }
        effects = effects.filter((effect) => effect.remaining > epsilon);
      }
      if (enemy.burnEffects) enemy.burnEffects = effects;
      if (!effects.length) delete enemy.burnTickRemaining;
    }

    moveEnemy(enemy, delta) {
      let remaining = delta;
      let effects = enemy.slowEffects ?? [];
      while (remaining > 0 && effects.length > 0) {
        const step = Math.min(remaining, ...effects.map((effect) => effect.remaining));
        const slow = Math.max(...effects.map((effect) => effect.strength));
        enemy.distance += enemy.speed * (1 - slow) * step;
        remaining -= step;
        effects.forEach((effect) => { effect.remaining -= step; });
        effects = effects.filter((effect) => effect.remaining > 0);
      }
      enemy.distance += enemy.speed * remaining;
      if (enemy.slowEffects) enemy.slowEffects = effects;
    }

    spawnEnemy(boss = false) {
      const game = this.state;
      const { level, hp, speed } = boss
        ? bossStatsForWave(game.wave) : enemyStatsForWave(game.wave, game.spawnRemaining);
      game.enemies.push({
        distance: 0, level, hp, maxHp: hp, speed,
        radius: 11 + Math.min(level, 3),
        id: boss ? `${game.wave}-boss` : `${game.wave}-${game.spawnRemaining}`,
        ...(boss ? { isBoss: true, visualScale: 2.25 } : {}),
      });
      if (boss) game.bossPending = false;
      else game.spawnRemaining -= 1;
      this.events.push({ name: "goblinSpawn" });
    }

    enemyPosition(enemy) {
      let distance = enemy.distance;
      for (let i = 0; i < this.pathLengths.length; i += 1) {
        const segmentLength = this.pathLengths[i];
        if (distance <= segmentLength) {
          const progress = distance / segmentLength;
          return {
            x: this.path[i].x + (this.path[i + 1].x - this.path[i].x) * progress,
            y: this.path[i].y + (this.path[i + 1].y - this.path[i].y) * progress,
          };
        }
        distance -= segmentLength;
      }
      return this.path[this.path.length - 1];
    }

    selectTargets(tower, definition) {
      const last = tower.targetPriority === "last";
      return this.state.enemies
        .filter((enemy) => enemy.hp > 0)
        .map((enemy) => ({ enemy, position: this.enemyPosition(enemy) }))
        .filter(({ position }) => Math.hypot(position.x - tower.x, position.y - tower.y) <= definition.range)
        .sort((a, b) => last ? a.enemy.distance - b.enemy.distance : b.enemy.distance - a.enemy.distance)
        .slice(0, this.targetCount(tower, definition));
    }

    hitEnemy(tower, definition, enemy, position, damage, splash = false, blastRadius = 0) {
      this.damageEnemy(tower, enemy, damage);
      if (tower.type === "small" && tower.upgrade === "trapper") {
        this.applySlow(enemy, towerUpgrades.small.trapper.slow, towerUpgrades.small.trapper.duration);
      }
      if (tower.type === "ember" && enemy.hp > 0) {
        const strength = tower.upgrade === "forgefire" ? towerUpgrades.ember.forgefire.burnDamage : definition.burnDamage;
        this.applyBurn(enemy, strength, definition.burnDuration, tower);
      }
      this.state.projectiles.push({
        x: tower.x, y: tower.y, targetX: position.x, targetY: position.y,
        color: definition.color, type: tower.type, damage, life: 0.16, maxLife: 0.16,
        ...(tower.type === "ember" && tower.upgrade ? { upgrade: tower.upgrade } : {}),
        ...(splash ? { splash: true } : {}),
        ...(blastRadius ? { blastRadius } : {}),
      });
    }

    forEachNearbyEnemy(position, radius, excluded, visit) {
      this.state.enemies.forEach((enemy) => {
        if (enemy.hp <= 0 || excluded.has(enemy)) return;
        const otherPosition = this.enemyPosition(enemy);
        if (Math.hypot(otherPosition.x - position.x, otherPosition.y - position.y) <= radius + splashBoundaryTolerance) {
          visit(enemy, otherPosition);
        }
      });
    }

    fireTower(tower, definition) {
      const targets = this.selectTargets(tower, definition);
      if (targets.length === 0) return false;
      const explosive = tower.type === "wide" && tower.upgrade === "explosive";
      const wildfire = tower.type === "ember" && tower.upgrade === "wildfire";
      const blastRadius = explosive ? towerUpgrades.wide.explosive.splashRadius
        : wildfire ? towerUpgrades.ember.wildfire.burnRadius : 0;
      targets.forEach(({ enemy, position }) => {
        this.hitEnemy(tower, definition, enemy, position, this.towerDamage(tower, definition), false, blastRadius);
        if (wildfire) {
          this.forEachNearbyEnemy(position, blastRadius, new Set([enemy]), (other) => {
            this.applyBurn(other, definition.burnDamage, definition.burnDuration, tower);
          });
        }
        if (tower.type === "tall" && tower.upgrade === "shockwave") {
          const { splashDamage, splashRadius } = towerUpgrades.tall.shockwave;
          this.forEachNearbyEnemy(position, splashRadius, new Set([enemy]), (other, otherPosition) => {
            this.hitEnemy(tower, definition, other, otherPosition, splashDamage, true);
          });
        }
      });
      if (explosive) {
        const hitEnemies = new Set(targets.map(({ enemy }) => enemy));
        targets.forEach(({ position }) => {
          this.forEachNearbyEnemy(position, blastRadius, hitEnemies, (other, otherPosition) => {
            hitEnemies.add(other);
            this.hitEnemy(tower, definition, other, otherPosition, definition.damage, true);
          });
        });
      }
      this.events.push({ name: "towerFire", towerType: tower.type, tower });
      return true;
    }

    update(delta) {
      const game = this.state;
      if (game.gameState !== "playing") {
        game.projectiles = game.projectiles.filter((projectile) => (projectile.life -= delta) > 0);
        return;
      }
      if (game.bossPending || game.spawnRemaining > 0) {
        game.spawnTimer -= delta;
        if (game.spawnTimer <= 0) {
          this.spawnEnemy(game.bossPending);
          game.spawnTimer = enemySpawnIntervalForWave(game.wave);
        }
      }
      game.enemies.forEach((enemy) => {
        this.moveEnemy(enemy, delta);
        this.advanceBurn(enemy, delta);
      });
      game.towers.forEach((tower) => {
        tower.cooldown -= delta * this.attackSpeedMultiplier(tower);
        if (tower.cooldown <= 0) {
          const definition = towers[tower.type];
          if (this.fireTower(tower, definition)) tower.cooldown = balance.baseAttackInterval / definition.speed;
        }
      });
      let escapes = 0;
      let lifeLoss = 0;
      let escapePosition = null;
      const escapeDetails = [];
      game.enemies = game.enemies.filter((enemy) => {
        if (enemy.hp <= 0) {
          game.kills += 1;
          game.coins += killRewardForLevel(enemy.level);
          this.deaths.push({
            ...this.enemyPosition(enemy), distance: enemy.distance, level: enemy.level,
            radius: enemy.radius ?? 11 + Math.min(enemy.level, 3),
            ...(enemy.isBoss ? { isBoss: true, visualScale: enemy.visualScale } : {}),
          });
          return false;
        }
        if (enemy.distance >= this.totalPathLength) {
          const penalty = enemy.isBoss ? 5 : 1;
          const loss = Math.min(penalty, Math.max(0, game.lives));
          game.lives -= loss;
          lifeLoss += loss;
          escapes += 1;
          escapePosition = this.enemyPosition(enemy);
          escapeDetails.push({ position: escapePosition, lifeLoss: penalty, isBoss: !!enemy.isBoss });
          return false;
        }
        return true;
      });
      game.projectiles = game.projectiles.filter((projectile) => (projectile.life -= delta) > 0);
      if (escapes) this.events.push({ name: "goblinEscape", position: escapePosition, count: escapes, lifeLoss, escapes: escapeDetails });
      if (game.lives <= 0) {
        game.lives = 0;
        game.gameState = "over";
        game.message = "The gate has fallen. Reset to build a new defence.";
        this.events.push({ name: "gameOver" });
      } else {
        if (!game.bossPending && game.spawnRemaining === 0 && game.enemies.length === 0) {
          game.gameState = game.wave >= balance.maxWave ? "complete" : "between";
          const milestone = game.wave % 5 === 0;
          game.message = game.gameState === "complete"
            ? `All ${balance.maxWave} waves cleared!`
            : milestone
            ? `Congratulations! Wave ${game.wave} cleared!`
            : `Wave ${game.wave} cleared! Take a breath, then start wave ${game.wave + 1}.`;
          this.events.push({ name: "waveEnd" });
          if (milestone) this.events.push({ name: "milestone", delay: 0.24 });
        }
      }
    }
  }

  globalThis.TowerDefenceSimulation = TowerDefenceSimulation;
})();
